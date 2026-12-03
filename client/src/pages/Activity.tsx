import Card from "react-bootstrap/Card";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import ActivityForm from "../components/ActivityForm";
import { useToast } from "../components/ToastProvider";
import { usePageMeta } from "../hooks/usePageMeta";
import { errorMessage } from "../utils/messages";

export default function Activity() {
  usePageMeta("Mon activité", "Enregistrez votre session de surf et les pollutions observées.");
  const { user, sessionExpired } = useAuth();
  const { notify } = useToast();

  return (
    <>
      <h1 className="mb-2">Mon activité</h1>
      <p className="lead mb-4">
        {user?.firstName}, racontez-nous votre dernière session. Vos observations alimentent les{" "}
        <Link to="/statistiques">statistiques de la communauté</Link>.
      </p>
      <Card className="shadow-sm">
        <Card.Body className="p-3 p-md-4">
          <ActivityForm
            onSaved={() => notify("Session enregistrée. Merci pour votre contribution !")}
            onError={(err) => {
              if (err instanceof ApiError && err.status === 401) sessionExpired();
              notify(errorMessage(err), "danger");
            }}
          />
        </Card.Body>
      </Card>
    </>
  );
}
