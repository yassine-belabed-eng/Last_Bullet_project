import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { api, ApiError } from "../api/client";
import type { SignupPayload, User } from "../api/types";
import { AuthContext } from "./useAuth";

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
    // La session locale est vidée par l'appelant (sessionExpired), après
    // avoir quitté la page protégée : sinon ProtectedRoute redirigerait
    // vers /connexion avant la navigation vers l'accueil.
    await api.deleteAccount(password);
  }, []);

  const sessionExpired = useCallback(() => setUser(null), []);

  const value = useMemo(
    () => ({ user, loading, login, signup, logout, deleteAccount, sessionExpired }),
    [user, loading, login, signup, logout, deleteAccount, sessionExpired],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
