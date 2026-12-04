import Card from "react-bootstrap/Card";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { ActivityPayload } from "../api/types";
import { useAuth } from "../auth/useAuth";
import ActivityForm from "../components/ActivityForm";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import { useToast } from "../components/useToast";
import { useMascot } from "../components/mascot/useMascot";
import { useApi } from "../hooks/useApi";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { activityToFormValues } from "../utils/activityValues";
import { errorMessage } from "../utils/messages";

/** Modification d'une activité de l'utilisateur (/mes-activites/:id). */
export default function EditActivity() {
  const { t } = useI18n();
  usePageMeta(t.editActivity.metaTitle, t.editActivity.metaDescription);
  const id = Number(useParams().id);
  const { sessionExpired } = useAuth();
  const { notify } = useToast();
  const mascot = useMascot();
  const navigate = useNavigate();
  // Le serveur renvoie 404 si l'activité appartient à un autre utilisateur
  const { data, error, retry } = useApi(() => api.myActivity(id), [id]);
  const initialValues = data ? activityToFormValues(data.activity) : undefined;

  const back = (
    <p className="mb-3">
      <Link to="/mes-activites">{t.editActivity.backToList}</Link>
    </p>
  );

  return (
    <>
      <h1 className="mb-2">{t.editActivity.title}</h1>
      {back}
      {error ? (
        <ErrorState message={error} onRetry={retry} />
      ) : !data ? (
        <LoadingState />
      ) : (
        <Card className="shadow-sm">
          <Card.Body className="p-3 p-md-4">
            <ActivityForm
              initialValues={initialValues}
              submitLabel={t.activityForm.saveChanges}
              submit={(payload: ActivityPayload) => api.updateActivity(id, payload)}
              onSaved={() => {
                notify(t.editActivity.savedToast);
                mascot.publish({ type: "activityUpdated" });
                navigate("/mes-activites");
              }}
              onError={(err) => {
                if (err instanceof ApiError && err.status === 401) sessionExpired();
                notify(errorMessage(err, t.errors), "danger");
              }}
            />
          </Card.Body>
        </Card>
      )}
    </>
  );
}
