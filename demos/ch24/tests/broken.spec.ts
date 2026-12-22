// Demo for Chapter 24: wrong on purpose. Copy it into e2e/, run the lint, delete it.
import { test as base } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { environment as copy } from '../environments';
import { test as only } from '../fixtures/sessions';
import { test, expect } from '../fixtures';

test.describe.configure({ mode: 'serial' });
test.use({ environment: copy } as never);

class CartPage {}

test('breaks the rules a spec keeps', async ({ page, isMobile, request, environment, makeAxeBuilder }) => {
  page.goto('/');
  await page.pause();
  await page.waitForTimeout(1000);
  await page.locator('.price').click();
  await page.getByRole('button').nth(2).click({ force: true });
  await page.getByRole('button', { name: 'Pay' }).click({ trial: true });
  await page.getByRole('button', { name: 'Pay' }).dispatchEvent('click');
  await request.get('/api/products');
  await request.get(`/api/products/${copy}`);
  await request.post('/api/test/reset');
  if (environment.name === 'local') console.log(isMobile, devices['iPhone 15'], base, only, AxeBuilder, CartPage);
  await expect(async () => {}).toPass();
  await expect(page).toHaveScreenshot();
  await expect(page).toHaveScreenshot('whole.png', { fullPage: true });
  expect(makeAxeBuilder().disableRules('label')).toHaveNoViolations();
  // eslint-disable-next-line playwright/no-raw-locators
  await page.locator('.total').click();
  // eslint-disable-next-line playwright/no-page-pause -- nothing pauses here any more
  await expect(page).toHaveTitle('Fernhill');
});

declare const devices: Record<string, unknown>;

test.skip('is skipped with no condition and no reason', async ({ page }) => {
  await expect(page).toHaveTitle('Fernhill');
});
