import { describe, expect, test } from "vitest";
import { ar } from "../../i18n/ar";
import { fr } from "../../i18n/fr";
import { describeMascotEvent } from "./mascotMessages";
import type { MascotEvent } from "./mascotStore";

const EVENTS: MascotEvent[] = [
  { type: "welcome" },
  { type: "reactivated" },
  { type: "reaction", index: 0 },
  { type: "reaction", index: 4 },
  { type: "dance" },
  { type: "loginSuccess", firstName: "Amira" },
  { type: "signupSuccess", firstName: "Amira" },
  { type: "formInvalid", count: 1 },
  { type: "formInvalid", count: 3 },
  { type: "saveFailed" },
  { type: "activitySaved" },
  { type: "activityUpdated" },
  { type: "activityDeleted" },
  { type: "profileSaved" },
  { type: "passwordChanged" },
  { type: "achievement", key: "first_contribution", count: 1 },
  { type: "achievement", key: "beach_explorer", count: 3 },
  { type: "navigation", page: "stats" },
  { type: "inactivity" },
  { type: "clippy" },
];

describe("textes de la mascotte", () => {
  test.each([
    ["fr", fr],
    ["ar", ar],
  ])("%s : chaque événement a un texte, et les liens sont internes", (_, t) => {
    for (const event of EVENTS) {
      const { text, action } = describeMascotEvent(event, t);
      expect(text.trim()).not.toBe("");
      if (action) expect(action.to).toMatch(/^\/[a-z-]*$/);
    }
  });

  test("le jalon reprend le titre réel du tableau de bord", () => {
    expect(
      describeMascotEvent({ type: "achievement", key: "beach_explorer", count: 2 }, fr).text,
    ).toBe("Jalon obtenu : « Explorateur du littoral », et 1 autre. Bravo !");
  });

  test("aucune référence au contenu d'origine (campus, CESI, Chaplin)", () => {
    const all = JSON.stringify([fr.mascot, ar.mascot]);
    expect(all).not.toMatch(/campus|CESI|Arras|Chaplin/i);
  });
});
