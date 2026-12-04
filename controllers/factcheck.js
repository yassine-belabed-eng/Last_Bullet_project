import db from "../database/database.js";
import { factCheck } from "../config.js";
import { searchSources, analyzeClaimWithAi, toFactCheckError } from "../services/factcheck/ai.js";
import { extractLocalSignals } from "../services/factcheck/localSignals.js";
import { sanitizeAnalysis } from "../services/factcheck/sanitize.js";
import {
  CRITERIA,
  THRESHOLDS,
  WEIGHTS,
  computeScore,
  decideVerdict,
} from "../services/factcheck/scoring.js";

const PAGE_SIZE = 10;

/**
 * Plafond global quotidien (protection des coûts). Compteur en mémoire :
 * il compte les tentatives, réussies ou non, et repart de zéro à minuit
 * ou au redémarrage du serveur (un seul processus).
 */
const daily = { day: "", count: 0 };

/** Réinitialise le compteur quotidien (tests). */
export function resetDailyCounter() {
  daily.day = "";
  daily.count = 0;
}

function takeDailySlot() {
  const today = new Date().toISOString().slice(0, 10);
  if (daily.day !== today) {
    daily.day = today;
    daily.count = 0;
  }
  if (daily.count >= factCheck.dailyLimit) return false;
  daily.count += 1;
  return true;
}

/** GET /api/v1/factcheck/status : disponibilité et formule (public). */
export function status(req, res) {
  res.json({
    enabled: factCheck.enabled,
    webSearch: factCheck.enabled && factCheck.webSearch,
    weights: WEIGHTS,
    thresholds: THRESHOLDS,
    claimMin: factCheck.claimMin,
    claimMax: factCheck.claimMax,
  });
}

async function spotNames() {
  try {
    const rows = await db.query("SELECT sp_name FROM Spot");
    return rows.map((r) => r.sp_name);
  } catch {
    return [];
  }
}

/**
 * Assemble le résultat final : score et verdict sont TOUJOURS recalculés
 * par le serveur à partir des notes nettoyées (jamais repris du modèle).
 */
export function buildResult({
  claim,
  lang,
  analysis,
  sources,
  signals,
  webSearch,
  searchErrors,
  model,
}) {
  const scores = Object.fromEntries(CRITERIA.map((c) => [c, analysis.criteria[c].score]));
  const score = computeScore(scores);
  const sourcedContradictions = analysis.contradictions.filter(
    (c) => c.sourceIds.length > 0,
  ).length;
  const { verdict, rule } = decideVerdict({
    overall: score.overall,
    scores,
    evidenceStatus: analysis.evidenceStatus,
    sourcedContradictions,
    suspiciousCount: analysis.suspicious.length,
    verifiedSourceCount: sources.length,
  });

  // Limites connues du serveur (traduites par l'interface)
  const systemLimitations = [];
  if (!webSearch) systemLimitations.push("NO_WEB_SEARCH");
  else if (!sources.length) systemLimitations.push("NO_SOURCES_FOUND");
  if (searchErrors.length) systemLimitations.push("SEARCH_ERROR");

  const { criteria, ...rest } = analysis;
  return {
    claim,
    lang,
    model,
    webSearch,
    verdict,
    verdictRule: rule,
    score: {
      overall: score.overall,
      exact: score.exact,
      breakdown: score.breakdown.map((row) => ({
        ...row,
        explanation: criteria[row.criterion].explanation,
        sourceIds: criteria[row.criterion].sourceIds,
      })),
    },
    analysis: rest,
    sources,
    localSignals: signals,
    systemLimitations,
  };
}

