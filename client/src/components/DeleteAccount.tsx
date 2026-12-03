import { useState } from "react";
import type { FormEvent } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import Spinner from "react-bootstrap/Spinner";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";
import { useToast } from "./useToast";

/** Bouton et modale de suppression définitive du compte. */
export default function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const { notify } = useToast();
  const { t } = useI18n();
  const [show, setShow] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const close = () => {
    if (sending) return;
    setShow(false);
    setPassword("");
    setError(null);
  };

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!password) {
      setError(t.deleteAccount.passwordRequired);
      return;
    }
    setSending(true);
    try {
      await deleteAccount(password);
      notify(t.deleteAccount.deletedToast, "info");
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? t.deleteAccount.wrongPassword
          : errorMessage(err, t.errors),
      );
      setSending(false);
    }
  }

  return (
    <>
      <Button variant="outline-danger" onClick={() => setShow(true)}>
        {t.deleteAccount.button}
      </Button>
      <Modal show={show} onHide={close} centered aria-labelledby="titre-suppression">
        <Form noValidate onSubmit={handleSubmit}>
          <Modal.Header closeButton closeLabel={t.common.cancel}>
            <Modal.Title id="titre-suppression" as="h2" className="h5">
              {t.deleteAccount.modalTitle}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p>
              {t.deleteAccount.warningBeforeStrong}
              <strong>{t.deleteAccount.warningStrong}</strong>
              {t.deleteAccount.warningAfterStrong}
            </p>
            {error && (
              <Alert variant="danger" role="alert">
                {error}
              </Alert>
            )}
            <Form.Group controlId="deletePassword">
              <Form.Label>{t.deleteAccount.passwordLabel}</Form.Label>
              <Form.Control
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={close} disabled={sending}>
              {t.common.cancel}
            </Button>
            <Button type="submit" variant="danger" disabled={sending}>
              {sending && (
                <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
              )}
              {t.deleteAccount.confirmButton}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}
