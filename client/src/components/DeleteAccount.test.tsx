import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ApiError } from "../api/client";
import { fakeAuth, renderWithProviders } from "../test/render";
import DeleteAccount from "./DeleteAccount";
import ProtectedRoute from "./ProtectedRoute";

const user = { email: "a@b.fr", firstName: "Camille", lastName: "Martin" };

describe("suppression du compte", () => {
  test("mauvais mot de passe : message, la session reste ouverte", async () => {
    const auth = fakeAuth({
      user,
      deleteAccount: vi.fn().mockRejectedValue(new ApiError(401, { code: "INVALID_CREDENTIALS" })),
    });
    const u = userEvent.setup();
    renderWithProviders(<DeleteAccount />, { auth });
    await u.click(screen.getByRole("button", { name: "Supprimer mon compte" }));
    await u.type(await screen.findByLabelText("Mot de passe"), "faux");
    await u.click(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Mot de passe incorrect.");
    expect(auth.sessionExpired).not.toHaveBeenCalled();
  });

  test("succès depuis une page protégée : retour à l'accueil, pas à /connexion", async () => {
    const auth = fakeAuth({ user, deleteAccount: vi.fn().mockResolvedValue(undefined) });
    const u = userEvent.setup();
    renderWithProviders(
      <ProtectedRoute>
        <DeleteAccount />
      </ProtectedRoute>,
      { auth, path: "/compte", route: "/compte" },
    );
    await u.click(screen.getByRole("button", { name: "Supprimer mon compte" }));
    await u.type(await screen.findByLabelText("Mot de passe"), "motdepasse123");
    await u.click(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(auth.deleteAccount).toHaveBeenCalledWith("motdepasse123");
    expect(await screen.findByTestId("location")).toHaveTextContent(/^\/$/);
    expect(auth.sessionExpired).toHaveBeenCalled();
  });
});
