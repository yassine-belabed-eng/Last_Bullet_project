import db from "../database/database.js";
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
  products: arrayOf(string({ max: 128 }), { max: 50 }),
};

/** La fin doit être après le début (le format AAAAMMJJHHmm se compare comme du texte). */
export function activityCheck(values) {
  if (values.dateEnd <= values.dateBegin) {
    return [{ field: "dateEnd", message: "doit être après la date de début" }];
  }
  return [];
}

const Activity = {};

/**
 * Enregistre une activité, son spot (créé s'il n'existe pas) et les
 * produits utilisés, dans une seule transaction.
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
  } = req.validated;
  // L'auteur de l'activité est l'utilisateur du token, jamais le body
  const userEmail = req.user.email;

  try {
    await db.transaction(async (query) => {
      // Spot : réutilisé s'il existe, créé sinon
      const spots = await query("SELECT sp_id FROM Spot WHERE sp_name = ?", [
        spotName,
      ]);
      let spotId;
      if (spots[0]) {
        spotId = spots[0].sp_id;
      } else {
        const inserted = await query(
          "INSERT INTO Spot (sp_name, sp_address) VALUES (?, ?)",
          [spotName, spotAdress]
        );
        spotId = inserted.insertId;
      }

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

      // Produits : chaque produit est lié à l'activité, qu'il existe déjà
      // ou non (auparavant seuls les nouveaux produits étaient liés)
      for (const product of products) {
        const found = await query(
          "SELECT pr_id FROM Product WHERE pr_name = ?",
          [product]
        );
        let productId;
        if (found[0]) {
          productId = found[0].pr_id;
        } else {
          const inserted = await query(
            "INSERT INTO Product (pr_name) VALUES (?)",
            [product]
          );
          productId = inserted.insertId;
        }
        await query("INSERT INTO UsedProduct (ac_id, pr_id) VALUES (?, ?)", [
          activityId,
          productId,
        ]);
      }
    });

    res.status(200).json({ ok: "ok" });
  } catch (err) {
    console.error("Erreur lors de l'ajout d'une activité :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

export default Activity;
