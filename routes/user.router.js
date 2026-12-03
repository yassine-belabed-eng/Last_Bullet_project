import express from "express";

import UserController, {
  signupSchema,
  signupCheck,
  loginSchema,
} from "../controllers/user.js";
import { validateBody } from "../middleware/validate.js";

const userRouter = express.Router();

userRouter.post(
  "/signup",
  validateBody(signupSchema, signupCheck),
  UserController.signup
);
userRouter.post("/login", validateBody(loginSchema), UserController.login);

export default userRouter;
