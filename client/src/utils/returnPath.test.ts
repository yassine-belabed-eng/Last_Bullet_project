import { describe, expect, test } from "vitest";
import { isExternalAppPath, safeReturnPath } from "./returnPath";

describe("safeReturnPath", () => {
  test("chemins internes acceptés", () => {
    expect(safeReturnPath("/statistiques")).toBe("/statistiques");
    expect(safeReturnPath("/bug-matrice/")).toBe("/bug-matrice/");
    expect(safeReturnPath("/bug-matrice/game.html?x=1")).toBe("/bug-matrice/game.html?x=1");
  });

  test("redirections ouvertes refusées", () => {
    for (const bad of [
      null,
      "",
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "bug-matrice/",
      "/\tevil",
    ]) {
      expect(safeReturnPath(bad)).toBe("/activite");
    }
  });
});

describe("isExternalAppPath", () => {
  test("uniquement le jeu", () => {
    expect(isExternalAppPath("/bug-matrice")).toBe(true);
    expect(isExternalAppPath("/bug-matrice/")).toBe(true);
    expect(isExternalAppPath("/bug-matrice/admin.html")).toBe(true);
    expect(isExternalAppPath("/bug-matrice?x=1")).toBe(true);
    expect(isExternalAppPath("/bug-matrice-faux/")).toBe(false);
    expect(isExternalAppPath("/activite")).toBe(false);
  });
});
