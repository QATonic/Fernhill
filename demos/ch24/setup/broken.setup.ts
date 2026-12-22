// Demo for Chapter 24: wrong on purpose.
import { test as setup } from '@playwright/test';

setup('imports from Playwright and checks nothing', async ({ page }) => {
  await page.goto('/');
});
