import "./setup.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  CRITERIA,
  THRESHOLDS,
  VERDICTS,
  WEIGHTS,
  clampScore,
  computeScore,
  decideVerdict,
} from "../services/factcheck/scoring.js";
import { extractLocalSignals } from "../services/factcheck/localSignals.js";
import { sanitizeAnalysis } from "../services/factcheck/sanitize.js";

const all = (v) => Object.fromEntries(CRITERIA.map((c) => [c, v]));

describe("score pondéré", () => {
  test("les pondérations sont celles de la grille et totalisent 1", () => {
    assert.deepEqual(WEIGHTS, {
      sourceCredibility: 0.3,
      evidence: 0.25,
      logic: 0.2,
      numeric: 0.15,
      verifiability: 0.1,
    });
    const sum = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9);
  });

  test("moyenne pondérée, contributions et arrondi", () => {
    const r = computeScore({
      sourceCredibility: 80,
      evidence: 70,
      logic: 90,
      numeric: 60,
      verifiability: 50,
    });
    // 24 + 17.5 + 18 + 9 + 5 = 73.5
    assert.equal(r.exact, 73.5);
    assert.equal(r.overall, 74);
    assert.deepEqual(
      r.breakdown.map((b) => [b.criterion, b.weight, b.score, b.contribution]),
      [
        ["sourceCredibility", 0.3, 80, 24],
        ["evidence", 0.25, 70, 17.5],
        ["logic", 0.2, 90, 18],
        ["numeric", 0.15, 60, 9],
        ["verifiability", 0.1, 50, 5],
      ],
    );
    const total = r.breakdown.reduce((s, b) => s + b.contribution, 0);
    assert.equal(total, r.exact);
  });

  test("bornes : 0 partout → 0, 100 partout → 100", () => {
    assert.equal(computeScore(all(0)).overall, 0);
    assert.equal(computeScore(all(100)).overall, 100);
  });

  test("notes hors limites ou invalides ramenées entre 0 et 100", () => {
    assert.equal(clampScore(150), 100);
    assert.equal(clampScore(-20), 0);
    assert.equal(clampScore("abc"), 0);
    assert.equal(clampScore(null), 0);
    assert.equal(clampScore(66.6), 67);
    assert.equal(computeScore({ ...all(100), evidence: 999 }).overall, 100);
    assert.equal(computeScore({}).overall, 0);
  });
});

describe("verdict", () => {
  const base = {
    scores: all(50),
    evidenceStatus: "insufficient",
    sourcedContradictions: 0,
    suspiciousCount: 0,
    verifiedSourceCount: 0,
  };

  test("sans source et sans élément suspect : à vérifier, jamais trompeuse", () => {
    for (const overall of [0, 10, 39, 50, 90]) {
      const r = decideVerdict({ ...base, overall, scores: all(overall) });
      assert.equal(r.verdict, VERDICTS.TO_VERIFY, `score ${overall}`);
      assert.equal(r.rule, "sans_source_verifiee");
    }
  });

  test("« fiable » exige au moins une source vérifiée", () => {
    const strong = { ...base, overall: 90, scores: all(90), evidenceStatus: "supported" };
    assert.equal(decideVerdict(strong).verdict, VERDICTS.TO_VERIFY);
    assert.equal(decideVerdict({ ...strong, verifiedSourceCount: 2 }).verdict, VERDICTS.RELIABLE);
  });

  test("« fiable » exige aussi des preuves suffisantes et un statut « supported »", () => {
    const ok = {
      ...base,
      overall: 80,
      scores: all(80),
      evidenceStatus: "supported",
      verifiedSourceCount: 1,
    };
    assert.equal(decideVerdict(ok).verdict, VERDICTS.RELIABLE);
    assert.equal(
      decideVerdict({ ...ok, scores: { ...all(80), evidence: THRESHOLDS.reliableEvidence - 1 } })
        .verdict,
      VERDICTS.TO_VERIFY,
    );
    assert.equal(decideVerdict({ ...ok, evidenceStatus: "mixed" }).verdict, VERDICTS.TO_VERIFY);
    assert.equal(decideVerdict({ ...ok, overall: 69 }).verdict, VERDICTS.TO_VERIFY);
  });

  test("contradiction appuyée par une source : trompeuse", () => {
    const r = decideVerdict({
      ...base,
      overall: 35,
      scores: all(35),
      evidenceStatus: "contradicted",
      sourcedContradictions: 1,
      verifiedSourceCount: 1,
    });
    assert.deepEqual(r, { verdict: VERDICTS.MISLEADING, rule: "contradiction_sourcee" });
  });

  test("« contradicted » sans contradiction sourcée : pas trompeuse", () => {
    const r = decideVerdict({
      ...base,
      overall: 45,
      scores: all(45),
      evidenceStatus: "contradicted",
    });
    assert.equal(r.verdict, VERDICTS.TO_VERIFY);
  });

  test("exagération (élément suspect, logique faible, score bas) : trompeuse", () => {
    const r = decideVerdict({
      ...base,
      overall: 25,
      scores: { ...all(30), logic: 15 },
      suspiciousCount: 2,
    });
    assert.deepEqual(r, { verdict: VERDICTS.MISLEADING, rule: "exageration" });
  });

  test("élément suspect mais logique et chiffres corrects : à vérifier", () => {
    const r = decideVerdict({ ...base, overall: 30, scores: all(60), suspiciousCount: 1 });
    assert.equal(r.verdict, VERDICTS.TO_VERIFY);
  });
});

