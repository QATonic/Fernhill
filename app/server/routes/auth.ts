import { Router, type Request, type Response } from 'express';
import type { Account, Role, SessionInfo } from '../../shared/types.js';
import { db, hashPassword, newId, verifyPassword } from '../db.js';
import { ApiError, bodyOf, validationError } from '../http.js';
import { discardSession, endSession, requireAccount, startSession } from '../sessions.js';
import { mergeCarts } from '../store.js';

export const authRouter = Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

function sessionInfo(req: Request): SessionInfo {
  const session = req.session!;
  return {
    account: session.account!,
    session: { expiresAt: new Date(session.expiresAt).toISOString() },
  };
}

/**
 * Starts a fresh session for the account. The session id always changes at login,
 * and a guest's cart moves across to the account.
 */
function logIn(req: Request, res: Response, account: Account): void {
  const guestSessionId = req.session && !req.session.account ? req.session.id : null;
  discardSession(req);
  startSession(req, res, account);
  if (guestSessionId) mergeCarts(guestSessionId, account.id);
}

export function createCustomer(input: { name: string; email: string; password: string }): Account {
  const existing = db.prepare('SELECT 1 FROM accounts WHERE email = ?').get(input.email);
  if (existing) {
    throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.', {
      email: input.email,
    });
  }
  const account: Account = {
    id: newId('cus'),
    email: input.email,
    name: input.name,
    role: 'customer',
  };
  db.prepare(
    'INSERT INTO accounts (id, email, name, role, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(account.id, account.email, account.name, account.role, hashPassword(input.password), new Date().toISOString());
  return account;
}

authRouter.post('/auth/signup', (req, res) => {
  const body = bodyOf(req);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const fields: Record<string, string> = {};
  if (!name) fields.name = 'Enter your name.';
  if (!EMAIL_PATTERN.test(email)) fields.email = 'Enter a valid email address.';
  if (password.length < MIN_PASSWORD_LENGTH) {
    fields.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (Object.keys(fields).length > 0) throw validationError(fields);

  const account = createCustomer({ name, email, password });
  logIn(req, res, account);
  res.status(201).json(sessionInfo(req));
});

authRouter.post('/auth/login', (req, res) => {
  const body = bodyOf(req);
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  const fields: Record<string, string> = {};
  if (!email) fields.email = 'Enter your email address.';
  if (!password) fields.password = 'Enter your password.';
  if (Object.keys(fields).length > 0) throw validationError(fields);

  const row = db
    .prepare('SELECT id, email, name, role, password_hash FROM accounts WHERE email = ?')
    .get(email) as { id: string; email: string; name: string; role: Role; password_hash: string } | undefined;
  // One message for both cases, so the form does not reveal which emails have accounts.
  if (!row || !verifyPassword(password, row.password_hash)) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
  }
  logIn(req, res, { id: row.id, email: row.email, name: row.name, role: row.role });
  res.json(sessionInfo(req));
});

authRouter.post('/auth/logout', (req, res) => {
  endSession(req, res);
  res.status(204).end();
});

// What the front end asks on every page load. Unlike /auth/me it answers 200 for a
// guest too, so that browsing logged out does not fill the console with 401s.
authRouter.get('/auth/session', (req, res) => {
  res.json(req.session?.account ? sessionInfo(req) : { account: null, session: null });
});

authRouter.get('/auth/me', (req, res) => {
  requireAccount(req);
  res.json(sessionInfo(req));
});
