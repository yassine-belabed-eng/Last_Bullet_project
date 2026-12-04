import { Link } from "react-router-dom";
import type { MascotText } from "./mascotMessages";

/** Texte d'un message, avec son lien interne éventuel (navigation sans rechargement). */
export function MascotMessage({
  text,
  action,
  onNavigate,
}: MascotText & { onNavigate: () => void }) {
  return (
    <>
      <p className="mb-0">{text}</p>
      {action && (
        <Link to={action.to} className="d-inline-block mt-2 fw-semibold" onClick={onNavigate}>
          {action.label}
        </Link>
      )}
    </>
  );
}
