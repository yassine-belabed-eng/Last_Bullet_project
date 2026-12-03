import db from "../database/database.js";
import { toCsv } from "../utils/csv.js";

/** "202003081000" -> "2020-03-08 10:00" */
export function formatDate12(value) {
  if (!/^\d{12}$/.test(value || "")) return value;
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)} ${value.slice(8, 10)}:${value.slice(10, 12)}`;
}

const HEADERS = [
  "Activité",
  "Spot",
  "Adresse",
  "Début",
  "Fin",
  "Baigneurs",
  "Bateaux de pêche",
  "Bateaux de plaisance",
  "Bateaux à voile",
  "Produits utilisés",
  "Pollutions observées",
];

/**
 * GET /api/v1/activities/export (authentifié) : toutes les activités,
 * pour l'analyse environnementale. Aucune donnée personnelle (ni email ni nom).
 */
export async function exportActivities(req, res) {
  try {
    const rows = await db.query(`
      SELECT a.ac_id, s.sp_name, s.sp_address, a.ac_startDate, a.ac_endDate,
             a.ac_nbBathers, a.ac_nbFishingBoat, a.ac_nbPleasureBoat,
             a.ac_nbSailBoat,
             (SELECT GROUP_CONCAT(p.pr_name ORDER BY p.pr_name SEPARATOR ', ')
                FROM UsedProduct u JOIN Product p ON p.pr_id = u.pr_id
               WHERE u.ac_id = a.ac_id) AS used,
             (SELECT GROUP_CONCAT(
                       -- commentaire libre exporté seulement s'il est publié (modération)
                       IF(d.dp_comment IS NULL OR d.dp_comment = '' OR d.dp_comment_status <> 'publie',
                          p.pr_name,
                          CONCAT(p.pr_name, ' (', d.dp_comment, ')'))
                       ORDER BY p.pr_name SEPARATOR ', ')
                FROM DetectedProduct d JOIN Product p ON p.pr_id = d.pr_id
               WHERE d.ac_id = a.ac_id) AS detected
      FROM Activity a
      JOIN Spot s ON s.sp_id = a.sp_id
      ORDER BY a.ac_startDate, a.ac_id`);

    const csv = toCsv(
      HEADERS,
      rows.map((r) => [
        r.ac_id,
        r.sp_name,
        r.sp_address,
        formatDate12(r.ac_startDate),
        formatDate12(r.ac_endDate),
        r.ac_nbBathers,
        r.ac_nbFishingBoat,
        r.ac_nbPleasureBoat,
        r.ac_nbSailBoat,
        r.used,
        r.detected,
      ]),
    );

    const day = new Date().toISOString().slice(0, 10);
    res.set({
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="surfclean-activites-${day}.csv"`,
      "Cache-Control": "no-store",
    });
    res.status(200).send(csv);
  } catch (err) {
    console.error("Erreur export CSV :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
