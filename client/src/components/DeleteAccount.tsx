import { useState } from "react";
import type { FormEvent } from "react";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Form from "react-bootstrap/Form";
import Modal from "react-bootstrap/Modal";
import Spinner from "react-bootstrap/Spinner";
import { useNavigate } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../auth/useAuth";
import { errorMessage } from "../utils/messages";
import { useToast } from "./useToast";

/** Bouton et modale de suppression définitive du compte. */
export default function DeleteAccount() {
  const { deleteAccount, sessionExpired } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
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
      setError("Saisissez votre mot de passe pour confirmer.");
      return;
    }
    setSending(true);
    try {
      await deleteAccount(password);
      // Navigation puis session vidée dans le même rendu
      navigate("/", { replace: true });
      sessionExpired();
      notify("Votre compte et vos sessions ont été supprimés.", "info");
    } catch (err) {
      setError(
        err instanceof ApiError && err.code === "INVALID_CREDENTIALS"
          ? "Mot de passe incorrect."
          : errorMessage(err),
      );
      setSending(false);
    }
  }

  return (
    <>
      <Button variant="outline-danger" onClick={() => setShow(true)}>
        Supprimer mon compte
      </Button>
      <Modal show={show} onHide={close} centered aria-labelledby="titre-suppression">
        <Form noValidate onSubmit={handleSubmit}>
          <Modal.Header closeButton closeLabel="Annuler">
            <Modal.Title id="titre-suppression" as="h2" className="h5">
              Supprimer mon compte
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p>
              Votre compte et <strong>toutes vos sessions</strong> seront supprimés définitivement.
              Cette action est irréversible.
            </p>
            {error && (
              <Alert variant="danger" role="alert">
                {error}
              </Alert>
            )}
            <Form.Group controlId="deletePassword">
              <Form.Label>Mot de passe</Form.Label>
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
              Annuler
            </Button>
            <Button type="submit" variant="danger" disabled={sending}>
              {sending && (
                <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />
              )}
              Supprimer définitivement
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </>
  );
}
