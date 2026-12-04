// État de la mascotte : préférences (enregistrées dans le navigateur) et
// message affiché. Un seul store par application, lu avec
// useSyncExternalStore : une seule file de messages, quel que soit le nombre
// de composants qui publient.

export type MascotLevel = "discreet" | "normal" | "talkative";

export interface MascotPreferences {
  visible: boolean;
  muted: boolean;
  level: MascotLevel;
  /** Rappels plus insistants, uniquement sur demande. */
  clippyMode: boolean;
  welcomeSeen: boolean;
}

/** Pages pour lesquelles la mascotte a un conseil. */
export type MascotPage = "activity" | "stats" | "beaches" | "myActivities" | "dashboard";

/**
 * Événement réel de l'application. Le texte est traduit à l'affichage
 * (il suit donc la langue choisie).
 */
export type MascotEvent =
  | { type: "welcome" }
  | { type: "reactivated" }
  | { type: "reaction"; index: number }
  | { type: "dance" }
  | { type: "loginSuccess"; firstName: string }
  | { type: "signupSuccess"; firstName: string }
  | { type: "formInvalid"; count: number }
  | { type: "saveFailed" }
  | { type: "activitySaved" }
  | { type: "activityUpdated" }
  | { type: "activityDeleted" }
  | { type: "profileSaved" }
  | { type: "passwordChanged" }
  | { type: "achievement"; key: string; count: number }
  | { type: "navigation"; page: MascotPage }
  | { type: "inactivity" }
  | { type: "clippy" };

export type MascotKind =
  "manual" | "validation" | "success" | "welcome" | "navigation" | "clippy" | "inactivity";

const KIND: Record<MascotEvent["type"], MascotKind> = {
  welcome: "welcome",
  reactivated: "manual",
  reaction: "manual",
  dance: "manual",
  loginSuccess: "success",
  signupSuccess: "success",
  formInvalid: "validation",
  saveFailed: "validation",
  activitySaved: "success",
  activityUpdated: "success",
  activityDeleted: "success",
  profileSaved: "success",
  passwordChanged: "success",
  achievement: "success",
  navigation: "navigation",
  inactivity: "inactivity",
  clippy: "clippy",
};

const PRIORITY: Record<MascotKind, number> = {
  manual: 5,
  validation: 4,
  success: 3,
  welcome: 3,
  clippy: 2,
  navigation: 2,
  inactivity: 1,
};

/** Messages liés à la page affichée (retirés quand on en change). */
const CONTEXTUAL = new Set<MascotKind>(["navigation", "inactivity", "clippy"]);

/** Délai minimal (ms) entre deux messages d'un même type. */
const COOLDOWN: Record<MascotKind, number> = {
  manual: 300,
  validation: 1800,
  success: 1800,
  welcome: 6000,
  clippy: 6000,
  // Un conseil de page n'est publié qu'une fois par changement de page
  // (action de l'utilisateur) : pas de délai, sinon une navigation rapide
  // perdait le conseil de la page suivante.
  navigation: 0,
  inactivity: 6000,
};

/** Répliques déclenchées par un clic sur la mascotte (affichées brièvement). */
export function isEphemeral(event: MascotEvent): boolean {
  return event.type === "reaction" || event.type === "dance";
}

export interface MascotMessage {
  id: number;
  kind: MascotKind;
  event: MascotEvent;
}

export interface MascotSnapshot {
  preferences: MascotPreferences;
  message: MascotMessage | null;
}

export const PREFERENCES_KEY = "surfclean-mascot-preferences-v1";
export const ACHIEVEMENTS_KEY = "surfclean-mascot-achievements-v1";

export const DEFAULT_PREFERENCES: MascotPreferences = {
  visible: true,
  muted: false,
  level: "discreet",
  clippyMode: false,
  welcomeSeen: false,
};

const LEVELS: readonly MascotLevel[] = ["discreet", "normal", "talkative"];

/** Délai d'inactivité avant un rappel (null : aucun rappel). */
export function inactivityDelay(level: MascotLevel): number | null {
  if (level === "discreet") return null;
  return level === "talkative" ? 20000 : 30000;
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // localStorage indisponible (navigation privée)
  }
}

