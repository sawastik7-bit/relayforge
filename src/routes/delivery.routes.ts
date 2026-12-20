import { Router } from "express";

import { authenticateUser } from "../middleware/auth.middleware.js";

import {
    getProjectDeliveries,
    getDelivery,
    getDeliveryAttempts
} from "../controllers/delivery.controller.js";

const deliveryRouter = Router();

// Every delivery read route requires the user JWT. Project ownership is
// verified inside each controller.
deliveryRouter.use(authenticateUser);

// List deliveries for one project, newest first (paginated, status filter).
deliveryRouter.get(
    "/projects/:projectId/deliveries",
    getProjectDeliveries
);

// One delivery, scoped through the delivery's project.
deliveryRouter.get(
    "/deliveries/:deliveryId",
    getDelivery
);

// Attempt history for one delivery, read from delivery_attempts.
deliveryRouter.get(
    "/deliveries/:deliveryId/attempts",
    getDeliveryAttempts
);

export default deliveryRouter;
