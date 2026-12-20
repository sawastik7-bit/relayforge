
import type { Request, Response } from "express";
import { getUserById } from "../services/user.service.js";

export async function getCurrentUser(req: Request, res: Response): Promise<void> {
    try {
        if (!req.userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        const user = await getUserById(req.userId);

        if (!user) {
            res.status(404).json({
                success: false,
                message: "User not found"
            });
            return;
        }

        res.status(200).json({
            success: true,
            data: user
        });
    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}
