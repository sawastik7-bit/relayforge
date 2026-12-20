
import { Router } from "express";

import { authenticateUser } from "../middleware/auth.middleware.js";

import {
    createEndpointController,
    getEndpointsController,
    deleteEndpointController
} from "../controllers/endpoint.controller.js";

const endpointRouter = Router();

// Every endpoint route requires JWT authentication.


// Create an endpoint inside a project.
endpointRouter.post(
    "/projects/:projectId/endpoints",authenticateUser,
    createEndpointController
);

// Get all endpoints belonging to a project.
endpointRouter.get(
    "/projects/:projectId/endpoints",authenticateUser,
    getEndpointsController
);

// Delete an endpoint.
endpointRouter.delete(
    "/endpoints/:endpointId",authenticateUser,
    deleteEndpointController
);

export default endpointRouter;
