import express from "express";

import UserController, {
  signupSchema,
  signupCheck,
  loginSchema,
  deleteAccountSchema,
  profileSchema,
  changePasswordSchema,
  changePasswordCheck,
} from "../controllers/auth.js";
import { validateBody } from "../middleware/validate.js";
import { authRateLimit } from "../middleware/rateLimit.js";
import auth from "../middleware/auth.middleware.js";

const authRouter = express.Router();
const limiter = authRateLimit();

authRouter.post("/signup", limiter, validateBody(signupSchema, signupCheck), UserController.signup);
authRouter.post("/login", limiter, validateBody(loginSchema), UserController.login);

authRouter.get("/me", auth, UserController.me);
authRouter.put("/me", auth, validateBody(profileSchema), UserController.updateMe);
authRouter.put(
  "/me/password",
  auth,
  limiter,
  validateBody(changePasswordSchema, changePasswordCheck),
  UserController.changePassword,
);
authRouter.delete("/me", auth, limiter, validateBody(deleteAccountSchema), UserController.deleteMe);
authRouter.post("/logout", UserController.logout);

export default authRouter;
