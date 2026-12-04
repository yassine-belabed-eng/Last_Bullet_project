import db from "../database/database.js";
import { refreshAchievementProgress } from "../utils/achievements.js";

/** Owner-scoped personal dashboard, built only from persisted records. */
export async function personalDashboard(req, res) {
  const email = req.user.email;
  try {
    const data = await db.transaction(async (query) => {
      const achievements = await refreshAchievementProgress(query, email);
      const [summaryRows, mostVisitedRows, recentRows, monthRows, achievementRows] =
        await Promise.all([
          query(
            `SELECT COUNT(DISTINCT a.ac_id) AS sessions,
                    COUNT(DISTINCT a.sp_id) AS beaches,
                    COUNT(dp.pr_id) AS observations
             FROM Activity a LEFT JOIN DetectedProduct dp ON dp.ac_id = a.ac_id
             WHERE a.us_email = ?`,
            [email],
          ),
          query(
            `SELECT s.sp_id AS id, s.sp_name AS name, s.sp_slug AS slug, COUNT(*) AS visits
             FROM Activity a JOIN Spot s ON s.sp_id = a.sp_id
             WHERE a.us_email = ? GROUP BY s.sp_id, s.sp_name
             ORDER BY visits DESC, s.sp_name LIMIT 1`,
            [email],
          ),
          query(
            `SELECT a.ac_id AS id, s.sp_name AS spot, a.ac_startDate AS dateBegin,
                    a.ac_endDate AS dateEnd, a.ac_nbBathers AS bathers
             FROM Activity a JOIN Spot s ON s.sp_id = a.sp_id
             WHERE a.us_email = ? ORDER BY a.ac_startDate DESC, a.ac_id DESC LIMIT 5`,
            [email],
          ),
          query(
            `SELECT LEFT(ac_startDate, 6) AS month, COUNT(*) AS sessions
             FROM Activity WHERE us_email = ?
             GROUP BY LEFT(ac_startDate, 6) ORDER BY month DESC LIMIT 12`,
            [email],
          ),
          query(
            `SELECT ua_key AS achievementKey, ua_progress AS progress,
                    ua_target AS target, ua_unlocked_at AS unlockedAt
             FROM UserAchievement WHERE us_email = ?`,
            [email],
          ),
        ]);
      return {
        summary: summaryRows[0] ?? { sessions: 0, beaches: 0, observations: 0 },
        mostVisited: mostVisitedRows[0] ?? null,
        recent: recentRows,
        history: monthRows.reverse(),
        achievements: achievementRows.length ? achievementRows : achievements,
      };
    });

    res.status(200).json({
      summary: {
        sessions: Number(data.summary.sessions),
        beaches: Number(data.summary.beaches),
        observations: Number(data.summary.observations),
      },
      mostVisited: data.mostVisited
        ? {
            id: data.mostVisited.id,
            name: data.mostVisited.name,
            slug: data.mostVisited.slug,
            visits: Number(data.mostVisited.visits),
          }
        : null,
      recent: data.recent.map((row) => ({
        id: row.id,
        spot: row.spot,
        dateBegin: row.dateBegin,
        dateEnd: row.dateEnd,
        bathers: Number(row.bathers ?? 0),
      })),
      history: data.history.map((row) => ({
        month: `${row.month.slice(0, 4)}-${row.month.slice(4, 6)}`,
        sessions: Number(row.sessions),
      })),
      achievements: data.achievements.map((row) => ({
        key: row.key ?? row.achievementKey,
        progress: Number(row.progress),
        target: Number(row.target),
        unlocked: Boolean(row.unlocked ?? row.unlockedAt),
      })),
    });
  } catch (err) {
    console.error("Erreur dashboard personnel :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
