import "./setup.js";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";
import { displayName, parseStatsFilter } from "../controllers/stats.js";

test("displayName n'affiche que l'initiale du nom", () => {
  assert.equal(displayName("Camille", "martin"), "Camille M.");
});

test("products-by-spot", async () => {
  useFakeDb([
    [
      /JOIN Spot/,
      () => [
        { sp_id: 1, sp_name: "La Marsa", pr_name: "Cigarette", pr_category: "detecte", nb: 3 },
      ],
    ],
  ]);
  const res = await request(app).get("/api/v1/stats/products-by-spot");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.records, [
    { spotId: 1, spot: "La Marsa", product: "Cigarette", category: "detecte", count: 3 },
  ]);
});

test("products-by-user ne renvoie pas les emails", async () => {
  useFakeDb([
    [
      /JOIN User/,
      () => [
        {
          us_email: "a@b.fr",
          us_firstname: "Camille",
          us_lastname: "Martin",
          pr_name: "Essence",
          pr_category: "utilise",
          nb: 2,
        },
        {
          us_email: "a@b.fr",
          us_firstname: "Camille",
          us_lastname: "Martin",
          pr_name: "Cigarette",
          pr_category: "detecte",
          nb: 1,
        },
        {
          us_email: "c@d.fr",
          us_firstname: "Camille",
          us_lastname: "Morel",
          pr_name: "Essence",
          pr_category: "utilise",
          nb: 4,
        },
      ],
    ],
  ]);
  const res = await request(app).get("/api/v1/stats/products-by-user");
  assert.equal(res.status, 200);
  assert.ok(!JSON.stringify(res.body).includes("@"));
  assert.deepEqual(
    res.body.records.map((r) => [r.userId, r.user]),
    [
      [1, "Camille M."],
      [1, "Camille M."],
      [2, "Camille M."],
    ],
  );
});

test("sessions-by-month formate les mois", async () => {
  useFakeDb([[/FROM Activity/, () => [{ month: "202003", nb: 3 }]]]);
  const res = await request(app).get("/api/v1/stats/sessions-by-month");
  assert.deepEqual(res.body.records, [{ month: "2020-03", count: 3 }]);
});

test("stats/activities (obsolète) ne renvoie que « Prénom N. »", async () => {
  useFakeDb([
    [
      /SELECT us_firstname, us_lastname FROM User/,
      () => [{ us_firstname: "Camille", us_lastname: "Martin" }],
    ],
    [/SELECT pr_name FROM Product/, () => [{ pr_name: "Essence" }]],
    [
      /GROUP BY/,
      () => [{ us_firstname: "Camille", us_lastname: "Martin", pr_name: "Essence", nbProduit: 2 }],
    ],
  ]);
  const res = await request(app).get("/api/v1/stats/activities");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.records, [
    { Utilisateur: "Camille M.", Produit: "Essence", Quantite: 2 },
  ]);
  assert.ok(!JSON.stringify(res.body).includes("Martin"));
});

describe("filtres des statistiques", () => {
  test("parseStatsFilter : plage et période en clause paramétrée", () => {
    assert.deepEqual(parseStatsFilter({ spotId: "3", from: "2023-06-01", to: "2023-06-30" }), {
      sql: " AND a.sp_id = ? AND a.ac_startDate >= ? AND a.ac_startDate <= ?",
      values: [3, "202306010000", "202306302359"],
    });
    assert.deepEqual(parseStatsFilter({}), { sql: "", values: [] });
  });

  test("filtres invalides : 400 sans requête SQL", async () => {
    const state = useFakeDb();
    for (const qs of [
      "spotId=abc",
      "spotId=0",
      "from=2023-02-30",
      "from=01/06/2023",
      "from=2023-06-30&to=2023-06-01",
      "spotId=1%20OR%201%3D1",
    ]) {
      const res = await request(app).get(`/api/v1/stats/sessions-by-month?${qs}`);
      assert.equal(res.status, 400, qs);
      assert.equal(res.body.code, "INVALID_FIELD", qs);
    }
    assert.equal(state.calls.length, 0);
  });

  test("le filtre est transmis à chaque route", async () => {
    const state = useFakeDb([[/./, () => []]]);
    for (const route of [
      "sessions-by-month",
      "products-by-spot",
      "products-by-user",
      "attendance-by-spot",
      "pollution-comments",
    ]) {
      const res = await request(app).get(`/api/v1/stats/${route}?spotId=4&from=2024-01-01`);
      assert.equal(res.status, 200, route);
      const call = state.calls.at(-1);
      assert.match(call.sql, /a\.sp_id = \? AND a\.ac_startDate >= \?/, route);
      assert.deepEqual(call.values, [4, "202401010000"], route);
    }
  });
});

test("attendance-by-spot : sommes converties en nombres", async () => {
  useFakeDb([
    [
      /SUM\(COALESCE/,
      () => [
        {
          sp_id: 3,
          sp_name: "La Marsa",
          sessions: 2,
          bathers: "12",
          fishing: "1",
          pleasure: "0",
          sail: "3",
        },
      ],
    ],
  ]);
  const res = await request(app).get("/api/v1/stats/attendance-by-spot");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.records, [
    {
      spotId: 3,
      spot: "La Marsa",
      sessions: 2,
      bathers: 12,
      fishingBoats: 1,
      pleasureBoats: 0,
      sailBoats: 3,
    },
  ]);
});

test("pollution-comments : seulement les commentaires publiés, sans auteur", async () => {
  const state = useFakeDb([
    [
      /FROM DetectedProduct dp/,
      () => [
        {
          sp_id: 3,
          sp_name: "La Marsa",
          ac_startDate: "202306011000",
          dp_comment: "<script>alert(1)</script> filet",
        },
      ],
    ],
  ]);
  const res = await request(app).get("/api/v1/stats/pollution-comments");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /application\/json/);
  assert.deepEqual(res.body.comments, [
    {
      spotId: 3,
      spot: "La Marsa",
      date: "2023-06-01",
      comment: "<script>alert(1)</script> filet",
    },
  ]);
  const sql = state.calls[0].sql;
  assert.match(sql, /dp_comment_status = 'publie'/);
  assert.match(sql, /LIMIT 50/);
  assert.doesNotMatch(sql, /us_email|us_firstname/);
});
