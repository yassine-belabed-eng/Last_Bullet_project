import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";
import { displayName } from "../controllers/stats.js";

test("displayName n'affiche que l'initiale du nom", () => {
  assert.equal(displayName("Camille", "martin"), "Camille M.");
});

test("products-by-spot", async () => {
  useFakeDb([
    [
      /JOIN Spot/,
      () => [
        { sp_id: 1, sp_name: "Saint-Malo", pr_name: "Cigarette", pr_category: "detecte", nb: 3 },
      ],
    ],
  ]);
  const res = await request(app).get("/api/v1/stats/products-by-spot");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.records, [
    { spotId: 1, spot: "Saint-Malo", product: "Cigarette", category: "detecte", count: 3 },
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
