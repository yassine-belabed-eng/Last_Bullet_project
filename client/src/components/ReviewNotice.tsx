import Alert from "react-bootstrap/Alert";
import { useI18n } from "../i18n/useI18n";

/** Avertissement en tête des pages juridiques. */
export default function ReviewNotice({ missingInfo = false }: { missingInfo?: boolean }) {
  const { t } = useI18n();
  return (
    <Alert variant="warning" className="mb-4">
      <strong>{t.reviewNotice.strong}</strong> {t.reviewNotice.body}
      {missingInfo && <> {t.reviewNotice.missingInfo}</>}
    </Alert>
  );
}
