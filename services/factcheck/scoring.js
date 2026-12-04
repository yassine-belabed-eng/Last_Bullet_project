/**
 * Score explicable du vérificateur IA.
 *
 * Chaque critère reçoit une note de 0 à 100 ; le score global est la
 * moyenne pondérée de ces notes. Il mesure la QUALITÉ DES PREUVES
 * disponibles : ce n'est pas une probabilité calibrée que l'information
 * soit vraie.
 *
 * Fonctions pures : aucune dépendance à l'IA, à la base ou au réseau.
 */

/** Pondérations (somme = 1). L'ordre est celui de l'affichage. */
export const WEIGHTS = Object.freeze({
  sourceCredibility: 0.3,
  evidence: 0.25,
  logic: 0.2,
  numeric: 0.15,
  verifiability: 0.1,
});

export const CRITERIA = Object.freeze(Object.keys(WEIGHTS));

/** Seuils des verdicts (documentés dans docs/VERIFICATEUR_IA.md). */
export const THRESHOLDS = Object.freeze({
  /** « Information fiable » : score global minimal… */
  reliableOverall: 70,
  /** … et note minimale du critère « preuves ». */
  reliableEvidence: 60,
  /** « Trompeuse » sur contradiction sourcée : score global inférieur à. */
  misleadingContradicted: 50,
  /** « Trompeuse » sur exagération : score global inférieur à… */
  misleadingExaggeration: 40,
  /** … avec une note « logique » ou « chiffres et dates » inférieure à. */
  weakCriterion: 40,
});

export const VERDICTS = Object.freeze({
  RELIABLE: "fiable",
  MISLEADING: "trompeuse",
  TO_VERIFY: "a_verifier",
});

/** Note entière entre 0 et 100 (valeur invalide : 0). */
export function clampScore(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/**
 * Score global et détail du calcul.
 * @param {Record<string, number>} scores note de chaque critère
 * @return {{overall: number, exact: number, breakdown: Array<{criterion: string,
 *   weight: number, score: number, contribution: number}>}}
 */
export function computeScore(scores) {
  const breakdown = CRITERIA.map((criterion) => {
    const weight = WEIGHTS[criterion];
    const score = clampScore(scores?.[criterion]);
    // Arrondi au centième pour l'affichage, sans erreur de flottant visible
    const contribution = Math.round(weight * score * 100) / 100;
    return { criterion, weight, score, contribution };
  });
  const exact = breakdown.reduce((sum, row) => sum + row.weight * row.score, 0);
  return {
    overall: Math.round(exact),
    exact: Math.round(exact * 100) / 100,
    breakdown,
  };
}

/**
 * Verdict à partir du score et des éléments de l'analyse.
 *
 * Règles, dans cet ordre :
 *  1. « trompeuse » si une source vérifiée contredit l'affirmation
 *     (statut « contradicted » et contradiction sourcée) et score < 50 ;
 *  2. « trompeuse » si l'IA a relevé des éléments suspects (exagération,
 *     affirmation absolue, chiffre ou délai invraisemblable), que la note
 *     « logique » ou « chiffres et dates » est < 40 et le score < 40 ;
 *  3. « fiable » si score ≥ 70, preuves ≥ 60, statut « supported » ET au
 *     moins une source vérifiée en direct ;
 *  4. sinon « à vérifier ».
 *
 * L'absence de source ne rend jamais une information « trompeuse » ; sans
 * source vérifiée, elle ne peut pas non plus être « fiable ».
 *
 * @param {{overall: number, scores: Record<string, number>,
 *   evidenceStatus: string, sourcedContradictions: number,
 *   suspiciousCount: number, verifiedSourceCount: number}} input
 */
export function decideVerdict(input) {
  const {
    overall,
    scores,
    evidenceStatus,
    sourcedContradictions = 0,
    suspiciousCount = 0,
    verifiedSourceCount = 0,
  } = input;
  const T = THRESHOLDS;
  const logic = clampScore(scores?.logic);
  const numeric = clampScore(scores?.numeric);
  const evidence = clampScore(scores?.evidence);

  if (
    evidenceStatus === "contradicted" &&
    sourcedContradictions > 0 &&
    overall < T.misleadingContradicted
  ) {
    return { verdict: VERDICTS.MISLEADING, rule: "contradiction_sourcee" };
  }
  if (
    suspiciousCount > 0 &&
    (logic < T.weakCriterion || numeric < T.weakCriterion) &&
    overall < T.misleadingExaggeration
  ) {
    return { verdict: VERDICTS.MISLEADING, rule: "exageration" };
  }
  if (
    overall >= T.reliableOverall &&
    evidence >= T.reliableEvidence &&
    evidenceStatus === "supported" &&
    verifiedSourceCount > 0
  ) {
    return { verdict: VERDICTS.RELIABLE, rule: "preuves_sourcees" };
  }
  return {
    verdict: VERDICTS.TO_VERIFY,
    rule: verifiedSourceCount > 0 ? "preuves_insuffisantes" : "sans_source_verifiee",
  };
}
