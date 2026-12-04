import Card from "react-bootstrap/Card";
import Col from "react-bootstrap/Col";
import Row from "react-bootstrap/Row";
import LinkButton from "../components/LinkButton";
import { useAuth } from "../auth/useAuth";
import { usePageMeta } from "../hooks/usePageMeta";
import { useI18n } from "../i18n/useI18n";
import { GAME_PATH } from "../utils/returnPath";
import hero from "../assets/surfclean-hero.webp";
import stepExploreImg from "../assets/brandak/brandak-scr-onb-explore-chl4UMzBx3zw.png";
import stepTuneImg from "../assets/brandak/brandak-scr-onb-tune-chl4UMzBx3zw.png";
import stepDataImg from "../assets/brandak/brandak-art-spot-data-chl4UMzBx3zw.png";
import communityImg from "../assets/brandak/brandak-art-spot-people-chl4UMzBx3zw.png";

const STEP_IMAGES = [stepExploreImg, stepTuneImg, stepDataImg];

export default function Home() {
  const { user } = useAuth();
  const { t } = useI18n();
  usePageMeta(t.home.metaTitle, t.home.metaDescription);

  return (
    <>
      <section className="sc-hero rounded-4 p-4 p-md-5 mb-5">
        <Row className="align-items-center g-4">
          <Col md={7}>
            <h1 className="display-5 fw-bold">{t.home.heroTitle}</h1>
            <p className="lead">{t.home.heroLead}</p>
            <div className="d-flex flex-wrap gap-2">
              {user ? (
                <LinkButton to="/activite" size="lg">
                  {t.home.ctaActivity}
                </LinkButton>
              ) : (
                <LinkButton to="/inscription" size="lg">
                  {t.home.ctaSignup}
                </LinkButton>
              )}
              <LinkButton to="/statistiques" size="lg" variant="outline-primary">
                {t.home.ctaStats}
              </LinkButton>
            </div>
          </Col>
          <Col md={5} className="text-center">
            <img
              src={hero}
              alt={t.home.heroImageAlt}
              className="img-fluid sc-hero-img"
              width={640}
              height={510}
            />
          </Col>
        </Row>
      </section>

      <section aria-labelledby="comment-ca-marche" className="mb-5">
        <h2 id="comment-ca-marche" className="h3 mb-4">
          {t.home.howItWorksTitle}
        </h2>
        <Row xs={1} md={3} className="g-4">
          {t.home.steps.map((s, i) => (
            <Col key={s.title}>
              <Card className="h-100 border-0 shadow-sm">
                <Card.Body>
                  <div className="d-flex align-items-center justify-content-between gap-3 mb-2">
                    <span className="sc-step" aria-hidden="true">
                      {i + 1}
                    </span>
                    <img
                      src={STEP_IMAGES[i]}
                      alt=""
                      width={96}
                      height={96}
                      loading="lazy"
                      className="sc-step-img"
                    />
                  </div>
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

      <section aria-labelledby="bug-matrice" className="mb-5">
        <Card className="sc-game-card border-0 shadow-sm rounded-4">
          <Card.Body className="p-4 p-md-5 d-flex flex-column flex-md-row align-items-md-center gap-4">
            <span
              className="sc-game-badge flex-shrink-0 align-self-start align-self-md-center"
              aria-hidden="true"
            >
              {"</>"}
            </span>
            <div className="flex-grow-1">
              <h2 id="bug-matrice" className="h3 mb-2">
                {t.home.gameTitle}
              </h2>
              <p className="mb-0">{t.home.gameText}</p>
            </div>
            {/* Application séparée : vrai lien, pas une route React */}
            <a
              href={GAME_PATH}
              className="btn btn-success btn-lg flex-shrink-0 align-self-start align-self-md-center"
            >
              {t.home.gameCta}
            </a>
          </Card.Body>
        </Card>
      </section>

      <section aria-labelledby="tunisia-initiative" className="sc-surfrider rounded-4 p-4 mb-5">
        <div className="d-flex flex-column flex-md-row align-items-md-center gap-4">
          <div className="flex-grow-1">
            <h2 id="tunisia-initiative" className="h3">
              {t.home.aboutTitle}
            </h2>
            <p>{t.home.aboutP1}</p>
            <p>{t.home.aboutP2}</p>
            <p className="small text-body-secondary mb-0">{t.home.aboutDisclaimer}</p>
          </div>
          <img
            src={communityImg}
            alt=""
            width={120}
            height={120}
            loading="lazy"
            className="sc-community-img shadow-sm flex-shrink-0 align-self-center"
          />
        </div>
      </section>

      <section aria-labelledby="team-last-bullet">
        <h2 id="team-last-bullet" className="h5">
          {t.home.teamTitle}
        </h2>
        <p className="mb-0">{t.home.teamDescription}</p>
      </section>
    </>
  );
}
