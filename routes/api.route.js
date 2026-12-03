import express from "express";

import { status, statsActivities } from "../controllers/api.js";
import { listSpots } from "../controllers/spot.js";
import { listProducts } from "../controllers/product.js";

const apiRouter = express.Router();

apiRouter.get("/status", status);

apiRouter.get("/stats/activities", statsActivities);

apiRouter.get("/spots", listSpots);
apiRouter.get("/products", listProducts);

export default apiRouter;
