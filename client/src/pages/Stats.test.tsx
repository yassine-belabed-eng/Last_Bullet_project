import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../api/client";
import { renderWithProviders } from "../test/render";
import Stats from "./Stats";

// Chart.js a besoin d'un canvas : le graphique est remplacé par un div
vi.mock("react-chartjs-2", () => ({ Bar: () => <div data-testid="graphique" /> }));

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      spots: vi.fn(),
      sessionsByMonth: vi.fn(),
      productsBySpot: vi.fn(),
      productsByUser: vi.fn(),
      attendanceBySpot: vi.fn(),
      pollutionComments: vi.fn(),
    },
  };
});

const mocked = vi.mocked(api);
beforeEach(() => {
  vi.clearAllMocks();
  mocked.spots.mockResolvedValue({
    spots: [
      { id: 3, name: "La Marsa", address: "Tunis", slug: "la-marsa" },
      { id: 5, name: "Bizerte", address: "Bizerte", slug: "bizerte" },
    ],
  });
  mocked.sessionsByMonth.mockResolvedValue({ records: [{ month: "2023-06", count: 2 }] });
  mocked.productsBySpot.mockResolvedValue({ records: [] });
  mocked.productsByUser.mockResolvedValue({ records: [] });
  mocked.attendanceBySpot.mockResolvedValue({
    records: [
      {
        spotId: 3,
        spot: "La Marsa",
        sessions: 2,
        bathers: 12,
        fishingBoats: 1,
        pleasureBoats: 2,
        sailBoats: 0,
      },
    ],
  });
  mocked.pollutionComments.mockResolvedValue({
    comments: [
      {
        spotId: 3,
        spot: "La Marsa",
        date: "2023-06-01",
        comment: "<img src=x onerror=alert(1)> filet",
      },
    ],
  });
});

describe("Statistiques", () => {
  test("la liste des plages vient de l'API /spots", async () => {
    renderWithProviders(<Stats />, { path: "/statistiques", route: "/statistiques" });
    const select = await screen.findByLabelText("Plage");
    await waitFor(() => expect(select).toBeEnabled());
    expect([...(select as HTMLSelectElement).options].map((o) => o.textContent)).toEqual([
      "Tous",
      "Bizerte",
      "La Marsa",
    ]);
  });

  test("commentaire affiché comme du texte, jamais interprété en HTML", async () => {
    const { container } = renderWithProviders(<Stats />, {
      path: "/statistiques",
      route: "/statistiques",
    });
    expect(await screen.findByText("<img src=x onerror=alert(1)> filet")).toBeInTheDocument();
    expect(container.querySelector("img[src=x]")).toBeNull();
    expect(screen.getByText("01/06/2023")).toHaveAttribute("dateTime", "2023-06-01");
  });

  test("changer de plage et de période recharge toutes les statistiques avec le filtre", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Stats />, { path: "/statistiques", route: "/statistiques" });
    const select = await screen.findByLabelText("Plage");
    await waitFor(() => expect(select).toBeEnabled());
    await user.selectOptions(select, "3");
    fireEvent.change(screen.getByLabelText("Du"), { target: { value: "2023-06-01" } });
    const expected = { spotId: 3, from: "2023-06-01", to: undefined };
    for (const fn of [
      mocked.sessionsByMonth,
      mocked.productsBySpot,
      mocked.productsByUser,
      mocked.attendanceBySpot,
      mocked.pollutionComments,
    ]) {
      await waitFor(() => expect(fn).toHaveBeenLastCalledWith(expected));
    }
  });

  test("période incohérente : message, pas de nouvelle requête", async () => {
    renderWithProviders(<Stats />, { path: "/statistiques", route: "/statistiques" });
    await screen.findByText("<img src=x onerror=alert(1)> filet");
    fireEvent.change(screen.getByLabelText("Du"), { target: { value: "2023-06-30" } });
    await waitFor(() => expect(mocked.sessionsByMonth).toHaveBeenCalledTimes(2));
    fireEvent.change(screen.getByLabelText("Au"), { target: { value: "2023-06-01" } });
    expect(
      await screen.findByText("La date de fin doit être après la date de début."),
    ).toBeInTheDocument();
    expect(mocked.sessionsByMonth).toHaveBeenCalledTimes(2);
  });

  test("aucun commentaire publié : message", async () => {
    mocked.pollutionComments.mockResolvedValue({ comments: [] });
    renderWithProviders(<Stats />, { path: "/statistiques", route: "/statistiques" });
    expect(
      await screen.findByText("Aucune précision publiée pour ces filtres."),
    ).toBeInTheDocument();
  });

  test("en arabe : filtres et titres traduits", async () => {
    renderWithProviders(<Stats />, {
      path: "/statistiques",
      route: "/statistiques",
      locale: "ar",
    });
    expect(await screen.findByLabelText("الشاطئ")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "الإقبال حسب الشاطئ" })).toBeInTheDocument();
  });
});
