import jwt from "jsonwebtoken";
import { jwtConfig, SESSION_COOKIE, isProduction, bugMatrice } from "../config.js";

/** Options communes du cookie de session. */
function cookieOptions() {
  return {
    httpOnly: true, // inaccessible au JavaScript (vol par XSS)
    sameSite: "strict", // jamais envoyé depuis un autre site (CSRF)
    secure: isProduction(), // HTTPS uniquement en production
    path: "/api",
  };
}

/**
 * Ouvre une session : signe un JWT et le place dans un cookie HttpOnly
 * dont la durée de vie est celle du token.
 * @param {import("express").Response} res
 * @param {string} email
 */
export function setSessionCookie(res, email) {
  const token = jwt.sign({ userEmail: email }, jwtConfig.secret, {
    algorithm: jwtConfig.algorithm,
    expiresIn: jwtConfig.expiresIn,
  });
  const { iat, exp } = jwt.decode(token);
  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(),
    maxAge: (exp - iat) * 1000,
  });
}

/**
 * Ferme la session (supprime le cookie). Supprime aussi le cookie de
 * session du jeu Bug dans la Matrice, servi sur le même domaine sous
 * /bug-matrice : une déconnexion de SurfClean déconnecte le jeu dans le
 * même navigateur (le jeu ne peut plus obtenir de jeton d'intégration).
 */
export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
  res.clearCookie(bugMatrice.sessionCookie, {
    ...cookieOptions(),
    path: bugMatrice.basePath,
  });
}
