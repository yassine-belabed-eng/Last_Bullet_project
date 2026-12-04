import db from "../database/database.js";

/**
 * GET /api/v1/spots : liste des spots existants, pour proposer un spot
 * déjà connu plutôt que d'en créer un doublon.
 */
export async function listSpots(req, res) {
  const rawSearch = req.query.search;
  if (rawSearch !== undefined && (typeof rawSearch !== "string" || rawSearch.length > 64)) {
    res.status(400).json({ code: "INVALID_FIELD", error: "Filtre invalide" });
    return;
  }
  const search = typeof rawSearch === "string" ? rawSearch.trim() : "";
  const pattern = `%${search.replace(/[!%_]/g, "!$&")}%`;
  try {
    const rows = await db.query(
      `SELECT s.sp_id, s.sp_name, s.sp_address, s.sp_slug,
              COUNT(a.ac_id) AS sessions, MAX(a.ac_startDate) AS lastActivity
       FROM Spot s LEFT JOIN Activity a ON a.sp_id = s.sp_id
       ${search ? "WHERE (s.sp_name LIKE ? ESCAPE '!' OR s.sp_address LIKE ? ESCAPE '!')" : ""}
       GROUP BY s.sp_id, s.sp_name, s.sp_address, s.sp_slug ORDER BY s.sp_name`,
      search ? [pattern, pattern] : [],
    );
    res.status(200).json({
      spots: rows.map((r) => ({
        id: r.sp_id,
        name: r.sp_name,
        address: r.sp_address,
        slug: r.sp_slug,
        sessions: Number(r.sessions ?? 0),
        lastActivity: r.lastActivity ?? null,
      })),
    });
  } catch (err) {
    console.error("Erreur liste des spots :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

/** Public beach detail from real sessions and pollution observations. */
export async function spotDetail(req, res) {
  if (typeof req.params.slug !== "string" || req.params.slug.length > 64) {
    res.status(404).json({ code: "NOT_FOUND" });
    return;
  }
  try {
    const spots = await db.query(
      "SELECT sp_id, sp_name, sp_address, sp_slug FROM Spot WHERE sp_slug = ?",
      [req.params.slug],
    );
    if (!spots[0]) {
      res.status(404).json({ code: "NOT_FOUND" });
      return;
    }
    const spot = spots[0];
    const [summaryRows, pollutionRows, historyRows] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS sessions, COUNT(DISTINCT us_email) AS contributors,
                SUM(COALESCE(ac_nbBathers, 0)) AS bathers,
                SUM(COALESCE(ac_nbFishingBoat, 0)) AS fishingBoats,
                SUM(COALESCE(ac_nbPleasureBoat, 0)) AS pleasureBoats,
                SUM(COALESCE(ac_nbSailBoat, 0)) AS sailBoats,
                MAX(ac_startDate) AS lastActivity
         FROM Activity WHERE sp_id = ?`,
        [spot.sp_id],
      ),
      db.query(
        `SELECT p.pr_name AS pollution, COUNT(*) AS observations
         FROM DetectedProduct dp JOIN Product p ON p.pr_id = dp.pr_id
         JOIN Activity a ON a.ac_id = dp.ac_id
         WHERE a.sp_id = ? GROUP BY p.pr_id, p.pr_name ORDER BY observations DESC, p.pr_name`,
        [spot.sp_id],
      ),
      db.query(
        `SELECT LEFT(ac_startDate, 6) AS month, COUNT(*) AS sessions
         FROM Activity WHERE sp_id = ? GROUP BY LEFT(ac_startDate, 6) ORDER BY month`,
        [spot.sp_id],
      ),
    ]);
    const summary = summaryRows[0];
    res.status(200).json({
      spot: { id: spot.sp_id, name: spot.sp_name, address: spot.sp_address, slug: spot.sp_slug },
      summary: {
        sessions: Number(summary.sessions ?? 0),
        contributors: Number(summary.contributors ?? 0),
        bathers: Number(summary.bathers ?? 0),
        fishingBoats: Number(summary.fishingBoats ?? 0),
        pleasureBoats: Number(summary.pleasureBoats ?? 0),
        sailBoats: Number(summary.sailBoats ?? 0),
        lastActivity: summary.lastActivity ?? null,
      },
      pollution: pollutionRows.map((row) => ({
        name: row.pollution,
        observations: Number(row.observations),
      })),
      history: historyRows.map((row) => ({
        month: `${row.month.slice(0, 4)}-${row.month.slice(4, 6)}`,
        sessions: Number(row.sessions),
      })),
    });
  } catch (err) {
    console.error("Erreur dÃ©tail spot :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
