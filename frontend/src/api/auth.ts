import { requestData } from "./client";
import type {
  AuthPayload,
  LoginInput,
  RegisterInput,
  User,
} from "@/types/api";

/** POST /relayforge/auth/register — returns the user but NO token. */
export async function registerUser(input: RegisterInput): Promise<void> {
  await requestData<{ user: User }>({
    url: "/auth/register",
    method: "POST",
    data: { name: input.name.trim(), email: input.email.trim(), password: input.password },
  });
}

/** POST /relayforge/auth/login */
export async function loginUser(input: LoginInput): Promise<AuthPayload> {
  return requestData<AuthPayload>({
    url: "/auth/login",
    method: "POST",
    data: { email: input.email.trim(), password: input.password },
  });
}

/** GET /relayforge/users/me */
export async function fetchCurrentUser(): Promise<User> {
  return requestData<User>({ url: "/users/me", method: "GET" });
}
