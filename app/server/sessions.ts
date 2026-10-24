import { randomBytes } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { Request, RequestHandler, Response } from 'express';
import type { Account, Role } from '../shared/types.js';
import { config } from './config.js';
import { db } from './db.js';
import { forbidden, unauthenticated } from './http.js';

export const SESSION_COOKIE = 'fernhill_session';
/** Seconds until the login expires. Relative, so it does not depend on the two clocks agreeing. */
export const EXPIRES_HEADER = 'x-fernhill-session-expires-in';

export interface SessionState {
  id: string;
  account: Account | null;
  expiresAt: number;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session: SessionState | null;
    }
  }
}

const ttlMs = () => config.sessionTtlMinutes * 60_000;

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const name = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

interface SessionRow {
  id: string;
  account_id: string | null;
  expires_at: number;
  email: string | null;
  name: string | null;
  role: Role | null;
}

const selectSession = db.prepare(
  `SELECT s.id, s.account_id, s.expires_at, a.email, a.name, a.role
   FROM sessions s LEFT JOIN accounts a ON a.id = s.account_id
   WHERE s.id = ?`,
);
const deleteSession = db.prepare('DELETE FROM sessions WHERE id = ?');
const renewSession = db.prepare('UPDATE sessions SET expires_at = ? WHERE id = ?');
const insertSession = db.prepare('INSERT INTO sessions (id, account_id, expires_at) VALUES (?, ?, ?)');

/** Looks a session up by id. An expired session is deleted and treated as absent. */
export function findSession(id: string | undefined): SessionState | null {
  if (!id) return null;
  const row = selectSession.get(id) as SessionRow | undefined;
  if (!row) return null;
  if (row.expires_at <= Date.now()) {
    deleteSession.run(id);
    return null;
  }
  const account: Account | null =
    row.account_id && row.email && row.name && row.role
      ? { id: row.account_id, email: row.email, name: row.name, role: row.role }
      : null;
  return { id: row.id, account, expiresAt: row.expires_at };
}

/** Reads the session cookie from a raw request. Used by the WebSocket upgrade. */
export function sessionFromRawRequest(req: IncomingMessage): SessionState | null {
  return findSession(parseCookies(req.headers.cookie)[SESSION_COOKIE]);
}

function writeCookie(res: Response, id: string): void {
  res.cookie(SESSION_COOKIE, id, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ttlMs(),
  });
}

function exposeExpiry(res: Response, session: SessionState): void {
  if (session.account) {
    res.setHeader(EXPIRES_HEADER, String(Math.max(0, Math.round((session.expiresAt - Date.now()) / 1000))));
  }
}

/** Loads the session for each API request and renews it. Every request slides the expiry. */
export const sessionMiddleware: RequestHandler = (req, res, next) => {
  const id = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  const session = findSession(id);
  if (!session) {
    if (id) res.clearCookie(SESSION_COOKIE, { path: '/' });
    req.session = null;
    next();
    return;
  }
  session.expiresAt = Date.now() + ttlMs();
  renewSession.run(session.expiresAt, session.id);
  writeCookie(res, session.id);
  exposeExpiry(res, session);
  req.session = session;
  next();
};

export function startSession(req: Request, res: Response, account: Account | null): SessionState {
  const session: SessionState = {
    id: `sess_${randomBytes(24).toString('hex')}`,
    account,
    expiresAt: Date.now() + ttlMs(),
  };
  insertSession.run(session.id, account?.id ?? null, session.expiresAt);
  writeCookie(res, session.id);
  exposeExpiry(res, session);
  req.session = session;
  return session;
}

/** Forgets the current session without touching the cookie. Used when a new one replaces it. */
export function discardSession(req: Request): void {
  if (req.session) deleteSession.run(req.session.id);
  req.session = null;
}

export function endSession(req: Request, res: Response): void {
  if (req.session) deleteSession.run(req.session.id);
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.removeHeader(EXPIRES_HEADER);
  req.session = null;
}

/** The logged-in account, or a 401. */
export function requireAccount(req: Request): Account {
  const account = req.session?.account;
  if (!account) throw unauthenticated();
  return account;
}

/** The logged-in account if it has one of the roles; 401 with no login, 403 with the wrong role. */
export function requireRole(req: Request, ...roles: Role[]): Account {
  const account = requireAccount(req);
  if (!roles.includes(account.role)) throw forbidden();
  return account;
}

/** Who a cart belongs to: the account once logged in, the guest session before that. */
export function cartOwner(req: Request): string | null {
  return req.session?.account?.id ?? req.session?.id ?? null;
}

export function expireSessionsFor(accountId: string): number {
  return db.prepare('DELETE FROM sessions WHERE account_id = ?').run(accountId).changes;
}

/** Removes sessions that ran out without being used again. */
export function sweepExpiredSessions(): void {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
  // Guest carts go with the guest session they belonged to.
  db.prepare(
    "DELETE FROM cart_items WHERE owner LIKE 'sess_%' AND owner NOT IN (SELECT id FROM sessions)",
  ).run();
}
