import { usePageMeta } from "../hooks/usePageMeta";

export default function Privacy() {
  usePageMeta("Confidentialité", "Politique de confidentialité de SurfClean.");
  return (
    <article className="sc-prose">
      <h1>Politique de confidentialité</h1>
      <p>Contenu à compléter.</p>
    </article>
  );
}
