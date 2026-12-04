import Card from "react-bootstrap/Card";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/useAuth";
import ActivityForm from "../components/ActivityForm";
import { useToast } from "../components/useToast";
import { useMascot } from "../components/mascot/useMascot";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";

export default function Activity() {
  const { t } = useI18n();
  usePageMeta(t.activityPage.metaTitle, t.activityPage.metaDescription);
  const { user, sessionExpired } = useAuth();
  const { notify } = useToast();
  const mascot = useMascot();

  return (
    <>
      <h1 className="mb-2">{t.activityPage.title}</h1>
      <p className="lead mb-4">
        {t.activityPage.introBeforeLink(user?.firstName ?? "")}
        <Link to="/statistiques">{t.activityPage.introLink}</Link>
        {t.activityPage.introAfterLink}
      </p>
      <Card className="shadow-sm">
        <Card.Body className="p-3 p-md-4">
          <ActivityForm
            onSaved={() => {
              notify(t.activityPage.savedToast);
              mascot.publish({ type: "activitySaved" });
            }}
            onError={(err) => {
              if (err instanceof ApiError && err.status === 401) sessionExpired();
              notify(errorMessage(err, t.errors), "danger");
            }}
          />
        </Card.Body>
      </Card>
    </>
  );
}
