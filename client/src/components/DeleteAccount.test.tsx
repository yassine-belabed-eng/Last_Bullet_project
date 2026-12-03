import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { AuthProvider } from "../auth/AuthContext";
import { fakeAuth, renderWithProviders } from "../test/render";
import DeleteAccount from "./DeleteAccount";
import ProtectedRoute from "./ProtectedRoute";
import { ToastContext } from "./useToast";

const user = { email: "a@b.fr", firstName: "Camille", lastName: "Martin" };

function Where() {
  const l = useLocation();
  return <p data-testid="location">{l.pathname + l.search}</p>;
}

describe("suppression du compte", () => {
  test("mauvais mot de passe : message clair, la session reste ouverte", async () => {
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
  });

  test("avec le vrai AuthProvider : retour à l'accueil, pas à /connexion", async () => {
    vi.spyOn(api, "me").mockResolvedValue({ user });
    const del = vi.spyOn(api, "deleteAccount").mockResolvedValue(undefined);
    const u = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/compte"]}>
        <ToastContext.Provider value={{ notify: vi.fn() }}>
          <AuthProvider>
            <Routes>
              <Route
                path="/compte"
                element={
                  <ProtectedRoute>
                    <DeleteAccount />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Where />} />
            </Routes>
          </AuthProvider>
        </ToastContext.Provider>
      </MemoryRouter>,
    );
    await u.click(await screen.findByRole("button", { name: "Supprimer mon compte" }));
    await u.type(await screen.findByLabelText("Mot de passe"), "motdepasse123");
    await u.click(screen.getByRole("button", { name: "Supprimer définitivement" }));
    expect(del).toHaveBeenCalledWith("motdepasse123");
    expect(await screen.findByTestId("location")).toHaveTextContent(/^\/$/);
  });
});
