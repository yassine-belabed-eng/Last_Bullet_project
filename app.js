// Construction de l'application Express (sans démarrer le serveur,
// pour pouvoir la tester avec supertest).
import express from "express";
import { fileURLToPath } from "node:url";
import cors from "cors";
import helmet from "helmet";
import { corsOrigins } from "./config.js";

import userRouter from "./routes/user.router.js";
import apiRouter from "./routes/api.route.js";
import activityRouter from "./routes/activity.router.js";
import pageRouter from "./routes/pages.router.js";

const app = express();

// En-têtes de sécurité. La CSP autorise les CDN utilisés par les pages
// (Bootstrap, jQuery, Chart.js) et les graphiques Toucan Toco embarqués.
// TODO : 'unsafe-inline' reste nécessaire tant que les pages contiennent
// des <script> et des onclick inline (jeu Among Us notamment).
const CDN = ["https://cdn.jsdelivr.net", "https://code.jquery.com"];
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", ...CDN],
        scriptSrcAttr: ["'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'", ...CDN],
        imgSrc: ["'self'", "data:"],
        fontSrc: ["'self'", "data:", ...CDN],
        connectSrc: ["'self'"],
        frameSrc: ["https://nuit-info-2020.toucantoco.com"],
        objectSrc: ["'none'"],
        // Permet un déploiement en HTTP simple (ex. réseau local)
        upgradeInsecureRequests: null,
      },
    },
  })
);
app.disable("x-powered-by");

app.use(cors({ origin: corsOrigins() }));
app.use(express.json({ limit: "100kb" }));

// Configuration d'express pour utiliser le répertoire "public"
app.use(express.static("public"));
// Chart.js servi localement (pas de CDN supplémentaire dans la CSP)
app.use(
  "/vendor/chart.js",
  express.static(
    fileURLToPath(new URL("./node_modules/chart.js/dist/", import.meta.url))
  )
);

app.use("/activity", activityRouter);
app.use("/user", userRouter);
app.use("/api/v1", apiRouter);
app.use("/", pageRouter);

// Gestionnaire d'erreurs : jamais de détail technique (stack, SQL) renvoyé
// au client. Sans lui, Express renvoie la stack trace en HTML.
// eslint-disable-next-line no-unused-vars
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

export default app;
