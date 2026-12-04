import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { renderWithProviders } from "../../test/render";
import MascotDock from "./MascotDock";

// jsdom n'a pas WebGL : la scène 3D est remplacée par un élément simple
vi.mock("./three/MascotStage", () => ({
  default: ({ onReady }: { onReady: () => void }) => {
    queueMicrotask(onReady);
    return <canvas data-testid="scene" aria-hidden="true" />;
  },
}));

function setup(locale: "fr" | "ar" = "fr") {
  const user = userEvent.setup();
  const view = renderWithProviders(<MascotDock />, { locale });
  return { user, ...view };
}

describe("mascotte", () => {
  test("la figurine est un bouton accessible, sans élément interactif à l'intérieur", async () => {
    setup();
    const figure = screen.getByRole("button", {
      name: "Charlot, la mascotte en 3D : appuyez pour le faire réagir",
    });
    expect(await within(figure).findByTestId("scene")).toBeInTheDocument();
    expect(figure.querySelectorAll("a, button, input, select, textarea")).toHaveLength(0);
    expect(figure).toHaveAccessibleDescription(/chapeau melon/);
  });

  test("un événement réel s'affiche avec un lien interne, hors du bouton de la figurine", async () => {
    const { mascot } = setup();
    act(() => void mascot.publish({ type: "activitySaved" }));
    expect(
      screen.getAllByText("Session enregistrée. Merci pour votre contribution !").length,
    ).toBeGreaterThan(0);
    const link = screen.getByRole("link", { name: "Voir mes activités" });
    expect(link).toHaveAttribute("href", "/mes-activites");
    expect(link.closest("button")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Session enregistrée");
  });

  test("le message se ferme", async () => {
    const { user, mascot } = setup();
    act(() => void mascot.publish({ type: "profileSaved" }));
    await user.click(screen.getByRole("button", { name: "Fermer le message" }));
    expect(screen.queryByText("Votre profil est à jour.", { selector: "p" })).toBeNull();
    expect(mascot.getSnapshot().message).toBeNull();
  });

  test("cliquer sur la figurine : une réplique", async () => {
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: /appuyez pour le faire réagir/ }));
    expect(
      screen.getByText("Bonjour ! Une session sur la plage aujourd'hui ?", { selector: "p" }),
    ).toBeInTheDocument();
  });

  test("réglages : masquer puis réafficher ; mode discret par défaut", async () => {
    const { user, mascot } = setup();
    await user.click(screen.getByRole("button", { name: "Réglages de Charlot" }));
    const dialog = await screen.findByRole("dialog", { name: "Réglages de Charlot" });
    expect(within(dialog).getByRole("radio", { name: /Discret/ })).toBeChecked();
    await user.click(within(dialog).getByRole("radio", { name: /Normal/ }));
    expect(mascot.getSnapshot().preferences.level).toBe("normal");
    await user.click(within(dialog).getByRole("switch", { name: "Afficher Charlot" }));
    await user.click(within(dialog).getByRole("button", { name: "Fermer" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByRole("button", { name: /appuyez pour le faire réagir/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Afficher Charlot" }));
    expect(
      screen.getByRole("button", { name: /appuyez pour le faire réagir/ }),
    ).toBeInTheDocument();
  });

  test("silencieuse : aucun message ; danser ne publie rien", async () => {
    const { user, mascot } = setup();
    act(() => mascot.updatePreferences({ muted: true }));
    act(() => void mascot.publish({ type: "activitySaved" }));
    await user.click(screen.getByRole("button", { name: "Faire danser Charlot" }));
    expect(mascot.getSnapshot().message).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  test("arabe : textes traduits et page en RTL", async () => {
    const { mascot } = setup("ar");
    expect(document.documentElement.dir).toBe("rtl");
    act(() => void mascot.publish({ type: "activityDeleted" }));
    expect(screen.getByText("تم حذف الجلسة.", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "إعدادات شارلو" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "التميمة المساعدة" })).toBeInTheDocument();
  });
});
