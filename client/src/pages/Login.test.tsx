import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { fakeAuth, renderWithProviders } from "../test/render";
import Login from "./Login";

const USER = { email: "a@b.fr", firstName: "Camille", lastName: "Martin", role: "user" as const };

function mockAssign() {
  const assign = vi.fn();
  vi.stubGlobal("location", { ...window.location, assign });
  return assign;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Connexion : retour vers le jeu", () => {
  test("après connexion, rechargement complet vers /bug-matrice/", async () => {
    const assign = mockAssign();
    const login = vi.fn().mockResolvedValue(USER);
    renderWithProviders(<Login />, {
      auth: fakeAuth({ login }),
      path: "/connexion",
      route: "/connexion?retour=%2Fbug-matrice%2F",
    });
    await userEvent.type(screen.getByLabelText("Adresse mail"), "a@b.fr");
    await userEvent.type(screen.getByLabelText("Mot de passe"), "motdepasse");
    await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    expect(login).toHaveBeenCalled();
    expect(assign).toHaveBeenCalledWith("/bug-matrice/");
  });

  test("déjà connecté : renvoyé directement vers le jeu", () => {
    const assign = mockAssign();
    renderWithProviders(<Login />, {
      auth: fakeAuth({ user: USER }),
      path: "/connexion",
      route: "/connexion?retour=%2Fbug-matrice%2Fgame.html",
    });
    expect(assign).toHaveBeenCalledWith("/bug-matrice/game.html");
  });

  test("retour vers un autre site refusé", () => {
    const assign = mockAssign();
    renderWithProviders(<Login />, {
      auth: fakeAuth({ user: USER }),
      path: "/connexion",
      route: "/connexion?retour=%2F%5Cevil.example",
    });
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByTestId("location")).toHaveTextContent("/activite");
  });

  test("retour interne : navigation React habituelle", () => {
    const assign = mockAssign();
    renderWithProviders(<Login />, {
      auth: fakeAuth({ user: USER }),
      path: "/connexion",
      route: "/connexion?retour=%2Fstatistiques",
    });
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByTestId("location")).toHaveTextContent("/statistiques");
  });
});
