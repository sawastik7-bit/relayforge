
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/env.js";

export function authenticateUser(
    req: Request,
    res: Response,
    next: NextFunction
): void {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
            success: false,
            message: "Authentication token missing"
        });
        return;
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        res.status(401).json({
            success: false,
            message: "Invalid authentication header"
        });
        return;
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);

        if (typeof decoded === "string" || !decoded.sub) {
            res.status(401).json({
                success: false,
                message: "Invalid token"
            });
            return;
        }

        req.userId = decoded.sub;
        next();
    } catch {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
}
