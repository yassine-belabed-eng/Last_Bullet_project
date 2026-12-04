import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { api, ApiError } from "../api/client";
import type { MyActivity } from "../api/types";
import { fakeAuth, renderWithProviders } from "../test/render";
import MyActivities from "./MyActivities";
import EditActivity from "./EditActivity";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      myActivities: vi.fn(),
      myActivity: vi.fn(),
      updateActivity: vi.fn(),
      deleteActivity: vi.fn(),
      products: vi.fn().mockResolvedValue({
        products: [
          { id: 1, name: "Crème solaire", category: "utilise" },
          { id: 6, name: "Cigarette", category: "detecte" },
        ],
      }),
      spots: vi.fn().mockResolvedValue({ spots: [] }),
    },
  };
});

const activity = (id: number, overrides: Partial<MyActivity> = {}): MyActivity => ({
  id,
  spot: { id: 3, name: "La Marsa", address: "Plage de La Marsa", slug: "la-marsa" },
  dateBegin: "202306011000",
  dateEnd: "202306011200",
  nbBathers: 4,
  nbFishingBoat: 1,
  nbPleasureBoat: 1,
  nbSailBoat: 0,
  products: ["Crème solaire"],
  detectedProducts: ["Cigarette"],
  detectedOther: "",
  ...overrides,
});

const mocked = vi.mocked(api);
beforeEach(() => {
  vi.clearAllMocks();
});

