import jwt from "jsonwebtoken";
import { jwtConfig } from "../config.js";

/**
 * Vérifie que la requête porte un token valide
 * (en-tête « Authorization: Bearer <token> »).
 * L'utilisateur authentifié est placé dans req.user = { email }.
 */
function auth(req, res, next) {
  const header = req.headers.authorization;
  const match = typeof header === "string" && header.match(/^Bearer (\S+)$/);
  if (!match) {
    res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
    return;
  }

  try {
    const decodedToken = jwt.verify(match[1], jwtConfig.secret, {
      algorithms: [jwtConfig.algorithm],
    });
    if (typeof decodedToken.userEmail !== "string") {
      throw new Error("token sans utilisateur");
    }
    req.user = { email: decodedToken.userEmail };
    next();
  } catch (e) {
    res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
  }
}

export default auth;
