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
      [/FROM User WHERE us_email = \?/, () => [{ us_firstname: "Camille", us_lastname: "Martin", us_role: "user" }]],
    ]);
    const res = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", sessionCookie("camille@example.fr"));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, {
      user: { email: "camille@example.fr", firstName: "Camille", lastName: "Martin", role: "user" },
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

describe("suppression de compte (DELETE /api/v1/auth/me)", () => {
  async function deletionDb(storedPassword) {
    const { hashPassword } = await import("../utils/password.js");
    const hash = await hashPassword(storedPassword);
    return useFakeDb([
      [/SELECT us_password FROM User/, () => [{ us_password: hash }]],
      [/^DELETE FROM/, () => ({ affectedRows: 1 })],
    ]);
  }

  test("sans session : 401", async () => {
    const res = await request(app).delete("/api/v1/auth/me").send({ password: "x" });
    assert.equal(res.status, 401);
  });

  test("mauvais mot de passe : 401, rien n'est supprimé", async () => {
    const state = await deletionDb("motdepasse123");
    const res = await request(app)
      .delete("/api/v1/auth/me")
      .set("Cookie", sessionCookie("camille@example.fr"))
      .send({ password: "faux" });
    assert.equal(res.status, 401);
    assert.ok(!state.calls.some((c) => c.sql.startsWith("DELETE")));
  });

  test("bon mot de passe : activités puis compte supprimés, cookie effacé", async () => {
    const state = await deletionDb("motdepasse123");
    const res = await request(app)
      .delete("/api/v1/auth/me")
      .set("Cookie", sessionCookie("camille@example.fr"))
      .send({ password: "motdepasse123" });
    assert.equal(res.status, 204);
    const deletes = state.calls.filter((c) => c.sql.startsWith("DELETE"));
    assert.deepEqual(
      deletes.map((c) => c.sql.match(/^DELETE FROM (\w+)/)[1]),
      ["DetectedProduct", "UsedProduct", "Activity", "User"],
    );
    assert.ok(deletes.every((c) => c.values[0] === "camille@example.fr"));
    assert.match(sessionFromResponse(res).raw, /Expires=Thu, 01 Jan 1970/);
  });
});
