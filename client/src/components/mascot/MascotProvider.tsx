import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { createMascotStore, inactivityDelay } from "./mascotStore";
import type { MascotPage, MascotStore } from "./mascotStore";
import { MascotContext, useMascotSnapshot } from "./useMascot";

/** Pages pour lesquelles la mascotte donne un conseil (une fois par session). */
const PAGES: Record<string, MascotPage> = {
  "/activite": "activity",
  "/statistiques": "stats",
  "/plages": "beaches",
  "/mes-activites": "myActivities",
  "/tableau-de-bord": "dashboard",
};

const ACTIVITY_EVENTS = ["pointermove", "pointerdown", "keydown", "touchstart", "scroll"] as const;

/**
 * Fournit la mascotte à l'application : un seul store, une seule file de
 * messages et une seule minuterie d'inactivité.
 */
export function MascotProvider({
  children,
  store: givenStore,
}: {
  children: ReactNode;
  /** Store fourni (tests) ; sinon un store est créé une fois. */
  store?: MascotStore;
}) {
  const [ownStore] = useState(() => givenStore ?? createMascotStore());
  const store = givenStore ?? ownStore;
  const { preferences } = useMascotSnapshot(store);
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  const visitedPages = useRef(new Set<MascotPage>());
  const hadUser = useRef(false);

  // Première visite
  useEffect(() => {
    const p = store.getSnapshot().preferences;
    if (p.welcomeSeen || !p.visible || p.muted) return;
    store.publish({ type: "welcome" });
    store.updatePreferences({ welcomeSeen: true });
  }, [store]);

  // Conseil à l'arrivée sur une page (une fois par page et par session)
  useEffect(() => {
    const page = PAGES[pathname.replace(/\/+$/, "") || "/"];
    if (!page || visitedPages.current.has(page)) return;
    if (store.publish({ type: "navigation", page })) visitedPages.current.add(page);
  }, [pathname, store]);

  // Déconnexion : les succès annoncés sont oubliés (un autre compte peut suivre)
  useEffect(() => {
    if (loading) return;
    if (hadUser.current && !user) store.resetAchievements();
    hadUser.current = Boolean(user);
  }, [user, loading, store]);

  // Minuterie d'inactivité (aucune en mode discret)
  const delay =
    preferences.visible && !preferences.muted ? inactivityDelay(preferences.level) : null;
  const clippy = preferences.clippyMode;
  useEffect(() => {
    if (delay === null) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        store.publish({ type: "inactivity" });
        if (clippy) store.publish({ type: "clippy" });
        reset();
      }, delay);
    };
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, reset));
    };
  }, [delay, clippy, store]);

  return <MascotContext.Provider value={store}>{children}</MascotContext.Provider>;
}
