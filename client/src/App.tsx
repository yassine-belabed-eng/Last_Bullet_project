import { lazy, Suspense } from "react";
import Container from "react-bootstrap/Container";
import { Navigate, Route, Routes } from "react-router-dom";
import AppNavbar from "./components/AppNavbar";
import Footer from "./components/Footer";
import LoadingState from "./components/LoadingState";
import MascotDock from "./components/mascot/MascotDock";
import ProtectedRoute from "./components/ProtectedRoute";
import { useI18n } from "./i18n/useI18n";

// Pages chargées à la demande (un fichier JS par page)
const Home = lazy(() => import("./pages/Home"));
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const Activity = lazy(() => import("./pages/Activity"));
const Stats = lazy(() => import("./pages/Stats"));
const MyActivities = lazy(() => import("./pages/MyActivities"));
const EditActivity = lazy(() => import("./pages/EditActivity"));
const Account = lazy(() => import("./pages/Account"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Beaches = lazy(() => import("./pages/Beaches"));
const BeachDetail = lazy(() => import("./pages/BeachDetail"));
const Admin = lazy(() => import("./pages/Admin"));
const FactCheck = lazy(() => import("./pages/FactCheck"));
const LegalNotice = lazy(() => import("./pages/LegalNotice"));
const Privacy = lazy(() => import("./pages/Privacy"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  const { t } = useI18n();
  return (
    <div className="d-flex flex-column min-vh-100">
      <a href="#contenu" className="visually-hidden-focusable sc-skip-link">
        {t.skipToContent}
      </a>
      <AppNavbar />
      <main id="contenu" className="flex-grow-1 py-4" tabIndex={-1}>
        <Container>
          <Suspense fallback={<LoadingState />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/connexion" element={<Login />} />
              <Route path="/inscription" element={<Signup />} />
              <Route
                path="/activite"
                element={
                  <ProtectedRoute>
                    <Activity />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mes-activites"
                element={
                  <ProtectedRoute>
                    <MyActivities />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/mes-activites/:id"
                element={
                  <ProtectedRoute>
                    <EditActivity />
                  </ProtectedRoute>
                }
              />
              <Route path="/statistiques" element={<Stats />} />
              <Route path="/plages" element={<Beaches />} />
              <Route path="/plages/:slug" element={<BeachDetail />} />
              <Route path="/verificateur" element={<FactCheck />} />
              <Route
                path="/tableau-de-bord"
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <Admin />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/compte"
                element={
                  <ProtectedRoute>
                    <Account />
                  </ProtectedRoute>
                }
              />
              <Route path="/mentions-legales" element={<LegalNotice />} />
              <Route path="/confidentialite" element={<Privacy />} />
              {/* Anciennes URL de la version 1.x */}
              <Route path="/donnees" element={<Navigate to="/statistiques" replace />} />
              <Route path="/utilisateur" element={<Navigate to="/compte" replace />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Container>
      </main>
      <Footer />
      <MascotDock />
    </div>
  );
}