describe("Mes activités", () => {
  test("liste les activités avec date, plage, fréquentation et pollutions", async () => {
    mocked.myActivities.mockResolvedValue({
      activities: [activity(7)],
      page: 1,
      pageSize: 10,
      total: 1,
    });
    renderWithProviders(<MyActivities />, { path: "/mes-activites", route: "/mes-activites" });
    const row = (await screen.findByText("La Marsa")).closest("tr")!;
    expect(within(row).getByText("01/06/2023 10:00–12:00")).toBeInTheDocument();
    expect(within(row).getByText("4 baigneur(s), 2 bateau(x)")).toBeInTheDocument();
    expect(within(row).getByText("Cigarette")).toBeInTheDocument();
    expect(
      within(row).getByRole("link", { name: "Modifier la session du 01/06/2023 à La Marsa" }),
    ).toHaveAttribute("href", "/mes-activites/7");
    expect(screen.getByText("Page 1 sur 1 (1 session(s))")).toBeInTheDocument();
    expect(screen.getByText("Badge « Premier pas côtier » débloqué")).toBeInTheDocument();
  });

  test("liste vide : message et lien vers une nouvelle session", async () => {
    mocked.myActivities.mockResolvedValue({ activities: [], page: 1, pageSize: 10, total: 0 });
    renderWithProviders(<MyActivities />, { path: "/mes-activites", route: "/mes-activites" });
    expect(
      await screen.findByText("Vous n'avez encore enregistré aucune session."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Nouvelle session" })).toHaveAttribute(
      "href",
      "/activite",
    );
    expect(screen.getByRole("link", { name: "Enregistrer ma première session" })).toHaveAttribute(
      "href",
      "/activite",
    );
  });

  test("pagination : la page suivante est demandée", async () => {
    mocked.myActivities.mockResolvedValue({
      activities: [activity(7)],
      page: 1,
      pageSize: 10,
      total: 15,
    });
    const user = userEvent.setup();
    renderWithProviders(<MyActivities />, { path: "/mes-activites", route: "/mes-activites" });
    await screen.findByText("Page 1 sur 2 (15 session(s))");
    expect(screen.getByRole("button", { name: "Précédent" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Suivant" }));
    await waitFor(() => expect(mocked.myActivities).toHaveBeenLastCalledWith(2, expect.anything()));
  });

  test("suppression : confirmation dans une modale, puis rechargement", async () => {
    mocked.myActivities
      .mockResolvedValueOnce({ activities: [activity(7)], page: 1, pageSize: 10, total: 1 })
      .mockResolvedValue({ activities: [], page: 1, pageSize: 10, total: 0 });
    mocked.deleteActivity.mockResolvedValue(undefined);
    const user = userEvent.setup();
    const { notify, mascot } = renderWithProviders(<MyActivities />, {
      path: "/mes-activites",
      route: "/mes-activites",
    });
    await user.click(
      await screen.findByRole("button", { name: "Supprimer la session du 01/06/2023 à La Marsa" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(mocked.deleteActivity).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Supprimer définitivement" }));
    expect(mocked.deleteActivity).toHaveBeenCalledWith(7);
    expect(notify).toHaveBeenCalledWith("Session supprimée.", "info");
    // La mascotte confirme seulement après la réponse de l'API
    expect(mascot.getSnapshot().message?.event).toEqual({ type: "activityDeleted" });
    expect(
      await screen.findByText("Vous n'avez encore enregistré aucune session."),
    ).toBeInTheDocument();
  });

  test("session expirée : sessionExpired est appelé", async () => {
    mocked.myActivities.mockRejectedValue(new ApiError(401, { code: "UNAUTHORIZED_CONNECTION" }));
    const auth = fakeAuth();
    renderWithProviders(<MyActivities />, {
      path: "/mes-activites",
      route: "/mes-activites",
      auth,
    });
    await waitFor(() => expect(auth.sessionExpired).toHaveBeenCalled());
  });

  test("affichage en arabe", async () => {
    mocked.myActivities.mockResolvedValue({
      activities: [activity(7)],
      page: 1,
      pageSize: 10,
      total: 1,
    });
    renderWithProviders(<MyActivities />, {
      path: "/mes-activites",
      route: "/mes-activites",
      locale: "ar",
    });
    expect(await screen.findByRole("heading", { name: "أنشطتي" })).toBeInTheDocument();
    expect(screen.getByText("أعقاب السجائر")).toBeInTheDocument();
  });
});

describe("Modifier une activité", () => {
  const route = { path: "/mes-activites/:id", route: "/mes-activites/7" };

  test("formulaire prérempli, envoi par PUT puis retour à la liste", async () => {
    mocked.myActivity.mockResolvedValue({ activity: activity(7) });
    mocked.updateActivity.mockResolvedValue({ ok: "ok", activityId: 7 });
    const user = userEvent.setup();
    const { notify } = renderWithProviders(<EditActivity />, route);
    await screen.findByLabelText("Crème solaire");
    expect(mocked.myActivity).toHaveBeenCalledWith(7);
    expect(screen.getByLabelText("Date")).toHaveValue("2023-06-01");
    expect(screen.getByLabelText("Début")).toHaveValue("10:00");
    expect(screen.getByLabelText("Crème solaire")).toBeChecked();
    expect(screen.getByLabelText("Cigarette")).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));
    await waitFor(() => expect(mocked.updateActivity).toHaveBeenCalled());
    expect(mocked.updateActivity.mock.calls[0]).toEqual([
      7,
      expect.objectContaining({
        dateBegin: "202306011000",
        dateEnd: "202306011200",
        spotName: "La Marsa",
        nbBathers: 4,
        products: ["Crème solaire"],
        detectedProducts: ["Cigarette"],
      }),
    ]);
    expect(notify).toHaveBeenCalledWith("Session modifiée.");
    expect(await screen.findByTestId("location")).toHaveTextContent("/mes-activites");
  });

  test("activité d'un autre utilisateur ou inexistante : message d'erreur", async () => {
    mocked.myActivity.mockRejectedValue(new ApiError(404, { code: "NOT_FOUND" }));
    renderWithProviders(<EditActivity />, route);
    expect(await screen.findByText("Élément introuvable.")).toBeInTheDocument();
  });

  test("session sur plusieurs jours : date de fin préremplie et conservée", async () => {
    mocked.myActivity.mockResolvedValue({
      activity: activity(7, { dateEnd: "202306020100" }),
    });
    mocked.updateActivity.mockResolvedValue({ ok: "ok", activityId: 7 });
    const user = userEvent.setup();
    renderWithProviders(<EditActivity />, route);

    await screen.findByLabelText("Crème solaire");
    expect(screen.getByLabelText("Date")).toHaveValue("2023-06-01");
    expect(screen.getByLabelText("Date de fin (si le lendemain)")).toHaveValue("2023-06-02");
    expect(screen.getByLabelText("Fin")).toHaveValue("01:00");

    await user.click(screen.getByRole("button", { name: "Enregistrer les modifications" }));
    await waitFor(() => expect(mocked.updateActivity).toHaveBeenCalled());
    expect(mocked.updateActivity.mock.calls[0]).toEqual([
      7,
      expect.objectContaining({ dateBegin: "202306011000", dateEnd: "202306020100" }),
    ]);
  });
});
