
import { Router } from "express";

import { createEvent } from "../controllers/event.controller.js";
import { authenticateApiKey } from "../middleware/apiKey.middleware.js";

const eventRouter = Router();

// Authenticate the developer's API key first
eventRouter.post("/events", authenticateApiKey, createEvent);

export default eventRouter;
