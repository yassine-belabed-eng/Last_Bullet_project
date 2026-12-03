import Container from "react-bootstrap/Container";
import { Link } from "react-router-dom";

/** Pied de page unique. */
export default function Footer() {
  return (
    <footer className="sc-footer mt-auto py-4">
      <Container className="d-flex flex-column flex-md-row gap-2 justify-content-between">
        <p className="mb-0">
          SurfClean, créé pour la{" "}
          <a href="https://www.nuitdelinfo.com" rel="noopener noreferrer">
            Nuit de l'Info
          </a>{" "}
          2020 par l'équipe BigEight (Nathanaël, Cynthia, François, Lancelot, Éléa, Marie-Almina,
          Loïc et Jérémy).{" "}
          <a href="https://github.com/nathanaelhoun/ndi-2020-bigeight" rel="noopener noreferrer">
            Code source
          </a>
          .
        </p>
        <nav aria-label="Informations légales" className="d-flex gap-3">
          <Link to="/mentions-legales">Mentions légales</Link>
          <Link to="/confidentialite">Confidentialité</Link>
        </nav>
      </Container>
    </footer>
  );
}
