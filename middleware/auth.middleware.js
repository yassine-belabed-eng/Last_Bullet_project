import jwt from "jsonwebtoken";
import { jwtConfig } from "../config.js";

/**
 * Test if the request is correctly authenticated
 */
function auth(req, res, next) {
  try {
    const token = req.headers.authorization.split(" ")[1];
    const decodedToken = jwt.verify(token, jwtConfig.secret, {
      algorithms: [jwtConfig.algorithm],
    });
    req.body.auth_user = decodedToken.userEmail;
    next();
  } catch (e) {
    res.status(401).json({ code: "UNAUTHORIZED_CONNECTION" });
  }
}

export default auth;
