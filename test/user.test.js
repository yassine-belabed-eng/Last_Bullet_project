import "./setup.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";

import app from "../app.js";
import { useFakeDb, allSql } from "./fakeDb.js";
import { hashPassword, isBcryptHash } from "../utils/password.js";
import { sessionFromResponse } from "./helpers.js";

const validSignup = {
  userFirstName: "Camille",
  userLastName: "Martin",
  userEmail: "camille@example.fr",
  userPassword: "motdepasse123",
  userPasswordConf: "motdepasse123",
  consent: true,
};

/** Base simulée avec une table User en mémoire. */
function userTable(users = {}) {
  return useFakeDb([
    [
      /SELECT COUNT\(\*\) AS found FROM User WHERE us_email = \?/,
      ([email]) => [{ found: email in users ? 1 : 0 }],
    ],
    [
      /INSERT INTO User/,
      ([firstname, lastname, email, password]) => {
        users[email] = { firstname, lastname, password };
        return { affectedRows: 1 };
      },
    ],
    [
      /SELECT us_password, us_firstname, us_lastname, us_role FROM User WHERE us_email = \?/,
      ([email]) =>
        email in users
          ? [
              {
                us_password: users[email].password,
                us_firstname: users[email].firstname,
                us_lastname: users[email].lastname,
                us_role: users[email].role ?? "user",
              },
            ]
          : [],
    ],
  ]);
}

describe("inscription (POST /api/v1/auth/signup)", () => {
  test("crée le compte avec un mot de passe haché et ouvre la session", async () => {
    const users = {};
    userTable(users);

    const res = await request(app).post("/api/v1/auth/signup").send(validSignup);

    assert.equal(res.status, 200);
    assert.ok(sessionFromResponse(res), "cookie de session posé");
    assert.deepEqual(res.body, {
      user: { email: "camille@example.fr", firstName: "Camille", lastName: "Martin", role: "user" },
    });
    const stored = users["camille@example.fr"];
    assert.ok(stored, "l'utilisateur est inséré");
    assert.notEqual(stored.password, validSignup.userPassword);
    assert.ok(isBcryptHash(stored.password), "hachage bcrypt stocké");
  });

  test("refuse un champ manquant (400, aucune requête SQL)", async () => {
    const state = userTable();
    const { userLastName: _omis, ...body } = validSignup;

    const res = await request(app).post("/api/v1/auth/signup").send(body);

    assert.equal(res.status, 400);
    assert.equal(res.body.code, "INVALID_FIELD");
    assert.deepEqual(
      res.body.fields.map((f) => f.field),
      ["userLastName"],
    );
    assert.equal(state.calls.length, 0);
  });

  test("refuse un champ qui n'est pas une chaîne (400 au lieu d'un plantage)", async () => {
    userTable();
    const res = await request(app)
      .post("/api/v1/auth/signup")
      .send({ ...validSignup, userFirstName: { $gt: "" } });
    assert.equal(res.status, 400);
    assert.equal(res.body.fields[0].field, "userFirstName");
  });

  test("refuse un email invalide et un mot de passe court", async () => {
    userTable();
    const res = await request(app)
      .post("/api/v1/auth/signup")
      .send({
        ...validSignup,
        userEmail: "pas-un-email",
        userPassword: "court",
        userPasswordConf: "court",
      });
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.fields.map((f) => f.field).sort(), ["userEmail", "userPassword"]);
  });

  test("refuse l'inscription sans consentement explicite (true)", async () => {
    for (const consent of [undefined, false, "true", 1]) {
      const state = userTable();
      const res = await request(app)
        .post("/api/v1/auth/signup")
        .send({ ...validSignup, consent });
      assert.equal(res.status, 400, String(consent));
      assert.equal(res.body.fields[0].field, "consent");
      assert.equal(state.calls.length, 0);
    }
  });

  test("refuse une confirmation de mot de passe différente", async () => {
    userTable();
    const res = await request(app)
      .post("/api/v1/auth/signup")
      .send({ ...validSignup, userPasswordConf: "autrechose123" });
    assert.equal(res.status, 400);
    assert.equal(res.body.fields[0].field, "userPasswordConf");
  });

  test("refuse un email déjà utilisé", async () => {
    userTable({ "camille@example.fr": { password: "x" } });
    const res = await request(app).post("/api/v1/auth/signup").send(validSignup);
    assert.equal(res.status, 400);
    assert.equal(res.body.code, "EMAIL_ALREADY_USED");
  });

  test("ne renvoie pas le détail d'une erreur SQL", async () => {
    useFakeDb([
      [
        /.*/,
        () => {
          const err = new Error("ER_NO_SUCH_TABLE: Table 'bigeight.User' doesn't exist");
          err.code = "ER_NO_SUCH_TABLE";
          throw err;
        },
      ],
    ]);
    const res = await request(app).post("/api/v1/auth/signup").send(validSignup);
    assert.equal(res.status, 500);
    assert.deepEqual(res.body, { error: "Erreur serveur" });
  });
});

