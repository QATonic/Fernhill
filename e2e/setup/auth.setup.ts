import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test as setup, expect, sessionFile, type Page, type StaffAccount } from '../fixtures';
import { LoginForm } from '../components/login-form';

// The staff login form, used once per role per run.
async function logIn(page: Page, account: StaffAccount) {
  if (!account.password) {
    throw new Error(`${account.email} has no password. Set it in playwright.config.ts from the environment.`);
  }
  await page.goto('/login');
  await new LoginForm(page).logIn(account);
  await expect(page.getByRole('link', { name: 'Admin' })).toBeVisible();
}

// The server renews a session on every request that uses it, 30 minutes from that request,
// but a saved cookie keeps the expiry it had at login. Saved without one, the cookie lasts as
// long as the server keeps the session: a run longer than 30 minutes keeps it while its tests
// use it.
async function saveSession(page: Page, role: 'admin' | 'support') {
  const state = await page.context().storageState();
  const cookies = state.cookies.map((cookie) => ({ ...cookie, expires: -1 }));
  mkdirSync(path.dirname(sessionFile(role)), { recursive: true });
  writeFileSync(sessionFile(role), JSON.stringify({ ...state, cookies }, null, 2));
}

setup('log in as the admin', async ({ page, adminAccount }) => {
  await logIn(page, adminAccount);
  // Save the cookie the login set, for every test in this run.
  await saveSession(page, 'admin');
});

setup('log in as support', async ({ page, supportAccount }) => {
  await logIn(page, supportAccount);
  await saveSession(page, 'support');
});
