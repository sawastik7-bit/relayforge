import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL } from "@/api/client";

export type ApiHealth = "checking" | "online" | "offline";

/**
 * Lightweight liveness probe against the backend root health response.
 * Used only for the sidebar status indicator — it never gates the app.
 */
export function useApiHealth(intervalMs = 30_000): { health: ApiHealth; recheck: () => void } {
  const [health, setHealth] = useState<ApiHealth>("checking");

  const check = useCallback(async () => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await fetch(`${API_BASE_URL}/`, {
        method: "GET",
        signal: controller.signal,
        headers: { Accept: "application/json" },
      });
      setHealth(response.ok ? "online" : "offline");
    } catch {
      setHealth("offline");
    } finally {
      window.clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    void check();
    const id = window.setInterval(() => void check(), intervalMs);
    return () => window.clearInterval(id);
  }, [check, intervalMs]);

  return { health, recheck: () => void check() };
}
