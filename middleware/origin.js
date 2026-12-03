import { corsOrigins } from "../config.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Protection CSRF en complément du cookie SameSite=Strict : une requête
 * qui modifie des données et porte un en-tête Origin doit venir d'une
 * origine autorisée ou du serveur lui-même. Les clients sans navigateur
 * (curl, scripts) n'envoient pas d'Origin et n'ont pas de cookie implicite.
 */
export function checkOrigin(req, res, next) {
  const origin = req.get("Origin");
  if (SAFE_METHODS.has(req.method) || !origin) {
    next();
    return;
  }
  const self = `${req.protocol}://${req.get("Host")}`;
  if (origin === self || corsOrigins().includes(origin)) {
    next();
    return;
  }
  res.status(403).json({ code: "FORBIDDEN_ORIGIN", error: "Origine non autorisée" });
}
