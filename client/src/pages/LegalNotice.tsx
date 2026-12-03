import { Link } from "react-router-dom";
import LegalValue from "../components/LegalValue";
import { useLegalInfo } from "../hooks/useLegalInfo";
import ReviewNotice from "../components/ReviewNotice";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";

const REPO_URL = "https://github.com/yassine-belabed-eng/Last_Bullet_project";

export default function LegalNotice() {
  const { t } = useI18n();
  usePageMeta(t.legal.metaTitle, t.legal.metaDescription);
  const { legal, missing } = useLegalInfo();
  return (
    <article className="sc-prose">
      <h1>{t.legal.title}</h1>
      <ReviewNotice missingInfo={missing} />

      <h2>{t.legal.publisherTitle}</h2>
      <p>
        {t.legal.publisherP1}
        <br />
        {t.legal.publisherName}
        <LegalValue value={legal?.publisherName} />
        <br />
        {t.legal.publisherDirector}
        <LegalValue value={legal?.director} />
        <br />
        {t.legal.publisherContact}
        <LegalValue value={legal?.contactEmail} email />
      </p>

      <h2>{t.legal.hostingTitle}</h2>
      <p>
        {t.legal.hostingName}
        <LegalValue value={legal?.hostName} />
        <br />
        {t.legal.hostingAddress}
        <LegalValue value={legal?.hostAddress} />
        <br />
        {t.legal.hostingPhone}
        <LegalValue value={legal?.hostPhone} />
      </p>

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
