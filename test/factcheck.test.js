import "./setup.js";
import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import Anthropic from "@anthropic-ai/sdk";

import app from "../app.js";
import { useFakeDb } from "./fakeDb.js";
import { sessionCookie } from "./helpers.js";
import { setAiClient } from "../services/factcheck/ai.js";
import { resetDailyCounter } from "../controllers/factcheck.js";

// Double de test du client Claude : AUCUN résultat simulé n'existe dans le
// code de production, ces réponses ne servent qu'à tester le serveur.
const ORIGIN = "http://localhost:5173";
const CLAIM =
  "Grâce à l'intelligence artificielle, tout le plastique des océans aura disparu d'ici deux ans.";
const ALICE = "alice@example.test";
const BOB = "bob@example.test";

const criterion = (score, sourceIds = []) => ({ score, explanation: `note ${score}`, sourceIds });

function modelJson(overrides = {}) {
  return {
    summary: "Affirmation exagérée.",
    claims: ["Tout le plastique des océans disparaîtra d'ici deux ans grâce à l'IA"],
    entities: { numbers: [], dates: ["d'ici deux ans"], places: [], absolutes: ["tout"] },
    criteria: {
      sourceCredibility: criterion(20),
      evidence: criterion(10),
      logic: criterion(15),
      numeric: criterion(10),
      verifiability: criterion(40),
    },
    evidenceStatus: "insufficient",
    findings: [
      { text: "L'IA aide à repérer des déchets", kind: "interpretation", sourceIds: [] },
      { text: "Étude inventée", kind: "evidence", sourceIds: ["S9"] },
    ],
    missingContext: ["Aucun mécanisme de retrait n'est décrit"],
    contradictions: [],
    suspicious: ["« tout » : affirmation absolue", "délai de deux ans invraisemblable"],
    limitations: ["Connaissances du modèle uniquement"],
    // Champ que le serveur doit ignorer : le score est recalculé
    overall: 99,
    ...overrides,
  };
}

function jsonResponse(json, extra = {}) {
  return {
    model: "claude-opus-5-5",
    stop_reason: "end_turn",
    content: [{ type: "text", text: typeof json === "string" ? json : JSON.stringify(json) }],
    ...extra,
  };
}

const SEARCH_RESPONSE = {
  model: "claude-opus-5-5",
  stop_reason: "end_turn",
  content: [
    { type: "server_tool_use", id: "srv_1", name: "web_search", input: { query: "q" } },
    {
      type: "web_search_tool_result",
      tool_use_id: "srv_1",
      content: [
        {
          type: "web_search_result",
          url: "https://www.unep.org/plastic",
          title: "Plastic pollution",
          page_age: "2024",
          encrypted_content: "x",
        },
        {
          type: "web_search_result",
          url: "javascript:alert(1)",
          title: "bad",
          encrypted_content: "x",
        },
      ],
    },
    {
      type: "text",
      text: "Les sources décrivent la pollution plastique.",
      citations: [
        {
          type: "web_search_result_location",
          url: "https://www.unep.org/plastic",
          title: "Plastic pollution",
          cited_text: "Plastic pollution can alter habitats.",
          encrypted_index: "x",
        },
      ],
    },
  ],
};

/** Client factice : renvoie les réponses dans l'ordre et note les appels. */
function fakeClient(...responses) {
  const calls = [];
  setAiClient({
    beta: {
      messages: {
        create: async (params) => {
          calls.push(params);
          const next = responses.shift();
          if (next instanceof Error) throw next;
          if (!next) throw new Error("appel IA non prévu");
          return next;
        },
      },
    },
  });
  return calls;
}

