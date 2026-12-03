import Spinner from "react-bootstrap/Spinner";
import { useI18n } from "../i18n/useI18n";

/** Indicateur de chargement accessible. */
export default function LoadingState({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="d-flex align-items-center gap-2 py-4 justify-content-center" role="status">
      <Spinner animation="border" size="sm" aria-hidden="true" />
      <span>{label ?? t.common.loading}</span>
    </div>
  );
}
