import db from "../database/database.js";

/**
 * GET /api/v1/spots : liste des spots existants, pour proposer un spot
 * déjà connu plutôt que d'en créer un doublon.
 */
export async function listSpots(req, res) {
  try {
    const rows = await db.query(
      "SELECT sp_id, sp_name, sp_address, sp_slug FROM Spot ORDER BY sp_name",
    );
    res.status(200).json({
      spots: rows.map((r) => ({
        id: r.sp_id,
        name: r.sp_name,
        address: r.sp_address,
        slug: r.sp_slug,
      })),
    });
  } catch (err) {
    console.error("Erreur liste des spots :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
