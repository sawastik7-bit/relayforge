
import { Router } from "express";

import { loginUser } from "../controllers/auth.controller.js";
import { registerUser } from "../controllers/auth.controller.js";

const authRouter = Router();

authRouter.post("/register", registerUser);
authRouter.post("/login",loginUser);


export default authRouter;
