/**
 * Centralised token storage.
 *
 * The backend issues a single opaque JWT valid for 1 day and reads it from the
 * `Authorization: Bearer <token>` header. It offers no refresh or revoke
 * endpoint, so the token is kept in localStorage and simply dropped on logout
 * or on the first 401.
 */

const TOKEN_KEY = "relayforge.jwt";

export function getToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage can be unavailable in private modes — session still works */
  }
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

const PROJECT_KEY_KEY = "relayforge.projectKeys";

/**
 * API keys created in this browser session.
 *
 * The backend only returns a project API key once, at creation time, and has no
 * endpoint to list or revoke keys. To make the event tester usable across page
 * reloads we remember the keys the *user* created here, keyed by project id.
 * Nothing is ever logged.
 */
export type ProjectKeyMap = Record<string, { apiKey: string; name: string; createdAt: string }>;

export function readProjectKeys(): ProjectKeyMap {
  try {
    const raw = window.sessionStorage.getItem(PROJECT_KEY_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as ProjectKeyMap;
  } catch {
    return {};
  }
}

export function writeProjectKeys(keys: ProjectKeyMap): void {
  try {
    window.sessionStorage.setItem(PROJECT_KEY_KEY, JSON.stringify(keys));
  } catch {
    /* ignore */
  }
}
