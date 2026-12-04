import { useState } from "react";
import type { FormEvent } from "react";
import Button from "react-bootstrap/Button";
import Card from "react-bootstrap/Card";
import Form from "react-bootstrap/Form";
import Spinner from "react-bootstrap/Spinner";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import DeleteAccount from "../components/DeleteAccount";
import { useAuth } from "../auth/useAuth";
import { useToast } from "../components/useToast";
import { useMascot } from "../components/mascot/useMascot";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { errorMessage } from "../utils/messages";

export default function Account() {
  const { t } = useI18n();
  usePageMeta(t.account.metaTitle, t.account.metaDescription);
  const { user, updateProfile } = useAuth();
  const { notify } = useToast();
  const mascot = useMascot();
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  if (!user) return null;

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError("");
    try {
      const updated = await updateProfile(firstName, lastName);
      setFirstName(updated.firstName);
      setLastName(updated.lastName);
      notify(t.account.profileSaved);
      mascot.publish({ type: "profileSaved" });
    } catch (err) {
      setProfileError(errorMessage(err, t.errors));
    } finally {
      setSavingProfile(false);
    }
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingPassword(true);
    setPasswordError("");
    try {
      await api.changePassword(currentPassword, newPassword, confirmPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify(t.account.passwordChanged);
      mascot.publish({ type: "passwordChanged" });
    } catch (err) {
      setPasswordError(errorMessage(err, t.errors));
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <>
      <h1 className="mb-4">{t.account.title}</h1>
      <Card className="shadow-sm mb-4">
        <Card.Body>
          <Card.Title as="h2" className="h5">
            {t.account.infoTitle}
          </Card.Title>
          <dl className="row mb-0">
            <dt className="col-sm-3">{t.account.firstName}</dt>
            <dd className="col-sm-9">{user.firstName}</dd>
            <dt className="col-sm-3">{t.account.lastName}</dt>
            <dd className="col-sm-9">{user.lastName}</dd>
            <dt className="col-sm-3">{t.account.email}</dt>
            <dd className="col-sm-9 mb-0">{user.email}</dd>
          </dl>
        </Card.Body>
      </Card>
      <Card className="shadow-sm mb-4">
        <Card.Body>
          <Card.Title as="h2" className="h5">{t.account.profileTitle}</Card.Title>
          <Form onSubmit={submitProfile}>
            <Form.Group className="mb-3" controlId="profile-first-name">
              <Form.Label>{t.account.firstName}</Form.Label>
              <Form.Control
                autoComplete="given-name"
                maxLength={32}
                required
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="profile-last-name">
              <Form.Label>{t.account.lastName}</Form.Label>
              <Form.Control
                autoComplete="family-name"
                maxLength={32}
                required
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
              />
            </Form.Group>
            {profileError && <p className="text-danger" role="alert">{profileError}</p>}
            <Button type="submit" disabled={savingProfile}>
              {savingProfile && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              {t.account.saveProfile}
            </Button>
          </Form>
        </Card.Body>
      </Card>
      <Card className="shadow-sm mb-4">
        <Card.Body>
          <Card.Title as="h2" className="h5">{t.account.securityTitle}</Card.Title>
          <Form onSubmit={submitPassword}>
            <Form.Group className="mb-3" controlId="password-current">
              <Form.Label>{t.account.passwordCurrent}</Form.Label>
              <Form.Control
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="password-new">
              <Form.Label>{t.account.passwordNew}</Form.Label>
              <Form.Control
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </Form.Group>
            <Form.Group className="mb-3" controlId="password-confirm">
              <Form.Label>{t.account.passwordConfirm}</Form.Label>
              <Form.Control
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </Form.Group>
            {passwordError && <p className="text-danger" role="alert">{passwordError}</p>}
            <Button type="submit" disabled={savingPassword}>
              {savingPassword && <Spinner size="sm" className="me-2" aria-hidden="true" />}
              {t.account.changePassword}
            </Button>
          </Form>
        </Card.Body>
      </Card>
      <Card className="shadow-sm border-danger-subtle">
        <Card.Body>
          <Card.Title as="h2" className="h5">
            {t.account.deleteTitle}
          </Card.Title>
          <Card.Text>
            {t.account.deleteTextBeforeLink}
            <Link to="/confidentialite">{t.account.deletePrivacyLink}</Link>
            {t.account.deleteTextAfterLink}
          </Card.Text>
          <DeleteAccount />
        </Card.Body>
      </Card>
    </>
  );
}
