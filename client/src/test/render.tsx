import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { AuthContext } from "../auth/useAuth";
import type { AuthState } from "../auth/useAuth";
import { ToastContext } from "../components/useToast";
import { I18nProvider } from "../i18n/I18nContext";
import type { Locale } from "../i18n/types";

/** Session factice pour les tests. */
export function fakeAuth(overrides: Partial<AuthState> = {}): AuthState {
  return {
    user: null,
    loading: false,
    login: vi.fn(),
    signup: vi.fn(),
    updateProfile: vi.fn(),
    logout: vi.fn(),
    deleteAccount: vi.fn(),
    sessionExpired: vi.fn(),
    ...overrides,
  };
}

/** Affiche l'URL courante (pour vérifier les redirections). */
function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{location.pathname + location.search}</div>;
}

/** Rendu avec routeur, session, langue et notifications factices. */
export function renderWithProviders(
  ui: ReactElement,
  {
    auth = fakeAuth(),
    path = "/",
    route = "/",
    locale = "fr",
  }: { auth?: AuthState; path?: string; route?: string; locale?: Locale } = {},
) {
  const notify = vi.fn();
  const result = render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[route]}>
        <ToastContext.Provider value={{ notify }}>
          <AuthContext.Provider value={auth}>
            <Routes>
              <Route path={path} element={ui} />
              <Route path="*" element={<LocationProbe />} />
            </Routes>
          </AuthContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>
    </I18nProvider>,
  );
  return { ...result, notify, auth };
}