describe("connexion (POST /api/v1/auth/login)", () => {
  test("pose un cookie de session HttpOnly avec un token qui expire", async () => {
    userTable({
      "camille@example.fr": { password: await hashPassword("motdepasse123") },
    });

    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ userEmail: "camille@example.fr", userPassword: "motdepasse123" });

    assert.equal(res.status, 200);
    const session = sessionFromResponse(res);
    assert.match(session.raw, /HttpOnly/i);
    assert.match(session.raw, /SameSite=Strict/i);
    assert.equal(res.body.token, undefined, "plus de token dans le JSON");
    const payload = jwt.verify(session.token, process.env.PRIVATE_TOKEN_KEY);
    assert.equal(payload.userEmail, "camille@example.fr");
    assert.ok(payload.exp, "le token a une expiration");
    assert.ok(payload.exp - payload.iat <= 2 * 3600);
  });

  test("refuse un mauvais mot de passe et un compte inconnu avec la même réponse", async () => {
    userTable({
      "camille@example.fr": { password: await hashPassword("motdepasse123") },
    });

    const wrong = await request(app)
      .post("/api/v1/auth/login")
      .send({ userEmail: "camille@example.fr", userPassword: "mauvais" });
    const unknown = await request(app)
      .post("/api/v1/auth/login")
      .send({ userEmail: "inconnu@example.fr", userPassword: "mauvais" });

    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(wrong.body, { code: "INVALID_CREDENTIALS" });
    assert.deepEqual(unknown.body, wrong.body);
  });

  test("refuse un mot de passe stocké en clair (compte non migré)", async () => {
    userTable({ "camille@example.fr": { password: "1234" } });
    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ userEmail: "camille@example.fr", userPassword: "1234" });
    assert.equal(res.status, 401);
  });

  test("refuse un JSON mal formé sans exposer de stack trace", async () => {
    const res = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"userEmail": ');
    assert.equal(res.status, 400);
    assert.equal(res.body.code, "INVALID_JSON");
    assert.ok(!JSON.stringify(res.body).includes("at "));
  });
});

describe("injection SQL", () => {
  test("' OR '1'='1 comme email est refusé avant toute requête", async () => {
    const state = userTable();
    for (const route of ["/api/v1/auth/login", "/api/v1/auth/signup"]) {
      const res = await request(app)
        .post(route)
        .send({ ...validSignup, userEmail: "' OR '1'='1", userPassword: "' OR '1'='1" });
      assert.equal(res.status, 400, route);
    }
    assert.equal(state.calls.length, 0);
  });

  test("un email valide contenant des guillemets est traité comme du texte", async () => {
    const state = userTable({
      "camille@example.fr": { password: await hashPassword("motdepasse123") },
    });
    const malicious = `x'OR'1'='1'--@example.fr`;

    const res = await request(app)
      .post("/api/v1/auth/login")
      .send({ userEmail: malicious, userPassword: "motdepasse123" });

    assert.equal(res.status, 401, "pas de connexion");
    assert.equal(state.calls.length, 1);
    assert.equal(
      state.calls[0].sql,
      "SELECT us_password, us_firstname, us_lastname, us_role FROM User WHERE us_email = ?",
    );
    assert.deepEqual(state.calls[0].values, [malicious]);
    assert.ok(!allSql(state).includes("OR'1'"), "entrée absente du SQL");
  });

  test("aucune requête de signup ne contient les données utilisateur", async () => {
    const state = userTable();
    const body = {
      ...validSignup,
      userFirstName: `Robert'); DROP TABLE User;--`,
      userEmail: `bobby"--@example.fr`,
    };
    const res = await request(app).post("/api/v1/auth/signup").send(body);
    assert.equal(res.status, 200);
    const sql = allSql(state);
    assert.ok(!sql.includes("DROP TABLE"));
    assert.ok(!sql.includes("bobby"));
  });
});
