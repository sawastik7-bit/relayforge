
import type { Request, Response } from "express";
import {
    registerUserService,
    loginUserService
} from "../services/auth.services.js"

export async function registerUser(req: Request, res: Response): Promise<void> {
    try {
        const result = await registerUserService(req.body);

        res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: result
        });
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "VALIDATION_ERROR") {
                res.status(400).json({
                    success: false,
                    message: "Invalid registration data"
                });
                return;
            }

            if (error.message === "EMAIL_ALREADY_EXISTS") {
                res.status(409).json({
                    success: false,
                    message: "Email is already registered"
                });
                return;
            }
        }

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}

export async function loginUser(req: Request, res: Response): Promise<void> {
    try {
        const result = await loginUserService(req.body);

        res.status(200).json({
            success: true,
            message: "Login successful",
            data: result
        });
    } catch (error) {
        if (error instanceof Error) {
            if (error.message === "VALIDATION_ERROR") {
                res.status(400).json({
                    success: false,
                    message: "Invalid login data"
                });
                return;
            }

            if (error.message === "INVALID_CREDENTIALS") {
                res.status(401).json({
                    success: false,
                    message: "Invalid email or password"
                });
                return;
            }
        }

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
}
