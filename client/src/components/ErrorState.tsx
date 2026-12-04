import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import { useI18n } from "../i18n/useI18n";
import offlineImg from "../assets/brandak/brandak-scr-spot-offline-chl4UMzBx3zw.png";

/** Message d'erreur, avec un bouton « Réessayer » optionnel. */
export default function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { t } = useI18n();
  return (
    <Alert
      variant="danger"
      className="d-flex flex-wrap align-items-center justify-content-between gap-2"
    >
      <div className="d-flex align-items-center gap-3">
        <img src={offlineImg} alt="" width={48} height={48} className="sc-error-img" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button variant="outline-danger" size="sm" onClick={onRetry}>
          {t.common.retry}
        </Button>
      )}
    </Alert>
  );
}
