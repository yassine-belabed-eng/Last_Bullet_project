import "./setup.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import app, { createApp } from "../app.js";

describe("API : erreurs en JSON", () => {
  test("route d'API inconnue : 404 JSON", async () => {
    const res = await request(app).get("/api/v1/inexistante");
    assert.equal(res.status, 404);
    assert.match(res.headers["content-type"], /json/);
    assert.equal(res.body.code, "NOT_FOUND");
  });

  test("hors production, aucune page HTML n'est servie", async () => {
    const res = await request(app).get("/connexion");
    assert.equal(res.status, 404);
    assert.match(res.headers["content-type"], /json/);
  });
});

describe("production : build React et fallback SPA", () => {
  let dist;
  let prodApp;

  before(() => {
    dist = mkdtempSync(path.join(tmpdir(), "surfclean-dist-"));
    mkdirSync(path.join(dist, "assets"));
    writeFileSync(path.join(dist, "index.html"), "<!doctype html><title>SurfClean</title>");
    writeFileSync(path.join(dist, "assets", "app-abc123.js"), "console.log(1)");
    prodApp = createApp({ serveClient: true, clientDist: dist });
  });

  after(() => rmSync(dist, { recursive: true, force: true }));

  test("/ et les routes React renvoient index.html", async () => {
    for (const url of ["/", "/activite", "/statistiques", "/page-inconnue"]) {
      const res = await request(prodApp).get(url);
      assert.equal(res.status, 200, url);
      assert.match(res.text, /<title>SurfClean<\/title>/, url);
    }
  });

  test("les assets sont servis avec un cache long", async () => {
    const res = await request(prodApp).get("/assets/app-abc123.js");
    assert.equal(res.status, 200);
    assert.match(res.headers["cache-control"], /immutable/);
  });

  test("les routes /api restent prioritaires et en JSON", async () => {
    const res = await request(prodApp).get("/api/v1/inexistante");
    assert.equal(res.status, 404);
    assert.equal(res.body.code, "NOT_FOUND");
    const status = await request(prodApp).get("/api/v1/status");
    assert.equal(status.body.status, "online");
  });
});

test("CSP stricte : ni 'unsafe-inline' ni 'unsafe-eval', aucun domaine externe", async () => {
  const res = await request(app).get("/api/v1/status");
  const csp = res.headers["content-security-policy"];
  assert.ok(csp, "en-tête présent");
  assert.ok(!csp.includes("unsafe-inline"));
  assert.ok(!csp.includes("unsafe-eval"));
  assert.ok(!/https?:\/\//.test(csp), "aucune origine externe");
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
});
