import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, ApiError } from "../api/client";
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

/**
 * Session de l'utilisateur. Le token est dans un cookie HttpOnly posé par
 * le serveur : le frontend ne le voit jamais, il demande seulement
 * /auth/me au démarrage pour savoir qui est connecté.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    api
      .me(controller.signal)
      .then(({ user }) => setUser(user))
      .catch((err) => {
        if (!(err instanceof ApiError) || err.status !== 401) {
          // Serveur injoignable : on reste déconnecté
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { user } = await api.login(email, password);
    setUser(user);
    return user;
  }, []);

  const signup = useCallback(async (payload: SignupPayload) => {
    const { user } = await api.signup(payload);
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const deleteAccount = useCallback(async (password: string) => {
    await api.deleteAccount(password);
    setUser(null);
  }, []);

  const sessionExpired = useCallback(() => setUser(null), []);

  const value = useMemo(
    () => ({ user, loading, login, signup, logout, deleteAccount, sessionExpired }),
    [user, loading, login, signup, logout, deleteAccount, sessionExpired],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Accès à la session depuis un composant. */
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>");
  return ctx;
}
