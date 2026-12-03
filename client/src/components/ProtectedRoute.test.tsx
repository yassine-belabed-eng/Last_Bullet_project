import { screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { fakeAuth, renderWithProviders } from "../test/render";
import ProtectedRoute from "./ProtectedRoute";

const page = (
  <ProtectedRoute>
    <h1>Contenu protégé</h1>
  </ProtectedRoute>
);

describe("ProtectedRoute", () => {
  test("sans session : redirige vers /connexion en mémorisant la page", () => {
    renderWithProviders(page, { path: "/activite", route: "/activite?x=1" });
    expect(screen.queryByText("Contenu protégé")).not.toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/connexion?retour=%2Factivite%3Fx%3D1",
    );
  });

  test("pendant la vérification de la session : indicateur de chargement", () => {
    renderWithProviders(page, {
      auth: fakeAuth({ loading: true }),
      path: "/activite",
      route: "/activite",
    });
    expect(screen.getByRole("status")).toHaveTextContent("Vérification de la session");
    expect(screen.queryByTestId("location")).not.toBeInTheDocument();
  });

  test("avec une session : affiche le contenu", () => {
    const user = { email: "a@b.fr", firstName: "Camille", lastName: "Martin" };
    renderWithProviders(page, { auth: fakeAuth({ user }), path: "/activite", route: "/activite" });
    expect(screen.getByRole("heading", { name: "Contenu protégé" })).toBeInTheDocument();
  });
});
