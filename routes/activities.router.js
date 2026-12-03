import express from "express";
import Activity, { activitySchema, activityCheck } from "../controllers/activity.js";
import { exportActivities } from "../controllers/export.js";
import { validateBody } from "../middleware/validate.js";
import auth from "../middleware/auth.middleware.js";

const activitiesRouter = express.Router();

// POST /api/v1/activities : enregistre une session
activitiesRouter.post("/", auth, validateBody(activitySchema, activityCheck), Activity.add);

// GET /api/v1/activities/export : export CSV des activités (sans données personnelles)
activitiesRouter.get("/export", auth, exportActivities);

// Activités de l'utilisateur connecté (toujours filtrées par son email)
activitiesRouter.get("/mine", auth, Activity.listMine);
activitiesRouter.get("/:id(\\d+)", auth, Activity.getMine);
activitiesRouter.put(
  "/:id(\\d+)",
  auth,
  validateBody(activitySchema, activityCheck),
  Activity.update,
);
activitiesRouter.delete("/:id(\\d+)", auth, Activity.remove);

export default activitiesRouter;
