import "./setup.js";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import express from "express";
import request from "supertest";

import { checkConfig, legalInfo, missingLegalInfo, trustProxy } from "../config.js";
import { createApp } from "../app.js";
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

describe("trustProxy", () => {
  test("désactivé par défaut", () => {
    assert.equal(trustProxy({}), false);
    assert.equal(trustProxy({ TRUST_PROXY: "false" }), false);
  });
  test("nombre de proxys ou liste d'adresses", () => {
    assert.equal(trustProxy({ TRUST_PROXY: "1" }), 1);
    assert.deepEqual(trustProxy({ TRUST_PROXY: "loopback, 10.0.0.0/8" }), [
      "loopback",
      "10.0.0.0/8",
    ]);
  });
  test("« true » refusé, y compris au démarrage", () => {
    assert.throws(() => trustProxy({ TRUST_PROXY: "true" }));
    assert.ok(
      checkConfig({ PRIVATE_TOKEN_KEY: "x".repeat(40), TRUST_PROXY: "true" }).some((p) =>
        p.includes("TRUST_PROXY"),
      ),
    );
  });
  test("createApp applique TRUST_PROXY au réglage « trust proxy »", async () => {
    process.env.TRUST_PROXY = "1";
    try {
      const app = createApp({ serveClient: false });
      assert.equal(app.get("trust proxy"), 1);
    } finally {
      delete process.env.TRUST_PROXY;
    }
    assert.equal(createApp({ serveClient: false }).get("trust proxy"), false);
  });
});

describe("informations légales", () => {
  test("valeurs absentes : null, jamais de valeur inventée", () => {
    assert.deepEqual(legalInfo({ LEGAL_PUBLISHER_NAME: "  Asso X  " }), {
      publisherName: "Asso X",
      director: null,
      contactEmail: null,
      hostName: null,
      hostAddress: null,
      hostPhone: null,
    });
    assert.equal(missingLegalInfo({ LEGAL_PUBLISHER_NAME: "Asso X" }).length, 5);
  });
  test("GET /api/v1/site-info", async () => {
    process.env.LEGAL_CONTACT_EMAIL = "contact@example.org";
    try {
      const res = await request(createApp({ serveClient: false })).get("/api/v1/site-info");
      assert.equal(res.status, 200);
      assert.equal(res.body.legal.contactEmail, "contact@example.org");
      assert.equal(res.body.legal.hostName, null);
    } finally {
      delete process.env.LEGAL_CONTACT_EMAIL;
    }
  });
});
