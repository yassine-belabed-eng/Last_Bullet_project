import db from "../database/database.js";
import { slugify } from "../utils/slug.js";
import { CATEGORY_USED, CATEGORY_DETECTED, OTHER_PRODUCT } from "../utils/products.js";
import { string, integer, date12, arrayOf } from "../middleware/validate.js";
import { nowDate12 } from "../utils/time.js";
import { refreshAchievementProgress } from "../utils/achievements.js";

const count = () => integer({ min: 0, max: 100000 });

/** Règles de validation d'une activité (limites issues du schéma SQL). */
export const activitySchema = {
  dateBegin: date12(),
  dateEnd: date12(),
  spotName: string({ max: 64 }),
  spotAdress: string({ max: 126 }),
  nbBathers: count(),
  nbFishingBoat: count(),
  nbPleasureBoat: count(),
  nbSailBoat: count(),
  // Produits utilisés et pollutions observées : noms de la table Product
  products: arrayOf(string({ max: 128 }), { max: 50 }),
  detectedProducts: arrayOf(string({ max: 128 }), { max: 50 }),
  // Précision libre quand la pollution « Autre » est cochée
  detectedOther: string({ max: 255, optional: true }),
};

/** Tolérance pour les horloges légèrement en avance (minutes). */
const FUTURE_TOLERANCE_MINUTES = 10;

/**
 * Vérifications entre champs : la fin est après le début, et aucune date
 * n'est dans le futur (heure de Tunis, APP_TIMEZONE). Le format
 * AAAAMMJJHHmm se compare comme du texte.
 */
export function activityCheck(values, { now } = {}) {
  const limit = nowDate12({ offsetMinutes: FUTURE_TOLERANCE_MINUTES, now });
  if (values.dateBegin > limit) {
    return [{ field: "dateBegin", message: "ne peut pas être dans le futur" }];
  }
  if (values.dateEnd <= values.dateBegin) {
    return [{ field: "dateEnd", message: "doit être après la date de début" }];
  }
  if (values.dateEnd > limit) {
    return [{ field: "dateEnd", message: "ne peut pas être dans le futur" }];
  }
  return [];
}

/** Erreur de données renvoyée au client en 400 (annule la transaction). */
class InvalidActivityError extends Error {
  constructor(field, message) {
    super(message);
    this.field = field;
  }
}

/**
 * Résout des noms de produits en ids, en vérifiant qu'ils existent et
 * qu'ils appartiennent à la bonne catégorie.
 * @return {Promise<Map<string, number>>} nom -> pr_id
 */
async function resolveProducts(query, names, category, field) {
  const ids = new Map();
  if (!names.length) return ids;
  // mysql développe un tableau en liste : IN (?, ?, ...)
  const rows = await query(
    "SELECT pr_id, pr_name FROM Product WHERE pr_category = ? AND pr_name IN (?)",
    [category, names],
  );
  rows.forEach((r) => ids.set(r.pr_name, r.pr_id));
  const unknown = names.filter((n) => !ids.has(n));
  if (unknown.length) {
    throw new InvalidActivityError(field, `produit inconnu : ${unknown.join(", ")}`);
  }
  return ids;
}

/**
 * Renvoie l'id du spot portant le même nom normalisé (« La Marsa » =
 * « la marsa »), ou le crée.
 */
async function findOrCreateSpot(query, spotName, spotAdress) {
  const slug = slugify(spotName);
  if (!slug) {
    throw new InvalidActivityError("spotName", "doit contenir au moins une lettre ou un chiffre");
  }
  const existing = await query("SELECT sp_id FROM Spot WHERE sp_slug = ?", [slug]);
  if (existing[0]) return existing[0].sp_id;
  // The unique slug index arbitrates simultaneous submissions. LAST_INSERT_ID
  // returns the existing id on collision without replacing its canonical name/address.
  const inserted = await query(
    `INSERT INTO Spot (sp_name, sp_address, sp_slug) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE sp_id = LAST_INSERT_ID(sp_id)`,
    [spotName, spotAdress, slug],
  );
  return inserted.insertId;
}

