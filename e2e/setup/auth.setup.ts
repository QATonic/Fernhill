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

setup('log in as the admin', async ({ page, adminAccount }) => {
  await logIn(page, adminAccount);
  // Save the cookie the login set, for every test in this run.
  await page.context().storageState({ path: sessionFile('admin') });
});

setup('log in as support', async ({ page, supportAccount }) => {
  await logIn(page, supportAccount);
  await page.context().storageState({ path: sessionFile('support') });
});
