// Construction de l'application Express (sans démarrer le serveur,
// pour pouvoir la tester avec supertest).
import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { corsOrigins, isProduction, trustProxy } from "./config.js";
import { checkOrigin } from "./middleware/origin.js";

import apiRouter from "./routes/api.route.js";
import legacyRouter from "./routes/legacy.router.js";

/** Build du frontend React (client/dist), servi en production. */
export const DEFAULT_CLIENT_DIST = fileURLToPath(new URL("./client/dist/", import.meta.url));

/**
 * Crée l'application.
 * @param {{ serveClient?: boolean, clientDist?: string }} [options]
 *   serveClient : sert le build React et le fallback SPA (par défaut en
 *   production) ; clientDist : dossier du build.
 */
export function createApp({ serveClient = isProduction(), clientDist = DEFAULT_CLIENT_DIST } = {}) {
  const app = express();

  // En-têtes de sécurité. CSP stricte compatible avec le build Vite : tout
  // est servi par l'application elle-même (aucun CDN), sans script ni
  // style inline (pas de 'unsafe-inline' ni de 'unsafe-eval'). Les styles
  // posés par React, react-bootstrap et Chart.js passent par le CSSOM,
  // que style-src ne restreint pas. data: sert aux icônes SVG de
  // Bootstrap et aux petites images intégrées par Vite.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          scriptSrcAttr: ["'none'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", "data:"],
          fontSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          frameSrc: ["'none'"],
          frameAncestors: ["'none'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          // Permet un déploiement en HTTP simple (ex. réseau local)
          upgradeInsecureRequests: null,
        },
      },
    }),
  );
  app.disable("x-powered-by");
  // Derrière un proxy (TRUST_PROXY), req.ip est l'adresse réelle du client :
  // utilisée par la limite de tentatives de connexion.
  app.set("trust proxy", trustProxy());

  app.use(cors({ origin: corsOrigins(), credentials: true }));
  app.use(cookieParser());
  app.use(express.json({ limit: "100kb" }));

  app.use("/api", checkOrigin);
  app.use("/api/v1", apiRouter);
  // Anciens chemins (1.x) : redirections vers /api/v1
  app.use(legacyRouter);
  // Toute autre URL sous /api : 404 en JSON (jamais la page React)
  app.use("/api", (req, res) => {
    res.status(404).json({ code: "NOT_FOUND", error: "Route d'API inconnue" });
  });

  if (serveClient) {
    const indexHtml = path.join(clientDist, "index.html");
    if (!existsSync(indexHtml)) {
      console.warn(`Build du frontend introuvable (${indexHtml}) : lancer « npm run build ».`);
    }
    // Fichiers du build ; les assets ont un hash dans leur nom : cache long
    app.use(
      express.static(clientDist, {
        index: false,
        setHeaders(res, filePath) {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );
    // Fallback SPA : les routes React (/activite, /statistiques...) renvoient
    // index.html ; React Router affiche la bonne page (ou la page 404).
    app.get("*", (req, res) => {
      res.setHeader("Cache-Control", "no-cache");
      res.sendFile(indexHtml);
    });
  } else {
    // En développement, le frontend est servi par Vite (npm run dev)
    app.use((req, res) => {
      res.status(404).json({
        code: "NOT_FOUND",
        error: "Frontend servi par Vite en développement (http://localhost:5173)",
      });
    });
  }

  // Gestionnaire d'erreurs : jamais de détail technique (stack, SQL) renvoyé
  // au client. Sans lui, Express renvoie la stack trace en HTML.
  app.use(function (err, req, res, next) {
    if (err.type === "entity.parse.failed") {
      res.status(400).json({ code: "INVALID_JSON", error: "JSON invalide" });
      return;
    }
    if (err.type === "entity.too.large") {
      res.status(413).json({ code: "PAYLOAD_TOO_LARGE", error: "Requête trop volumineuse" });
      return;
    }
    console.error("Erreur non gérée :", err.code || err.message);
    res.status(500).json({ error: "Erreur serveur" });
  });

  return app;
}

export default createApp();
