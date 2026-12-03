import { useState } from "react";
import type { FormEvent } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/ToastProvider";
import { usePageMeta } from "../hooks/usePageMeta";
import { errorMessage } from "../utils/messages";

/** Page de retour après connexion : uniquement un chemin interne. */
export function safeReturnPath(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/activite";
}

export default function Login() {
  usePageMeta("Connexion", "Connectez-vous à SurfClean pour enregistrer vos sessions de surf.");
  const { user, login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const retour = safeReturnPath(params.get("retour"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (user && !sending) return <Navigate to={retour} replace />;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Indiquez votre adresse mail et votre mot de passe.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const u = await login(email.trim(), password);
      notify(`Bonjour ${u.firstName} !`);
      navigate(retour, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setSending(false);
    }
  }

  return (
    <Card className="sc-form-card mx-auto shadow-sm">
      <Card.Body className="p-4">
        <h1 className="h3 mb-4">Connexion</h1>
        {error && (
          <Alert variant="danger" role="alert">
            {error}
          </Alert>
        )}
        <Form noValidate onSubmit={handleSubmit}>
          <Form.Group className="mb-3" controlId="loginEmail">
            <Form.Label>Adresse mail</Form.Label>
            <Form.Control
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Form.Group>
          <Form.Group className="mb-4" controlId="loginPassword">
            <Form.Label>Mot de passe</Form.Label>
            <Form.Control
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Form.Group>
          <Button type="submit" className="w-100" disabled={sending}>
            {sending && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
            Se connecter
          </Button>
        </Form>
        <p className="mt-4 mb-0 text-center">
          Pas encore de compte ? <Link to="/inscription">Inscrivez-vous</Link>
        </p>
      </Card.Body>
    </Card>
  );
}