/**
 * Lie à l'activité les produits utilisés et les pollutions observées (la
 * précision libre n'est gardée que pour « Autre »).
 */
async function linkProducts(query, activityId, usedIds, detectedIds, detectedOther) {
  for (const productId of usedIds.values()) {
    await query("INSERT INTO UsedProduct (ac_id, pr_id) VALUES (?, ?)", [activityId, productId]);
  }
  for (const [name, productId] of detectedIds) {
    await query("INSERT INTO DetectedProduct (ac_id, pr_id, dp_comment) VALUES (?, ?, ?)", [
      activityId,
      productId,
      name === OTHER_PRODUCT ? detectedOther : null,
    ]);
  }
}

/** Réponse 400 pour une erreur de données détectée pendant la transaction. */
function sendInvalid(res, err) {
  res.status(400).json({
    code: "INVALID_FIELD",
    error: "Données invalides",
    fields: [{ field: err.field, message: err.message }],
  });
}

/** 404 identique que l'activité n'existe pas ou appartienne à un autre utilisateur. */
function sendNotFound(res) {
  res.status(404).json({ code: "NOT_FOUND", error: "Activité introuvable" });
}

/** Identifiant d'activité de l'URL (entier positif), ou null. */
function activityIdParam(req) {
  const id = Number(req.params.id);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/** Ligne SQL (Activity + Spot) et produits -> objet JSON de l'API. */
function serialize(row, used, detected) {
  const other = detected.find((d) => d.comment !== null);
  return {
    id: row.ac_id,
    spot: { id: row.sp_id, name: row.sp_name, address: row.sp_address, slug: row.sp_slug },
    dateBegin: row.ac_startDate,
    dateEnd: row.ac_endDate,
    nbBathers: row.ac_nbBathers ?? 0,
    nbFishingBoat: row.ac_nbFishingBoat ?? 0,
    nbPleasureBoat: row.ac_nbPleasureBoat ?? 0,
    nbSailBoat: row.ac_nbSailBoat ?? 0,
    products: used,
    detectedProducts: detected.map((d) => d.name),
    detectedOther: other ? other.comment : "",
  };
}

const ACTIVITY_COLUMNS = `a.ac_id, a.sp_id, a.ac_startDate, a.ac_endDate, a.ac_nbBathers,
  a.ac_nbFishingBoat, a.ac_nbPleasureBoat, a.ac_nbSailBoat,
  s.sp_name, s.sp_address, s.sp_slug`;

/** Charge les produits des activités données et construit les objets JSON. */
async function withProducts(rows) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.ac_id);
  const used = await db.query(
    `SELECT up.ac_id, p.pr_name FROM UsedProduct up
     JOIN Product p ON p.pr_id = up.pr_id WHERE up.ac_id IN (?) ORDER BY p.pr_name`,
    [ids],
  );
  const detected = await db.query(
    `SELECT dp.ac_id, p.pr_name, dp.dp_comment FROM DetectedProduct dp
     JOIN Product p ON p.pr_id = dp.pr_id WHERE dp.ac_id IN (?) ORDER BY p.pr_name`,
    [ids],
  );
  return rows.map((row) =>
    serialize(
      row,
      used.filter((u) => u.ac_id === row.ac_id).map((u) => u.pr_name),
      detected
        .filter((d) => d.ac_id === row.ac_id)
        .map((d) => ({ name: d.pr_name, comment: d.dp_comment })),
    ),
  );
}

const Activity = {};

/** Taille de page par défaut et maximale de GET /activities/mine. */
export const PAGE_SIZE = { default: 10, max: 50 };

