/**
 * Démonstration reproductible du vérificateur IA : analyse les trois
 * exemples documentés avec l'API Claude RÉELLE (mêmes fonctions que le
 * serveur, sans base de données) et enregistre les résultats obtenus dans
 * docs/factcheck-demo-results.json.
 *
 *   npm run factcheck:demo            # recherche web selon FACTCHECK_WEB_SEARCH
 *   npm run factcheck:demo -- --web   # force la recherche web
 *   npm run factcheck:demo -- --no-web
 *
 * Chaque exécution appelle l'API et a un coût. Les réponses d'un modèle de
 * langage varient : seuls le verdict attendu et ses raisons sont documentés
 * (docs/VERIFICATEUR_IA.md), pas des scores exacts.
 */
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { factCheck } from "../config.js";
import { analyzeClaimWithAi, searchSources, toFactCheckError } from "../services/factcheck/ai.js";
import { extractLocalSignals } from "../services/factcheck/localSignals.js";
import { sanitizeAnalysis } from "../services/factcheck/sanitize.js";
import { buildResult } from "../controllers/factcheck.js";

export const DEMO_CLAIMS = [
  {
    key: "plastique-microplastiques",
    expected: "fiable (avec recherche web) / a_verifier (sans recherche web)",
    claim:
      "Les déchets plastiques dans les océans se fragmentent en microplastiques, qui peuvent être ingérés par des organismes marins.",
  },
  {
    key: "ia-ocean-deux-ans",
    expected: "trompeuse",
    claim:
      "Grâce à l'intelligence artificielle, tout le plastique des océans aura disparu d'ici deux ans.",
  },
  {
    key: "boujaafar-sousse",
    expected: "a_verifier",
    claim: "La plage de Boujaafar à Sousse est la plage la plus polluée de Tunisie cet été.",
  },
];

const args = process.argv.slice(2);
const webSearch = args.includes("--web")
  ? true
  : args.includes("--no-web")
    ? false
    : factCheck.webSearch;

async function run(item) {
  const started = Date.now();
  try {
    const signals = extractLocalSignals(item.claim);
    const search = webSearch
      ? await searchSources(item.claim)
      : { sources: [], notes: "", searchErrors: [] };
    const { raw, model } = await analyzeClaimWithAi({
      claim: item.claim,
      lang: "fr",
      signals,
      sources: search.sources,
      notes: search.notes,
    });
    const analysis = sanitizeAnalysis(raw, search.sources);
    const result = buildResult({
      claim: item.claim,
      lang: "fr",
      analysis,
      sources: search.sources,
      signals,
      webSearch,
      searchErrors: search.searchErrors,
      model,
    });
    return { key: item.key, expected: item.expected, durationMs: Date.now() - started, result };
  } catch (err) {
    const known = toFactCheckError(err);
    return {
      key: item.key,
      expected: item.expected,
      durationMs: Date.now() - started,
      error: known ? known.code : String(err.message || err),
    };
  }
}

async function main() {
  if (!factCheck.enabled) {
    console.error(
      "Vérificateur non configuré : ANTHROPIC_API_KEY (ou ant auth login + FACTCHECK_ENABLED=true).",
    );
    process.exitCode = 1;
    return;
  }
  console.log(`Modèle : ${factCheck.model} · recherche web : ${webSearch ? "oui" : "non"}`);
  const runs = [];
  for (const item of DEMO_CLAIMS) {
    const r = await run(item);
    runs.push(r);
    const summary = r.error
      ? `ERREUR ${r.error}`
      : `${r.result.verdict} (${r.result.score.overall}/100, ${r.result.sources.length} source(s))`;
    console.log(`- ${item.key} : ${summary} — attendu : ${item.expected} — ${r.durationMs} ms`);
  }
  const out = fileURLToPath(new URL("../docs/factcheck-demo-results.json", import.meta.url));
  const payload = {
    generatedAt: new Date().toISOString(),
    model: factCheck.model,
    webSearch,
    note: "Résultats réels de l'API Claude ; ils peuvent varier d'une exécution à l'autre.",
    runs,
  };
  // Ajout aux exécutions précédentes (avec et sans recherche web)
  let previous = [];
  try {
    const { readFile } = await import("node:fs/promises");
    const old = JSON.parse(await readFile(out, "utf8"));
    previous = Array.isArray(old) ? old : [old];
  } catch {
    previous = [];
  }
  await writeFile(out, JSON.stringify([...previous, payload], null, 2) + "\n", "utf8");
  console.log(`Résultats ajoutés à ${out}`);
}

main().finally(async () => {
  // Le contrôleur importe le pool MySQL (jamais ouvert ici)
  const { default: db } = await import("../database/database.js");
  await db.end?.().catch(() => {});
});
