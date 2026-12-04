import db from "../database/database.js";
import { clearSessionCookie } from "../utils/session.js";

/** Check the current database role on every protected request. */
export default async function requireAdmin(req, res, next) {
  try {
    const rows = await db.query("SELECT us_role FROM User WHERE us_email = ?", [req.user.email]);
    if (!rows[0]) {
      clearSessionCookie(res);
      res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
      return;
    }
    if (rows[0].us_role !== "admin") {
      res.status(403).json({ code: "FORBIDDEN" });
      return;
    }
    next();
  } catch (err) {
    console.error("Erreur vÃ©rification du rÃ´le :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
