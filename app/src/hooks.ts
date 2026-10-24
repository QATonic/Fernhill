import { useEffect, useState } from 'react';
import { api, ApiError } from './api';

export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title === 'Fernhill Outfitters' ? title : `${title} | Fernhill Outfitters`;
  }, [title]);
}

export type Loaded<T> =
  | { state: 'loading'; data: null; error: null }
  | { state: 'ready'; data: T; error: null }
  | { state: 'error'; data: null; error: ApiError };

/**
 * Loads one resource from the API. Pass null to wait. `reload` fetches it again.
 */
export function useResource<T>(path: string | null): Loaded<T> & { reload: () => void; set: (data: T) => void } {
  const [result, setResult] = useState<Loaded<T>>({ state: 'loading', data: null, error: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    let cancelled = false;
    setResult({ state: 'loading', data: null, error: null });
    api
      .get<T>(path)
      .then((data) => {
        if (!cancelled) setResult({ state: 'ready', data, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const apiError =
          error instanceof ApiError ? error : new ApiError(0, 'UNKNOWN', 'Something went wrong. Try again.');
        setResult({ state: 'error', data: null, error: apiError });
      });
    return () => {
      cancelled = true;
    };
  }, [path, version]);

  return {
    ...result,
    reload: () => setVersion((v) => v + 1),
    set: (data: T) => setResult({ state: 'ready', data, error: null }),
  };
}

/** The current time, refreshed on an interval, for text such as "3 minutes ago". */
export function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}