/** POST /api/v1/factcheck/analyze */
export async function analyze(req, res) {
  if (!factCheck.enabled) {
    res.status(503).json({ code: "AI_DISABLED", error: "Vérificateur IA non configuré" });
    return;
  }
  if (!takeDailySlot()) {
    res.status(429).json({
      code: "DAILY_LIMIT",
      error: "Limite quotidienne d'analyses atteinte, réessayez demain",
    });
    return;
  }

  const { claim, lang } = req.validated;
  const webSearch = factCheck.webSearch;
  try {
    const signals = extractLocalSignals(claim, await spotNames());
    const search = webSearch
      ? await searchSources(claim)
      : { sources: [], notes: "", searchErrors: [] };
    const { raw, model } = await analyzeClaimWithAi({
      claim,
      lang,
      signals,
      sources: search.sources,
      notes: search.notes,
    });
    const analysis = sanitizeAnalysis(raw, search.sources);
    const result = buildResult({
      claim,
      lang,
      analysis,
      sources: search.sources,
      signals,
      webSearch,
      searchErrors: search.searchErrors,
      model,
    });

    const inserted = await db.query(
      `INSERT INTO FactCheck
         (us_email, fc_claim, fc_lang, fc_score, fc_verdict, fc_result, fc_model, fc_web_search)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.email,
        claim,
        lang,
        result.score.overall,
        result.verdict,
        JSON.stringify(result),
        model.slice(0, 64),
        webSearch ? 1 : 0,
      ],
    );
    res.set("Cache-Control", "no-store");
    res.status(201).json({ id: inserted.insertId, createdAt: new Date().toISOString(), ...result });
  } catch (err) {
    const known = toFactCheckError(err);
    if (known) {
      res.status(known.status).json({ code: known.code, error: known.message });
      return;
    }
    console.error("Erreur du vérificateur IA :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

function parseId(raw) {
  return /^\d{1,18}$/.test(raw) ? raw : null;
}

/** GET /api/v1/factcheck/history?page=1 */
export async function history(req, res) {
  const page = Math.max(1, Math.min(1000, Number.parseInt(req.query.page, 10) || 1));
  try {
    const [rows, countRows] = await Promise.all([
      db.query(
        `SELECT fc_id, fc_claim, fc_lang, fc_score, fc_verdict, fc_created_at
           FROM FactCheck WHERE us_email = ?
          ORDER BY fc_created_at DESC, fc_id DESC
          LIMIT ? OFFSET ?`,
        [req.user.email, PAGE_SIZE, (page - 1) * PAGE_SIZE],
      ),
      db.query("SELECT COUNT(*) AS total FROM FactCheck WHERE us_email = ?", [req.user.email]),
    ]);
    const total = Number(countRows[0]?.total) || 0;
    res.set("Cache-Control", "no-store");
    res.json({
      page,
      pageSize: PAGE_SIZE,
      total,
      items: rows.map((r) => ({
        id: Number(r.fc_id),
        claim: r.fc_claim,
        lang: r.fc_lang,
        score: r.fc_score,
        verdict: r.fc_verdict,
        createdAt: new Date(r.fc_created_at).toISOString(),
      })),
    });
  } catch (err) {
    console.error("Historique du vérificateur :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

/** GET /api/v1/factcheck/history/:id (uniquement ses propres analyses) */
export async function historyItem(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(404).json({ code: "NOT_FOUND", error: "Analyse introuvable" });
    return;
  }
  try {
    const rows = await db.query(
      "SELECT fc_id, fc_result, fc_created_at FROM FactCheck WHERE fc_id = ? AND us_email = ?",
      [id, req.user.email],
    );
    if (!rows[0]) {
      res.status(404).json({ code: "NOT_FOUND", error: "Analyse introuvable" });
      return;
    }
    const stored = rows[0].fc_result;
    const result = typeof stored === "string" ? JSON.parse(stored) : stored;
    res.set("Cache-Control", "no-store");
    res.json({
      id: Number(rows[0].fc_id),
      createdAt: new Date(rows[0].fc_created_at).toISOString(),
      ...result,
    });
  } catch (err) {
    console.error("Analyse du vérificateur :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

/** DELETE /api/v1/factcheck/history/:id */
export async function deleteHistoryItem(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(404).json({ code: "NOT_FOUND", error: "Analyse introuvable" });
    return;
  }
  try {
    const result = await db.query("DELETE FROM FactCheck WHERE fc_id = ? AND us_email = ?", [
      id,
      req.user.email,
    ]);
    if (!result.affectedRows) {
      res.status(404).json({ code: "NOT_FOUND", error: "Analyse introuvable" });
      return;
    }
    res.status(204).end();
  } catch (err) {
    console.error("Suppression d'une analyse :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
