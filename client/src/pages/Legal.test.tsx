import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "../api/client";
import { renderWithProviders } from "../test/render";
import LegalNotice from "./LegalNotice";
import Privacy from "./Privacy";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return { ...actual, api: { ...actual.api, siteInfo: vi.fn() } };
});

const EMPTY = {
  publisherName: null,
  director: null,
  contactEmail: null,
  hostName: null,
  hostAddress: null,
  hostPhone: null,
};

beforeEach(() => vi.clearAllMocks());

describe("pages légales", () => {
  test("informations non configurées : « non renseigné », aucun crochet", async () => {
    vi.mocked(api.siteInfo).mockResolvedValue({ legal: EMPTY });
    const { container } = renderWithProviders(<LegalNotice />);
    expect(await screen.findByText(/ne sont pas encore renseignées/)).toBeInTheDocument();
    expect(screen.getAllByText("non renseigné")).toHaveLength(6);
    expect(container.textContent).not.toMatch(/\[[^\]]*\]/);
  });

  test("informations configurées : affichées, email cliquable", async () => {
    vi.mocked(api.siteInfo).mockResolvedValue({
      legal: {
        publisherName: "Association Exemple",
        director: "Personne Exemple",
        contactEmail: "contact@example.org",
        hostName: "Hébergeur Exemple",
        hostAddress: "1 rue Exemple",
        hostPhone: "+216 00 000 000",
      },
    });
    renderWithProviders(<LegalNotice />);
    expect(await screen.findByText("Association Exemple")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "contact@example.org" })).toHaveAttribute(
      "href",
      "mailto:contact@example.org",
    );
    expect(screen.queryByText("non renseigné")).not.toBeInTheDocument();
    expect(screen.queryByText(/ne sont pas encore renseignées/)).not.toBeInTheDocument();
  });

  test("confidentialité en arabe, sans crochets", async () => {
    vi.mocked(api.siteInfo).mockResolvedValue({ legal: EMPTY });
    const { container } = renderWithProviders(<Privacy />, { locale: "ar" });
    expect((await screen.findAllByText("غير محدّد")).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/\[[^\]]*\]/);
  });
});
