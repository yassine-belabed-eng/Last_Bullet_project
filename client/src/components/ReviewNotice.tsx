import Alert from "react-bootstrap/Alert";
import { useI18n } from "../i18n/useI18n";

/** Avertissement en tête des pages juridiques. */
export default function ReviewNotice() {
  const { t } = useI18n();
  return (
    <Alert variant="warning" className="mb-4">
      <strong>{t.reviewNotice.strong}</strong> {t.reviewNotice.body}
    </Alert>
  );
}
