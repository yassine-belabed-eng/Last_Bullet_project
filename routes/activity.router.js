import express from "express";
import Activity, {
  activitySchema,
  activityCheck,
} from "../controllers/activity.js";
import { validateBody } from "../middleware/validate.js";
import auth from "../middleware/auth.middleware.js";

const activityRouter = express.Router();

activityRouter.post(
  "/add",
  auth,
  validateBody(activitySchema, activityCheck),
  Activity.add
);

export default activityRouter;
