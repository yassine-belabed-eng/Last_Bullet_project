import express from "express";

/**
 * Anciens chemins de l'API (version 1.x) redirigés vers les nouveaux.
 * 308 conserve la méthode et le corps de la requête (POST reste POST).
 * Voir le tableau de correspondance dans le README.
 */
export const LEGACY_ROUTES = [
  { method: "post", from: "/user/signup", to: "/api/v1/auth/signup", status: 308 },
  { method: "post", from: "/user/login", to: "/api/v1/auth/login", status: 308 },
  { method: "post", from: "/activity/add", to: "/api/v1/activities", status: 308 },
  {
    method: "get",
    from: "/api/v1/export/activities.csv",
    to: "/api/v1/activities/export",
    status: 301,
  },
];

const legacyRouter = express.Router();

for (const { method, from, to, status } of LEGACY_ROUTES) {
  legacyRouter[method](from, (req, res) => {
    res.setHeader("Deprecation", "true");
    res.redirect(status, to);
  });
}

export default legacyRouter;
