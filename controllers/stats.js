import db from "../database/database.js";

// Statistiques publiques pour la page /donnees. Les emails ne sont jamais
// renvoyés : un utilisateur est affiché « Prénom N. ».

/** Produits (utilisés + pollutions détectées) liés aux activités. */
const ACTIVITY_PRODUCTS = `
  (SELECT ac_id, pr_id FROM UsedProduct
   UNION ALL
   SELECT ac_id, pr_id FROM DetectedProduct) AS ap
  JOIN Activity a ON a.ac_id = ap.ac_id
  JOIN Product p ON p.pr_id = ap.pr_id`;

function handle(name, fn) {
  return async (req, res) => {
    try {
      res.status(200).json(await fn(req));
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
export const productsBySpot = handle("stats/products-by-spot", async () => {
  const rows = await db.query(`
    SELECT s.sp_id, s.sp_name, p.pr_name, p.pr_category, COUNT(*) AS nb
    FROM ${ACTIVITY_PRODUCTS}
    JOIN Spot s ON s.sp_id = a.sp_id
    GROUP BY s.sp_id, s.sp_name, p.pr_id, p.pr_name, p.pr_category
    ORDER BY s.sp_name, nb DESC, p.pr_name`);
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
export const productsByUser = handle("stats/products-by-user", async () => {
  const rows = await db.query(`
    SELECT u.us_email, u.us_firstname, u.us_lastname,
           p.pr_name, p.pr_category, COUNT(*) AS nb
    FROM ${ACTIVITY_PRODUCTS}
    JOIN User u ON u.us_email = a.us_email
    GROUP BY u.us_email, u.us_firstname, u.us_lastname,
             p.pr_id, p.pr_name, p.pr_category
    ORDER BY u.us_firstname, u.us_lastname, u.us_email, nb DESC, p.pr_name`);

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
export const sessionsByMonth = handle("stats/sessions-by-month", async () => {
  const rows = await db.query(`
    SELECT LEFT(ac_startDate, 6) AS month, COUNT(*) AS nb
    FROM Activity
    GROUP BY month
    ORDER BY month`);
  return {
    records: rows.map((r) => ({
      month: `${r.month.slice(0, 4)}-${r.month.slice(4, 6)}`,
      count: r.nb,
    })),
  };
});
