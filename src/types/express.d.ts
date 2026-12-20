
declare global {
    namespace Express {
        interface Request {
            userId?: string;
            projectId?: string;
        }
    }
}

export {};
