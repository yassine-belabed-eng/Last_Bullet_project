import express from "express";
import rateLimit from "express-rate-limit";

import auth from "../middleware/auth.middleware.js";
import { issueBugMatriceToken } from "../controllers/integrations.js";

/** Intégrations avec les applications servies sur le même domaine. */
const integrationsRouter = express.Router();

// Un jeton est demandé à l'ouverture du jeu puis au plus tous les quart
// d'heure : 30 par minute et par IP laissent une large marge.
const tokenLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { code: "TOO_MANY_REQUESTS", error: "Trop de requêtes, réessayez plus tard" },
});

integrationsRouter.post("/bug-matrice/token", tokenLimiter, auth, issueBugMatriceToken);

export default integrationsRouter;