describe("repérage local (sans IA)", () => {
  test("affirmation absolue et délai", () => {
    const s = extractLocalSignals(
      "Grâce à l'intelligence artificielle, tout le plastique des océans aura disparu d'ici deux ans.",
    );
    assert.deepEqual(s.absolutes, ["tout"]);
    assert.deepEqual(s.dates, ["d'ici deux ans"]);
    assert.deepEqual(s.numbers, []);
  });

  test("lieux, superlatif et période (Sousse)", () => {
    const s = extractLocalSignals(
      "La plage de Boujaafar à Sousse est la plage la plus polluée de Tunisie cet été.",
    );
    assert.ok(s.places.includes("Sousse"));
    assert.ok(s.places.includes("Boujaafar"));
    assert.ok(s.absolutes.includes("la plus"));
    assert.deepEqual(s.dates, ["cet été"]);
  });

  test("nombres, pourcentages, dates et années", () => {
    const s = extractLocalSignals(
      "En 2023, 80 % des déchets à Gabès, le 12/07/2024, soit 3,5 tonnes.",
    );
    assert.deepEqual(s.numbers, ["80 %", "3,5"]);
    assert.ok(s.dates.includes("2023"));
    assert.ok(s.dates.includes("12/07/2024"));
    assert.deepEqual(s.places, ["Gabès"]);
  });

  test("arabe : chiffres arabo-indiens, lieu, absolu, période", () => {
    const s = extractLocalSignals("كل البلاستيك في شواطئ سوسة اختفى هذا الصيف بنسبة ٩٠٪");
    assert.deepEqual(s.numbers, ["٩٠٪"]);
    assert.deepEqual(s.places, ["سوسة"]);
    assert.deepEqual(s.absolutes, ["كل"]);
    assert.deepEqual(s.dates, ["هذا الصيف"]);
  });

  test("lieux supplémentaires (spots en base), sans tenir compte des accents", () => {
    const s = extractLocalSignals("Beaucoup de déchets à la plage de sidi mahres.", [
      "Sidi Mahrès",
    ]);
    assert.deepEqual(s.places, ["Sidi Mahrès"]);
  });

  test("texte neutre : rien de repéré", () => {
    const s = extractLocalSignals(
      "Les déchets plastiques dans les océans se fragmentent en microplastiques.",
    );
    assert.deepEqual(s, { numbers: [], dates: [], places: [], absolutes: [] });
  });
});

describe("nettoyage de la réponse du modèle", () => {
  const sources = [{ id: "S1" }, { id: "S2" }];

  test("identifiants de source inconnus retirés, preuve sans source → non vérifié", () => {
    const a = sanitizeAnalysis(
      {
        criteria: { evidence: { score: 70, explanation: "ok", sourceIds: ["S1", "S9", 3] } },
        findings: [
          { text: "Appuyé", kind: "evidence", sourceIds: ["S2"] },
          { text: "Source inventée", kind: "evidence", sourceIds: ["S7"] },
          { text: "Raisonnement", kind: "interpretation", sourceIds: [] },
          { text: "Type inconnu", kind: "proof", sourceIds: [] },
        ],
        contradictions: [{ text: "Contredit", sourceIds: ["S42"] }],
      },
      sources,
    );
    assert.deepEqual(a.criteria.evidence.sourceIds, ["S1"]);
    assert.deepEqual(
      a.findings.map((f) => [f.text, f.kind, f.sourceIds]),
      [
        ["Appuyé", "evidence", ["S2"]],
        ["Source inventée", "unverified", []],
        ["Raisonnement", "interpretation", []],
        ["Type inconnu", "unverified", []],
      ],
    );
    assert.deepEqual(a.contradictions, [{ text: "Contredit", sourceIds: [] }]);
  });

  test("URL du texte libre retirées, notes bornées, statut invalide → insufficient", () => {
    const a = sanitizeAnalysis(
      {
        summary: "Voir https://exemple.invalid/etude et www.faux.example",
        criteria: { logic: { score: 250 }, numeric: { score: -4 } },
        evidenceStatus: "true",
        limitations: ["Lien http://x.example/y"],
      },
      [],
    );
    assert.equal(a.summary, "Voir [lien retiré] et [lien retiré]");
    assert.deepEqual(a.limitations, ["Lien [lien retiré]"]);
    assert.equal(a.criteria.logic.score, 100);
    assert.equal(a.criteria.numeric.score, 0);
    assert.equal(a.criteria.verifiability.score, 0);
    assert.equal(a.evidenceStatus, "insufficient");
  });

  test("réponse vide ou non-objet : structure complète sans plantage", () => {
    for (const raw of [null, "texte", 42, []]) {
      const a = sanitizeAnalysis(raw, []);
      assert.deepEqual(Object.keys(a.criteria), CRITERIA);
      assert.deepEqual(a.findings, []);
    }
  });
});
