
import { z } from "zod";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import { JWT_SECRET } from "../config/env.js";

const registerSchema = z.object({
    name: z.string().trim().min(3).max(100),
    email: z.string().trim().email(),
    password: z.string().min(8)
});

const loginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1)
});

type SafeUser = {
    id: string;
    name: string;
    email: string;
};

function createToken(userId: string): string {
    return jwt.sign({}, JWT_SECRET, {
        subject: userId,
        expiresIn: "1d"
    });
}

export async function registerUserService(input: unknown) {
    const parsed = registerSchema.safeParse(input);

    if (!parsed.success) {
        throw new Error("VALIDATION_ERROR");
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const passwordHash = await argon2.hash(password);

    try {
        const result = await pool.query<SafeUser>(
            `INSERT INTO users (name, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, name, email`,
            [name, normalizedEmail, passwordHash]
        );

        const user = result.rows[0];

        if (!user) {
            throw new Error("USER_CREATION_FAILED");
        }

        return {
            user,
           
        };
    } catch (error) {
        if (
            error &&
            typeof error === "object" &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new Error("EMAIL_ALREADY_EXISTS");
        }

        throw error;
    }
}

export async function loginUserService(input: unknown) {
    const parsed = loginSchema.safeParse(input);

    if (!parsed.success) {
        throw new Error("VALIDATION_ERROR");
    }

    const { email, password } = parsed.data;

    const result = await pool.query<SafeUser & { password_hash: string }>(
        `SELECT id, name, email, password_hash
         FROM users
         WHERE LOWER(email) = LOWER($1)`,
        [email]
    );

    const user = result.rows[0];

    if (!user) {
        throw new Error("INVALID_CREDENTIALS");
    }

    const passwordMatches = await argon2.verify(
        user.password_hash,
        password
    );

    if (!passwordMatches) {
        throw new Error("INVALID_CREDENTIALS");
    }

    const safeUser: SafeUser = {
        id: user.id,
        name: user.name,
        email: user.email
    };

    return {
        user: safeUser,
        token: createToken(user.id)
    };
}
