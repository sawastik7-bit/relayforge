import { Router } from "express";

import { authenticateUser } from "../middleware/auth.middleware.js";

import {
    getAllProjects,
    getProject,
    createProject,
    updateProject,
    deleteProject
} from "../controllers/project.controller.js";

const projectRouter = Router();

projectRouter.use(authenticateUser);

projectRouter.post("/", createProject);
projectRouter.get("/", getAllProjects);
projectRouter.get("/:projectId", getProject);
projectRouter.put("/:projectId", updateProject);
projectRouter.delete("/:projectId", deleteProject);

export default projectRouter;