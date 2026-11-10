import { test, expect } from '../../fixtures';

test('cart total follows a quantity change', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 item' }).click();

  await page.getByLabel('Quantity of Folding Spork').fill('4');

  // 4 sporks at $12.00, plus $9.00 shipping.
  await expect(page.getByTestId('cart-total')).toHaveText('$57.00');
});

test.describe('with a spork and a mug in the cart', () => {
  // cartPage puts one of each in the cart, in this test's own browser context.
  test.use({ cartProducts: ['folding-spork', 'titanium-mug-450'] });

  test('a cart line can be changed from the keyboard and removed', async ({ cartPage }) => {
    // A customer using the keyboard raises the spork's quantity with the arrow key.
    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    await cartPage.getByRole('button', { name: 'Remove Titanium Mug 450' }).click();

    await expect(cartPage.getByTestId('cart-line')).toHaveCount(1);
    // 2 sporks at $12.00, plus $9.00 shipping.
    await expect(cartPage.getByTestId('cart-total')).toHaveText('$33.00');
  });

  test('the total settles after a quantity change', async ({ cartPage }) => {
    const summary = cartPage.getByRole('region', { name: 'Order summary' });
    await expect(cartPage.getByTestId('cart-total')).toHaveText('$50.00');

    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    // 2 sporks at $12.00 and a mug at $29.00, plus $9.00 shipping.
    await expect(cartPage.getByTestId('cart-total')).toHaveText('$62.00');
    // Checked after the new total, so it cannot pass before the edit starts.
    await expect(summary).toHaveAttribute('aria-busy', 'false');
    await expect(summary).toContainText('Add $97.00 more for free shipping.');
  });

  test('the server holds the same total as the page', async ({ cartPage }) => {
    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    await expect(cartPage.getByTestId('cart-total')).toHaveText('$62.00');

    // cartPage.request sends the same cookies as the page, so it reads this test's cart.
    await expect
      .poll(
        async () => {
          const response = await cartPage.request.get('/api/cart');
          const cart = await response.json();
          return cart.total.amount;
        },
        { message: 'server-side cart total, in cents' },
      )
      .toBe(6200);
  });

  test('subtotal and shipping add up to the total', async ({ cartPage }) => {
    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    const cents = (text: string | null) => Math.round(Number((text ?? '').replace(/[^0-9.]/g, '')) * 100);

    // Three values read together, retried as one until they agree.
    await expect(async () => {
      const subtotal = cents(await cartPage.getByTestId('cart-subtotal').textContent());
      const shipping = cents(await cartPage.getByTestId('cart-shipping').textContent());
      const total = cents(await cartPage.getByTestId('cart-total').textContent());
      expect(subtotal).toBe(5300);
      expect(subtotal + shipping).toBe(total);
    }).toPass({ timeout: 5_000 });
  });
});
