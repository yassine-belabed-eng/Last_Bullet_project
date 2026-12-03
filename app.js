// Construction de l'application Express (sans démarrer le serveur,
// pour pouvoir la tester avec supertest).
import express from "express";
import cors from "cors";
import { corsOrigins } from "./config.js";

import userRouter from "./routes/user.router.js";
import apiRouter from "./routes/api.route.js";
import activityRouter from "./routes/activity.router.js";
import pageRouter from "./routes/pages.router.js";

const app = express();

app.use(cors({ origin: corsOrigins() }));
app.use(express.json({ limit: "100kb" }));

// Configuration d'express pour utiliser le répertoire "public"
app.use(express.static("public"));

app.use("/activity", activityRouter);
app.use("/user", userRouter);
app.use("/api/v1", apiRouter);
app.use("/", pageRouter);

export default app;
