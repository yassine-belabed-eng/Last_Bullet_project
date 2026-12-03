import Container from "react-bootstrap/Container";
import { Link } from "react-router-dom";
import { useI18n } from "../i18n/useI18n";

const REPO_URL = "https://github.com/yassine-belabed-eng/Last_Bullet_project";

/** Pied de page unique. */
export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="sc-footer mt-auto py-4">
      <Container className="d-flex flex-column flex-md-row gap-2 justify-content-between">
        <p className="mb-0">
          {t.footer.about}{" "}
          <a href={REPO_URL} rel="noopener noreferrer">
            {t.footer.sourceCode}
          </a>
          .
        </p>
        <nav aria-label={t.footer.legalNavLabel} className="d-flex gap-3">
          <Link to="/mentions-legales">{t.footer.legalNotice}</Link>
          <Link to="/confidentialite">{t.footer.privacy}</Link>
        </nav>
      </Container>
    </footer>
  );
}
