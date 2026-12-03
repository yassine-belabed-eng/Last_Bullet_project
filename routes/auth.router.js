import express from "express";

import UserController, {
  signupSchema,
  signupCheck,
  loginSchema,
} from "../controllers/auth.js";
import { validateBody } from "../middleware/validate.js";
import { authRateLimit } from "../middleware/rateLimit.js";

const authRouter = express.Router();
const limiter = authRateLimit();

authRouter.post(
  "/signup",
  limiter,
  validateBody(signupSchema, signupCheck),
  UserController.signup
);
authRouter.post(
  "/login",
  limiter,
  validateBody(loginSchema),
  UserController.login
);

export default authRouter;
