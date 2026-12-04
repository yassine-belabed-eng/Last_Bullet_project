import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { ApiError, api } from "../api/client";
import type { FactCheckResult, FactCheckStatus } from "../api/types";
import { fakeAuth, renderWithProviders } from "../test/render";
import FactCheck from "./FactCheck";

vi.mock("../api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      factCheckStatus: vi.fn(),
      analyzeClaim: vi.fn(),
      factCheckHistory: vi.fn(),
      factCheck: vi.fn(),
      deleteFactCheck: vi.fn(),
    },
  };
});

const USER = { email: "a@b.fr", firstName: "Camille", lastName: "Martin", role: "user" as const };

const STATUS: FactCheckStatus = {
  enabled: true,
  webSearch: true,
  weights: {
    sourceCredibility: 0.3,
    evidence: 0.25,
    logic: 0.2,
    numeric: 0.15,
    verifiability: 0.1,
  },
  thresholds: {},
  claimMin: 10,
  claimMax: 2000,
};

// Réponse de test (structure de l'API), pas un résultat réel
const RESULT: FactCheckResult = {
  id: 7,
  createdAt: "2026-12-04T10:00:00.000Z",
  claim: "Claim de test suffisamment longue",
  lang: "fr",
  model: "claude-opus-5-5",
  webSearch: true,
  verdict: "a_verifier",
  verdictRule: "preuves_insuffisantes",
  score: {
    overall: 56,
    exact: 55.5,
    breakdown: [
      {
        criterion: "sourceCredibility",
        weight: 0.3,
        score: 60,
        contribution: 18,
        explanation: "Expl. sources",
        sourceIds: ["S1"],
      },
      {
        criterion: "evidence",
        weight: 0.25,
        score: 50,
        contribution: 12.5,
        explanation: "Expl. preuves",
        sourceIds: [],
      },
      {
        criterion: "logic",
        weight: 0.2,
        score: 70,
        contribution: 14,
        explanation: "Expl. logique",
        sourceIds: [],
      },
      {
        criterion: "numeric",
        weight: 0.15,
        score: 40,
        contribution: 6,
        explanation: "Expl. chiffres",
        sourceIds: [],
      },
      {
        criterion: "verifiability",
        weight: 0.1,
        score: 50,
        contribution: 5,
        explanation: "Expl. vérif.",
        sourceIds: [],
      },
    ],
  },
  analysis: {
    summary: "Synthèse de test.",
    claims: ["Affirmation 1"],
    entities: { numbers: [], dates: ["cet été"], places: ["Sousse"], absolutes: [] },
    evidenceStatus: "mixed",
    findings: [
      { text: "Fait sourcé", kind: "evidence", sourceIds: ["S1"] },
      { text: "Raisonnement du modèle", kind: "interpretation", sourceIds: [] },
      { text: "Point invérifiable", kind: "unverified", sourceIds: [] },
    ],
    missingContext: ["Période non précisée"],
    contradictions: [],
    suspicious: [],
    limitations: ["Limite de test"],
  },
  sources: [
    {
      id: "S1",
      url: "https://example.org/rapport",
      title: "Rapport de test",
      domain: "example.org",
      pageAge: null,
      excerpts: ["Extrait de test"],
    },
  ],
  localSignals: { numbers: [], dates: ["cet été"], places: ["Sousse"], absolutes: ["la plus"] },
  systemLimitations: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(api.factCheckStatus).mockResolvedValue(STATUS);
  vi.mocked(api.factCheckHistory).mockResolvedValue({ page: 1, pageSize: 10, total: 0, items: [] });
});

function renderPage(opts: { user?: typeof USER | null; locale?: "fr" | "ar" } = {}) {
  const { user = USER, locale = "fr" } = opts;
  return renderWithProviders(<FactCheck />, {
    auth: fakeAuth({ user }),
    locale,
    path: "/verificateur",
    route: "/verificateur",
  });
}

