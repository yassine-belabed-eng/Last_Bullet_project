import express from "express";
import auth from "../middleware/auth.middleware.js";
import requireAdmin from "../middleware/requireAdmin.js";
import { validateBody } from "../middleware/validate.js";
import {
  listActivities,
  listUsers,
  moderateComment,
  overview,
  pendingComments,
  roleSchema,
  updateUserRole,
} from "../controllers/admin.js";

const adminRouter = express.Router();
adminRouter.use(auth, requireAdmin);
adminRouter.get("/overview", overview);
adminRouter.get("/users", listUsers);
adminRouter.get("/activities", listActivities);
adminRouter.get("/comments", pendingComments);
adminRouter.patch("/comments/:activityId(\\d+)/:productId(\\d+)", validateBody({ status: (raw) =>
  raw === "publie" || raw === "rejete" ? { value: raw } : { error: "valeur invalide" },
}), moderateComment);
adminRouter.patch("/users/role", validateBody(roleSchema), updateUserRole);

export default adminRouter;
