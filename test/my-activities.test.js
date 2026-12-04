import "./setup.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { activityCheck } from "../controllers/activity.js";
import { nowDate12 } from "../utils/time.js";
import { useFakeDb, productLookup } from "./fakeDb.js";
import { sessionCookie } from "./helpers.js";

const ME = "moi@example.fr";
const OTHER = "autre@example.fr";

/** Table Activity simulée : activité 7 à ME, activité 8 à OTHER. */
const OWNERS = { 7: ME, 8: OTHER };
const row = (id) => ({
  ac_id: id,
  sp_id: 3,
  ac_startDate: "202306011000",
  ac_endDate: "202306011200",
  ac_nbBathers: 4,
  ac_nbFishingBoat: null,
  ac_nbPleasureBoat: 1,
  ac_nbSailBoat: 0,
  sp_name: "La Marsa",
  sp_address: "Plage de La Marsa",
  sp_slug: "la-marsa",
});

function activitiesDb() {
  return useFakeDb([
    [
      /SELECT COUNT\(\*\) AS total FROM Activity WHERE us_email = \?/,
      ([email]) => [{ total: Object.values(OWNERS).filter((o) => o === email).length }],
    ],
    [
      /WHERE a\.us_email = \? ORDER BY/,
      ([email]) =>
        Object.entries(OWNERS)
          .filter(([, o]) => o === email)
          .map(([id]) => row(Number(id))),
    ],
    [
      /WHERE a\.ac_id = \? AND a\.us_email = \?/,
      ([id, email]) => (OWNERS[id] === email ? [row(id)] : []),
    ],
    [
      /FROM Activity WHERE ac_id = \? AND us_email = \? FOR UPDATE/,
      ([id, email]) => (OWNERS[id] === email ? [{ ac_id: id }] : []),
    ],
    [/FROM UsedProduct up/, () => [{ ac_id: 7, pr_name: "Crème solaire" }]],
    [
      /FROM DetectedProduct dp/,
      () => [
        { ac_id: 7, pr_name: "Autre", dp_comment: "Filet de pêche" },
        { ac_id: 7, pr_name: "Cigarette", dp_comment: null },
      ],
    ],
    productLookup,
    [/FROM Spot WHERE sp_slug = \?/, () => [{ sp_id: 3 }]],
    [/^UPDATE Activity/, () => ({ affectedRows: 1 })],
    [/^DELETE FROM/, () => ({ affectedRows: 1 })],
    [/^INSERT INTO (UsedProduct|DetectedProduct)/, () => ({ affectedRows: 1 })],
  ]);
}

const body = {
  dateBegin: "202306011000",
  dateEnd: "202306011300",
  spotName: "La Marsa",
  spotAdress: "Plage de La Marsa",
  nbBathers: 5,
  nbFishingBoat: 0,
  nbPleasureBoat: 0,
  nbSailBoat: 1,
  products: ["Essence"],
  detectedProducts: ["Cigarette"],
};

describe("mes activités : authentification et appartenance", () => {
  test("sans session : 401 sur toutes les routes", async () => {
    const state = activitiesDb();
    for (const [method, url] of [
      ["get", "/api/v1/activities/mine"],
      ["get", "/api/v1/activities/7"],
      ["put", "/api/v1/activities/7"],
      ["delete", "/api/v1/activities/7"],
    ]) {
      const res = await request(app)[method](url).send(body);
      assert.equal(res.status, 401, `${method} ${url}`);
    }
    assert.equal(state.calls.length, 0);
  });

  test("liste : uniquement les activités de l'utilisateur, avec produits", async () => {
    const state = activitiesDb();
    const res = await request(app)
      .get("/api/v1/activities/mine?page=1&pageSize=5")
      .set("Cookie", sessionCookie(ME));
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.pageSize, 5);
    assert.deepEqual(res.body.activities, [
      {
        id: 7,
        spot: { id: 3, name: "La Marsa", address: "Plage de La Marsa", slug: "la-marsa" },
        dateBegin: "202306011000",
        dateEnd: "202306011200",
        nbBathers: 4,
        nbFishingBoat: 0,
        nbPleasureBoat: 1,
        nbSailBoat: 0,
        products: ["Crème solaire"],
        detectedProducts: ["Autre", "Cigarette"],
        detectedOther: "Filet de pêche",
      },
    ]);
    const list = state.calls.find((c) => /ORDER BY/.test(c.sql));
    assert.deepEqual(list.values, [ME, 5, 0], "filtré par l'email de la session, LIMIT/OFFSET");
  });

  test("pagination bornée : pageSize > 50 ramené à 50, page invalide ramenée à 1", async () => {
    const state = activitiesDb();
    await request(app)
      .get("/api/v1/activities/mine?page=-3&pageSize=1000")
      .set("Cookie", sessionCookie(ME));
    const list = state.calls.find((c) => /ORDER BY/.test(c.sql));
    assert.deepEqual(list.values, [ME, 50, 0]);
  });

  test("lecture, modification, suppression de l'activité d'un autre : 404, rien n'est modifié", async () => {
    const state = activitiesDb();
    const cookie = sessionCookie(ME);
    assert.equal(
      (await request(app).get("/api/v1/activities/8").set("Cookie", cookie)).status,
      404,
    );
    assert.equal(
      (await request(app).put("/api/v1/activities/8").set("Cookie", cookie).send(body)).status,
      404,
    );
    assert.equal(
      (await request(app).delete("/api/v1/activities/8").set("Cookie", cookie)).status,
      404,
    );
    assert.ok(!state.calls.some((c) => /^(UPDATE|DELETE|INSERT)/.test(c.sql)), "aucune écriture");
  });

  test("identifiant non numérique : 404 (route inexistante)", async () => {
    activitiesDb();
    const res = await request(app).get("/api/v1/activities/abc").set("Cookie", sessionCookie(ME));
    assert.equal(res.status, 404);
  });
});

