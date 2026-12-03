import { useState } from "react";
import type { FormEvent } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { useToast } from "../components/useToast";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";
import { safeReturnPath } from "../utils/returnPath";

export default function Login() {
  const { t } = useI18n();
  usePageMeta(t.login.metaTitle, t.login.metaDescription);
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
      setError(t.login.missingFields);
      return;
    }
    setSending(true);
    setError(null);
    try {
      const u = await login(email.trim(), password);
      notify(t.login.welcomeToast(u.firstName));
      navigate(retour, { replace: true });
    } catch (err) {
      setError(errorMessage(err, t.errors));
      setSending(false);
    }
  }

  return (
    <Card className="sc-form-card mx-auto shadow-sm">
      <Card.Body className="p-4">
        <h1 className="h3 mb-4">{t.login.title}</h1>
        {error && (
          <Alert variant="danger" role="alert">
            {error}
          </Alert>
        )}
        <Form noValidate onSubmit={handleSubmit}>
          <Form.Group className="mb-3" controlId="loginEmail">
            <Form.Label>{t.login.emailLabel}</Form.Label>
            <Form.Control
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Form.Group>
          <Form.Group className="mb-4" controlId="loginPassword">
            <Form.Label>{t.login.passwordLabel}</Form.Label>
            <Form.Control
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Form.Group>
          <Button type="submit" className="w-100" disabled={sending}>
            {sending && (
              <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
            )}
            {t.login.submit}
          </Button>
        </Form>
        <p className="mt-4 mb-0 text-center">
          {t.login.noAccount} <Link to="/inscription">{t.login.signupLink}</Link>
        </p>
      </Card.Body>
    </Card>
  );
}
