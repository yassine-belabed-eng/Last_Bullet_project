import db from "../database/database.js";

const Activity = {};

/**
 * Enregistre une activité, son spot (créé s'il n'existe pas) et les
 * produits utilisés, dans une seule transaction.
 */
Activity.add = async function (req, res) {
  if (!req.body) {
    res.status(400).json({ error: "No request body" });
    return;
  }

  const dateBegin = req.body.dateBegin.trim();
  const dateEnd = req.body.dateEnd.trim();
  const userEmail = req.body.userEmail.trim();
  const spotName = req.body.spotName.trim();
  const spotAdress = req.body.spotAdress.trim();
  const nbSailBoat = req.body.nbSailBoat.trim();
  const nbPleasureBoat = req.body.nbPleasureBoat.trim();
  const nbFishingBoat = req.body.nbFishingBoat.trim();
  const nbBathers = req.body.nbBathers.trim();
  const products = req.body.products.map((e) => e.trim());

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
      for (const product of new Set(products)) {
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
    console.error("Erreur lors de l'ajout d'une activité :", err.code || err);
    res.status(500).json({ error: "Erreur serveur" });
  }
};

export default Activity;
