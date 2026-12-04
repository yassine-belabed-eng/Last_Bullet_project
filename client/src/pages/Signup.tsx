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
import { useAuth } from "../auth/useAuth";
import { useToast } from "../components/useToast";
import { useMascot } from "../components/mascot/useMascot";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { errorMessage, fieldErrors } from "../utils/messages";
import { validateSignup } from "../utils/validateSignup";
import type { SignupErrors, SignupFields } from "../utils/validateSignup";
import secureImg from "../assets/brandak/brandak-art-spot-secure-chl4UMzBx3zw.png";

type Fields = SignupFields;
type Errors = SignupErrors;

export default function Signup() {
  const { locale, t } = useI18n();
  usePageMeta(t.signup.metaTitle, t.signup.metaDescription);
  const { user, signup } = useAuth();
  const { notify } = useToast();
  const mascot = useMascot();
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
    const errs = validateSignup(values, consent, t.validation);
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
      notify(t.signup.createdToast(u.firstName));
      mascot.publish({ type: "signupSuccess", firstName: u.firstName });
      navigate("/activite", { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err, locale));
      setError(errorMessage(err, t.errors));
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
        <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
          <h1 className="h3 mb-0">{t.signup.title}</h1>
          <img src={secureImg} alt="" width={64} height={64} className="sc-auth-img" />
        </div>
        {error && (
          <Alert variant="danger" role="alert">
            {error}
          </Alert>
        )}
        <Form noValidate onSubmit={handleSubmit}>
          <Row>
            <Col sm={6}>{field("userFirstName", t.signup.firstName, "text", "given-name")}</Col>
            <Col sm={6}>{field("userLastName", t.signup.lastName, "text", "family-name")}</Col>
          </Row>
          {field("userEmail", t.signup.email, "email", "email")}
          <Row>
            <Col sm={6}>{field("userPassword", t.signup.password, "password", "new-password")}</Col>
            <Col sm={6}>
              {field("userPasswordConf", t.signup.passwordConf, "password", "new-password")}
            </Col>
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
                  {t.signup.consentBeforeLink}
                  <Link to="/confidentialite" target="_blank" rel="noopener">
                    {t.signup.consentLink}
                  </Link>
                  {t.signup.consentAfterLink}
                </>
              }
            />
          </Form.Group>
          <Button type="submit" className="w-100" disabled={sending}>
            {sending && (
              <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
            )}
            {t.signup.submit}
          </Button>
        </Form>
        <p className="mt-4 mb-0 text-center">
          {t.signup.alreadyRegistered} <Link to="/connexion">{t.signup.loginLink}</Link>
        </p>
      </Card.Body>
    </Card>
  );
}
