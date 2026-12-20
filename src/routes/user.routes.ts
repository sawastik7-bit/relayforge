
import { Router } from "express";
import { getCurrentUser } from "../controllers/user.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";

const userRouter = Router();

userRouter.get("/me", authenticateUser, getCurrentUser);

export default userRouter;
