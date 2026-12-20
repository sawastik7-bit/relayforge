import type { Request, Response } from "express";

import {
    getProjects,
    getProjectById,
    createProjectService,
    updateProjectService,
    deleteProjectService
} from "../services/project.services.js";

// GET ALL PROJECTS
export const getAllProjects = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        const projects = await getProjects(userId);

        res.status(200).json({
            success: true,
            count: projects.length,
            data: projects
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// GET ONE PROJECT
export const getProject = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const projectId = req.params.projectId;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (!projectId) {
            res.status(400).json({ success: false, message: "Project ID is required" });
            return;
        }
        if(typeof projectId !== "string") {
            res.status(400).json({ success: false, message: "Project ID must be a non-empty string" });
            return;
        }

        const project = await getProjectById(projectId, userId);

        if (!project) {
            res.status(404).json({ success: false, message: "Project not found" });
            return;
        }

        res.status(200).json({ success: true, data: project });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// CREATE PROJECT
export const createProject = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const { name, description } = req.body;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (typeof name !== "string" || name.trim().length < 1 || name.trim().length > 100) {
            res.status(400).json({
                success: false,
                message: "Project name is required and must be at most 100 characters"
            });
            return;
        }

        if (description !== undefined && description !== null && typeof description !== "string") {
            res.status(400).json({
                success: false,
                message: "Description must be a string"
            });
            return;
        }

        const project = await createProjectService(
            userId,
            name.trim(),
            description?.trim() || null
        );

        res.status(201).json({
            success: true,
            message: "Project created successfully",
            data: project
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// UPDATE PROJECT
export const updateProject = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const projectId = req.params.projectId;
        const { name, description } = req.body;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (!projectId) {
            res.status(400).json({ success: false, message: "Project ID is required" });
            return;
        }
        if(typeof projectId !== "string") {
            res.status(400).json({ success: false, message: "Project ID must be a non-empty string" });
            return;
        }

        if (
            typeof name !== "string" ||
            name.trim().length < 1 ||
            name.trim().length > 100
        ) {
            res.status(400).json({
                success: false,
                message: "A valid project name is required"
            });
            return;
        }

        if (description !== undefined && description !== null && typeof description !== "string") {
            res.status(400).json({
                success: false,
                message: "Description must be a string"
            });
            return;
        }

        const project = await updateProjectService(
            projectId,
            userId,
            name.trim(),
            description?.trim() || null
        );

        if (!project) {
            res.status(404).json({ success: false, message: "Project not found" });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Project updated successfully",
            data: project
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

// DELETE PROJECT
export const deleteProject = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        const userId = req.userId;
        const projectId = req.params.projectId;

        if (!userId) {
            res.status(401).json({ success: false, message: "Unauthorized" });
            return;
        }

        if (!projectId) {
            res.status(400).json({ success: false, message: "Project ID is required" });
            return;
        }
        if(typeof projectId !== "string") {
            res.status(400).json({ success: false, message: "Project ID must be a non-empty string" });
            return;
        }

        const project = await deleteProjectService(projectId, userId);

        if (!project) {
            res.status(404).json({ success: false, message: "Project not found" });
            return;
        }

        res.status(200).json({
            success: true,
            message: "Project deleted successfully"
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};