function readPreferences(storage: StorageLike | null): MascotPreferences {
  try {
    const raw = storage?.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<Record<keyof MascotPreferences, unknown>>;
    const bool = (key: "visible" | "muted" | "clippyMode" | "welcomeSeen") =>
      typeof parsed[key] === "boolean" ? (parsed[key] as boolean) : DEFAULT_PREFERENCES[key];
    return {
      visible: bool("visible"),
      muted: bool("muted"),
      level: LEVELS.includes(parsed.level as MascotLevel)
        ? (parsed.level as MascotLevel)
        : DEFAULT_PREFERENCES.level,
      clippyMode: bool("clippyMode"),
      welcomeSeen: bool("welcomeSeen"),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function readAnnounced(storage: StorageLike | null): Set<string> {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(ACHIEVEMENTS_KEY) ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((k) => typeof k === "string") : []);
  } catch {
    return new Set();
  }
}

export interface MascotStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => MascotSnapshot;
  /** Publie un événement ; renvoie faux s'il est ignoré (réglages, priorité, délai). */
  publish: (event: MascotEvent) => boolean;
  dismiss: () => void;
  /** Vrai pendant un envoi : seuls les messages de validation et de succès passent. */
  setBusy: (busy: boolean) => void;
  updatePreferences: (patch: Partial<MascotPreferences>) => void;
  /** Réaffiche la mascotte et réactive ses messages. */
  reactivate: () => void;
  /** Annonce les succès débloqués qui ne l'ont pas encore été. */
  announceAchievements: (keys: string[]) => void;
  /** Oublie les succès annoncés (déconnexion). */
  resetAchievements: () => void;
  /**
   * Changement de page (null : page sans conseil). Le conseil de la page
   * précédente disparaît ; si un message plus important est affiché, le
   * nouveau conseil attend sa fermeture.
   */
  navigate: (page: MascotPage | null) => void;
}

export function createMascotStore({
  storage = defaultStorage(),
  now = () => Date.now(),
}: { storage?: StorageLike | null; now?: () => number } = {}): MascotStore {
  let snapshot: MascotSnapshot = { preferences: readPreferences(storage), message: null };
  let busy = false;
  let nextId = 0;
  /** Conseil de la page courante, en attente d'un message plus important. */
  let pendingPage: MascotPage | null = null;
  const lastPublish = new Map<MascotKind, number>();
  const listeners = new Set<() => void>();

  const set = (next: Partial<MascotSnapshot>) => {
    snapshot = { ...snapshot, ...next };
    listeners.forEach((listener) => listener());
  };

  const levelAllows = (kind: MascotKind, p: MascotPreferences) => {
    if (kind === "clippy") return p.clippyMode && p.level !== "discreet";
    if (kind === "navigation" || kind === "inactivity") return p.level !== "discreet";
    return true;
  };

  const publish = (event: MascotEvent): boolean => {
    const kind = KIND[event.type];
    const p = snapshot.preferences;
    if (kind !== "manual") {
      if (!p.visible || p.muted) return false;
      if (busy && kind !== "success" && kind !== "validation") return false;
    }
    if (!levelAllows(kind, p)) return false;
    const time = now();
    if (time - (lastPublish.get(kind) ?? -Infinity) < COOLDOWN[kind]) return false;
    const current = snapshot.message;
    // Une réplique de clic (ou de danse) est éphémère : elle ne bloque rien
    if (current && !isEphemeral(current.event) && PRIORITY[current.kind] > PRIORITY[kind]) {
      return false;
    }
    lastPublish.set(kind, time);
    nextId += 1;
    set({ message: { id: nextId, kind, event } });
    return true;
  };

  const updatePreferences = (patch: Partial<MascotPreferences>) => {
    const preferences = { ...snapshot.preferences, ...patch };
    try {
      storage?.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
    } catch {
      // Stockage indisponible : les réglages restent valables pour la session
    }
    // Masquée ou silencieuse : le message en cours disparaît
    const shown = preferences.visible && !preferences.muted;
    const message = shown ? snapshot.message : null;
    if (!shown) pendingPage = null;
    set({ preferences, message });
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    publish,
    dismiss: () => {
      if (snapshot.message) set({ message: null });
      if (pendingPage) {
        const page = pendingPage;
        pendingPage = null;
        publish({ type: "navigation", page });
      }
    },
    navigate(page) {
      pendingPage = null;
      const current = snapshot.message;
      // Conseil, rappel ou réplique liés à la page quittée : plus d'actualité
      if (current && (CONTEXTUAL.has(current.kind) || isEphemeral(current.event))) {
        set({ message: null });
      }
      if (!page || publish({ type: "navigation", page })) return;
      // Refusé à cause d'un message plus important (pas des réglages) : en attente
      const p = snapshot.preferences;
      const allowed = p.visible && !p.muted && !busy && levelAllows("navigation", p);
      if (allowed && snapshot.message) pendingPage = page;
    },
    setBusy: (value) => {
      busy = value;
    },
    updatePreferences,
    reactivate() {
      updatePreferences({ visible: true, muted: false });
      publish({ type: "reactivated" });
    },
    announceAchievements(keys) {
      const announced = readAnnounced(storage);
      const fresh = keys.filter((key) => !announced.has(key));
      if (!fresh.length) return;
      fresh.forEach((key) => announced.add(key));
      try {
        storage?.setItem(ACHIEVEMENTS_KEY, JSON.stringify([...announced]));
      } catch {
        // Stockage indisponible : le succès pourra être annoncé de nouveau
      }
      publish({ type: "achievement", key: fresh[0]!, count: fresh.length });
    },
    resetAchievements() {
      try {
        storage?.removeItem(ACHIEVEMENTS_KEY);
      } catch {
        // rien à effacer
      }
    },
  };
}
