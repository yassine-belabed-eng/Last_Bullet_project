import "./setup.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";
import { sessionCookie, sessionFromResponse } from "./helpers.js";

describe("session (GET /api/v1/auth/me, POST /api/v1/auth/logout)", () => {
  test("me : utilisateur de la session", async () => {
    useFakeDb([
      [/FROM User WHERE us_email = \?/, () => [{ us_firstname: "Camille", us_lastname: "Martin" }]],
    ]);
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", sessionCookie("camille@example.fr"));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      user: { email: "camille@example.fr", firstName: "Camille", lastName: "Martin" },
    });
  });

  test("me sans session : 401", async () => {
    useFakeDb();
    const res = await request(app).get("/api/v1/auth/me");
    assert.equal(res.status, 401);
  });

  test("me avec un compte supprimé : 401 et cookie effacé", async () => {
    useFakeDb([[/FROM User/, () => []]]);
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", sessionCookie("supprime@example.fr"));
    assert.equal(res.status, 401);
    assert.match(sessionFromResponse(res).raw, /Expires=Thu, 01 Jan 1970/);
  });

  test("logout efface le cookie", async () => {
    const res = await request(app).post("/api/v1/auth/logout");
    assert.equal(res.status, 204);
    assert.match(sessionFromResponse(res).raw, /Expires=Thu, 01 Jan 1970/);
  });
});

describe("vérification de l'origine (CSRF)", () => {
  test("POST depuis un site tiers : 403", async () => {
    const state = useFakeDb();
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", "https://site-malveillant.example")
      .send({ userEmail: "a@b.fr", userPassword: "x" });
    assert.equal(res.status, 403);
    assert.equal(res.body.code, "FORBIDDEN_ORIGIN");
    assert.equal(state.calls.length, 0);
  });

  test("POST depuis le serveur Vite de développement : autorisé", async () => {
    useFakeDb([[/FROM User/, () => []]]);
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ userEmail: "a@b.fr", userPassword: "x" });
    assert.equal(res.status, 401, "atteint le contrôleur");
  });

  test("GET depuis un site tiers : non bloqué (lecture seule)", async () => {
    const res = await request(app)
      .get("/api/v1/status")
      .set("Origin", "https://site-malveillant.example");
    assert.equal(res.status, 200);
  });
});
