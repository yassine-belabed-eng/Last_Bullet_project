import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { Mock } from "vitest";
import type { ActivityPayload } from "../api/types";
import { api, ApiError } from "../api/client";
import { renderWithProviders } from "../test/render";
import ActivityForm from "./ActivityForm";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      products: vi.fn().mockResolvedValue({
        products: [
          { id: 1, name: "Crème solaire", category: "utilise" },
          { id: 6, name: "Cigarette", category: "detecte" },
          { id: 9, name: "Autre", category: "detecte" },
        ],
      }),
      spots: vi.fn().mockResolvedValue({
        spots: [
          {
            id: 3,
            name: "La Marsa",
            address: "Plage de La Marsa, Tunis",
            slug: "la-marsa",
          },
        ],
      }),
    },
  };
});

let submit: Mock<(payload: ActivityPayload) => Promise<unknown>>;
beforeEach(() => {
  submit = vi.fn<(payload: ActivityPayload) => Promise<unknown>>();
  submit.mockResolvedValue({ ok: "ok", activityId: 1 });
});

async function setup() {
  const user = userEvent.setup();
  renderWithProviders(<ActivityForm submit={submit} />);
  await screen.findByLabelText("Crème solaire"); // produits chargés
  return user;
}

function setTimes(begin: string, end: string, date = "2023-06-01") {
  fireEvent.change(screen.getByLabelText("Date"), { target: { value: date } });
  fireEvent.change(screen.getByLabelText("Début"), { target: { value: begin } });
  fireEvent.change(screen.getByLabelText("Fin"), { target: { value: end } });
}

const send = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: "Enregistrer la session" }));

describe("formulaire d'activité", () => {
  test("cases à cocher séparées : produits utilisés / pollutions observées", async () => {
    await setup();
    const used = screen.getByRole("group", { name: "Produits que j'ai utilisés" });
    const detected = screen.getByRole("group", { name: "Pollutions que j'ai observées" });
    expect(within(used).getByLabelText("Crème solaire")).toBeInTheDocument();
    expect(within(detected).getByLabelText("Cigarette")).toBeInTheDocument();
    expect(within(used).queryByLabelText("Cigarette")).not.toBeInTheDocument();
  });

  test("heure de fin avant le début et spot manquant : erreurs, rien n'est envoyé", async () => {
    const user = await setup();
    setTimes("12:00", "10:00");
    await send(user);
    expect(
      screen.getByText("L'heure de fin doit être après l'heure de début."),
    ).toBeInTheDocument();
    expect(screen.getByText("Indiquez le spot.")).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  test("erreurs de validation : la mascotte le signale, rien n'est envoyé", async () => {
    const user = userEvent.setup();
    const { mascot } = renderWithProviders(<ActivityForm submit={submit} />);
    await screen.findByLabelText("Crème solaire");
    setTimes("12:00", "10:00");
    await send(user);
    expect(mascot.getSnapshot().message?.event).toEqual(
      expect.objectContaining({ type: "formInvalid" }),
    );
    expect(submit).not.toHaveBeenCalled();
  });

  test("échec côté serveur : la mascotte ne prétend pas que la session est enregistrée", async () => {
    submit.mockRejectedValue(new ApiError(500, {}));
    const user = userEvent.setup();
    const { mascot } = renderWithProviders(<ActivityForm submit={submit} />);
    await screen.findByLabelText("Crème solaire");
    setTimes("10:00", "12:00");
    await user.type(screen.getByLabelText("Spot"), "La Marsa");
    await send(user);
    await waitFor(() =>
      expect(mascot.getSnapshot().message?.event).toEqual({ type: "saveFailed" }),
    );
  });

  test("nombre négatif ou décimal refusé", async () => {
    const user = await setup();
    setTimes("10:00", "12:00");
    fireEvent.change(screen.getByLabelText("Baigneurs"), { target: { value: "-3" } });
    fireEvent.change(screen.getByLabelText("Voiliers"), { target: { value: "1.5" } });
    await send(user);
    expect(screen.getAllByText("Nombre entier entre 0 et 100 000.")).toHaveLength(2);
    expect(submit).not.toHaveBeenCalled();
  });

  test("« Autre » coché sans précision : erreur", async () => {
    const user = await setup();
    await user.click(screen.getByLabelText("Autre"));
    await send(user);
    expect(screen.getByText("Précisez la pollution observée.")).toBeInTheDocument();
  });

  test("formulaire valide : envoie l'activité au format de l'API", async () => {
    const user = await setup();
    setTimes("10:00", "12:30");
    await user.type(screen.getByLabelText("Spot"), "la marsa");
    expect(screen.getByText("Spot existant reconnu : « La Marsa ».")).toBeInTheDocument();
    expect(screen.getByLabelText("Adresse ou plage")).toHaveValue("Plage de La Marsa, Tunis");
    fireEvent.change(screen.getByLabelText("Baigneurs"), { target: { value: "4" } });
    await user.click(screen.getByLabelText("Crème solaire"));
    await user.click(screen.getByLabelText("Cigarette"));
    await send(user);
    expect(submit).toHaveBeenCalledWith({
      dateBegin: "202306011000",
      dateEnd: "202306011230",
      spotName: "la marsa",
      spotAdress: "Plage de La Marsa, Tunis",
      nbBathers: 4,
      nbFishingBoat: 0,
      nbPleasureBoat: 0,
      nbSailBoat: 0,
      products: ["Crème solaire"],
      detectedProducts: ["Cigarette"],
      detectedOther: "",
    });
  });

  test("erreur de champ renvoyée par le serveur : affichée sous le champ", async () => {
    submit.mockRejectedValue(
      new ApiError(400, {
        code: "INVALID_FIELD",
        fields: [{ field: "dateEnd", message: "la fin doit être après le début" }],
      }),
    );
    const user = await setup();
    setTimes("10:00", "12:00");
    await user.type(screen.getByLabelText("Spot"), "La Marsa");
    await send(user);
    expect(await screen.findByText("la fin doit être après le début")).toBeInTheDocument();
  });

  test("date future : erreur, rien n'est envoyé", async () => {
    const user = await setup();
    const next = new Date().getFullYear() + 1;
    setTimes("10:00", "12:00", `${next}-06-01`);
    await user.type(screen.getByLabelText("Spot"), "La Marsa");
    await send(user);
    expect(
      await screen.findByText("La session ne peut pas être dans le futur."),
    ).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });
});

describe("formulaire d'activité : chargement des produits", () => {
  test("bouton désactivé tant que les produits ne sont pas chargés", async () => {
    let resolve: (v: { products: never[] }) => void = () => {};
    vi.mocked(api.products).mockReturnValueOnce(new Promise((r) => (resolve = r)));
    renderWithProviders(<ActivityForm submit={submit} />);
    const button = screen.getByRole("button", { name: "Enregistrer la session" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription(
      "La liste des produits doit être chargée avant l'enregistrement.",
    );
    resolve({ products: [] });
    await waitFor(() => expect(button).toBeEnabled());
  });

  test("échec du chargement : bouton désactivé, « Réessayer » recharge", async () => {
    vi.mocked(api.products).mockRejectedValueOnce(new ApiError(500, {}));
    const user = userEvent.setup();
    renderWithProviders(<ActivityForm submit={submit} />);
    const retry = await screen.findByRole("button", { name: "Réessayer" });
    expect(screen.getByRole("button", { name: "Enregistrer la session" })).toBeDisabled();
    await user.click(retry);
    await screen.findByLabelText("Crème solaire");
    expect(screen.getByRole("button", { name: "Enregistrer la session" })).toBeEnabled();
  });
});
