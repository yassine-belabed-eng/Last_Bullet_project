import { useState } from "react";
import type { FormEvent } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Form from "react-bootstrap/Form";
import Row from "react-bootstrap/Row";
import Spinner from "react-bootstrap/Spinner";
import { Link, Navigate, useNavigate } from "react-router-dom";
import type { SignupPayload } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { useToast } from "../components/ToastProvider";
import { usePageMeta } from "../hooks/usePageMeta";
import { errorMessage, fieldErrors } from "../utils/messages";

type Fields = Omit<SignupPayload, "consent">;
type Errors = Partial<Record<keyof SignupPayload, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validation côté client (mêmes règles que le serveur). */
export function validateSignup(v: Fields, consent: boolean): Errors {
  const errors: Errors = {};
  if (!v.userFirstName.trim()) errors.userFirstName = "Indiquez votre prénom.";
  else if (v.userFirstName.trim().length > 32) errors.userFirstName = "32 caractères maximum.";
  if (!v.userLastName.trim()) errors.userLastName = "Indiquez votre nom.";
  else if (v.userLastName.trim().length > 32) errors.userLastName = "32 caractères maximum.";
  if (!EMAIL_RE.test(v.userEmail.trim())) errors.userEmail = "Adresse mail invalide.";
  if (v.userPassword.length < 8) errors.userPassword = "8 caractères minimum.";
  if (v.userPasswordConf !== v.userPassword)
    errors.userPasswordConf = "Les mots de passe ne correspondent pas.";
  if (!consent) errors.consent = "Vous devez accepter la politique de confidentialité.";
  return errors;
}

export default function Signup() {
  usePageMeta("Inscription", "Créez votre compte SurfClean pour partager vos observations.");
  const { user, signup } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [values, setValues] = useState<Fields>({
    userFirstName: "",
    userLastName: "",
    userEmail: "",
    userPassword: "",
    userPasswordConf: "",
  });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (user && !sending) return <Navigate to="/activite" replace />;

  const set = (key: keyof Fields, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const errs = validateSignup(values, consent);
    setErrors(errs);
    setError(null);
    if (Object.keys(errs).length > 0) {
      document.getElementById(Object.keys(errs)[0])?.focus();
      return;
    }
    setSending(true);
    try {
      const u = await signup({
        ...values,
        userFirstName: values.userFirstName.trim(),
        userLastName: values.userLastName.trim(),
        userEmail: values.userEmail.trim(),
        consent,
      });
      notify(`Bienvenue ${u.firstName} ! Votre compte est créé.`);
      navigate("/activite", { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
      setSending(false);
    }
  }

  const field = (key: keyof Fields, label: string, type: string, autoComplete: string) => (
    <Form.Group className="mb-3" controlId={key}>
      <Form.Label>{label}</Form.Label>
      <Form.Control
        type={type}
        autoComplete={autoComplete}
        required
        value={values[key]}
        isInvalid={Boolean(errors[key])}
        onChange={(e) => set(key, e.target.value)}
      />
      <Form.Control.Feedback type="invalid">{errors[key]}</Form.Control.Feedback>
    </Form.Group>
  );

  return (
    <Card className="sc-form-card sc-form-card-wide mx-auto shadow-sm">
      <Card.Body className="p-4">
        <h1 className="h3 mb-4">Inscription</h1>
        {error && (
          <Alert variant="danger" role="alert">
            {error}
          </Alert>
        )}
        <Form noValidate onSubmit={handleSubmit}>
          <Row>
            <Col sm={6}>{field("userFirstName", "Prénom", "text", "given-name")}</Col>
            <Col sm={6}>{field("userLastName", "Nom", "text", "family-name")}</Col>
          </Row>
          {field("userEmail", "Adresse mail", "email", "email")}
          <Row>
            <Col sm={6}>{field("userPassword", "Mot de passe (8 caractères minimum)", "password", "new-password")}</Col>
            <Col sm={6}>{field("userPasswordConf", "Confirmation du mot de passe", "password", "new-password")}</Col>
          </Row>
          <Form.Group className="mb-4" controlId="consent">
            <Form.Check
              type="checkbox"
              id="consent"
              isInvalid={Boolean(errors.consent)}
              feedback={errors.consent}
              feedbackType="invalid"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setErrors((er) => ({ ...er, consent: undefined }));
              }}
              label={
                <>
                  J'ai lu la <Link to="/confidentialite" target="_blank">politique de confidentialité</Link>{" "}
                  et j'accepte que mes données soient traitées pour le fonctionnement de SurfClean.
                </>
              }
            />
          </Form.Group>
          <Button type="submit" className="w-100" disabled={sending}>
            {sending && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
            Créer mon compte
          </Button>
        </Form>
        <p className="mt-4 mb-0 text-center">
          Déjà inscrit ? <Link to="/connexion">Connectez-vous</Link>
        </p>
      </Card.Body>
    </Card>
  );
}
