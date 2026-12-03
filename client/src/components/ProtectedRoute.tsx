import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import LoadingState from "./LoadingState";

/**
 * Affiche son contenu seulement si une session est ouverte ; sinon
 * redirige vers /connexion en mémorisant la page demandée.
 */
export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (loading) return <LoadingState label={t.common.checkingSession} />;
  if (!user) {
    const retour = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/connexion?retour=${retour}`} replace />;
  }
  return <>{children}</>;
}
