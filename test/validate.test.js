import { test } from "node:test";
import assert from "node:assert/strict";
import {
  string,
  email,
  integer,
  date12,
  arrayOf,
  password,
} from "../middleware/validate.js";

test("string : requis, type, longueur, trim", () => {
  const rule = string({ max: 5 });
  assert.ok(rule(undefined).error);
  assert.ok(rule("   ").error);
  assert.ok(rule(12).error);
  assert.ok(rule("trop long").error);
  assert.deepEqual(rule("  abc "), { value: "abc" });
});

test("email", () => {
  assert.ok(email()("' OR '1'='1").error);
  assert.ok(email()("a@b").error);
  assert.deepEqual(email()(" a@b.fr "), { value: "a@b.fr" });
});

test("integer accepte nombres et chaînes de chiffres", () => {
  const rule = integer({ min: 1, max: 120 });
  assert.deepEqual(rule("25"), { value: 25 });
  assert.deepEqual(rule(25), { value: 25 });
  assert.ok(rule("25.5").error);
  assert.ok(rule("1; DROP").error);
  assert.ok(rule(0).error);
  assert.ok(rule(2.5).error);
});

test("date12 vérifie le format et la date réelle", () => {
  assert.deepEqual(date12()("202302281030"), { value: "202302281030" });
  assert.ok(date12()("202302301030").error, "30 février");
  assert.ok(date12()("2023-02-28").error);
});

test("password ne modifie pas la valeur et limite à 72 octets", () => {
  assert.deepEqual(password()(" a b "), { value: " a b " });
  assert.ok(password()("é".repeat(37)).error);
});

test("arrayOf valide chaque élément et retire les doublons", () => {
  const rule = arrayOf(string({ max: 10 }));
  assert.deepEqual(rule(undefined), { value: [] });
  assert.deepEqual(rule(["a", " a", "b"]), { value: ["a", "b"] });
  assert.ok(rule("a").error);
  assert.ok(rule([1]).error);
});
