import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from './api';
import { cache } from './cache';

const DATA_CHANGED = 'data-changed';

/** Call after saving something, so everything on screen reloads. */
export function refreshData() {
  cache.clear();
  window.dispatchEvent(new Event(DATA_CHANGED));
}

/** Dropped connections and server errors are worth retrying; "not found" and the like are not. */
const isTemporary = (err: unknown) => !(err instanceof ApiError && err.status >= 400 && err.status < 500);
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Options<T> {
  enabled?: boolean;
  /** Shown until the first response arrives. */
  initial?: T;
  /** Save the answer under this name and show it instantly next time, while the latest loads. */
  cacheKey?: string;
  /** Keep showing the old result while a new one loads, e.g. when a filter changes. */
  keepPrevious?: boolean;
  /** Reload this often, in milliseconds, while the tab is visible. */
  refreshEvery?: number;
}

/**
 * Loads data when the component mounts and whenever `deps` change. `load` should use only
 * values listed in `deps`. While both `data` and `error` are undefined, it is still loading.
 */
export function useApi<T>(
  load: (signal: AbortSignal) => Promise<T>,
  deps: unknown[],
  { enabled = true, initial, cacheKey, keepPrevious = false, refreshEvery }: Options<T> = {},
) {
  const key = JSON.stringify(deps);
  const [result, setResult] = useState<{ key?: string; data?: T; error?: Error }>({});
  const [version, setVersion] = useState(0);
  const cached = useMemo(() => (cacheKey ? cache.get<T>(cacheKey) : undefined), [cacheKey]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!enabled) return;
    // Leaving the page or changing `deps` cancels the request, so an old answer can't replace a newer one.
    const controller = new AbortController();
    const { signal } = controller;
    const run = async () => {
      for (let attempt = 1; ; attempt++) {
        try {
          const data = await load(signal);
          if (signal.aborted) return;
          setResult({ key, data });
          if (cacheKey) cache.set(cacheKey, data);
          return;
        } catch (err) {
          if (signal.aborted) return;
          if (!isTemporary(err) || attempt === 3) {
            if (cacheKey && !isTemporary(err)) cache.remove(cacheKey);
            setResult((old) => {
              // A failed background refresh shouldn't wipe what is already on screen.
              const isShowingData = cached !== undefined || (old.key === key && old.data !== undefined);
              return isTemporary(err) && isShowingData ? old : { key, error: err as Error };
            });
            return;
          }
          await wait(attempt * 1000);
          if (signal.aborted) return;
        }
      }
    };
    void run();
    return () => controller.abort();
  }, [key, enabled, version]);

  useEffect(() => {
    const reloadIfVisible = () => {
      if (!document.hidden) reload();
    };
    window.addEventListener(DATA_CHANGED, reload);
    document.addEventListener('visibilitychange', reloadIfVisible);
    const timer = refreshEvery ? setInterval(reloadIfVisible, refreshEvery) : undefined;
    return () => {
      window.removeEventListener(DATA_CHANGED, reload);
      document.removeEventListener('visibilitychange', reloadIfVisible);
      clearInterval(timer);
    };
  }, [reload, refreshEvery]);

  const isCurrent = result.key === key;
  const data = isCurrent ? result.data : (cached ?? (keepPrevious ? result.data : undefined) ?? initial);
  return {
    data,
    error: isCurrent ? result.error : undefined,
    /** True while `data` is from the previous `deps`. */
    isStale: data !== undefined && !isCurrent,
    reload,
  };
}

/** Tracks a request the user starts, such as submitting a form. */
export function useAction<Args extends unknown[], T>(
  action: (...args: Args) => Promise<T>,
  { onSuccess, onSettled }: { onSuccess?: (data: T) => void; onSettled?: () => void } = {},
) {
  const [state, setState] = useState<{ busy: boolean; data?: T; error?: Error }>({ busy: false });
  const run = async (...args: Args) => {
    setState({ busy: true });
    try {
      const data = await action(...args);
      setState({ busy: false, data });
      onSuccess?.(data);
    } catch (err) {
      setState({ busy: false, error: err as Error });
    } finally {
      onSettled?.();
    }
  };
  return { ...state, run, reset: () => setState({ busy: false }) };
}
