import { describe, expect, test } from "vitest";
import { ACHIEVEMENTS_KEY, createMascotStore, PREFERENCES_KEY } from "./mascotStore";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

function setup(initial?: Record<string, string>) {
  let time = 100000;
  const storage = memoryStorage(initial);
  const store = createMascotStore({ storage, now: () => time });
  return { store, storage, advance: (ms: number) => (time += ms) };
}

describe("store de la mascotte", () => {
  test("par défaut : visible, mode discret, Clippy désactivé", () => {
    const { store } = setup();
    expect(store.getSnapshot().preferences).toEqual({
      visible: true,
      muted: false,
      level: "discreet",
      clippyMode: false,
      welcomeSeen: false,
    });
  });

  test("mode discret : ni navigation ni inactivité ; les succès passent", () => {
    const { store } = setup();
    expect(store.publish({ type: "navigation", page: "stats" })).toBe(false);
    expect(store.publish({ type: "inactivity" })).toBe(false);
    expect(store.publish({ type: "activitySaved" })).toBe(true);
    expect(store.getSnapshot().message?.event).toEqual({ type: "activitySaved" });
  });

  test("mode normal : la navigation est autorisée", () => {
    const { store } = setup();
    store.updatePreferences({ level: "normal" });
    expect(store.publish({ type: "navigation", page: "stats" })).toBe(true);
  });

  test("un message moins prioritaire ne remplace pas le message affiché", () => {
    const { store, advance } = setup();
    store.updatePreferences({ level: "talkative" });
    store.publish({ type: "formInvalid", count: 2 });
    advance(10000);
    expect(store.publish({ type: "navigation", page: "beaches" })).toBe(false);
    store.dismiss();
    expect(store.publish({ type: "navigation", page: "beaches" })).toBe(true);
  });

  test("une réplique de clic ne bloque pas le conseil suivant", () => {
    const { store, advance } = setup();
    store.updatePreferences({ level: "normal" });
    store.publish({ type: "reaction", index: 0 });
    advance(500);
    expect(store.publish({ type: "navigation", page: "stats" })).toBe(true);
  });

  test("délai minimal entre deux messages du même type", () => {
    const { store, advance } = setup();
    expect(store.publish({ type: "activitySaved" })).toBe(true);
    store.dismiss();
    expect(store.publish({ type: "activityDeleted" })).toBe(false);
    advance(2000);
    expect(store.publish({ type: "activityDeleted" })).toBe(true);
  });

  test("envoi en cours : seuls validation et succès passent", () => {
    const { store } = setup();
    store.updatePreferences({ level: "talkative" });
    store.setBusy(true);
    expect(store.publish({ type: "navigation", page: "stats" })).toBe(false);
    expect(store.publish({ type: "formInvalid", count: 1 })).toBe(true);
  });

  test("masquée ou silencieuse : aucun message, sauf la réactivation manuelle", () => {
    const { store } = setup();
    store.publish({ type: "activitySaved" });
    store.updatePreferences({ muted: true });
    expect(store.getSnapshot().message).toBeNull();
    expect(store.publish({ type: "profileSaved" })).toBe(false);
    store.reactivate();
    expect(store.getSnapshot().preferences.muted).toBe(false);
    expect(store.getSnapshot().message?.event.type).toBe("reactivated");
  });

  test("préférences enregistrées puis relues ; valeurs invalides ignorées", () => {
    const { store, storage } = setup();
    store.updatePreferences({ level: "talkative", clippyMode: true });
    const again = createMascotStore({ storage });
    expect(again.getSnapshot().preferences.level).toBe("talkative");
    expect(again.getSnapshot().preferences.clippyMode).toBe(true);

    const broken = setup({ [PREFERENCES_KEY]: '{"level":"bavard","visible":"oui"}' });
    expect(broken.store.getSnapshot().preferences.level).toBe("discreet");
    expect(broken.store.getSnapshot().preferences.visible).toBe(true);
  });

  test("chaque succès n'est annoncé qu'une fois ; oublié à la déconnexion", () => {
    const { store, storage, advance } = setup();
    store.announceAchievements(["first_contribution"]);
    expect(store.getSnapshot().message?.event).toEqual({
      type: "achievement",
      key: "first_contribution",
      count: 1,
    });
    store.dismiss();
    advance(5000);
    store.announceAchievements(["first_contribution"]);
    expect(store.getSnapshot().message).toBeNull();
    expect(storage.data.get(ACHIEVEMENTS_KEY)).toBe('["first_contribution"]');
    store.resetAchievements();
    expect(storage.data.has(ACHIEVEMENTS_KEY)).toBe(false);
  });
});