function mineFilters(query) {
  const errors = [];
  const values = {};
  for (const field of ["from", "to"]) {
    const raw = query[field];
    if (raw === undefined || raw === "") continue;
    if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      errors.push({ field, message: "format attendu : AAAA-MM-JJ" });
      continue;
    }
    const [y, m, d] = raw.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
      errors.push({ field, message: "date invalide" });
      continue;
    }
    values[field] = raw.replace(/-/g, "");
  }
  if (query.spotId !== undefined && query.spotId !== "") {
    const id = Number(query.spotId);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
      errors.push({ field: "spotId", message: "identifiant invalide" });
    } else {
      values.spotId = id;
    }
  }
  if (!errors.length && values.from && values.to && values.from > values.to) {
    errors.push({ field: "to", message: "doit Ãªtre aprÃ¨s la date de dÃ©but" });
  }
  const clauses = [];
  const params = [];
  if (values.spotId) {
    clauses.push("a.sp_id = ?");
    params.push(values.spotId);
  }
  if (values.from) {
    clauses.push("a.ac_startDate >= ?");
    params.push(`${values.from}0000`);
  }
  if (values.to) {
    clauses.push("a.ac_startDate <= ?");
    params.push(`${values.to}2359`);
  }
  return { errors, sql: clauses.map((clause) => ` AND ${clause}`).join(""), values: params };
}

/**
 * GET /api/v1/activities/mine?page=1&pageSize=10 : activités de
 * l'utilisateur connecté, les plus récentes d'abord.
 */
