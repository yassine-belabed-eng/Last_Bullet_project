import { Link } from "react-router-dom";
import ReviewNotice from "../components/ReviewNotice";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";

const REPO_URL = "https://github.com/yassine-belabed-eng/Last_Bullet_project";

export default function LegalNotice() {
  const { t } = useI18n();
  usePageMeta(t.legal.metaTitle, t.legal.metaDescription);
  return (
    <article className="sc-prose">
      <h1>{t.legal.title}</h1>
      <ReviewNotice />

      <h2>{t.legal.publisherTitle}</h2>
      <p>
        {t.legal.publisherP1}
        <br />
        {t.legal.publisherDirector}
        <br />
        {t.legal.publisherContact}
      </p>

      <h2>{t.legal.hostingTitle}</h2>
      <p>{t.legal.hostingBody}</p>

      <h2>{t.legal.ipTitle}</h2>
      <p>
        {t.legal.ipBeforeLink}
        <a href={REPO_URL} rel="noopener noreferrer">
          {t.legal.ipLink}
        </a>
        {t.legal.ipAfterLink}
      </p>

      <h2>{t.legal.privacyTitle}</h2>
      <p>
        {t.legal.privacyBeforeLink}
        <Link to="/confidentialite">{t.legal.privacyLink}</Link>
        {t.legal.privacyAfterLink}
      </p>

      <h2>{t.legal.liabilityTitle}</h2>
      <p>{t.legal.liabilityBody}</p>
    </article>
  );
}