describe("Vérificateur IA", () => {
  test("français : titre, exemples, bouton désactivé tant que le texte est trop court", async () => {
    renderPage();
    expect(
      screen.getByRole("heading", { level: 1, name: "Info ou intox ? Vérificateur IA" }),
    ).toBeInTheDocument();
    const textarea = await screen.findByLabelText("Information à vérifier");
    fireEvent.click(screen.getByRole("button", { name: "IA et océans (exagérée)" }));
    expect(textarea).toHaveValue(
      "Grâce à l'intelligence artificielle, tout le plastique des océans aura disparu d'ici deux ans.",
    );
    fireEvent.change(textarea, { target: { value: "court" } });
    fireEvent.click(screen.getByRole("button", { name: "Analyser" }));
    expect(await screen.findByText("Au moins 10 caractères.")).toBeInTheDocument();
    expect(screen.getByText("5 / 2000 caractères")).toBeInTheDocument();
    expect(api.analyzeClaim).not.toHaveBeenCalled();
  });

  test("arabe : page en RTL, textes traduits", async () => {
    renderPage({ locale: "ar" });
    expect(document.documentElement.dir).toBe("rtl");
    expect(
      screen.getByRole("heading", { level: 1, name: "معلومة أم تضليل؟ المدقق الذكي" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "تحليل" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "شواطئ سوسة (يصعب التحقق منه)" }),
    ).toBeInTheDocument();
  });

  test("déconnecté : invitation à se connecter avec retour, analyse impossible", async () => {
    renderPage({ user: null });
    const link = await screen.findByRole("link", { name: "Se connecter" });
    expect(link).toHaveAttribute("href", "/connexion?retour=%2Fverificateur");
    expect(screen.getByRole("button", { name: "Analyser" })).toBeDisabled();
    expect(api.factCheckHistory).not.toHaveBeenCalled();
  });

  test("service non configuré : message, analyse impossible", async () => {
    vi.mocked(api.factCheckStatus).mockResolvedValue({ ...STATUS, enabled: false });
    renderPage();
    expect(
      await screen.findByText("Le vérificateur IA n'est pas configuré sur ce serveur."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Analyser" })).toBeDisabled();
  });

  test("analyse : chargement, verdict, 5 critères, formule, trois groupes, sources", async () => {
    let resolve!: (r: FactCheckResult) => void;
    vi.mocked(api.analyzeClaim).mockReturnValue(new Promise((r) => (resolve = r)));
    renderPage();
    const textarea = await screen.findByLabelText("Information à vérifier");
    fireEvent.change(textarea, { target: { value: "  Claim de test suffisamment longue  " } });
    fireEvent.click(screen.getByRole("button", { name: "Analyser" }));

    expect(await screen.findByRole("button", { name: /Analyse en cours/ })).toBeDisabled();
    expect(api.analyzeClaim).toHaveBeenCalledWith("Claim de test suffisamment longue", "fr");
    resolve(RESULT);

    const title = await screen.findByRole("heading", { name: /Résultat de l'analyse/ });
    expect(within(title).getByText("À vérifier")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ce score évalue la qualité des preuves disponibles, ce n'est pas une probabilité que l'information soit vraie.",
      ),
    ).toBeInTheDocument();
    for (const label of [
      "Crédibilité des sources",
      "Preuves à l'appui",
      "Cohérence logique",
      "Cohérence des chiffres et des dates",
      "Vérifiabilité",
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("30 %")).toBeInTheDocument();
    expect(screen.getByText("12,5")).toBeInTheDocument();
    expect(
      screen.getByText(/0,3 × 60 \+ 0,25 × 50 \+ 0,2 × 70 \+ 0,15 × 40 \+ 0,1 × 50 = 55,5 ≈ 56/),
    ).toBeInTheDocument();

    expect(screen.getByRole("heading", { name: /Preuves sourcées/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Interprétation de l'IA/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /Non vérifié/ })).toBeInTheDocument();
    expect(screen.getByText("Raisonnement du modèle")).toBeInTheDocument();

    const source = screen.getByRole("link", { name: "Rapport de test" });
    expect(source).toHaveAttribute("href", "https://example.org/rapport");
    expect(source).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(source).toHaveAttribute("target", "_blank");
    expect(screen.getByText("Période non précisée")).toBeInTheDocument();
    await waitFor(() => expect(api.factCheckHistory).toHaveBeenCalledTimes(2));
  });

  test("sans source vérifiée : message explicite et limite affichée", async () => {
    vi.mocked(api.analyzeClaim).mockResolvedValue({
      ...RESULT,
      webSearch: false,
      sources: [],
      systemLimitations: ["NO_WEB_SEARCH"],
    });
    renderPage();
    fireEvent.change(await screen.findByLabelText("Information à vérifier"), {
      target: { value: "Claim de test suffisamment longue" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Analyser" }));
    expect(
      await screen.findByText("Aucune source vérifiée en direct pour cette analyse."),
    ).toBeInTheDocument();
    expect(screen.getByText(/La recherche en direct est désactivée/)).toBeInTheDocument();
  });

  for (const [code, message] of [
    ["AI_UNAVAILABLE", "Le service d'IA est momentanément indisponible. Réessayez plus tard."],
    ["AI_REFUSED", "L'IA a refusé d'analyser ce texte."],
    ["DAILY_LIMIT", "La limite quotidienne d'analyses est atteinte. Réessayez demain."],
  ] as const) {
    test(`erreur ${code} : message traduit, aucun résultat`, async () => {
      vi.mocked(api.analyzeClaim).mockRejectedValue(new ApiError(503, { code }));
      renderPage();
      fireEvent.change(await screen.findByLabelText("Information à vérifier"), {
        target: { value: "Claim de test suffisamment longue" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Analyser" }));
      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(
        screen.queryByRole("heading", { name: /Résultat de l'analyse/ }),
      ).not.toBeInTheDocument();
    });
  }

  test("historique : afficher puis supprimer une analyse", async () => {
    vi.mocked(api.factCheckHistory).mockResolvedValue({
      page: 1,
      pageSize: 10,
      total: 1,
      items: [
        {
          id: 7,
          claim: RESULT.claim,
          lang: "fr",
          score: 56,
          verdict: "a_verifier",
          createdAt: RESULT.createdAt,
        },
      ],
    });
    vi.mocked(api.factCheck).mockResolvedValue(RESULT);
    vi.mocked(api.deleteFactCheck).mockResolvedValue(undefined);
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Afficher" }));
    expect(
      await screen.findByRole("heading", { name: /Résultat de l'analyse/ }),
    ).toBeInTheDocument();
    expect(api.factCheck).toHaveBeenCalledWith(7);

    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(api.deleteFactCheck).toHaveBeenCalledWith(7));
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: /Résultat de l'analyse/ }),
      ).not.toBeInTheDocument(),
    );
  });
});
