import "./setup.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../app.js";
import { checkConfig } from "../config.js";
import { useFakeDb } from "./fakeDb.js";
import { sessionCookie } from "./helpers.js";

const URL = "/api/v1/integrations/bug-matrice/token";
const SSO_KEY = process.env.BDM_SSO_SECRET;

/** CSP de SurfClean avant l'intégration : elle ne doit pas changer. */
const ORIGINAL_CSP =
  "default-src 'self';script-src 'self';script-src-attr 'none';style-src 'self';" +
  "img-src 'self' data:;font-src 'self' data:;connect-src 'self';frame-src 'none';" +
  "frame-ancestors 'none';object-src 'none';base-uri 'self';form-action 'self'";

function userDb(row) {
  return useFakeDb([
    [/SELECT us_firstname, us_role FROM User WHERE us_email = \?/, () => (row ? [row] : [])],
  ]);
}

describe("jeton d'intégration Bug dans la Matrice", () => {
  afterEach(() => {
    process.env.BDM_SSO_SECRET = SSO_KEY;
  });

  test("sans session : 401", async () => {
    useFakeDb();
    const res = await request(app).post(URL);
    assert.equal(res.status, 401);
  });

  test("session forgée avec une autre clé : 401", async () => {
    useFakeDb();
    const res = await request(app)
      .post(URL)
      .set("Cookie", sessionCookie("a@b.fr", { expiresIn: "1h" }, SSO_KEY));
    assert.equal(res.status, 401);
  });

  test("POST depuis un site tiers : 403", async () => {
    const state = userDb({ us_firstname: "Camille", us_role: "user" });
    const res = await request(app)
      .post(URL)
      .set("Origin", "https://site-malveillant.example")
      .set("Cookie", sessionCookie("camille@example.fr"));
    assert.equal(res.status, 403);
    assert.equal(state.calls.length, 0);
  });

  test("GET refusé (POST uniquement)", async () => {
    userDb({ us_firstname: "Camille", us_role: "user" });
    const res = await request(app).get(URL).set("Cookie", sessionCookie("camille@example.fr"));
    assert.equal(res.status, 404);
  });

  test("intégration non configurée : 503", async () => {
    userDb({ us_firstname: "Camille", us_role: "user" });
    delete process.env.BDM_SSO_SECRET;
    const res = await request(app).post(URL).set("Cookie", sessionCookie("camille@example.fr"));
    assert.equal(res.status, 503);
    assert.equal(res.body.code, "INTEGRATION_DISABLED");
  });

  test("jeton signé, court, à usage unique, pour le bon destinataire", async () => {
    userDb({ us_firstname: "Camille", us_role: "user" });
    const cookie = sessionCookie("camille@example.fr");
    const scExp = jwt.decode(cookie.split("=")[1]).exp;
    const res = await request(app)
      .post(URL)
      .set("Origin", "http://localhost:5173")
      .set("Cookie", cookie);
    assert.equal(res.status, 200);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(res.body.expiresIn, 60);
    const { token } = res.body;

    const claims = jwt.verify(token, SSO_KEY, {
      algorithms: ["HS256"],
      issuer: "surfclean-tunisia",
      audience: "bug-dans-la-matrice",
    });
    assert.equal(claims.sub, "camille@example.fr");
    assert.equal(claims.name, "Camille");
    assert.equal(claims.role, "user");
    assert.equal(claims.sc_exp, scExp);
    assert.equal(claims.exp - claims.iat, 60);
    assert.match(claims.jti, /^[0-9a-f-]{36}$/);
    assert.equal(claims.userEmail, undefined, "pas le format des sessions SurfClean");

    // Jamais signé avec la clé des sessions SurfClean
    assert.throws(() => jwt.verify(token, process.env.PRIVATE_TOKEN_KEY));
    // Un nouveau jeton a un nouvel identifiant
    const res2 = await request(app).post(URL).set("Cookie", cookie);
    assert.notEqual(jwt.decode(res2.body.token).jti, claims.jti);
  });

  test("le jeton n'est pas accepté comme session SurfClean", async () => {
    userDb({ us_firstname: "Camille", us_role: "user" });
    const res = await request(app).post(URL).set("Cookie", sessionCookie("camille@example.fr"));
    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", `sc_session=${res.body.token}`);
    assert.equal(me.status, 401);
  });

  test("rôle administrateur relu en base", async () => {
    userDb({ us_firstname: "Admin", us_role: "admin" });
    const res = await request(app).post(URL).set("Cookie", sessionCookie("admin@example.fr"));
    assert.equal(jwt.decode(res.body.token).role, "admin");
  });

  test("compte supprimé : 401 et cookies effacés", async () => {
    userDb(null);
    const res = await request(app).post(URL).set("Cookie", sessionCookie("supprime@example.fr"));
    assert.equal(res.status, 401);
    const cookies = res.headers["set-cookie"].join("\n");
    assert.match(cookies, /sc_session=;/);
    assert.match(cookies, /bdm_session=;/);
  });

  test("erreur SQL : 500 sans détail", async () => {
    useFakeDb([
      [
        /FROM User/,
        () => {
          throw new Error("ER_SECRET_DETAIL");
        },
      ],
    ]);
    const res = await request(app).post(URL).set("Cookie", sessionCookie("a@b.fr"));
    assert.equal(res.status, 500);
    assert.ok(!JSON.stringify(res.body).includes("ER_SECRET_DETAIL"));
  });
});

describe("déconnexion SurfClean et session du jeu", () => {
  test("logout efface aussi le cookie du jeu (chemin /bug-matrice)", async () => {
    const res = await request(app).post("/api/v1/auth/logout");
    assert.equal(res.status, 204);
    const bdm = res.headers["set-cookie"].find((c) => c.startsWith("bdm_session="));
    assert.ok(bdm, "cookie du jeu supprimé");
    assert.match(bdm, /Path=\/bug-matrice/);
    assert.match(bdm, /Expires=Thu, 01 Jan 1970/);
    assert.match(bdm, /HttpOnly/);
    assert.match(bdm, /SameSite=Strict/);
  });
});

describe("configuration de l'intégration", () => {
  const base = { PRIVATE_TOKEN_KEY: "k".repeat(32) };
  test("facultative", () => {
    assert.deepEqual(checkConfig(base), []);
  });
  test("clé trop courte refusée", () => {
    assert.equal(checkConfig({ ...base, BDM_SSO_SECRET: "court" }).length, 1);
  });
  test("clé identique à PRIVATE_TOKEN_KEY refusée", () => {
    assert.equal(checkConfig({ ...base, BDM_SSO_SECRET: "k".repeat(32) }).length, 1);
  });
  test("clé dédiée acceptée", () => {
    assert.deepEqual(checkConfig({ ...base, BDM_SSO_SECRET: "s".repeat(48) }), []);
  });
});

test("CSP de SurfClean inchangée", async () => {
  for (const path of ["/api/v1/status", URL]) {
    const res = await request(app).post(path).set("Cookie", "x=y");
    assert.equal(res.headers["content-security-policy"], ORIGINAL_CSP);
  }
});
