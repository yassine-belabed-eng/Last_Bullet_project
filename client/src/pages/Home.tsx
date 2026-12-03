import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Row from "react-bootstrap/Row";
import LinkButton from "../components/LinkButton";
import { useAuth } from "../auth/AuthContext";
import { usePageMeta } from "../hooks/usePageMeta";
import hero from "../assets/surfclean-hero.png";
import ufrst from "../assets/logo-ufrst.png";

const STEPS = [
  {
    title: "Je surfe",
    text: "Après chaque session, je note le spot, l'heure et la fréquentation de la plage.",
  },
  {
    title: "Je signale",
    text: "J'indique les produits que j'ai utilisés et les pollutions que j'ai observées dans l'eau.",
  },
  {
    title: "Je consulte",
    text: "Les statistiques de la communauté montrent l'état des spots et leur évolution.",
  },
];

export default function Home() {
  const { user } = useAuth();
  usePageMeta(
    "SurfClean",
    "SurfClean : les surfeurs recensent les pollutions de leurs spots et suivent la qualité de l'eau de leurs plages.",
  );

  return (
    <>
      <section className="sc-hero rounded-4 p-4 p-md-5 mb-5">
        <Row className="align-items-center g-4">
          <Col md={7}>
            <h1 className="display-5 fw-bold">Surfez, observez, protégez l'océan</h1>
            <p className="lead">
              SurfClean permet aux surfeurs de recenser les produits utilisés et les pollutions
              rencontrées à chaque session, pour mieux connaître l'état de leurs spots.
            </p>
            <div className="d-flex flex-wrap gap-2">
              {user ? (
                <LinkButton to="/activite" size="lg">
                  Enregistrer une session
                </LinkButton>
              ) : (
                <LinkButton to="/inscription" size="lg">
                  Créer un compte
                </LinkButton>
              )}
              <LinkButton to="/statistiques" size="lg" variant="outline-primary">
                Voir les statistiques
              </LinkButton>
            </div>
          </Col>
          <Col md={5} className="text-center">
            <img
              src={hero}
              alt="Logo SurfClean : une vague et une planche de surf"
              className="img-fluid sc-hero-img"
              width={480}
              height={320}
            />
          </Col>
        </Row>
      </section>

      <section aria-labelledby="comment-ca-marche" className="mb-5">
        <h2 id="comment-ca-marche" className="h3 mb-4">
          Comment ça marche ?
        </h2>
        <Row xs={1} md={3} className="g-4">
          {STEPS.map((s, i) => (
            <Col key={s.title}>
              <Card className="h-100 border-0 shadow-sm">
                <Card.Body>
                  <span className="sc-step" aria-hidden="true">
                    {i + 1}
                  </span>
                  <Card.Title as="h3" className="h5 mt-2">
                    {s.title}
                  </Card.Title>
                  <Card.Text>{s.text}</Card.Text>
                </Card.Body>
              </Card>
            </Col>
          ))}
        </Row>
      </section>

      <section aria-labelledby="partenaire" className="d-flex flex-column flex-md-row align-items-center gap-4">
        <img src={ufrst} alt="Logo de l'UFR Sciences et Techniques de Besançon" width={160} height={80} className="sc-partner" />
        <div>
          <h2 id="partenaire" className="h5">
            Un projet étudiant
          </h2>
          <p className="mb-0">
            SurfClean a été imaginé pendant la Nuit de l'Info 2020 par une équipe d'étudiants
            de l'UFR Sciences et Techniques de Besançon.
          </p>
        </div>
      </section>
    </>
  );
}
