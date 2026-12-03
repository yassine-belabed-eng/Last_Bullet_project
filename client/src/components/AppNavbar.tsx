import Container from "react-bootstrap/Container";
import Nav from "react-bootstrap/Nav";
import Navbar from "react-bootstrap/Navbar";
import NavDropdown from "react-bootstrap/NavDropdown";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { useToast } from "./useToast";
import logo from "../assets/surfclean-logo.webp";

/** Barre de navigation unique de l'application. */
export default function AppNavbar() {
  const { user, logout } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  async function handleLogout() {
    // Quitte d'abord une éventuelle page protégée (sinon redirection
    // vers /connexion?retour=…)
    navigate("/");
    await logout();
    notify("Vous êtes déconnecté.", "info");
  }

  return (
    <Navbar expand="md" className="sc-navbar" collapseOnSelect>
      <Container>
        <Navbar.Brand as={Link} to="/" className="d-flex align-items-center gap-2">
          <img src={logo} width={56} height={45} alt="" />
          <span className="fw-bold">SurfClean</span>
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="navbar-principale" aria-label="Ouvrir le menu" />
        <Navbar.Collapse id="navbar-principale">
          <Nav className="me-auto">
            <Nav.Link as={NavLink} to="/" end>
              Accueil
            </Nav.Link>
            <Nav.Link as={NavLink} to="/activite">
              Mon activité
            </Nav.Link>
            <Nav.Link as={NavLink} to="/statistiques">
              Statistiques
            </Nav.Link>
          </Nav>
          <Nav>
            {user ? (
              <NavDropdown
                title={`${user.firstName} ${user.lastName}`}
                id="menu-compte"
                align="end"
              >
                <NavDropdown.Item as={Link} to="/compte">
                  Mon compte
                </NavDropdown.Item>
                <NavDropdown.Divider />
                <NavDropdown.Item as="button" onClick={handleLogout}>
                  Déconnexion
                </NavDropdown.Item>
              </NavDropdown>
            ) : (
              <>
                <Nav.Link as={NavLink} to="/connexion">
                  Connexion
                </Nav.Link>
                <Nav.Link as={NavLink} to="/inscription">
                  Inscription
                </Nav.Link>
              </>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
