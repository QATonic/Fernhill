import { test, expect } from '@playwright/test';

test('a size must be chosen before the quantity can change', async ({ page }) => {
  await page.goto('/products/cinder-trail-runner');
  const increase = page.getByRole('button', { name: 'Increase quantity' });
  await expect(increase).toBeDisabled();

  await page.getByRole('radio', { name: 'Ember' }).check();
  await page.getByRole('radio', { name: '10' }).check();
  await increase.click();
  await increase.click();
  await expect(page.getByRole('spinbutton', { name: 'Quantity' })).toHaveValue('3');

  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('link', { name: 'Cart, 3 items' })).toBeVisible();
});

test('a sold-out size cannot be chosen', async ({ page }) => {
  await page.goto('/products/cinder-trail-runner');
  await page.getByRole('radio', { name: 'Ember' }).check();
  await expect(page.getByRole('radio', { name: '9, sold out' })).toBeDisabled();
});
