import { test, expect } from '../../fixtures';
import { Header } from '../../components/header';

test('a visitor can create an account', { tag: '@smoke' }, async ({ page, newAccount }) => {
  // An email no other test uses; the fixture deletes the account after the test.
  await page.goto('/signup');
  await page.getByLabel('Name').fill(newAccount.name);
  await page.getByLabel('Email').fill(newAccount.email);
  await page.getByLabel('Password').fill(newAccount.password);
  await page.getByRole('button', { name: 'Create account' }).click();

  // Fernhill closes the menu when the page changes, so open it on the page the account lands on.
  await expect(page).toHaveURL('/');
  await new Header(page).showNavigation();
  await expect(page.getByRole('link', { name: 'Orders' })).toBeVisible();
});

// Migrated from the Cypress suite's CY-03.
test('an email that has an account cannot sign up again', async ({ page, ownCustomer }) => {
  await page.goto('/signup');
  await page.getByLabel('Name').fill('Second Customer');
  await page.getByLabel('Email').fill(ownCustomer.email);
  await page.getByLabel('Password').fill('another-password');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByText('An account with this email already exists.')).toBeVisible();
  await expect(page).toHaveURL('/signup');
});