function factDb(store = []) {
  let nextId = 1;
  return useFakeDb([
    [/SELECT sp_name FROM Spot/, () => [{ sp_name: "La Marsa" }]],
    [
      /^INSERT INTO FactCheck/,
      ([email, claim, lang, score, verdict, result]) => {
        const id = nextId++;
        store.push({
          fc_id: id,
          us_email: email,
          fc_claim: claim,
          fc_lang: lang,
          fc_score: score,
          fc_verdict: verdict,
          fc_result: result,
          fc_created_at: new Date("2026-12-04T10:00:00Z"),
        });
        return { insertId: id, affectedRows: 1 };
      },
    ],
    [
      /SELECT COUNT\(\*\) AS total FROM FactCheck WHERE us_email = \?/,
      ([email]) => [{ total: store.filter((r) => r.us_email === email).length }],
    ],
    [
      /FROM FactCheck WHERE us_email = \?\s+ORDER BY/,
      ([email, limit, offset]) =>
        store.filter((r) => r.us_email === email).slice(offset, offset + limit),
    ],
    [
      /SELECT fc_id, fc_result, fc_created_at FROM FactCheck WHERE fc_id = \? AND us_email = \?/,
      ([id, email]) => store.filter((r) => String(r.fc_id) === String(id) && r.us_email === email),
    ],
    [
      /DELETE FROM FactCheck WHERE fc_id = \? AND us_email = \?/,
      ([id, email]) => {
        const i = store.findIndex((r) => String(r.fc_id) === String(id) && r.us_email === email);
        if (i >= 0) store.splice(i, 1);
        return { affectedRows: i >= 0 ? 1 : 0 };
      },
    ],
  ]);
}

function post(body, email = ALICE) {
  const req = request(app).post("/api/v1/factcheck/analyze").set("Origin", ORIGIN);
  if (email) req.set("Cookie", sessionCookie(email));
  return req.send(body);
}

const ENV_KEYS = [
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "FACTCHECK_ENABLED",
  "FACTCHECK_WEB_SEARCH",
  "FACTCHECK_USER_LIMIT",
  "FACTCHECK_DAILY_LIMIT",
];
const savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));

beforeEach(() => {
  for (const k of ENV_KEYS) delete process.env[k];
  process.env.FACTCHECK_ENABLED = "true";
  process.env.FACTCHECK_USER_LIMIT = "1000";
  resetDailyCounter();
});

