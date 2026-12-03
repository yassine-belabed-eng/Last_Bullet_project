import db from "../database/database.js";
import { slugify } from "../utils/slug.js";
import {
  CATEGORY_USED,
  CATEGORY_DETECTED,
  OTHER_PRODUCT,
} from "../utils/products.js";
import {
  string,
  integer,
  date12,
  arrayOf,
} from "../middleware/validate.js";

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

/** La fin doit être après le début (le format AAAAMMJJHHmm se compare comme du texte). */
export function activityCheck(values) {
  if (values.dateEnd <= values.dateBegin) {
    return [{ field: "dateEnd", message: "doit être après la date de début" }];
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
    [category, names]
  );
  rows.forEach((r) => ids.set(r.pr_name, r.pr_id));
  const unknown = names.filter((n) => !ids.has(n));
  if (unknown.length) {
    throw new InvalidActivityError(field, `produit inconnu : ${unknown.join(", ")}`);
  }
  return ids;
}

/**
 * Renvoie l'id du spot portant le même nom normalisé (« Saint-Malo » =
 * « saint malo »), ou le crée.
 */
async function findOrCreateSpot(query, spotName, spotAdress) {
  const slug = slugify(spotName);
  if (!slug) {
    throw new InvalidActivityError(
      "spotName",
      "doit contenir au moins une lettre ou un chiffre"
    );
  }
  const spots = await query("SELECT sp_id FROM Spot WHERE sp_slug = ?", [slug]);
  if (spots[0]) {
    return spots[0].sp_id;
  }
  const inserted = await query(
    "INSERT INTO Spot (sp_name, sp_address, sp_slug) VALUES (?, ?, ?)",
    [spotName, spotAdress, slug]
  );
  return inserted.insertId;
}

const Activity = {};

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
      const usedIds = await resolveProducts(
        query,
        products,
        CATEGORY_USED,
        "products"
      );
      const detectedIds = await resolveProducts(
        query,
        detectedProducts,
        CATEGORY_DETECTED,
        "detectedProducts"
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
        ]
      );
      const activityId = activity.insertId;

      // Chaque produit est lié à l'activité (auparavant, seuls les
      // produits nouvellement créés l'étaient)
      for (const productId of usedIds.values()) {
        await query("INSERT INTO UsedProduct (ac_id, pr_id) VALUES (?, ?)", [
          activityId,
          productId,
        ]);
      }
      for (const [name, productId] of detectedIds) {
        await query(
          "INSERT INTO DetectedProduct (ac_id, pr_id, dp_comment) VALUES (?, ?, ?)",
          [activityId, productId, name === OTHER_PRODUCT ? detectedOther : null]
        );
      }

      return activityId;
    });

    res.status(200).json({ ok: "ok", activityId });
  } catch (err) {
    if (err instanceof InvalidActivityError) {
      res.status(400).json({
        code: "INVALID_FIELD",
        error: "Données invalides",
        fields: [{ field: err.field, message: err.message }],
      });
      return;
    }
    console.error("Erreur lors de l'ajout d'une activité :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

export default Activity;
