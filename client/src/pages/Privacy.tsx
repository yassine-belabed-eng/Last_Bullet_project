import { Link } from "react-router-dom";
import LegalValue from "../components/LegalValue";
import { useLegalInfo } from "../hooks/useLegalInfo";
import ReviewNotice from "../components/ReviewNotice";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import secureImg from "../assets/brandak/brandak-art-spot-secure-chl4UMzBx3zw.png";

export default function Privacy() {
  const { t } = useI18n();
  usePageMeta(t.privacy.metaTitle, t.privacy.metaDescription);
  const { legal, missing } = useLegalInfo();
  return (
    <article className="sc-prose">
      <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
        <h1 className="mb-0">{t.privacy.title}</h1>
        <img src={secureImg} alt="" width={64} height={64} className="sc-auth-img" />
      </div>
      <ReviewNotice missingInfo={missing} />

      <h2>{t.privacy.controllerTitle}</h2>
      <p>
        {t.privacy.controllerBody}
        <LegalValue value={legal?.publisherName} /> (
        <LegalValue value={legal?.contactEmail} email />)
      </p>

      <h2>{t.privacy.collectedTitle}</h2>
      <p>{t.privacy.collectedIntro}</p>
      <ul>
        <li>
          <strong>{t.privacy.collectedAccountStrong}</strong> : {t.privacy.collectedAccountBody}
        </li>
        <li>
          <strong>{t.privacy.collectedActivityStrong}</strong> : {t.privacy.collectedActivityBody}
        </li>
      </ul>
      <p>{t.privacy.collectedOutro}</p>

      <h2>{t.privacy.purposesTitle}</h2>
      <p>{t.privacy.purposesBody}</p>

      <h2>{t.privacy.visibilityTitle}</h2>
      <ul>
        <li>{t.privacy.visibilityPublic}</li>
        <li>{t.privacy.visibilityCsv}</li>
        <li>{t.privacy.visibilityNoSale}</li>
      </ul>

      <h2>{t.privacy.retentionTitle}</h2>
      <p>{t.privacy.retentionBody}</p>

      <h2>{t.privacy.factCheckTitle}</h2>
      <p>{t.privacy.factCheckBody}</p>

      <h2>{t.privacy.cookieTitle}</h2>
      <p>{t.privacy.cookieBody}</p>

      <h2>{t.privacy.rightsTitle}</h2>
      <p>{t.privacy.rightsIntro}</p>
      <ul>
        <li>
          {t.privacy.rightsAccountBefore}
          <Link to="/compte">{t.privacy.rightsAccountLink}</Link>
          {t.privacy.rightsAccountAfter}
        </li>
        <li>{t.privacy.rightsDelete}</li>
        <li>
          {t.privacy.rightsContact}
          <LegalValue value={legal?.contactEmail} email />
        </li>
      </ul>
    </article>
  );
}
