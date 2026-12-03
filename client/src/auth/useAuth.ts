import { createContext, useContext } from "react";
import type { SignupPayload, User } from "../api/types";

export interface AuthState {
  /** Utilisateur connecté, ou null. */
  user: User | null;
  /** Vrai tant que /auth/me n'a pas répondu au démarrage. */
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (payload: SignupPayload) => Promise<User>;
  logout: () => Promise<void>;
  /** Supprime le compte côté serveur ; appeler ensuite sessionExpired(). */
  deleteAccount: (password: string) => Promise<void>;
  /** Vide la session locale (401 de l'API, compte supprimé). */
  sessionExpired: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

/** Accès à la session depuis un composant. */
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}
