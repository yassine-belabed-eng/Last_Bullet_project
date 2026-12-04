import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

import db from "../database/database.js";
import { bugMatrice, SESSION_COOKIE } from "../config.js";
import { clearSessionCookie } from "../utils/session.js";

/**
 * POST /api/v1/integrations/bug-matrice/token
 *
 * Délivre au navigateur de l'utilisateur connecté un jeton d'intégration
 * pour le jeu Bug dans la Matrice (authentification unique). Le jeu
 * l'échange aussitôt contre sa propre session.
 *
 *  - signé avec BDM_SSO_SECRET (jamais la clé des sessions SurfClean) ;
 *  - émetteur, audience, sujet (email : clé primaire stable du compte,
 *    non modifiable) et identifiant unique (jti) pour refuser le rejeu ;
 *  - valable 60 secondes ;
 *  - rôle relu en base à chaque émission (jamais fourni par le client) ;
 *  - sc_exp : fin de la session SurfClean, que la session du jeu ne
 *    dépasse jamais.
 */
export async function issueBugMatriceToken(req, res) {
  const secret = bugMatrice.secret;
  if (!secret) {
    res.status(503).json({ code: "INTEGRATION_DISABLED", error: "Intégration non configurée" });
    return;
  }
  try {
    const rows = await db.query("SELECT us_firstname, us_role FROM User WHERE us_email = ?", [
      req.user.email,
    ]);
    if (!rows[0]) {
      // Compte supprimé depuis l'ouverture de la session
      clearSessionCookie(res);
      res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
      return;
    }
    // Le cookie a déjà été vérifié par le middleware auth.
    const session = jwt.decode(req.cookies[SESSION_COOKIE]);
    const token = jwt.sign(
      {
        name: rows[0].us_firstname,
        role: rows[0].us_role === "admin" ? "admin" : "user",
        sc_exp: session.exp,
      },
      secret,
      {
        algorithm: bugMatrice.algorithm,
        expiresIn: bugMatrice.tokenTtl,
        issuer: bugMatrice.issuer,
        audience: bugMatrice.audience,
        subject: req.user.email,
        jwtid: randomUUID(),
      },
    );
    res.set("Cache-Control", "no-store");
    res.json({ token, expiresIn: bugMatrice.tokenTtl });
  } catch (err) {
    console.error("Erreur jeton d'intégration :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  }
}
