import express from "express";

import { status, statsActivities } from "../controllers/api.js";
import { listSpots } from "../controllers/spot.js";

const apiRouter = express.Router();

apiRouter.get("/status", status);

apiRouter.get("/stats/activities", statsActivities);

apiRouter.get("/spots", listSpots);

export default apiRouter;
