import { createContext, useContext } from "react";
import type { SignupPayload, User } from "../api/types";

export interface AuthState {
  /** Utilisateur connecté, ou null. */
  user: User | null;
  /** Vrai tant que /auth/me n'a pas répondu au démarrage. */
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  signup: (payload: SignupPayload) => Promise<User>;
  updateProfile: (firstName: string, lastName: string) => Promise<User>;
  /** Ferme la session et revient à l'accueil. */
  logout: () => Promise<void>;
  /** Supprime le compte (mot de passe requis) et revient à l'accueil. */
  deleteAccount: (password: string) => Promise<void>;
  /** Vide la session locale (session expirée : 401 de l'API). */
  sessionExpired: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

/** Accès à la session depuis un composant. */
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}
