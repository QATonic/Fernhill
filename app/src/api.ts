import type { ApiErrorBody } from '../shared/types';

/** An error answer from the API, with its status, code and any per-field messages. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }

  /** Per-field messages from a 422 answer. */
  get fields(): Record<string, string> {
    const fields = this.details.fields;
    return typeof fields === 'object' && fields !== null ? (fields as Record<string, string>) : {};
  }
}

// The server reports how long the login has left on every answer. The idle warning
// listens here, so any request counts as activity.
type ExpiryListener = (expiresAt: number | null) => void;
const expiryListeners = new Set<ExpiryListener>();
let sessionExpiresAt: number | null = null;

export function onSessionExpiry(listener: ExpiryListener): () => void {
  expiryListeners.add(listener);
  listener(sessionExpiresAt);
  return () => expiryListeners.delete(listener);
}

export function setSessionExpiry(expiresAt: number | null): void {
  sessionExpiresAt = expiresAt;
  for (const listener of expiryListeners) listener(expiresAt);
}

// Raised when a request that needed a login found none: the session ran out.
type LostListener = () => void;
const lostListeners = new Set<LostListener>();
export function onSessionLost(listener: LostListener): () => void {
  lostListeners.add(listener);
  return () => lostListeners.delete(listener);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, headers: {} };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.headers = { 'content-type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'The store could not be reached. Check your connection and try again.');
  }

  // The server says how many seconds the login has left. Counting from this page's
  // own clock keeps the warning right even when the two clocks disagree.
  const expiresIn = Number(response.headers.get('x-fernhill-session-expires-in'));
  if (Number.isFinite(expiresIn) && expiresIn > 0) setSessionExpiry(Date.now() + expiresIn * 1000);

  if (response.status === 204) return undefined as T;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // An OK answer whose body cannot be read is no answer: what the server did is unknown.
    if (response.ok) throw new ApiError(0, 'NETWORK_ERROR', 'The store could not be reached. Check your connection and try again.');
    payload = null;
  }

  if (!response.ok) {
    const error = (payload as ApiErrorBody | null)?.error;
    if (response.status === 401 && error?.code === 'UNAUTHENTICATED') {
      setSessionExpiry(null);
      for (const listener of lostListeners) listener();
    }
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN',
      error?.message ?? 'Something went wrong. Try again.',
      error?.details ?? {},
    );
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
