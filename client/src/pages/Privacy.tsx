import { Link } from "react-router-dom";
import ReviewNotice from "../components/ReviewNotice";
import { usePageMeta } from "../hooks/usePageMeta";

export default function Privacy() {
  usePageMeta(
    "Confidentialité",
    "Données collectées par SurfClean, durée de conservation et droits des utilisateurs.",
  );
  return (
    <article className="sc-prose">
      <h1>Politique de confidentialité</h1>
      <ReviewNotice />

      <h2>Responsable du traitement</h2>
      <p>[Nom et coordonnées du responsable du traitement.]</p>

      <h2>Données collectées</h2>
      <p>SurfClean collecte uniquement les données nécessaires à son fonctionnement :</p>
      <ul>
        <li>
          <strong>Compte</strong> : prénom, nom, adresse mail et mot de passe. Le mot de passe est
          stocké haché (bcrypt), jamais en clair. L'âge n'est plus demandé.
        </li>
        <li>
          <strong>Sessions de surf</strong> : date et heures, spot, fréquentation observée, produits
          utilisés et pollutions observées.
        </li>
      </ul>
      <p>
        Aucune donnée de localisation, aucun outil de mesure d'audience ni aucun service
        publicitaire n'est utilisé.
      </p>

      <h2>Finalités et base légale</h2>
      <p>
        Les données servent à gérer votre compte, à enregistrer vos observations et à produire des
        statistiques sur l'état des spots. Le traitement repose sur votre consentement, donné à
        l'inscription, et sur la fourniture du service que vous demandez.
      </p>

      <h2>Qui voit vos données ?</h2>
      <ul>
        <li>
          Les statistiques publiques affichent les surfeurs sous la forme « Prénom N. » (initiale du
          nom) ; votre adresse mail n'est jamais publiée.
        </li>
        <li>
          L'export CSV, réservé aux utilisateurs connectés, ne contient aucune donnée personnelle
          (ni nom ni adresse mail).
        </li>
        <li>Les données ne sont ni vendues ni transmises à des tiers.</li>
      </ul>

      <h2>Durée de conservation</h2>
      <p>
        Les données sont conservées tant que votre compte existe. Elles sont supprimées
        définitivement lorsque vous supprimez votre compte. [Préciser, le cas échéant, la durée
        au-delà de laquelle un compte inactif est supprimé.]
      </p>

      <h2>Cookie</h2>
      <p>
        SurfClean dépose un seul cookie, « sc_session », strictement nécessaire : il maintient votre
        connexion pendant deux heures au plus. Il est inaccessible au JavaScript (HttpOnly) et n'est
        jamais envoyé à un autre site. Il ne nécessite pas de consentement et disparaît à la
        déconnexion.
      </p>

      <h2>Vos droits</h2>
      <p>
        Conformément au RGPD, vous disposez d'un droit d'accès, de rectification, d'effacement, de
        limitation, de portabilité et d'opposition sur vos données.
      </p>
      <ul>
        <li>
          Vos informations sont visibles sur la page <Link to="/compte">Mon compte</Link>.
        </li>
        <li>
          Vous pouvez supprimer votre compte et toutes vos sessions à tout moment depuis cette même
          page ; la suppression est immédiate et définitive.
        </li>
        <li>Pour toute autre demande : [adresse mail de contact].</li>
        <li>
          Vous pouvez adresser une réclamation à la{" "}
          <a href="https://www.cnil.fr" rel="noopener noreferrer">
            CNIL
          </a>
          .
        </li>
      </ul>
    </article>
  );
}
