import db from "../database/database.js";

/**
 * GET /api/v1/products : produits connus, par catégorie
 * (« utilise » : produits utilisés ; « detecte » : pollutions observées).
 */
export async function listProducts(req, res) {
  try {
    const rows = await db.query(
      "SELECT pr_id, pr_name, pr_category FROM Product ORDER BY pr_id"
    );
    res.status(200).json({
      products: rows.map((r) => ({
        id: r.pr_id,
        name: r.pr_name,
        category: r.pr_category,
      })),
    });
  } catch (err) {
    console.error("Erreur liste des produits :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