Activity.listMine = async function (req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(
    PAGE_SIZE.max,
    Math.max(1, Number.parseInt(req.query.pageSize, 10) || PAGE_SIZE.default),
  );
  const filter = mineFilters(req.query);
  if (filter.errors.length) {
    res.status(400).json({ code: "INVALID_FIELD", error: "Filtre invalide", fields: filter.errors });
    return;
  }
  try {
    const countSql = filter.sql
      ? `SELECT COUNT(*) AS total FROM Activity a WHERE a.us_email = ?${filter.sql}`
      : "SELECT COUNT(*) AS total FROM Activity WHERE us_email = ?";
    const [{ total }] = await db.query(countSql, [req.user.email, ...filter.values]);
    const rows = await db.query(
      `SELECT ${ACTIVITY_COLUMNS} FROM Activity a JOIN Spot s ON s.sp_id = a.sp_id
       WHERE a.us_email = ?${filter.sql} ORDER BY a.ac_startDate DESC, a.ac_id DESC LIMIT ? OFFSET ?`,
      [req.user.email, ...filter.values, pageSize, (page - 1) * pageSize],
    );
    res.status(200).json({
      activities: await withProducts(rows),
      page,
      pageSize,
      total: Number(total),
    });
  } catch (err) {
    console.error("Erreur liste des activités :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** GET /api/v1/activities/:id : une activité de l'utilisateur connecté. */
Activity.getMine = async function (req, res) {
  const id = activityIdParam(req);
  if (!id) return sendNotFound(res);
  try {
    const rows = await db.query(
      `SELECT ${ACTIVITY_COLUMNS} FROM Activity a JOIN Spot s ON s.sp_id = a.sp_id
       WHERE a.ac_id = ? AND a.us_email = ?`,
      [id, req.user.email],
    );
    if (!rows[0]) return sendNotFound(res);
    const [activity] = await withProducts(rows);
    res.status(200).json({ activity });
  } catch (err) {
    console.error("Erreur lecture d'une activité :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/**
 * PUT /api/v1/activities/:id : remplace une activité de l'utilisateur
 * connecté (même corps que POST). L'appartenance est vérifiée dans la
 * transaction, avec verrou de ligne.
 */
Activity.update = async function (req, res) {
  const id = activityIdParam(req);
  if (!id) return sendNotFound(res);
  const v = req.validated;
  const email = req.user.email;
  try {
    const found = await db.transaction(async (query) => {
      const owned = await query(
        "SELECT ac_id FROM Activity WHERE ac_id = ? AND us_email = ? FOR UPDATE",
        [id, email],
      );
      if (!owned[0]) return false;
      const usedIds = await resolveProducts(query, v.products, CATEGORY_USED, "products");
      const detectedIds = await resolveProducts(
        query,
        v.detectedProducts,
        CATEGORY_DETECTED,
        "detectedProducts",
      );
      const spotId = await findOrCreateSpot(query, v.spotName, v.spotAdress);
      await query(
        `UPDATE Activity SET sp_id = ?, ac_startDate = ?, ac_endDate = ?, ac_nbBathers = ?,
           ac_nbFishingBoat = ?, ac_nbPleasureBoat = ?, ac_nbSailBoat = ?
         WHERE ac_id = ? AND us_email = ?`,
        [
          spotId,
          v.dateBegin,
          v.dateEnd,
          v.nbBathers,
          v.nbFishingBoat,
          v.nbPleasureBoat,
          v.nbSailBoat,
          id,
          email,
        ],
      );
      await query("DELETE FROM UsedProduct WHERE ac_id = ?", [id]);
      await query("DELETE FROM DetectedProduct WHERE ac_id = ?", [id]);
      await linkProducts(query, id, usedIds, detectedIds, v.detectedOther);
      await refreshAchievementProgress(query, email);
      return true;
    });
    if (!found) return sendNotFound(res);
    res.status(200).json({ ok: "ok", activityId: id });
  } catch (err) {
    if (err instanceof InvalidActivityError) return sendInvalid(res, err);
    console.error("Erreur modification d'une activité :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/** DELETE /api/v1/activities/:id : supprime une activité de l'utilisateur connecté. */
Activity.remove = async function (req, res) {
  const id = activityIdParam(req);
  if (!id) return sendNotFound(res);
  try {
    const found = await db.transaction(async (query) => {
      const owned = await query(
        "SELECT ac_id FROM Activity WHERE ac_id = ? AND us_email = ? FOR UPDATE",
        [id, req.user.email],
      );
      if (!owned[0]) return false;
      await query("DELETE FROM DetectedProduct WHERE ac_id = ?", [id]);
      await query("DELETE FROM UsedProduct WHERE ac_id = ?", [id]);
      await query("DELETE FROM Activity WHERE ac_id = ? AND us_email = ?", [id, req.user.email]);
      await refreshAchievementProgress(query, req.user.email);
      return true;
    });
    if (!found) return sendNotFound(res);
    res.status(204).end();
  } catch (err) {
    console.error("Erreur suppression d'une activité :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

/**
 * Enregistre une activité, son spot (créé s'il n'existe pas, sans doublon
 * de nom), les produits utilisés et les pollutions observées, dans une
 * seule transaction.
 */
Activity.add = async function (req, res) {
  const {
    dateBegin,
    dateEnd,
    spotName,
    spotAdress,
    nbSailBoat,
    nbPleasureBoat,
    nbFishingBoat,
    nbBathers,
    products,
    detectedProducts,
    detectedOther,
  } = req.validated;
  // L'auteur de l'activité est l'utilisateur du token, jamais le body
  const userEmail = req.user.email;

  try {
    const activityId = await db.transaction(async (query) => {
      const usedIds = await resolveProducts(query, products, CATEGORY_USED, "products");
      const detectedIds = await resolveProducts(
        query,
        detectedProducts,
        CATEGORY_DETECTED,
        "detectedProducts",
      );
      const spotId = await findOrCreateSpot(query, spotName, spotAdress);

      // Activité : l'id vient de insertId (et non plus de SELECT MAX,
      // faux en cas d'insertions concurrentes)
      const activity = await query(
        `INSERT INTO Activity (sp_id, us_email, ac_startDate, ac_endDate,
           ac_nbBathers, ac_nbFishingBoat, ac_nbPleasureBoat, ac_nbSailBoat)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          spotId,
          userEmail,
          dateBegin,
          dateEnd,
          nbBathers,
          nbFishingBoat,
          nbPleasureBoat,
          nbSailBoat,
        ],
      );
      const activityId = activity.insertId;
      await linkProducts(query, activityId, usedIds, detectedIds, detectedOther);
      await refreshAchievementProgress(query, userEmail);
      return activityId;
    });

    res.status(200).json({ ok: "ok", activityId });
  } catch (err) {
    if (err instanceof InvalidActivityError) return sendInvalid(res, err);
    console.error("Erreur lors de l'ajout d'une activité :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

export default Activity;