describe("mes activités : modification et suppression", () => {
  test("modification : activité mise à jour, produits remplacés", async () => {
    const state = activitiesDb();
    const res = await request(app)
      .put("/api/v1/activities/7")
      .set("Cookie", sessionCookie(ME))
      .send(body);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: "ok", activityId: 7 });
    const update = state.calls.find((c) => c.sql.startsWith("UPDATE Activity"));
    assert.deepEqual(update.values, [3, "202306011000", "202306011300", 5, 0, 0, 1, 7, ME]);
    const sqls = state.calls.map((c) => c.sql.split(" ").slice(0, 3).join(" "));
    assert.ok(sqls.includes("DELETE FROM UsedProduct"));
    assert.ok(sqls.includes("DELETE FROM DetectedProduct"));
    const inserts = state.calls.filter((c) => /^INSERT INTO (UsedProduct|DetectedProduct)/.test(c.sql));
    assert.deepEqual(
      inserts.map((c) => c.values),
      [
        [7, 5],
        [7, 6, null],
      ],
    );
  });

  test("modification invalide (fin avant début) : 400 avant toute requête", async () => {
    const state = activitiesDb();
    const res = await request(app)
      .put("/api/v1/activities/7")
      .set("Cookie", sessionCookie(ME))
      .send({ ...body, dateEnd: "202306010900" });
    assert.equal(res.status, 400);
    assert.equal(res.body.fields[0].field, "dateEnd");
    assert.equal(state.calls.length, 0);
  });

  test("suppression : pollutions, produits puis activité, filtrés par l'utilisateur", async () => {
    const state = activitiesDb();
    const res = await request(app).delete("/api/v1/activities/7").set("Cookie", sessionCookie(ME));
    assert.equal(res.status, 204);
    const deletes = state.calls.filter((c) => c.sql.startsWith("DELETE"));
    assert.deepEqual(
      deletes.map((c) => c.sql.match(/^DELETE FROM (\w+)/)[1]),
      ["DetectedProduct", "UsedProduct", "Activity"],
    );
    assert.deepEqual(deletes[2].values, [7, ME]);
  });
});

describe("dates futures refusées", () => {
  const NOW = Date.UTC(2026, 11, 4, 9, 0); // 4 déc. 2026, 10:00 à Tunis (UTC+1)

  test("nowDate12 donne l'heure de Tunis", () => {
    assert.equal(nowDate12({ now: NOW }), "202612041000");
    assert.equal(nowDate12({ now: NOW, offsetMinutes: 10 }), "202612041010");
  });

  test("début ou fin dans le futur : erreur ; tolérance de 10 minutes", () => {
    assert.deepEqual(
      activityCheck({ dateBegin: "202612041100", dateEnd: "202612041200" }, { now: NOW })[0].field,
      "dateBegin",
    );
    assert.deepEqual(
      activityCheck({ dateBegin: "202612040900", dateEnd: "202612041030" }, { now: NOW })[0].field,
      "dateEnd",
    );
    assert.deepEqual(
      activityCheck({ dateBegin: "202612040900", dateEnd: "202612041005" }, { now: NOW }),
      [],
    );
  });

  test("API : une activité datée de l'année prochaine est refusée", async () => {
    const state = activitiesDb();
    const next = String(new Date().getFullYear() + 1);
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", sessionCookie(ME))
      .send({ ...body, dateBegin: `${next}06011000`, dateEnd: `${next}06011200` });
    assert.equal(res.status, 400);
    assert.equal(res.body.fields[0].field, "dateBegin");
    assert.equal(state.calls.length, 0);
  });
});
