import LinkButton from "../components/LinkButton";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";

export default function NotFound() {
  const { t } = useI18n();
  usePageMeta(t.notFound.metaTitle, t.notFound.metaDescription);
  return (
    <section className="sc-404 py-5 px-3 d-flex justify-content-center">
      <div className="sc-404-inner text-center p-4 p-md-5">
        <p className="display-3 fw-bold mb-0" aria-hidden="true">
          404
        </p>
        <h1 className="h2">{t.notFound.title}</h1>
        <p className="lead">{t.notFound.message}</p>
        <LinkButton to="/">{t.notFound.backHome}</LinkButton>
      </div>
    </section>
  );
}