afterEach(() => {
  setAiClient(null);
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

describe("GET /factcheck/status", () => {
  test("public, sans clé ni secret, avec la formule", async () => {
    process.env.ANTHROPIC_API_KEY = "sk-ant-test-ne-doit-pas-fuiter";
    delete process.env.FACTCHECK_ENABLED;
    const res = await request(app).get("/api/v1/factcheck/status");
    assert.equal(res.status, 200);
    assert.equal(res.body.enabled, true);
    assert.equal(res.body.webSearch, false);
    assert.equal(res.body.weights.sourceCredibility, 0.3);
    assert.equal(JSON.stringify(res.body).includes("sk-ant"), false);
  });

  test("désactivé sans clé ni FACTCHECK_ENABLED", async () => {
    delete process.env.FACTCHECK_ENABLED;
    const res = await request(app).get("/api/v1/factcheck/status");
    assert.equal(res.body.enabled, false);
  });
});

describe("POST /factcheck/analyze : accès et validation", () => {
  test("sans session : 401, aucun appel IA", async () => {
    factDb();
    const calls = fakeClient();
    const res = await post({ claim: CLAIM, lang: "fr" }, null);
    assert.equal(res.status, 401);
    assert.equal(calls.length, 0);
  });

  test("origine étrangère : 403", async () => {
    factDb();
    fakeClient();
    const res = await request(app)
      .post("/api/v1/factcheck/analyze")
      .set("Origin", "https://evil.example")
      .set("Cookie", sessionCookie(ALICE))
      .send({ claim: CLAIM, lang: "fr" });
    assert.equal(res.status, 403);
  });

  for (const [label, body] of [
    ["trop courte", { claim: "court", lang: "fr" }],
    ["trop longue", { claim: "a".repeat(2001), lang: "fr" }],
    ["pas une chaîne", { claim: ["x".repeat(20)], lang: "fr" }],
    ["absente", { lang: "fr" }],
    ["langue invalide", { claim: CLAIM, lang: "en" }],
  ]) {
    test(`affirmation ${label} : 400 sans appel IA`, async () => {
      factDb();
      const calls = fakeClient();
      const res = await post(body);
      assert.equal(res.status, 400);
      assert.equal(res.body.code, "INVALID_FIELD");
      assert.equal(calls.length, 0);
    });
  }

  test("non configuré : 503 AI_DISABLED", async () => {
    delete process.env.FACTCHECK_ENABLED;
    factDb();
    const calls = fakeClient();
    const res = await post({ claim: CLAIM, lang: "fr" });
    assert.equal(res.status, 503);
    assert.equal(res.body.code, "AI_DISABLED");
    assert.equal(calls.length, 0);
  });
});

describe("POST /factcheck/analyze : analyse", () => {
  test("sans recherche web : score recalculé, source inventée rejetée, stockage", async () => {
    const store = [];
    factDb(store);
    const calls = fakeClient(jsonResponse(modelJson()));
    const res = await post({ claim: `  ${CLAIM}  `, lang: "fr" });
    assert.equal(res.status, 201);

    // 0.3*20 + 0.25*10 + 0.2*15 + 0.15*10 + 0.1*40 = 17
    assert.equal(res.body.score.overall, 17);
    assert.equal(res.body.score.breakdown.length, 5);
    assert.equal(res.body.verdict, "trompeuse");
    assert.equal(res.body.verdictRule, "exageration");
    assert.equal(res.body.claim, CLAIM);
    assert.deepEqual(res.body.sources, []);
    assert.deepEqual(res.body.systemLimitations, ["NO_WEB_SEARCH"]);
    assert.equal(res.body.analysis.findings[1].kind, "unverified");
    assert.deepEqual(res.body.analysis.findings[1].sourceIds, []);
    assert.deepEqual(res.body.localSignals.absolutes, ["tout"]);
    assert.equal(res.headers["cache-control"], "no-store");

    // Un seul appel (pas de recherche), sortie structurée, langue demandée
    assert.equal(calls.length, 1);
    assert.equal(calls[0].output_config.format.type, "json_schema");
    assert.equal(calls[0].tools, undefined);
    assert.match(calls[0].messages[0].content, /<langue>français<\/langue>/);
    assert.match(calls[0].messages[0].content, /Aucune source vérifiée/);

    assert.equal(store.length, 1);
    assert.equal(store[0].us_email, ALICE);
    assert.equal(store[0].fc_score, 17);
    assert.equal(store[0].fc_verdict, "trompeuse");
  });

  test("avec recherche web : seules les URL de la recherche sont gardées", async () => {
    process.env.FACTCHECK_WEB_SEARCH = "true";
    factDb();
    const json = modelJson({
      criteria: {
        sourceCredibility: criterion(85, ["S1"]),
        evidence: criterion(80, ["S1", "S5"]),
        logic: criterion(90),
        numeric: criterion(80),
        verifiability: criterion(70),
      },
      evidenceStatus: "supported",
      findings: [{ text: "Source UNEP", kind: "evidence", sourceIds: ["S1"] }],
      suspicious: [],
    });
    const calls = fakeClient(SEARCH_RESPONSE, jsonResponse(json));
    const res = await post({ claim: CLAIM, lang: "ar" });
    assert.equal(res.status, 201);

    assert.equal(calls.length, 2);
    assert.equal(calls[0].tools[0].type, "web_search_20260209");
    assert.equal(calls[0].tools[0].max_uses, 5);
    assert.match(calls[1].messages[0].content, /<langue>arabe/);
    assert.match(calls[1].messages[0].content, /S1 \| Plastic pollution \| domaine : unep\.org/);
    assert.match(calls[1].messages[0].content, /Plastic pollution can alter habitats\./);

    assert.equal(res.body.sources.length, 1);
    assert.deepEqual(res.body.sources[0], {
      id: "S1",
      url: "https://www.unep.org/plastic",
      title: "Plastic pollution",
      domain: "unep.org",
      pageAge: "2024",
      excerpts: ["Plastic pollution can alter habitats."],
    });
    const evidence = res.body.score.breakdown.find((b) => b.criterion === "evidence");
    assert.deepEqual(evidence.sourceIds, ["S1"]);
    assert.equal(res.body.analysis.findings[0].kind, "evidence");
    // 25.5 + 20 + 18 + 12 + 7 = 82.5 → 83
    assert.equal(res.body.score.overall, 83);
    assert.equal(res.body.verdict, "fiable");
    assert.deepEqual(res.body.systemLimitations, []);
  });

  test("recherche web sans résultat : jamais « fiable », limite signalée", async () => {
    process.env.FACTCHECK_WEB_SEARCH = "true";
    factDb();
    const noResults = {
      model: "claude-opus-5-5",
      stop_reason: "end_turn",
      content: [
        {
          type: "web_search_tool_result",
          tool_use_id: "srv_1",
          content: { type: "web_search_tool_result_error", error_code: "unavailable" },
        },
        { type: "text", text: "Rien trouvé." },
      ],
    };
    const json = modelJson({
      criteria: {
        sourceCredibility: criterion(90),
        evidence: criterion(90),
        logic: criterion(90),
        numeric: criterion(90),
        verifiability: criterion(90),
      },
      evidenceStatus: "supported",
      suspicious: [],
    });
    fakeClient(noResults, jsonResponse(json));
    const res = await post({ claim: CLAIM, lang: "fr" });
    assert.equal(res.status, 201);
    assert.equal(res.body.verdict, "a_verifier");
    assert.deepEqual(res.body.systemLimitations, ["NO_SOURCES_FOUND", "SEARCH_ERROR"]);
  });

  test("pause_turn : la recherche est relancée avec la réponse précédente", async () => {
    process.env.FACTCHECK_WEB_SEARCH = "true";
    factDb();
    const paused = { ...SEARCH_RESPONSE, stop_reason: "pause_turn" };
    const done = {
      model: "claude-opus-5-5",
      stop_reason: "end_turn",
      content: [{ type: "text", text: "Fin." }],
    };
    const calls = fakeClient(paused, done, jsonResponse(modelJson()));
    const res = await post({ claim: CLAIM, lang: "fr" });
    assert.equal(res.status, 201);
    assert.equal(calls.length, 3);
    assert.equal(calls[1].messages.length, 2);
    assert.equal(calls[1].messages[1].role, "assistant");
    assert.equal(res.body.sources.length, 1);
  });
});

describe("POST /factcheck/analyze : erreurs de l'IA (rien n'est stocké)", () => {
  const headers = new Headers();
  const cases = [
    ["refus", jsonResponse("{}", { stop_reason: "refusal" }), 422, "AI_REFUSED"],
    ["JSON illisible", jsonResponse("pas du json"), 502, "AI_BAD_RESPONSE"],
    ["réponse tronquée", jsonResponse("{", { stop_reason: "max_tokens" }), 502, "AI_BAD_RESPONSE"],
    [
      "clé invalide",
      new Anthropic.AuthenticationError(401, { type: "error" }, "invalid x-api-key", headers),
      503,
      "AI_MISCONFIGURED",
    ],
    [
      "requête refusée",
      new Anthropic.BadRequestError(400, { type: "error" }, "bad", headers),
      503,
      "AI_MISCONFIGURED",
    ],
    [
      "limite de débit",
      new Anthropic.RateLimitError(429, { type: "error" }, "rate", headers),
      503,
      "AI_BUSY",
    ],
    ["réseau", new Anthropic.APIConnectionError({ message: "down" }), 503, "AI_UNAVAILABLE"],
    ["délai dépassé", new Anthropic.APIConnectionTimeoutError(), 503, "AI_UNAVAILABLE"],
    [
      "erreur serveur",
      new Anthropic.InternalServerError(529, { type: "error" }, "overloaded", headers),
      503,
      "AI_UNAVAILABLE",
    ],
  ];
  for (const [label, response, status, code] of cases) {
    test(`${label} : ${status} ${code}`, async () => {
      const store = [];
      factDb(store);
      fakeClient(response);
      const res = await post({ claim: CLAIM, lang: "fr" });
      assert.equal(res.status, status);
      assert.equal(res.body.code, code);
      assert.equal(store.length, 0);
      assert.equal(JSON.stringify(res.body).includes("x-api-key"), false);
    });
  }
});

describe("limites de débit", () => {
  test("limite par utilisateur : 429 au-delà", async () => {
    process.env.FACTCHECK_USER_LIMIT = "2";
    factDb();
    fakeClient(jsonResponse(modelJson()), jsonResponse(modelJson()));
    const email = "limite@example.test";
    assert.equal((await post({ claim: CLAIM, lang: "fr" }, email)).status, 201);
    assert.equal((await post({ claim: CLAIM, lang: "fr" }, email)).status, 201);
    const third = await post({ claim: CLAIM, lang: "fr" }, email);
    assert.equal(third.status, 429);
    assert.equal(third.body.code, "TOO_MANY_REQUESTS");
  });

  test("plafond quotidien global : 429 DAILY_LIMIT sans appel IA", async () => {
    process.env.FACTCHECK_DAILY_LIMIT = "1";
    factDb();
    const calls = fakeClient(jsonResponse(modelJson()));
    assert.equal((await post({ claim: CLAIM, lang: "fr" })).status, 201);
    const res = await post({ claim: CLAIM, lang: "fr" }, BOB);
    assert.equal(res.status, 429);
    assert.equal(res.body.code, "DAILY_LIMIT");
    assert.equal(calls.length, 1);
  });
});

describe("historique", () => {
  async function seed(store) {
    factDb(store);
    fakeClient(jsonResponse(modelJson()), jsonResponse(modelJson()));
    await post({ claim: CLAIM, lang: "fr" }, ALICE);
    await post({ claim: "Une autre affirmation à vérifier.", lang: "fr" }, BOB);
  }

  test("sans session : 401", async () => {
    factDb();
    assert.equal((await request(app).get("/api/v1/factcheck/history")).status, 401);
  });

  test("chacun ne voit que ses analyses", async () => {
    const store = [];
    await seed(store);
    const res = await request(app)
      .get("/api/v1/factcheck/history")
      .set("Cookie", sessionCookie(ALICE));
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.items[0].claim, CLAIM);
    assert.equal(res.body.items[0].verdict, "trompeuse");
  });

  test("détail : 200 pour le propriétaire, 404 pour un autre, 404 pour un id invalide", async () => {
    const store = [];
    await seed(store);
    const own = await request(app)
      .get("/api/v1/factcheck/history/1")
      .set("Cookie", sessionCookie(ALICE));
    assert.equal(own.status, 200);
    assert.equal(own.body.id, 1);
    assert.equal(own.body.score.overall, 17);

    const other = await request(app)
      .get("/api/v1/factcheck/history/1")
      .set("Cookie", sessionCookie(BOB));
    assert.equal(other.status, 404);

    const bad = await request(app)
      .get("/api/v1/factcheck/history/1%20OR%201=1")
      .set("Cookie", sessionCookie(ALICE));
    assert.equal(bad.status, 404);
  });

  test("suppression : impossible pour un autre, effective pour le propriétaire", async () => {
    const store = [];
    await seed(store);
    const other = await request(app)
      .delete("/api/v1/factcheck/history/1")
      .set("Origin", ORIGIN)
      .set("Cookie", sessionCookie(BOB));
    assert.equal(other.status, 404);
    assert.equal(store.length, 2);

    const own = await request(app)
      .delete("/api/v1/factcheck/history/1")
      .set("Origin", ORIGIN)
      .set("Cookie", sessionCookie(ALICE));
    assert.equal(own.status, 204);
    assert.equal(store.length, 1);
    assert.equal(store[0].us_email, BOB);
  });
});
