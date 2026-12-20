import { useCallback, useEffect, useRef, useState } from "react";
import { toErrorMessage } from "@/api/client";

export interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
}

/**
 * Tiny data-loading hook: enough for a dashboard without pulling in a query
 * library. Loads on mount (and when `deps` change), exposes a stable `refetch`,
 * ignores responses from superseded requests, and never sets state after unmount.
 */
export function useAsyncData<T>(
  loader: () => Promise<T>,
  deps: unknown[] = [],
  options: { enabled?: boolean } = {},
) {
  const enabled = options.enabled ?? true;
  const [state, setState] = useState<AsyncState<T>>({
    data: null,
    error: null,
    loading: enabled,
  });

  const requestId = useRef(0);
  const mounted = useRef(true);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async () => {
    const id = ++requestId.current;
    setState((previous) => ({ ...previous, loading: true, error: null }));

    try {
      const data = await loaderRef.current();
      if (!mounted.current || id !== requestId.current) return;
      setState({ data, error: null, loading: false });
    } catch (error) {
      if (!mounted.current || id !== requestId.current) return;
      setState({ data: null, error: toErrorMessage(error), loading: false });
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setState({ data: null, error: null, loading: false });
      return;
    }
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, run, ...deps]);

  /** Local mutation after a create/delete so the list updates without refetch. */
  const mutate = useCallback((updater: (current: T | null) => T | null) => {
    setState((previous) => ({ ...previous, data: updater(previous.data) }));
  }, []);

  return { ...state, refetch: run, mutate };
}
