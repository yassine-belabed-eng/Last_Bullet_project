import "./setup.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";
import { csvCell, toCsv } from "../utils/csv.js";

test("csvCell échappe séparateurs, guillemets et formules", () => {
  assert.equal(csvCell("Saint-Malo"), "Saint-Malo");
  assert.equal(csvCell('Plage "du" Sillon; nord'), '"Plage ""du"" Sillon; nord"');
  assert.equal(csvCell('=HYPERLINK("http://x")'), '"\'=HYPERLINK(""http://x"")"');
  assert.equal(csvCell("+33"), "'+33");
  assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csvCell(-3), "-3", "un nombre n'est pas une formule");
  assert.equal(csvCell(null), "");
});

test("toCsv : BOM, séparateur ; et fins de ligne CRLF", () => {
  assert.equal(toCsv(["a", "b"], [[1, "x"]]), "﻿a;b\r\n1;x\r\n");
});

test("export sans token : 401", async () => {
  const state = useFakeDb();
  const res = await request(app).get("/api/v1/activities/export");
  assert.equal(res.status, 401);
  assert.equal(state.calls.length, 0);
});

test("export avec token : CSV des activités sans données personnelles", async () => {
  useFakeDb([
    [
      /FROM Activity a/,
      () => [
        {
          ac_id: 1,
          sp_name: "Saint-Malo",
          sp_address: "=cmd|' /C calc'!A0",
          ac_startDate: "202003081000",
          ac_endDate: "202003081400",
          ac_nbBathers: 7,
          ac_nbFishingBoat: 2,
          ac_nbPleasureBoat: 1,
          ac_nbSailBoat: 5,
          used: "Crème solaire, Essence",
          detected: "Autre (Filet; pêche)",
        },
      ],
    ],
  ]);
  const token = jwt.sign({ userEmail: "a@b.fr" }, process.env.PRIVATE_TOKEN_KEY, {
    expiresIn: "1h",
  });

  const res = await request(app)
    .get("/api/v1/activities/export")
    .set("Cookie", `sc_session=${token}`);

  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /text\/csv/);
  assert.match(res.headers["content-disposition"], /attachment; filename="surfclean-activites-/);
  const lines = res.text
    .replace(/^\uFEFF/, "")
    .trimEnd()
    .split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith("Activité;Spot;Adresse;Début;Fin;"));
  assert.equal(
    lines[1],
    "1;Saint-Malo;'=cmd|' /C calc'!A0;2020-03-08 10:00;2020-03-08 14:00;7;2;1;5;Crème solaire, Essence;\"Autre (Filet; pêche)\"",
  );
  assert.ok(!res.text.includes("@"), "aucun email");
});
