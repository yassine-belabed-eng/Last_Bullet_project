import db from "../database/database.js";
import { email, validate } from "../middleware/validate.js";

function pageParams(query) {
  const page = Math.max(1, Math.min(100000, Number.parseInt(query.page, 10) || 1));
  const pageSize = Math.max(1, Math.min(50, Number.parseInt(query.pageSize, 10) || 20));
  return { page, pageSize, offset: (page - 1) * pageSize };
}

function validId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function overview(req, res) {
  try {
    const [users, sessions, beaches, pending, missingSlugs] = await Promise.all([
      db.query("SELECT COUNT(*) AS total FROM User"),
      db.query("SELECT COUNT(*) AS total FROM Activity"),
      db.query("SELECT COUNT(*) AS total FROM Spot"),
      db.query(
        "SELECT COUNT(*) AS total FROM DetectedProduct WHERE dp_comment_status = 'en_attente' AND dp_comment IS NOT NULL AND dp_comment <> ''",
      ),
      db.query("SELECT COUNT(*) AS total FROM Spot WHERE sp_slug IS NULL OR sp_slug = ''"),
    ]);
    res.status(200).json({
      users: Number(users[0].total),
      sessions: Number(sessions[0].total),
      beaches: Number(beaches[0].total),
      pendingComments: Number(pending[0].total),
      spotsWithoutSlug: Number(missingSlugs[0].total),
    });
  } catch (err) {
    console.error("Erreur tableau de bord admin :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

export async function listUsers(req, res) {
  const { page, pageSize, offset } = pageParams(req.query);
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 128) : "";
  const escaped = search.replace(/[!%_]/g, "!$&");
  const filterSql = search ? "WHERE us_email LIKE ? ESCAPE '!' OR us_firstname LIKE ? ESCAPE '!' OR us_lastname LIKE ? ESCAPE '!'" : "";
  const searchParams = search ? [`%${escaped}%`, `%${escaped}%`, `%${escaped}%`] : [];
  try {
    const [countRows, rows] = await Promise.all([
      db.query(`SELECT COUNT(*) AS total FROM User ${filterSql}`, searchParams),
      db.query(
        `SELECT u.us_email AS email, u.us_firstname AS firstName, u.us_lastname AS lastName,
                u.us_role AS role, COUNT(a.ac_id) AS sessions
         FROM User u LEFT JOIN Activity a ON a.us_email = u.us_email
         ${search ? "WHERE u.us_email LIKE ? ESCAPE '!' OR u.us_firstname LIKE ? ESCAPE '!' OR u.us_lastname LIKE ? ESCAPE '!'" : ""}
         GROUP BY u.us_email, u.us_firstname, u.us_lastname, u.us_role
         ORDER BY u.us_lastname, u.us_firstname, u.us_email LIMIT ? OFFSET ?`,
        [...searchParams, pageSize, offset],
      ),
    ]);
    res.status(200).json({ users: rows, page, pageSize, total: Number(countRows[0].total) });
  } catch (err) {
    console.error("Erreur liste utilisateurs admin :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

export async function listActivities(req, res) {
  const { page, pageSize, offset } = pageParams(req.query);
  try {
    const [countRows, rows] = await Promise.all([
      db.query("SELECT COUNT(*) AS total FROM Activity"),
      db.query(
        `SELECT a.ac_id AS id, s.sp_name AS spot, a.ac_startDate AS dateBegin,
                a.ac_endDate AS dateEnd, a.ac_nbBathers AS bathers,
                a.ac_nbFishingBoat AS fishingBoats, a.ac_nbPleasureBoat AS pleasureBoats,
                a.ac_nbSailBoat AS sailBoats,
                CONCAT(u.us_firstname, ' ', LEFT(u.us_lastname, 1), '.') AS contributor
         FROM Activity a JOIN Spot s ON s.sp_id = a.sp_id JOIN User u ON u.us_email = a.us_email
         ORDER BY a.ac_startDate DESC, a.ac_id DESC LIMIT ? OFFSET ?`,
        [pageSize, offset],
      ),
    ]);
    res.status(200).json({ activities: rows, page, pageSize, total: Number(countRows[0].total) });
  } catch (err) {
    console.error("Erreur sessions admin :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

export async function pendingComments(req, res) {
  const { page, pageSize, offset } = pageParams(req.query);
  try {
    const [countRows, rows] = await Promise.all([
      db.query(
        `SELECT COUNT(*) AS total FROM DetectedProduct
         WHERE dp_comment_status = 'en_attente' AND dp_comment IS NOT NULL AND dp_comment <> ''`,
      ),
      db.query(
        `SELECT dp.ac_id AS activityId, dp.pr_id AS productId, p.pr_name AS pollution,
                dp.dp_comment AS comment, s.sp_name AS spot, a.ac_startDate AS date
         FROM DetectedProduct dp JOIN Product p ON p.pr_id = dp.pr_id
         JOIN Activity a ON a.ac_id = dp.ac_id JOIN Spot s ON s.sp_id = a.sp_id
         WHERE dp.dp_comment_status = 'en_attente' AND dp.dp_comment IS NOT NULL AND dp.dp_comment <> ''
         ORDER BY a.ac_startDate DESC, dp.ac_id DESC LIMIT ? OFFSET ?`,
        [pageSize, offset],
      ),
    ]);
    res.status(200).json({ comments: rows, page, pageSize, total: Number(countRows[0].total) });
  } catch (err) {
    console.error("Erreur file de modÃ©ration admin :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

export async function moderateComment(req, res) {
  const activityId = validId(req.params.activityId);
  const productId = validId(req.params.productId);
  if (!activityId || !productId) {
    res.status(404).json({ code: "NOT_FOUND" });
    return;
  }
  try {
    const found = await db.transaction(async (query) => {
      const rows = await query(
        `SELECT ac_id FROM DetectedProduct WHERE ac_id = ? AND pr_id = ?
         AND dp_comment IS NOT NULL AND dp_comment <> '' FOR UPDATE`,
        [activityId, productId],
      );
      if (!rows[0]) return false;
      await query(
        "UPDATE DetectedProduct SET dp_comment_status = ? WHERE ac_id = ? AND pr_id = ?",
        [req.validated.status, activityId, productId],
      );
      await query(
        "INSERT INTO AdminAudit (aa_admin_email, aa_action, aa_target, aa_details) VALUES (?, ?, ?, ?)",
        [req.user.email, "moderate_comment", `${activityId}:${productId}`, `status=${req.validated.status}`],
      );
      return true;
    });
    if (!found) {
      res.status(404).json({ code: "NOT_FOUND" });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Erreur modÃ©ration admin :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}

export const roleSchema = {
  email: email({ max: 128 }),
  role: (raw) => (raw === "user" || raw === "admin"
    ? { value: raw }
    : { error: "invalid role value" }),
};
export const roleCheck = (values) => {
  if (!(["user", "admin"].includes(values.role))) {
    return [{ field: "role", message: "valeur de rÃ´le invalide" }];
  }
  return [];
};
export const roleBodySchema = { email: email({ max: 128 }), role: (raw) => ({ value: raw }) };

export async function updateUserRole(req, res) {
  const roleValidation = validate({ role: (raw) => (raw === "user" || raw === "admin"
    ? { value: raw }
    : { error: "valeur de rÃ´le invalide" }) }, req.body);
  if (roleValidation.errors.length) {
    res.status(400).json({ code: "INVALID_FIELD", error: "DonnÃ©es invalides", fields: roleValidation.errors });
    return;
  }
  const emailValidation = validate(roleSchema, req.body);
  if (emailValidation.errors.length) {
    res.status(400).json({ code: "INVALID_FIELD", error: "DonnÃ©es invalides", fields: emailValidation.errors });
    return;
  }
  const { email: targetEmail } = emailValidation.values;
  const role = roleValidation.values.role;
  try {
    const result = await db.transaction(async (query) => {
      const targetRows = await query("SELECT us_role FROM User WHERE us_email = ? FOR UPDATE", [targetEmail]);
      if (!targetRows[0]) return "missing";
      if (targetRows[0].us_role === role) return "ok";
      if (targetRows[0].us_role === "admin" && role === "user") {
        const admins = await query("SELECT us_email FROM User WHERE us_role = 'admin' FOR UPDATE");
        if (admins.length <= 1) return "last_admin";
      }
      await query("UPDATE User SET us_role = ? WHERE us_email = ?", [role, targetEmail]);
      await query(
        "INSERT INTO AdminAudit (aa_admin_email, aa_action, aa_target, aa_details) VALUES (?, ?, ?, ?)",
        [req.user.email, "change_user_role", targetEmail, `role=${role}`],
      );
      return "ok";
    });
    if (result === "missing") {
      res.status(404).json({ code: "NOT_FOUND" });
      return;
    }
    if (result === "last_admin") {
      res.status(409).json({ code: "LAST_ADMIN" });
      return;
    }
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Erreur modification rÃ´le admin :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
