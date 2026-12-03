import db from "../database/database.js";
import { integer, validate } from "../middleware/validate.js";

// Statistiques publiques (page /statistiques). Les emails ne sont jamais
// renvoyés : un utilisateur est affiché « Prénom N. ». Ce sont des
// signalements de la communauté, pas des mesures officielles.

/** Date AAAA-MM-JJ réelle (filtre de période). */
function isoDay({ optional = true } = {}) {
  return (raw) => {
    if (raw === undefined || raw === "") {
      return optional ? { value: null } : { error: "champ requis" };
    }
    if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      return { error: "format attendu : AAAA-MM-JJ" };
    }
    const [y, m, d] = raw.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
      return { error: "date invalide" };
    }
    return { value: raw.replace(/-/g, "") };
  };
}

const FILTER_SCHEMA = {
  spotId: integer({ min: 1, max: 2147483647, optional: true }),
  from: isoDay(),
  to: isoDay(),
};

/**
 * Filtre commun des statistiques : ?spotId=3&from=2023-06-01&to=2023-06-30.
 * Renvoie une clause SQL (sur l'alias « a » de Activity) et ses valeurs,
 * ou les erreurs de champ.
 */
export function parseStatsFilter(query) {
  const { values, errors } = validate(FILTER_SCHEMA, query ?? {});
  if (!errors.length && values.from && values.to && values.from > values.to) {
    errors.push({ field: "to", message: "doit être après la date de début" });
  }
  if (errors.length) return { errors };
  const clauses = [];
  const params = [];
  if (values.spotId) {
    clauses.push("a.sp_id = ?");
    params.push(values.spotId);
  }
  // Dates AAAAMMJJHHmm : comparaison de texte, journées entières incluses
  if (values.from) {
    clauses.push("a.ac_startDate >= ?");
    params.push(`${values.from}0000`);
  }
  if (values.to) {
    clauses.push("a.ac_startDate <= ?");
    params.push(`${values.to}2359`);
  }
  return { sql: clauses.map((c) => ` AND ${c}`).join(""), values: params };
}

/** Produits (utilisés + pollutions détectées) liés aux activités. */
const ACTIVITY_PRODUCTS = `
  (SELECT ac_id, pr_id FROM UsedProduct
   UNION ALL
   SELECT ac_id, pr_id FROM DetectedProduct) AS ap
  JOIN Activity a ON a.ac_id = ap.ac_id
  JOIN Product p ON p.pr_id = ap.pr_id`;

/** Route de statistiques : filtre validé (400 sinon), erreurs SQL masquées. */
function handle(name, fn) {
  return async (req, res) => {
    const filter = parseStatsFilter(req.query);
    if (filter.errors) {
      res
        .status(400)
        .json({ code: "INVALID_FIELD", error: "Filtre invalide", fields: filter.errors });
      return;
    }
    try {
      res.status(200).json(await fn(filter));
    } catch (err) {
      console.error(`Erreur ${name} :`, err.code || err.message);
      res.status(500).json({ error: "Erreur serveur" });
    }
  };
}

/** « Camille Martin » -> « Camille M. » */
export function displayName(firstname, lastname) {
  const initial = lastname ? ` ${lastname.trim().charAt(0).toUpperCase()}.` : "";
  return `${firstname}${initial}`;
}

/** GET /api/v1/stats/products-by-spot */
export const productsBySpot = handle("stats/products-by-spot", async (filter) => {
  const rows = await db.query(
    `
    SELECT s.sp_id, s.sp_name, p.pr_name, p.pr_category, COUNT(*) AS nb
    FROM ${ACTIVITY_PRODUCTS}
    JOIN Spot s ON s.sp_id = a.sp_id
    WHERE 1 = 1${filter.sql}
    GROUP BY s.sp_id, s.sp_name, p.pr_id, p.pr_name, p.pr_category
    ORDER BY s.sp_name, nb DESC, p.pr_name`,
    filter.values,
  );
  return {
    records: rows.map((r) => ({
      spotId: r.sp_id,
      spot: r.sp_name,
      product: r.pr_name,
      category: r.pr_category,
      count: r.nb,
    })),
  };
});

