import Button from "react-bootstrap/Button";
import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import NavDropdown from "react-bootstrap/NavDropdown";
import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";
import { useToast } from "./useToast";
import { GAME_PATH } from "../utils/returnPath";
import logo from "../assets/surfclean-logo.webp";

/** Barre de navigation unique de l'application. */
export default function AppNavbar() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const { locale, toggleLocale, t } = useI18n();

  async function handleLogout() {
    await logout(); // revient à l'accueil
    notify(t.nav.loggedOutToast, "info");
  }

  return (
    <Navbar expand="md" className="sc-navbar" collapseOnSelect>
      <Container>
        <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2">
          <img src={logo} width={56} height={45} alt="" />
          <span className="fw-bold">{t.siteName}</span>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="navbar-principale" aria-label={t.nav.openMenu} />
        <Navbar.Collapse id="navbar-principale">
          <Nav className="me-auto">
            <Nav.Link as={NavLink} to="/" end>
              {t.nav.home}
            </Nav.Link>
            <Nav.Link as={NavLink} to="/activite">
              {t.nav.activity}
            </Nav.Link>
            <Nav.Link as={NavLink} to="/statistiques">
              {t.nav.stats}
            </Nav.Link>
            <Nav.Link as={NavLink} to="/plages">
              {t.nav.beaches}
            </Nav.Link>
            <Nav.Link as={NavLink} to="/verificateur">
              {t.nav.factCheck}
            </Nav.Link>
            {/* Jeu servi par une autre application : lien classique */}
            <Nav.Link href={GAME_PATH}>{t.nav.game}</Nav.Link>
          </Nav>
          <Nav className="align-items-md-center gap-md-2">
            <Button
              variant="outline-light"
              size="sm"
              className="my-2 my-md-0"
              onClick={toggleLocale}
              aria-label={t.nav.languageLabel}
              lang={locale === "fr" ? "ar" : "fr"}
            >
              {locale === "fr" ? t.nav.switchToAr : t.nav.switchToFr}
            </Button>
            {user ? (
              <NavDropdown
                title={`${user.firstName} ${user.lastName}`}
                id="menu-compte"
                align="end"
              >
                <NavDropdown.Item as={Link} to="/mes-activites">
                  {t.nav.myActivities}
                </NavDropdown.Item>
                <NavDropdown.Item as={Link} to="/tableau-de-bord">
                  {t.nav.dashboard}
                </NavDropdown.Item>
                <NavDropdown.Item as={Link} to="/compte">
                  {t.nav.account}
                </NavDropdown.Item>
                <NavDropdown.Divider />
                <NavDropdown.Item as="button" onClick={handleLogout}>
                  {t.nav.logout}
                </NavDropdown.Item>
              </NavDropdown>
            ) : (
              <>
                <Nav.Link as={NavLink} to="/connexion">
                  {t.nav.login}
                </Nav.Link>
                <Nav.Link as={NavLink} to="/inscription">
                  {t.nav.signup}
                </Nav.Link>
              </>
            )}
            {user?.role === "admin" && (
              <Nav.Link as={NavLink} to="/admin">
                {t.nav.admin}
              </Nav.Link>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
