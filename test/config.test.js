import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import express from "express";
import request from "supertest";

import { checkConfig } from "../config.js";
import { authRateLimit } from "../middleware/rateLimit.js";

test("checkConfig signale une clé absente ou trop courte", () => {
  assert.equal(checkConfig({}).length, 1);
  assert.equal(checkConfig({ PRIVATE_TOKEN_KEY: "courte" }).length, 1);
  assert.deepEqual(checkConfig({ PRIVATE_TOKEN_KEY: "x".repeat(32) }), []);
});

test("le serveur refuse de démarrer sans PRIVATE_TOKEN_KEY", () => {
  const result = spawnSync(process.execPath, ["index.js"], {
    // Une variable définie (même vide) n'est pas écrasée par le .env
    env: { ...process.env, PRIVATE_TOKEN_KEY: "", PORT: "0" },
    encoding: "utf8",
    timeout: 10000,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /PRIVATE_TOKEN_KEY/);
});

test("le rate limit renvoie 429 au-delà de la limite", async () => {
  const previous = process.env.AUTH_RATE_LIMIT;
  process.env.AUTH_RATE_LIMIT = "2";
  const app = express();
  app.post("/login", authRateLimit(), (req, res) => res.sendStatus(200));
  process.env.AUTH_RATE_LIMIT = previous;

  assert.equal((await request(app).post("/login")).status, 200);
  assert.equal((await request(app).post("/login")).status, 200);
  const blocked = await request(app).post("/login");
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.code, "TOO_MANY_REQUESTS");
});

test("les en-têtes de sécurité et le CORS restreint sont présents", async () => {
  const { default: app } = await import("../app.js");
  const res = await request(app)
    .get("/api/v1/status")
    .set("Origin", "https://site-malveillant.example");
  assert.equal(res.status, 200);
  assert.ok(res.headers["content-security-policy"]);
  assert.equal(res.headers["x-powered-by"], undefined);
  assert.equal(res.headers["access-control-allow-origin"], undefined);
});