/** GET /api/v1/stats/products-by-user */
export const productsByUser = handle("stats/products-by-user", async (filter) => {
  const rows = await db.query(
    `
    SELECT u.us_email, u.us_firstname, u.us_lastname,
           p.pr_name, p.pr_category, COUNT(*) AS nb
    FROM ${ACTIVITY_PRODUCTS}
    JOIN User u ON u.us_email = a.us_email
    WHERE 1 = 1${filter.sql}
    GROUP BY u.us_email, u.us_firstname, u.us_lastname,
             p.pr_id, p.pr_name, p.pr_category
    ORDER BY u.us_firstname, u.us_lastname, u.us_email, nb DESC, p.pr_name`,
    filter.values,
  );

  // Identifiant opaque par utilisateur (l'email reste côté serveur)
  const keys = new Map();
  const records = rows.map((r) => {
    if (!keys.has(r.us_email)) keys.set(r.us_email, keys.size + 1);
    return {
      userId: keys.get(r.us_email),
      user: displayName(r.us_firstname, r.us_lastname),
      product: r.pr_name,
      category: r.pr_category,
      count: r.nb,
    };
  });
  return { records };
});

/** GET /api/v1/stats/sessions-by-month */
export const sessionsByMonth = handle("stats/sessions-by-month", async (filter) => {
  const rows = await db.query(
    `
    SELECT LEFT(a.ac_startDate, 6) AS month, COUNT(*) AS nb
    FROM Activity a
    WHERE 1 = 1${filter.sql}
    GROUP BY month
    ORDER BY month`,
    filter.values,
  );
  return {
    records: rows.map((r) => ({
      month: `${r.month.slice(0, 4)}-${r.month.slice(4, 6)}`,
      count: r.nb,
    })),
  };
});

/**
 * GET /api/v1/stats/attendance-by-spot : sessions, baigneurs et bateaux
 * (pêche, plaisance, voile) comptés par les participants, par plage.
 */
export const attendanceBySpot = handle("stats/attendance-by-spot", async (filter) => {
  const rows = await db.query(
    `
    SELECT s.sp_id, s.sp_name, COUNT(*) AS sessions,
           SUM(COALESCE(a.ac_nbBathers, 0)) AS bathers,
           SUM(COALESCE(a.ac_nbFishingBoat, 0)) AS fishing,
           SUM(COALESCE(a.ac_nbPleasureBoat, 0)) AS pleasure,
           SUM(COALESCE(a.ac_nbSailBoat, 0)) AS sail
    FROM Activity a
    JOIN Spot s ON s.sp_id = a.sp_id
    WHERE 1 = 1${filter.sql}
    GROUP BY s.sp_id, s.sp_name
    ORDER BY sessions DESC, s.sp_name`,
    filter.values,
  );
  // SUM renvoie un DECIMAL (chaîne avec mysql2) : conversion en nombre
  return {
    records: rows.map((r) => ({
      spotId: r.sp_id,
      spot: r.sp_name,
      sessions: Number(r.sessions),
      bathers: Number(r.bathers),
      fishingBoats: Number(r.fishing),
      pleasureBoats: Number(r.pleasure),
      sailBoats: Number(r.sail),
    })),
  };
});

/** Nombre maximal de commentaires renvoyés. */
export const COMMENTS_LIMIT = 50;

/**
 * GET /api/v1/stats/pollution-comments : précisions libres sur les
 * pollutions (« Autre »), uniquement celles validées par la modération.
 * Ni auteur ni heure : la plage et le jour seulement. Le texte est renvoyé
 * brut ; l'interface l'affiche comme du texte (jamais comme du HTML).
 */
export const pollutionComments = handle("stats/pollution-comments", async (filter) => {
  const rows = await db.query(
    `
    SELECT s.sp_id, s.sp_name, a.ac_startDate, dp.dp_comment
    FROM DetectedProduct dp
    JOIN Activity a ON a.ac_id = dp.ac_id
    JOIN Spot s ON s.sp_id = a.sp_id
    WHERE dp.dp_comment IS NOT NULL AND dp.dp_comment <> ''
      AND dp.dp_comment_status = 'publie'${filter.sql}
    ORDER BY a.ac_startDate DESC, a.ac_id DESC
    LIMIT ${COMMENTS_LIMIT}`,
    filter.values,
  );
  return {
    comments: rows.map((r) => ({
      spotId: r.sp_id,
      spot: r.sp_name,
      date: `${r.ac_startDate.slice(0, 4)}-${r.ac_startDate.slice(4, 6)}-${r.ac_startDate.slice(6, 8)}`,
      comment: r.dp_comment,
    })),
  };
});
