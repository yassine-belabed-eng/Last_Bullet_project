import express from "express";
import Activity, {
  activitySchema,
  activityCheck,
} from "../controllers/activity.js";
import { validateBody } from "../middleware/validate.js";

const activityRouter = express.Router();

activityRouter.post(
  "/add",
  validateBody(activitySchema, activityCheck),
  Activity.add
);

export default activityRouter;
