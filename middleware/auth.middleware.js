import jwt from "jsonwebtoken";
import { jwtConfig, SESSION_COOKIE } from "../config.js";

/**
 * Vérifie que la requête porte une session valide : cookie HttpOnly
 * « sc_session » contenant un JWT signé et non expiré.
 * L'utilisateur authentifié est placé dans req.user = { email }.
 */
function auth(req, res, next) {
  const token = req.cookies && req.cookies[SESSION_COOKIE];
  if (typeof token !== "string" || !token) {
    res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
    return;
  }

  try {
    const decodedToken = jwt.verify(token, jwtConfig.secret, {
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
