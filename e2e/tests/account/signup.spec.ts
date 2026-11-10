import { test, expect } from '../../fixtures';

test('a visitor can create an account', { tag: '@smoke' }, async ({ page, newAccount }) => {
  // An email no other test uses; the fixture deletes the account after the test.
  await page.goto('/signup');
  await page.getByLabel('Name').fill(newAccount.name);
  await page.getByLabel('Email').fill(newAccount.email);
  await page.getByLabel('Password').fill(newAccount.password);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('link', { name: 'Orders' })).toBeVisible();
});
