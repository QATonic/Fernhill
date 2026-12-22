import { test, expect } from '@playwright/test';

test.describe('Cart', () => {
  test('A guest cart survives sign-up', async ({ page }) => {
    // 1. Open the Folding Spork
    await page.goto('http://localhost:3100/products/folding-spork');

    // 2. Add it to the cart
    await page.getByRole('button', { name: 'Add to cart' }).click();

    // 3. Open the sign-up page
    await page.goto('http://localhost:3100/signup');

    // 4. Create an account
    await page.getByRole('textbox', { name: 'Name' }).fill('Test Shopper');
    await page.getByRole('textbox', { name: 'Email' }).fill('shopper@example.com');
    await page.getByRole('textbox', { name: 'Password' }).fill('a-long-password');
    await page.getByRole('button', { name: 'Create account' }).click();

    // 5. Open the cart
    await page.getByRole('link', { name: 'Cart, 1 item' }).click();
    await expect(page.getByRole('link', { name: 'Folding Spork' })).toBeVisible();
  });
});
