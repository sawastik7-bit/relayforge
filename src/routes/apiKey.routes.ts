
import { Router } from "express";

import { authenticateUser } from "../middleware/auth.middleware.js";

import {
    createApiKeyController
} from "../controllers/apiKey.controller.js";

const apiKeyRouter = Router();

// All API key management routes require user authentication.


// Generate an API key for a project.
apiKeyRouter.post(
    "/projects/:projectId/api-keys",authenticateUser,
    createApiKeyController
);

export default apiKeyRouter;
