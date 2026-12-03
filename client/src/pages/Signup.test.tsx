import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ApiError } from "../api/client";
import { fakeAuth, renderWithProviders } from "../test/render";
import Signup from "./Signup";

async function fill(user: ReturnType<typeof userEvent.setup>, password = "motdepasse123") {
  await user.type(screen.getByLabelText("Prénom"), "Camille");
  await user.type(screen.getByLabelText("Nom"), "Martin");
  await user.type(screen.getByLabelText("Adresse mail"), "camille@example.fr");
  await user.type(screen.getByLabelText(/^Mot de passe/), password);
  await user.type(screen.getByLabelText("Confirmation du mot de passe"), password);
}

describe("formulaire d'inscription", () => {
  test("formulaire vide : une erreur par champ, rien n'est envoyé", async () => {
    const auth = fakeAuth();
    const user = userEvent.setup();
    renderWithProviders(<Signup />, { auth });
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(screen.getByText("Indiquez votre prénom.")).toBeInTheDocument();
    expect(screen.getByText("Adresse mail invalide.")).toBeInTheDocument();
    expect(screen.getByText("8 caractères minimum.")).toBeInTheDocument();
    expect(
      screen.getByText("Vous devez accepter la politique de confidentialité."),
    ).toBeInTheDocument();
    expect(auth.signup).not.toHaveBeenCalled();
  });

  test("sans consentement : refusé ; le lien mène à la page Confidentialité", async () => {
    const auth = fakeAuth();
    const user = userEvent.setup();
    renderWithProviders(<Signup />, { auth });
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(
      screen.getByText("Vous devez accepter la politique de confidentialité."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "politique de confidentialité" })).toHaveAttribute(
      "href",
      "/confidentialite",
    );
    expect(auth.signup).not.toHaveBeenCalled();
  });

  test("mots de passe différents : erreur sur la confirmation", async () => {
    const auth = fakeAuth();
    const user = userEvent.setup();
    renderWithProviders(<Signup />, { auth });
    await fill(user);
    await user.type(screen.getByLabelText("Confirmation du mot de passe"), "x");
    await user.click(screen.getByLabelText(/J'ai lu la/));
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(screen.getByText("Les mots de passe ne correspondent pas.")).toBeInTheDocument();
    expect(auth.signup).not.toHaveBeenCalled();
  });

  test("formulaire valide : envoie les données avec consent: true", async () => {
    const auth = fakeAuth({
      signup: vi.fn().mockResolvedValue({
        email: "camille@example.fr",
        firstName: "Camille",
        lastName: "Martin",
      }),
    });
    const user = userEvent.setup();
    const { notify } = renderWithProviders(<Signup />, { auth });
    await fill(user);
    await user.click(screen.getByLabelText(/J'ai lu la/));
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(auth.signup).toHaveBeenCalledWith({
      userFirstName: "Camille",
      userLastName: "Martin",
      userEmail: "camille@example.fr",
      userPassword: "motdepasse123",
      userPasswordConf: "motdepasse123",
      consent: true,
    });
    expect(notify).toHaveBeenCalled();
    expect(await screen.findByTestId("location")).toHaveTextContent("/activite");
  });

  test("email déjà utilisé : message clair renvoyé par le serveur", async () => {
    const auth = fakeAuth({
      signup: vi.fn().mockRejectedValue(new ApiError(400, { code: "EMAIL_ALREADY_USED" })),
    });
    const user = userEvent.setup();
    renderWithProviders(<Signup />, { auth });
    await fill(user);
    await user.click(screen.getByLabelText(/J'ai lu la/));
    await user.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cette adresse mail est déjà utilisée.",
    );
  });
});
