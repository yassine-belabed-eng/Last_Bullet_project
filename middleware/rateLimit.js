import rateLimit from "express-rate-limit";

/**
 * Limite les tentatives sur /user/login et /user/signup (force brute,
 * création massive de comptes). AUTH_RATE_LIMIT requêtes par IP et par
 * fenêtre de 15 minutes (10 par défaut).
 */
export function authRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: Number(process.env.AUTH_RATE_LIMIT) || 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: {
      code: "TOO_MANY_REQUESTS",
      error: "Trop de tentatives, réessayez dans quelques minutes",
    },
  });
}
