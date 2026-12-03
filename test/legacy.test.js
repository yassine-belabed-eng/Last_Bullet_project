import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { LEGACY_ROUTES } from "../routes/legacy.router.js";

test("les anciens chemins redirigent vers /api/v1 (méthode conservée)", async () => {
  for (const { method, from, to, status } of LEGACY_ROUTES) {
    const res = await request(app)
      [method](from)
      .send(method === "post" ? { a: 1 } : undefined);
    assert.equal(res.status, status, from);
    assert.equal(res.headers.location, to, from);
    assert.equal(res.headers.deprecation, "true");
  }
});

test("308 suivi par un client : le POST arrive sur la nouvelle route", async () => {
  const res = await request(app).post("/user/login").redirects(1).send({});
  assert.equal(res.status, 400, "validation de /api/v1/auth/login atteinte");
  assert.equal(res.body.code, "INVALID_FIELD");
});
