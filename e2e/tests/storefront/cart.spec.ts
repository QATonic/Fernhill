import { test, expect } from '../../fixtures';
import { Header } from '../../components/header';
import { OrderSummary } from '../../components/order-summary';
import { line } from '../../data/products';

test('cart total follows a quantity change', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await new Header(page).cartLink(1).click();

  await page.getByLabel('Quantity of Folding Spork').fill('4');

  // 4 sporks at $12.00, plus $9.00 shipping.
  await expect(new OrderSummary(page).total).toHaveText('$57.00');
});

test('an order of $150.00 or more ships free', async ({ page, makeProduct }) => {
  // Priced at Fernhill's free-shipping line, so the test shows why the order ships free.
  const tent = await makeProduct({ price: 15000 });
  // page.request shares the page's cookies, so the line lands in this page's cart.
  const added = await page.request.post('/api/cart/items', { data: line(tent) });
  expect(added.status(), await added.text()).toBe(201);

  await page.goto('/cart');

  const summary = new OrderSummary(page);
  await expect(summary.total).toHaveText('$150.00');
  await expect(summary.shipping).toHaveText('Free');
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
    await expect(new OrderSummary(cartPage).total).toHaveText('$33.00');
  });

  test('the total settles after a quantity change', async ({ cartPage }) => {
    const summary = new OrderSummary(cartPage);
    await expect(summary.total).toHaveText('$50.00');

    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    // 2 sporks at $12.00 and a mug at $29.00, plus $9.00 shipping.
    await expect(summary.total).toHaveText('$62.00');
    // Checked after the new total, so it cannot pass before the edit starts.
    await expect(summary.root).toHaveAttribute('aria-busy', 'false');
    await expect(summary.root).toContainText('Add $97.00 more for free shipping.');
  });

  test('the server holds the same total as the page', async ({ cartPage }) => {
    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    await expect(new OrderSummary(cartPage).total).toHaveText('$62.00');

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
    const summary = new OrderSummary(cartPage);

    await expect(summary.subtotal).toHaveText('$53.00');
    // After the subtotal shows the change, a custom matcher checks that the three amounts add up.
    await expect(summary).toAddUp();
  });
});
