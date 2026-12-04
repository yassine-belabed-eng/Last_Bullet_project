/**
 * Nettoyage de la réponse du modèle AVANT tout calcul ou stockage.
 *
 * Le modèle ne peut ni ajouter de lien ni citer une source inventée :
 *  - seuls les identifiants de sources fournis par le serveur (S1…Sn,
 *    issus des résultats réels de la recherche web) sont conservés ;
 *  - une « preuve » sans source valide devient « non vérifié » ;
 *  - les URL écrites dans le texte libre sont retirées ;
 *  - les notes sont des entiers de 0 à 100 ; les textes sont bornés.
 */
import { CRITERIA, clampScore } from "./scoring.js";

const MAX_TEXT = 600;
const MAX_ITEMS = 12;
const URL_RE = /\b(?:https?:\/\/|www\.)\S+/gi;

export const EVIDENCE_STATUSES = Object.freeze([
  "supported",
  "contradicted",
  "mixed",
  "insufficient",
]);
export const FINDING_KINDS = Object.freeze(["evidence", "interpretation", "unverified"]);

/** Texte borné, sans URL ni caractères de contrôle. */
export function cleanText(value, max = MAX_TEXT) {
  if (typeof value !== "string") return "";
  return (
    value
      .replace(URL_RE, "[lien retiré]")
      // Retrait volontaire des caractères de contrôle (hors \t, \n, \r)
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
      .trim()
      .slice(0, max)
  );
}

function cleanList(values, max = MAX_ITEMS) {
  if (!Array.isArray(values)) return [];
  return values
    .map((v) => cleanText(v))
    .filter(Boolean)
    .slice(0, max);
}

function cleanSourceIds(values, knownIds) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter((id) => typeof id === "string" && knownIds.has(id)))];
}

/**
 * @param {object} raw réponse JSON du modèle
 * @param {Array<{id: string}>} sources sources vérifiées par le serveur
 * @return {object} analyse nettoyée (sans score global : calculé à part)
 */
export function sanitizeAnalysis(raw, sources = []) {
  const knownIds = new Set(sources.map((s) => s.id));
  const input = raw && typeof raw === "object" ? raw : {};

  const criteria = {};
  for (const key of CRITERIA) {
    const c = input.criteria?.[key] ?? {};
    criteria[key] = {
      score: clampScore(c.score),
      explanation: cleanText(c.explanation),
      sourceIds: cleanSourceIds(c.sourceIds, knownIds),
    };
  }

  const findings = (Array.isArray(input.findings) ? input.findings : [])
    .map((f) => {
      const sourceIds = cleanSourceIds(f?.sourceIds, knownIds);
      let kind = FINDING_KINDS.includes(f?.kind) ? f.kind : "unverified";
      // Une preuve doit s'appuyer sur au moins une source vérifiée
      if (kind === "evidence" && sourceIds.length === 0) kind = "unverified";
      return { text: cleanText(f?.text), kind, sourceIds };
    })
    .filter((f) => f.text)
    .slice(0, 20);

  const contradictions = (Array.isArray(input.contradictions) ? input.contradictions : [])
    .map((c) => ({ text: cleanText(c?.text), sourceIds: cleanSourceIds(c?.sourceIds, knownIds) }))
    .filter((c) => c.text)
    .slice(0, MAX_ITEMS);

  const entities = input.entities ?? {};

  return {
    claims: cleanList(input.claims, 8),
    entities: {
      numbers: cleanList(entities.numbers),
      dates: cleanList(entities.dates),
      places: cleanList(entities.places),
      absolutes: cleanList(entities.absolutes),
    },
    criteria,
    evidenceStatus: EVIDENCE_STATUSES.includes(input.evidenceStatus)
      ? input.evidenceStatus
      : "insufficient",
    findings,
    missingContext: cleanList(input.missingContext),
    contradictions,
    suspicious: cleanList(input.suspicious),
    limitations: cleanList(input.limitations),
    summary: cleanText(input.summary, 800),
  };
}
