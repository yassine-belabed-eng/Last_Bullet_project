import "./setup.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../app.js";
import { useFakeDb, productLookup } from "./fakeDb.js";

const KEY = process.env.PRIVATE_TOKEN_KEY;
const tokenFor = (email, opts = { expiresIn: "1h" }, key = KEY) =>
  jwt.sign({ userEmail: email }, key, opts);

const validActivity = {
  dateBegin: "202306011000",
  dateEnd: "202306011200",
  spotName: "Saint-Malo",
  spotAdress: "Plage du Sillon",
  nbBathers: 4,
  nbFishingBoat: "1",
  nbPleasureBoat: 0,
  nbSailBoat: 2,
  products: ["Crème solaire"],
};

/** Base simulée pour l'ajout d'activité ; enregistre les insertions. */
function activityDb() {
  const inserted = { activities: [], used: [], detected: [] };
  const state = useFakeDb([
    [/FROM Spot WHERE sp_slug = \?/, () => [{ sp_id: 3 }]],
    productLookup,
    [
      /INSERT INTO Activity/,
      (values) => {
        inserted.activities.push(values);
        return { insertId: 42 };
      },
    ],
    [
      /INSERT INTO DetectedProduct/,
      (values) => {
        inserted.detected.push(values);
        return { affectedRows: 1 };
      },
    ],
    [
      /INSERT INTO UsedProduct/,
      (values) => {
        inserted.used.push(values);
        return { affectedRows: 1 };
      },
    ],
  ]);
  return { state, inserted };
}

describe("accès protégé (POST /api/v1/activities)", () => {
  test("sans token : 401", async () => {
    const { state } = activityDb();
    const res = await request(app).post("/api/v1/activities").send(validActivity);
    assert.equal(res.status, 401);
    assert.equal(res.body.code, "UNAUTHORIZED_CONNECTION");
    assert.equal(state.calls.length, 0);
  });

  test("en-tête Authorization: Bearer n'est plus accepté : 401", async () => {
    activityDb();
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Authorization", `Bearer ${tokenFor("a@b.fr")}`)
      .send(validActivity);
    assert.equal(res.status, 401);
  });

  test("cookie de session vide : 401", async () => {
    activityDb();
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", "sc_session=")
      .send(validActivity);
    assert.equal(res.status, 401);
  });

  test("token signé avec une autre clé : 401", async () => {
    activityDb();
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", `sc_session=${tokenFor("a@b.fr", {}, "une-autre-cle-pas-la-bonne-000000")}`)
      .send(validActivity);
    assert.equal(res.status, 401);
  });

  test("token expiré : 401", async () => {
    activityDb();
    const expired = jwt.sign(
      { userEmail: "a@b.fr", exp: Math.floor(Date.now() / 1000) - 60 },
      KEY
    );
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", `sc_session=${expired}`)
      .send(validActivity);
    assert.equal(res.status, 401);
  });

  test("token non signé (alg none) : 401", async () => {
    activityDb();
    const unsigned = jwt.sign({ userEmail: "a@b.fr" }, null, { algorithm: "none" });
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", `sc_session=${unsigned}`)
      .send(validActivity);
    assert.equal(res.status, 401);
  });

  test("token valide : l'activité est enregistrée au nom du token, pas du body", async () => {
    const { inserted } = activityDb();
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", `sc_session=${tokenFor("vrai@example.fr")}`)
      .send({ ...validActivity, userEmail: "usurpation@example.fr" });

    assert.equal(res.status, 200);
    assert.equal(inserted.activities.length, 1);
    assert.equal(inserted.activities[0][1], "vrai@example.fr");
    assert.deepEqual(inserted.used, [[42, 1]], "produit existant lié");
  });

  test("activité invalide (fin avant début) : 400", async () => {
    activityDb();
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", `sc_session=${tokenFor("a@b.fr")}`)
      .send({ ...validActivity, dateEnd: "202306010900" });
    assert.equal(res.status, 400);
    assert.equal(res.body.fields[0].field, "dateEnd");
  });

  test("pollutions détectées enregistrées, avec la précision pour « Autre »", async () => {
    const { inserted } = activityDb();
    const res = await request(app)
      .post("/api/v1/activities")
      .set("Cookie", `sc_session=${tokenFor("a@b.fr")}`)
      .send({
        ...validActivity,
        products: ["Crème solaire", "Essence"],
        detectedProducts: ["Cigarette", "Autre"],
        detectedOther: "Filet de pêche",
      });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { ok: "ok", activityId: 42 });
    assert.deepEqual(inserted.used, [[42, 1], [42, 5]]);
    assert.deepEqual(inserted.detected, [
      [42, 6, null],
      [42, 9, "Filet de pêche"],
    ]);
  });

  test("produit inconnu ou de la mauvaise catégorie : 400, rien d'inséré", async () => {
    const { inserted } = activityDb();
    for (const body of [
      { products: ["Produit inventé"] },
      { products: ["Cigarette"] }, // pollution, pas un produit utilisé
      { detectedProducts: ["Crème solaire"] },
    ]) {
      const res = await request(app)
        .post("/api/v1/activities")
        .set("Cookie", `sc_session=${tokenFor("a@b.fr")}`)
        .send({ ...validActivity, ...body });
      assert.equal(res.status, 400, JSON.stringify(body));
      assert.equal(res.body.code, "INVALID_FIELD");
    }
    assert.equal(inserted.activities.length, 0);
  });
});

test("GET /api/v1/products liste les produits avec leur catégorie", async () => {
  useFakeDb([
    [/FROM Product/, () => [{ pr_id: 6, pr_name: "Cigarette", pr_category: "detecte" }]],
  ]);
  const res = await request(app).get("/api/v1/products");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    products: [{ id: 6, name: "Cigarette", category: "detecte" }],
  });
});
