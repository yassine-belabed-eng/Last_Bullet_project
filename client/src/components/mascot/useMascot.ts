import { createContext, useContext, useSyncExternalStore } from "react";
import type { MascotSnapshot, MascotStore } from "./mascotStore";

export const MascotContext = createContext<MascotStore | null>(null);

/** Actions de la mascotte (publier un événement, signaler un envoi en cours…). */
export function useMascot(): MascotStore {
  const store = useContext(MascotContext);
  if (!store) throw new Error("useMascot doit être utilisé dans <MascotProvider>");
  return store;
}

/** État d'un store donné (utilisé par le fournisseur lui-même). */
export function useMascotSnapshot(store: MascotStore): MascotSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

/** Préférences et message courant (le composant se met à jour à chaque changement). */
export function useMascotState(): MascotSnapshot {
  return useMascotSnapshot(useMascot());
}
