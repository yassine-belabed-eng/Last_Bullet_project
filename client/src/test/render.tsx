import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { vi } from "vitest";
import { AuthContext } from "../auth/useAuth";
import type { AuthState } from "../auth/useAuth";
import { ToastContext } from "../components/useToast";
import { createMascotStore } from "../components/mascot/mascotStore";
import { MascotContext } from "../components/mascot/useMascot";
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

/** Rendu avec routeur, session, langue, notifications et mascotte factices. */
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
  // Mascotte en mémoire seulement (aucun localStorage) : les tests lisent ses messages
  const mascot = createMascotStore({ storage: null });
  const result = render(
    <I18nProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[route]}>
        <ToastContext.Provider value={{ notify }}>
          <AuthContext.Provider value={auth}>
            <MascotContext.Provider value={mascot}>
              <Routes>
                <Route path={path} element={ui} />
                <Route path="*" element={<LocationProbe />} />
              </Routes>
            </MascotContext.Provider>
          </AuthContext.Provider>
        </ToastContext.Provider>
      </MemoryRouter>
    </I18nProvider>,
  );
  return { ...result, notify, auth, mascot };
}
