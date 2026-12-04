import express from "express";
import rateLimit from "express-rate-limit";

import auth from "../middleware/auth.middleware.js";
import { string, validateBody } from "../middleware/validate.js";
import { factCheck } from "../config.js";
import {
  analyze,
  deleteHistoryItem,
  history,
  historyItem,
  status,
} from "../controllers/factcheck.js";

/** Vérificateur IA « Info ou intox ? », monté sur /api/v1/factcheck. */
const factCheckRouter = express.Router();

// Limite par utilisateur (clé : compte authentifié, pas l'IP) : chaque
// analyse appelle l'API Claude et a un coût.
const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: () => factCheck.userLimit,
  keyGenerator: (req) => `user:${req.user.email}`,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    code: "TOO_MANY_REQUESTS",
    error: "Trop d'analyses, réessayez dans quelques minutes",
  },
});

function lang() {
  return (raw) => (raw === "fr" || raw === "ar" ? { value: raw } : { error: "doit être fr ou ar" });
}

const analyzeSchema = {
  claim: string({ min: factCheck.claimMin, max: factCheck.claimMax }),
  lang: lang(),
};

factCheckRouter.get("/status", status);
factCheckRouter.post("/analyze", auth, analyzeLimiter, validateBody(analyzeSchema), analyze);
factCheckRouter.get("/history", auth, history);
factCheckRouter.get("/history/:id", auth, historyItem);
factCheckRouter.delete("/history/:id", auth, deleteHistoryItem);

export default factCheckRouter;
