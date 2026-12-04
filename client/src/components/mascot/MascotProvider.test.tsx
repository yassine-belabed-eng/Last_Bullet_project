import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { Link, MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { AuthContext } from "../../auth/useAuth";
import { I18nProvider } from "../../i18n/I18nContext";
import { fakeAuth } from "../../test/render";
import { createMascotStore, PREFERENCES_KEY } from "./mascotStore";
import type { MascotPreferences } from "./mascotStore";
import { MascotProvider } from "./MascotProvider";

function memoryStorage(preferences: Partial<MascotPreferences>) {
  const data = new Map([
    [PREFERENCES_KEY, JSON.stringify({ welcomeSeen: true, level: "normal", ...preferences })],
  ]);
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

function Nav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav>
      <span data-testid="path">{pathname}</span>
      <Link to="/">Accueil</Link>
      <Link to="/statistiques">Statistiques</Link>
      <Link to="/plages">Plages</Link>
      <Link to="/plages/la-marsa">La Marsa</Link>
      <button type="button" onClick={() => navigate(-1)}>
        Précédent
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Suivant
      </button>
    </nav>
  );
}

function setup(preferences: Partial<MascotPreferences> = {}, route = "/") {
  const store = createMascotStore({ storage: memoryStorage(preferences) });
  render(
    <I18nProvider initialLocale="fr">
      <MemoryRouter initialEntries={[route]}>
        <AuthContext.Provider value={fakeAuth()}>
          <MascotProvider store={store}>
            <Nav />
          </MascotProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    </I18nProvider>,
  );
  const event = () => store.getSnapshot().message?.event;
  return { store, event, user: userEvent.setup() };
}

describe("mascotte : navigation dans l'application (sans rechargement)", () => {
  test("chaque changement de page affiche aussitôt le conseil de la nouvelle page", async () => {
    const { event, user } = setup();
    await user.click(screen.getByRole("link", { name: "Statistiques" }));
    expect(event()).toEqual({ type: "navigation", page: "stats" });
    // Juste après, sans attendre : la page suivante a son propre conseil
    await user.click(screen.getByRole("link", { name: "Plages" }));
    expect(event()).toEqual({ type: "navigation", page: "beaches" });
  });

  test("précédent / suivant du navigateur : le conseil suit la page", async () => {
    const { event, user } = setup();
    await user.click(screen.getByRole("link", { name: "Statistiques" }));
    await user.click(screen.getByRole("link", { name: "Plages" }));
    await user.click(screen.getByRole("button", { name: "Précédent" }));
    expect(screen.getByTestId("path")).toHaveTextContent("/statistiques");
    expect(event()).toEqual({ type: "navigation", page: "stats" });
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    expect(event()).toEqual({ type: "navigation", page: "beaches" });
  });

  test("page sans conseil : le conseil de la page précédente disparaît", async () => {
    const { event, user } = setup();
    await user.click(screen.getByRole("link", { name: "Statistiques" }));
    await user.click(screen.getByRole("link", { name: "Accueil" }));
    expect(event()).toBeUndefined();
  });

  test("fiche d'une plage (/plages/:slug) : conseil des plages", async () => {
    const { event, user } = setup();
    await user.click(screen.getByRole("link", { name: "La Marsa" }));
    expect(event()).toEqual({ type: "navigation", page: "beaches" });
  });

  test("un message plus important n'est pas écrasé ; le conseil suit dès qu'il est fermé", async () => {
    const { store, event, user } = setup();
    act(() => void store.publish({ type: "loginSuccess", firstName: "Amira" }));
    await user.click(screen.getByRole("link", { name: "Statistiques" }));
    expect(event()?.type).toBe("loginSuccess");
    act(() => store.dismiss());
    expect(event()).toEqual({ type: "navigation", page: "stats" });
  });

  test("le conseil en attente est oublié si l'utilisateur change encore de page", async () => {
    const { store, event, user } = setup();
    act(() => void store.publish({ type: "loginSuccess", firstName: "Amira" }));
    await user.click(screen.getByRole("link", { name: "Statistiques" }));
    await user.click(screen.getByRole("link", { name: "Accueil" }));
    act(() => store.dismiss());
    expect(event()).toBeUndefined();
  });

  test("préférences respectées : discret ou silencieux, aucun conseil", async () => {
    const discreet = setup({ level: "discreet" });
    await discreet.user.click(screen.getAllByRole("link", { name: "Statistiques" })[0]!);
    expect(discreet.event()).toBeUndefined();
  });

  test("silencieuse : aucun conseil", async () => {
    const { event, user } = setup({ muted: true });
    await user.click(screen.getByRole("link", { name: "Plages" }));
    expect(event()).toBeUndefined();
  });

  test("rafraîchissement sur une page : conseil affiché au chargement", () => {
    const { event } = setup({}, "/statistiques");
    expect(event()).toEqual({ type: "navigation", page: "stats" });
  });

  test("première visite : seul l'accueil s'affiche, sans conseil en attente", () => {
    const { store, event } = setup({ welcomeSeen: false }, "/statistiques");
    expect(event()).toEqual({ type: "welcome" });
    act(() => store.dismiss());
    expect(event()).toBeUndefined();
  });
});
