// Configuration de l'application, lue depuis les variables d'environnement
// (fichier .env, voir .env.example).
import "dotenv/config";

/** Longueur minimale de la clé de signature JWT. */
export const MIN_TOKEN_KEY_LENGTH = 32;

/**
 * Vérifie la configuration obligatoire.
 * @param {object} env variables d'environnement
 * @return {string[]} liste des problèmes (vide si tout va bien)
 */
export function checkConfig(env = process.env) {
  const problems = [];
  if (!env.PRIVATE_TOKEN_KEY) {
    problems.push("PRIVATE_TOKEN_KEY est absente");
  } else if (env.PRIVATE_TOKEN_KEY.length < MIN_TOKEN_KEY_LENGTH) {
    problems.push(
      `PRIVATE_TOKEN_KEY doit faire au moins ${MIN_TOKEN_KEY_LENGTH} caractères`
    );
  }
  return problems;
}

/** Paramètres des tokens JWT (lus à chaque appel, pour les tests). */
export const jwtConfig = {
  get secret() {
    return process.env.PRIVATE_TOKEN_KEY;
  },
  get expiresIn() {
    return process.env.JWT_EXPIRES_IN || "2h";
  },
  algorithm: "HS256",
};

/** Nom du cookie de session (JWT, HttpOnly). */
export const SESSION_COOKIE = "sc_session";

/** Vrai en production (NODE_ENV=production). */
export function isProduction(env = process.env) {
  return env.NODE_ENV === "production";
}

/**
 * Origines autorisées (CORS_ORIGIN, séparées par des virgules).
 * Par défaut : le serveur Vite de développement (5173) et l'application
 * elle-même. Sert au CORS et à la vérification de l'en-tête Origin.
 */
export function corsOrigins(env = process.env) {
  const defaults = `http://localhost:5173,http://localhost:${env.PORT || 12000}`;
  return (env.CORS_ORIGIN || defaults)
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}
