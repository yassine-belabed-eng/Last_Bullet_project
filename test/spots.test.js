import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { slugify } from "../utils/slug.js";
import { migrate } from "../database/migrate.js";
import request from "supertest";
import { sessionCookie } from "./helpers.js";
import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";

test("slugify : même slug pour les variantes d'un même nom", () => {
  const variants = ["La Marsa", "la marsa", "LA  MARSA", " La_Marsa ", "La Marsá"];
  for (const v of variants) {
    assert.equal(slugify(v), "la-marsa", v);
  }
  assert.equal(slugify("Sidi Bou Saïd"), "sidi-bou-said");
  assert.equal(slugify("المرسى"), "المرسى");
  assert.equal(slugify("اَلْمَرْسَى"), slugify("المرسى"));
  assert.equal(slugify("!!!"), "");
});

test("migration : slugs renseignés, doublons signalés sans fusion", async () => {
  const updates = [];
  const fake = {
    async query(sql, values = []) {
      if (sql.includes("information_schema")) return [{ n: 1 }];
      if (sql.startsWith("SELECT pr_id, pr_category"))
        return [{ pr_id: 1, pr_category: "detecte" }];
      if (sql.startsWith("SELECT sp_id, sp_name, sp_slug"))
        return [
          { sp_id: 1, sp_name: "La Marsa", sp_slug: null },
          { sp_id: 2, sp_name: "la marsa", sp_slug: null },
          { sp_id: 3, sp_name: "Hammamet", sp_slug: "hammamet" },
        ];
      if (sql.startsWith("ALTER TABLE User DROP COLUMN us_age")) return {};
      if (sql.startsWith("UPDATE Spot")) {
        updates.push(values);
        return { affectedRows: 1 };
      }
      throw new Error("requête inattendue : " + sql);
    },
  };

  const log = await migrate(fake);

  assert.deepEqual(updates, [["la-marsa", 1]], "seul le spot 1 reçoit le slug");
  assert.ok(log.some((l) => l.includes("spot n°2") && l.includes("doublon")));
  assert.ok(
    log.some((l) => l.includes("us_age")),
    "âge supprimé",
  );
});

const session = () => sessionCookie("a@b.fr");

const activity = {
  dateBegin: "202306011000",
  dateEnd: "202306011200",
  spotAdress: "Plage de La Marsa, Tunis",
  nbBathers: 1,
  nbFishingBoat: 0,
  nbPleasureBoat: 0,
  nbSailBoat: 0,
};

function spotDb(existing) {
  const spotsInserted = [];
  const state = useFakeDb([
    [
      /SELECT sp_id FROM Spot WHERE sp_slug = \?/,
      ([slug]) => (existing[slug] ? [{ sp_id: existing[slug] }] : []),
    ],
    [
      /INSERT INTO Spot/,
      (values) => {
        spotsInserted.push(values);
        return { insertId: 99 };
      },
    ],
    [/INSERT INTO Activity/, () => ({ insertId: 1 })],
  ]);
  return { state, spotsInserted };
}

test("ajout d'activité : « la marsa » réutilise le spot « La Marsa »", async () => {
  const { spotsInserted, state } = spotDb({ "la-marsa": 7 });
  const res = await request(app)
    .post("/api/v1/activities")
    .set("Cookie", session())
    .send({ ...activity, spotName: "la marsa" });
  assert.equal(res.status, 200);
  assert.equal(spotsInserted.length, 0);
  const insertActivity = state.calls.find((c) => c.sql.includes("INSERT INTO Activity"));
  assert.equal(insertActivity.values[0], 7);
});

test("ajout d'activité : un nouveau spot est créé avec son slug", async () => {
  const { spotsInserted } = spotDb({});
  const res = await request(app)
    .post("/api/v1/activities")
    .set("Cookie", session())
    .send({ ...activity, spotName: "Sidi Bou Saïd" });
  assert.equal(res.status, 200);
  assert.deepEqual(spotsInserted, [["Sidi Bou Saïd", "Plage de La Marsa, Tunis", "sidi-bou-said"]]);
});

test("ajout d'activité : un nom de spot sans lettre ni chiffre est refusé", async () => {
  spotDb({});
  const res = await request(app)
    .post("/api/v1/activities")
    .set("Cookie", session())
    .send({ ...activity, spotName: "---" });
  assert.equal(res.status, 400);
  assert.equal(res.body.fields[0].field, "spotName");
});

test("GET /api/v1/spots liste les spots", async () => {
  useFakeDb([
    [
      /FROM Spot/,
      () => [
        {
          sp_id: 1,
          sp_name: "La Marsa",
          sp_address: "Plage de La Marsa, Tunis",
          sp_slug: "la-marsa",
        },
      ],
    ],
  ]);
  const res = await request(app).get("/api/v1/spots");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, {
    spots: [{
      id: 1,
      name: "La Marsa",
      address: "Plage de La Marsa, Tunis",
      slug: "la-marsa",
      sessions: 0,
      lastActivity: null,
    }],
  });
});
