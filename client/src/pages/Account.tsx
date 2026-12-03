import Card from "react-bootstrap/Card";
import { Link } from "react-router-dom";
import DeleteAccount from "../components/DeleteAccount";
import { useAuth } from "../auth/useAuth";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";

export default function Account() {
  const { t } = useI18n();
  usePageMeta(t.account.metaTitle, t.account.metaDescription);
  const { user } = useAuth();
  if (!user) return null;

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
