import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import { useI18n } from "../i18n/useI18n";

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
      <span>{message}</span>
      {onRetry && (
        <Button variant="outline-danger" size="sm" onClick={onRetry}>
          {t.common.retry}
        </Button>
      )}
    </Alert>
  );
}
