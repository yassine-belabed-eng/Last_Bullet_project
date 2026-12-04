import db from "../database/database.js";

/**
 * Remplace db.query et db.transaction par une base simulée.
 *
 * @param {Array<[RegExp, (values: Array) => any]>} handlers
 *   pour chaque requête, le premier handler dont la regex correspond
 *   au SQL fournit le résultat (une exception simule une erreur SQL).
 * @return {{calls: Array<{sql: string, values: Array}>}}
 */
export function useFakeDb(handlers = []) {
  const state = { calls: [] };

  const query = async (sql, values = []) => {
    state.calls.push({ sql, values });
    for (const [regex, handler] of handlers) {
      if (regex.test(sql)) {
        return handler(values);
      }
    }
    // New additive contribution tables have zeroed state in legacy fixtures;
    // focused expansion tests below provide explicit values where progress matters.
    if (/SELECT COUNT\(\*\) AS total FROM Activity WHERE us_email = \?/.test(sql)) {
      return [{ total: 0 }];
    }
    if (/SELECT COUNT\(DISTINCT sp_id\) AS total FROM Activity WHERE us_email = \?/.test(sql)) {
      return [{ total: 0 }];
    }
    if (/SELECT COUNT\(DISTINCT LEFT\(ac_startDate, 8\)\) AS total FROM Activity WHERE us_email = \?/.test(sql)) {
      return [{ total: 0 }];
    }
    if (/SELECT COUNT\(DISTINCT dp\.pr_id\) AS total FROM DetectedProduct/.test(sql)) {
      return [{ total: 0 }];
    }
    if (/^INSERT INTO UserAchievement/.test(sql)) return { affectedRows: 1 };
    throw new Error(`Requête non prévue par le test : ${sql}`);
  };

  db.query = query;
  db.transaction = async (fn) => fn(query);
  db.ping = async () => {
    await query("SELECT 1");
  };
  return state;
}

/** Concatène tout le SQL exécuté (pour vérifier l'absence d'injection). */
export function allSql(state) {
  return state.calls.map((c) => c.sql).join("\n");
}

/** Produits de la base d'exemple : [pr_id, pr_name, pr_category]. */
export const PRODUCTS = [
  [1, "Crème solaire", "utilise"],
  [2, "Parfum / Déodorant", "utilise"],
  [5, "Essence", "utilise"],
  [6, "Cigarette", "detecte"],
  [9, "Autre", "detecte"],
];

/** Handler qui simule « SELECT ... FROM Product WHERE pr_category = ? AND pr_name IN (?) ». */
export const productLookup = [
  /FROM Product WHERE pr_category = \? AND pr_name IN \(\?\)/,
  ([category, names]) =>
    PRODUCTS.filter(([, name, cat]) => cat === category && names.includes(name)).map(
      ([pr_id, pr_name]) => ({ pr_id, pr_name }),
    ),
];
