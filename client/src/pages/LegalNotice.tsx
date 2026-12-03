import { usePageMeta } from "../hooks/usePageMeta";

export default function LegalNotice() {
  usePageMeta("Mentions légales", "Mentions légales du site SurfClean.");
  return (
    <article className="sc-prose">
      <h1>Mentions légales</h1>
      <p>Contenu à compléter.</p>
    </article>
  );
}
