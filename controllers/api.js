import db from "../database/database.js";
import { displayName } from "./stats.js";
import { legalInfo } from "../config.js";

export async function status(req, res) {
  let response = {
    status: "online",
    fun: "yes",
  };

  res.status(200).json(response);
}

/**
 * GET /api/v1/site-info : informations légales publiques de l'exploitant
 * (variables LEGAL_*). Les valeurs absentes valent null.
 */
export function siteInfo(req, res) {
  res.status(200).json({ legal: legalInfo() });
}

/**
 * GET /api/v1/health : le serveur répond et la base est joignable.
 * 200 { status: "ok", database: "ok" } ou 503 { status: "degraded", database: "error" }.
 */
export async function health(req, res) {
  try {
    await db.ping();
    res.status(200).json({ status: "ok", database: "ok" });
  } catch (err) {
    console.error("Health : base injoignable :", err.code || err.message);
    res.status(503).json({ status: "degraded", database: "error" });
  }
}

/**
 * GET /api/v1/stats/activities (obsolète, conservée pour compatibilité :
 * préférer /stats/products-by-user). Les noms sont pseudonymisés
 * (« Prénom N. ») ; deux homonymes sont regroupés.
 */
export async function statsActivities(req, res) {
  try {
    const sqlResUsers = await db.query("SELECT us_firstname, us_lastname FROM User");
    const sqlResProduits = await db.query("SELECT pr_name FROM Product");
    const sqlResJointure = await db.query(`
        SELECT us_firstname, us_lastname, pr_name, COUNT(ac_id) as nbProduit
        FROM User NATURAL JOIN Activity NATURAL JOIN UsedProduct NATURAL JOIN Product
        GROUP BY us_firstname, us_lastname, pr_name
      `);

    // Clé texte : avec un objet comme clé, chaque set() créait une nouvelle
    // entrée au lieu de remplacer le 0 initial (doublons et zéros faux).
    const key = (username, productName) => JSON.stringify([username, productName]);
    const data = new Map();

    sqlResUsers.forEach((user) => {
      const username = displayName(user.us_firstname, user.us_lastname);
      sqlResProduits.forEach((prod) => {
        data.set(key(username, prod.pr_name), 0);
      });
    });

    sqlResJointure.forEach((element) => {
      const username = displayName(element.us_firstname, element.us_lastname);
      data.set(key(username, element.pr_name), element.nbProduit);
    });

    const result = {
      records: [],
    };

    data.forEach((quantite, k) => {
      const [username, productName] = JSON.parse(k);
      result.records.push({
        Utilisateur: username,
        Produit: productName,
        Quantite: quantite,
      });
    });

    res.status(200).json(result);
  } catch (err) {
    console.error("Erreur stats/activities :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
