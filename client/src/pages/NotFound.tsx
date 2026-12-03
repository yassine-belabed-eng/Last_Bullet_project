import LinkButton from "../components/LinkButton";
import { usePageMeta } from "../hooks/usePageMeta";

export default function NotFound() {
  usePageMeta("Page introuvable", "Cette page n'existe pas.");
  return (
    <section className="sc-404 py-5 px-3 d-flex justify-content-center">
      <div className="sc-404-inner text-center p-4 p-md-5">
        <p className="display-3 fw-bold mb-0" aria-hidden="true">
          404
        </p>
        <h1 className="h2">Page introuvable</h1>
        <p className="lead">
          Cette vague est passée : la page demandée n'existe pas ou a été déplacée.
        </p>
        <LinkButton to="/">Retour à l'accueil</LinkButton>
      </div>
    </section>
  );
}
