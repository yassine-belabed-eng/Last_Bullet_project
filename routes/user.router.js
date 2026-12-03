import express from "express";

import UserController, {
  signupSchema,
  signupCheck,
  loginSchema,
} from "../controllers/user.js";
import { validateBody } from "../middleware/validate.js";
import { authRateLimit } from "../middleware/rateLimit.js";

const userRouter = express.Router();
const limiter = authRateLimit();

userRouter.post(
  "/signup",
  limiter,
  validateBody(signupSchema, signupCheck),
  UserController.signup
);
userRouter.post(
  "/login",
  limiter,
  validateBody(loginSchema),
  UserController.login
);

export default userRouter;
