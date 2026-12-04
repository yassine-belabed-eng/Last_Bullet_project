import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { matchPath, useLocation } from "react-router-dom";
import { useAuth } from "../../auth/useAuth";
import { createMascotStore, inactivityDelay } from "./mascotStore";
import type { MascotPage, MascotStore } from "./mascotStore";
import { MascotContext, useMascotSnapshot } from "./useMascot";

/** Routes SurfClean (App.tsx) pour lesquelles la mascotte a un conseil. */
const ROUTES: ReadonlyArray<readonly [string, MascotPage]> = [
  ["/activite", "activity"],
  ["/statistiques", "stats"],
  ["/plages", "beaches"],
  ["/plages/:slug", "beaches"],
  ["/mes-activites", "myActivities"],
  ["/tableau-de-bord", "dashboard"],
];

function pageFor(pathname: string): MascotPage | null {
  return ROUTES.find(([pattern]) => matchPath(pattern, pathname))?.[1] ?? null;
}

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
  const lastPath = useRef<string | null>(null);
  const welcomed = useRef(false);
  const hadUser = useRef(false);

  // Première visite
  useEffect(() => {
    const p = store.getSnapshot().preferences;
    if (p.welcomeSeen || !p.visible || p.muted) return;
    welcomed.current = store.publish({ type: "welcome" });
    store.updatePreferences({ welcomeSeen: true });
  }, [store]);

  // Conseil à chaque changement de page (liens, barre de navigation,
  // précédent / suivant) : une fois par changement réel de chemin
  useEffect(() => {
    if (lastPath.current === pathname) return; // effet rejoué (StrictMode)
    const firstPage = lastPath.current === null;
    lastPath.current = pathname;
    // Première visite : le message d'accueil suffit
    if (firstPage && welcomed.current) return;
    store.navigate(pageFor(pathname));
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
