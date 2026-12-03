import { Link } from "react-router-dom";
import ReviewNotice from "../components/ReviewNotice";
import { usePageMeta } from "../hooks/usePageMeta";

export default function LegalNotice() {
  usePageMeta(
    "Mentions légales",
    "Mentions légales du site SurfClean : éditeur, hébergeur, propriété intellectuelle.",
  );
  return (
    <article className="sc-prose">
      <h1>Mentions légales</h1>
      <ReviewNotice />

      <h2>Éditeur du site</h2>
      <p>
        SurfClean est un projet étudiant réalisé lors de la Nuit de l'Info 2020 par l'équipe
        BigEight (UFR Sciences et Techniques, université de Franche-Comté).
        <br />
        Responsable de la publication : [nom et prénom].
        <br />
        Contact : [adresse mail de contact].
      </p>

      <h2>Hébergement</h2>
      <p>[Nom, raison sociale, adresse et téléphone de l'hébergeur.]</p>

      <h2>Propriété intellectuelle</h2>
      <p>
        Le code source de SurfClean est publié sur{" "}
        <a href="https://github.com/nathanaelhoun/ndi-2020-bigeight" rel="noopener noreferrer">
          GitHub
        </a>
        . [Préciser la licence.] Les logos et marques cités (université de Franche-Comté, Surfrider
        Foundation Europe) appartiennent à leurs propriétaires respectifs ; SurfClean n'est affilié
        à aucune de ces organisations.
      </p>

      <h2>Données personnelles et cookies</h2>
      <p>
        Le traitement des données personnelles et l'unique cookie utilisé sont décrits dans la{" "}
        <Link to="/confidentialite">politique de confidentialité</Link>.
      </p>

      <h2>Responsabilité</h2>
      <p>
        Les observations publiées sur SurfClean sont saisies par les utilisateurs et n'ont aucune
        valeur officielle. Pour la qualité des eaux de baignade, consultez{" "}
        <a href="https://baignades.sante.gouv.fr" rel="noopener noreferrer">
          baignades.sante.gouv.fr
        </a>
        .
      </p>
    </article>
  );
}
