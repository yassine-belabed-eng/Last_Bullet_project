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
  deleteAccount: (password: string) => Promise<void>;
  /** À appeler quand l'API répond 401 (session expirée). */
  sessionExpired: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

/** Accès à la session depuis un composant. */
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}
