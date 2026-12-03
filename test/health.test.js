import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";

test("health : 200 quand la base répond", async () => {
  useFakeDb([[/SELECT 1/, () => [{ 1: 1 }]]]);
  const res = await request(app).get("/api/v1/health");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { status: "ok", database: "ok" });
});

test("health : 503 quand la base est injoignable, sans détail technique", async () => {
  useFakeDb([
    [
      /SELECT 1/,
      () => {
        const err = new Error("connect ECONNREFUSED 127.0.0.1:3306");
        err.code = "ECONNREFUSED";
        throw err;
      },
    ],
  ]);
  const res = await request(app).get("/api/v1/health");
  assert.equal(res.status, 503);
  assert.deepEqual(res.body, { status: "degraded", database: "error" });
});
