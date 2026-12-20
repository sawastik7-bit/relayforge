import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchCurrentUser, loginUser, registerUser } from "@/api/auth";
import { setUnauthorizedHandler, toErrorMessage } from "@/api/client";
import { clearToken, getToken, setToken } from "@/api/tokenStore";
import type { LoginInput, RegisterInput, User } from "@/types/api";

type AuthStatus = "loading" | "authenticated" | "anonymous";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** Set when the token expired or the API rejected it. */
  sessionMessage: string | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * The registration request succeeded but the follow-up sign-in did not.
 * Callers use this to send the user to the login screen instead of showing a
 * misleading "registration failed" error.
 */
export class PostRegisterSignInError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PostRegisterSignInError";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(() => (getToken() ? "loading" : "anonymous"));
  const [user, setUser] = useState<User | null>(null);
  const [sessionMessage, setSessionMessage] = useState<string | null>(null);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const handleUnauthorized = useCallback(() => {
    // The Axios interceptor already cleared the token; reflect it in the UI.
    setSessionMessage("Your session expired. Please sign in again.");
    setUser(null);
    setStatus("anonymous");
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    return () => setUnauthorizedHandler(null);
  }, [handleUnauthorized]);

  const refreshUser = useCallback(async () => {
    const current = await fetchCurrentUser();
    setUser(current);
    setStatus("authenticated");
  }, []);

  // Validate a stored token once, on first load.
  // No "already bootstrapped" ref here: in StrictMode the first run is cancelled
  // during the simulated unmount, so a guard would leave the UI stuck on
  // "Restoring session…". The request is idempotent, so re-running is safe.
  useEffect(() => {
    if (!getToken()) {
      setStatus("anonymous");
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const current = await fetchCurrentUser();
        if (cancelled) return;
        setUser(current);
        setStatus("authenticated");
      } catch (error) {
        if (cancelled) return;
        clearToken();
        setUser(null);
        setStatus("anonymous");
        setSessionMessage(toErrorMessage(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const payload = await loginUser(input);
    setToken(payload.token);
    setSessionMessage(null);
    setUser({ id: payload.user.id, name: payload.user.name, email: payload.user.email });
    setStatus("authenticated");
  }, []);

  /**
   * The backend's register endpoint does not return a token, so a successful
   * registration is followed by a real login call — no token is fabricated.
   */
  const register = useCallback(async (input: RegisterInput) => {
    await registerUser(input);

    let payload;
    try {
      payload = await loginUser({ email: input.email, password: input.password });
    } catch (error) {
      throw new PostRegisterSignInError(toErrorMessage(error));
    }

    setToken(payload.token);
    setSessionMessage(null);
    setUser({ id: payload.user.id, name: payload.user.name, email: payload.user.email });
    setStatus("authenticated");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, sessionMessage, login, register, logout, refreshUser }),
    [status, user, sessionMessage, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
