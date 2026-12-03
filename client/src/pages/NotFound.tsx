import LinkButton from "../components/LinkButton";
import { usePageMeta } from "../hooks/usePageMeta";
import sable from "../assets/sable.png";

export default function NotFound() {
  usePageMeta("Page introuvable", "Cette page n'existe pas.");
  return (
    <section className="text-center py-4">
      <img src={sable} alt="" width={320} height={180} className="img-fluid mb-4 sc-404-img" />
      <h1>Page introuvable</h1>
      <p className="lead">Cette vague est passée : la page demandée n'existe pas ou a été déplacée.</p>
      <LinkButton to="/">
        Retour à l'accueil
      </LinkButton>
    </section>
  );
}
