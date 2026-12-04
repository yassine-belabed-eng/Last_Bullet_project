import express from "express";

import authRouter from "./auth.router.js";
import activitiesRouter from "./activities.router.js";
import { status, health, siteInfo, statsActivities } from "../controllers/api.js";
import { listSpots, spotDetail } from "../controllers/spot.js";
import { personalDashboard } from "../controllers/dashboard.js";
import adminRouter from "./admin.router.js";
import integrationsRouter from "./integrations.router.js";
import factCheckRouter from "./factcheck.router.js";
import auth from "../middleware/auth.middleware.js";
import { listProducts } from "../controllers/product.js";
import {
  attendanceBySpot,
  pollutionComments,
  productsBySpot,
  productsByUser,
  sessionsByMonth,
} from "../controllers/stats.js";

/** Routeur de l'API JSON, monté sur /api/v1. */
const apiRouter = express.Router();

apiRouter.get("/status", status);
apiRouter.get("/health", health);
apiRouter.get("/site-info", siteInfo);

apiRouter.use("/auth", authRouter);
apiRouter.use("/activities", activitiesRouter);
apiRouter.get("/dashboard", auth, personalDashboard);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/integrations", integrationsRouter);
apiRouter.use("/factcheck", factCheckRouter);

apiRouter.get("/stats/activities", statsActivities);
apiRouter.get("/stats/products-by-spot", productsBySpot);
apiRouter.get("/stats/products-by-user", productsByUser);
apiRouter.get("/stats/sessions-by-month", sessionsByMonth);
// Filtres communs : ?spotId=&from=AAAA-MM-JJ&to=AAAA-MM-JJ
apiRouter.get("/stats/attendance-by-spot", attendanceBySpot);
apiRouter.get("/stats/pollution-comments", pollutionComments);

apiRouter.get("/spots", listSpots);
apiRouter.get("/spots/:slug", spotDetail);
apiRouter.get("/products", listProducts);

export default apiRouter;
