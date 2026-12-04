/** Milestones are based on distinct, persisted user contributions. */
export const ACHIEVEMENTS = [
  { key: "first_contribution", target: 1 },
  { key: "beach_explorer", target: 3 },
  { key: "steady_contributor", target: 3 },
  { key: "coastal_observer", target: 3 },
];

/** Recompute and persist progress inside the caller's query/transaction. */
export async function refreshAchievementProgress(query, email) {
  const [[sessions], [beaches], [days], [pollutionTypes]] = await Promise.all([
    query("SELECT COUNT(*) AS total FROM Activity WHERE us_email = ?", [email]),
    query("SELECT COUNT(DISTINCT sp_id) AS total FROM Activity WHERE us_email = ?", [email]),
    query("SELECT COUNT(DISTINCT LEFT(ac_startDate, 8)) AS total FROM Activity WHERE us_email = ?", [email]),
    query(
      `SELECT COUNT(DISTINCT dp.pr_id) AS total FROM DetectedProduct dp
       JOIN Activity a ON a.ac_id = dp.ac_id WHERE a.us_email = ?`,
      [email],
    ),
  ]);

  const progress = {
    first_contribution: Number(sessions.total),
    beach_explorer: Number(beaches.total),
    steady_contributor: Number(days.total),
    coastal_observer: Number(pollutionTypes.total),
  };

  for (const achievement of ACHIEVEMENTS) {
    await query(
      `INSERT INTO UserAchievement (us_email, ua_key, ua_progress, ua_target, ua_unlocked_at)
       VALUES (?, ?, ?, ?, IF(? >= ?, CURRENT_TIMESTAMP, NULL))
       ON DUPLICATE KEY UPDATE
         ua_progress = VALUES(ua_progress),
         ua_unlocked_at = IF(ua_unlocked_at IS NULL AND VALUES(ua_progress) >= ua_target,
           CURRENT_TIMESTAMP, ua_unlocked_at)`,
      [email, achievement.key, progress[achievement.key], achievement.target,
        progress[achievement.key], achievement.target],
    );
  }

  return ACHIEVEMENTS.map((achievement) => ({
    key: achievement.key,
    progress: progress[achievement.key],
    target: achievement.target,
    unlocked: progress[achievement.key] >= achievement.target,
  }));
}
