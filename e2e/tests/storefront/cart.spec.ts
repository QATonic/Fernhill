import { test, expect } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { Header } from '../../components/header';
import { OrderSummary } from '../../components/order-summary';
import { line } from '../../data/products';

test('cart total follows a quantity change', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  const header = new Header(page);
  await header.showNavigation();
  await header.cartLink(1).click();

  await page.getByLabel('Quantity of Folding Spork').fill('4');

  // 4 sporks at $12.00, plus $9.00 shipping.
  await expect(new OrderSummary(page).total).toHaveText('$57.00');
});

test('an order of $150.00 or more ships free', async ({ page, makeProduct }) => {
  // Priced at Fernhill's free-shipping line, so the test shows why the order ships free.
  const tent = await makeProduct({ price: 15000 });
  // page.request shares the page's cookies, so the line lands in this page's cart.
  const added = await new FernhillApi(page.request).addToCart(line(tent));
  expect(added.status(), await added.text()).toBe(201);

  await page.goto('/cart');

  const summary = new OrderSummary(page);
  await expect(summary.total).toHaveText('$150.00');
  await expect(summary.shipping).toHaveText('Free');
});

test('a product added while the cart loads stays in the cart', async ({ page }) => {
  // Chapter 4's race: the page's first cart load is held until an add has been answered.
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/cart', async (route) => {
    const response = await route.fetch();
    await released;
    await route.fulfill({ response });
  }, { times: 1 });
  const loaded = page.waitForResponse((r) => r.request().method() === 'GET' && r.url().endsWith('/api/cart'));

  await page.goto('/products/folding-spork');
  const added = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().endsWith('/api/cart/items'));
  await page.getByRole('button', { name: 'Add to cart' }).click();
  expect((await added).status()).toBe(201);
  // The held load now reaches the page, with the empty cart it read before the add.
  // Wait until its body has arrived, so the page has it to apply before the check.
  release();
  await (await loaded).finished();

  const header = new Header(page);
  await header.showNavigation();
  await expect(header.cartLink(1)).toBeVisible();
});

test.describe('with a spork and a mug in the cart', () => {
  // cartPage puts one of each in the cart, in this test's own browser context.
  test.use({ cartProducts: ['folding-spork', 'titanium-mug-450'] });

  test('clearing the cart asks first, then empties it', async ({ cartPage }) => {
    // The browser's own confirm dialog. Without a handler, Playwright dismisses it.
    let asked = '';
    cartPage.once('dialog', async (dialog) => {
      asked = dialog.message();
      await dialog.accept();
    });
    await cartPage.getByRole('button', { name: 'Clear cart' }).click();

    await expect(cartPage.getByText('Your cart is empty.')).toBeVisible();
    expect(asked).toBe('Remove everything from your cart?');
  });

  test('a cart stays as it was when clearing is cancelled', async ({ cartPage }) => {
    cartPage.once('dialog', (dialog) => dialog.dismiss());
    await cartPage.getByRole('button', { name: 'Clear cart' }).click();

    const header = new Header(cartPage);
    await header.showNavigation();
    await expect(header.cartLink(2)).toBeVisible();
    await expect(cartPage.getByRole('heading', { name: 'Folding Spork' })).toBeVisible();
  });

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

  test('quick changes are saved in one request', async ({ cartPage }) => {
    // The page's timers run on this test's clock, held still: the 3 presses are quick however slow
    // the machine (Firefox in Playwright's image once took over 400 ms between 2 of them), and the
    // save waits until the test moves the clock past its 400 ms (QUANTITY_DEBOUNCE_MS in
    // app/src/pages/CartPage.tsx). Installed after the fixture's goto(), which is safe here only
    // because the one timer this test moves starts at the first press.
    await cartPage.clock.install({ time: new Date('2026-11-08T09:00:00Z') });
    await cartPage.clock.pauseAt(new Date('2026-11-08T10:00:00Z'));
    const quantity = cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' });
    // Started before the key presses, so it cannot miss the save.
    const saving = cartPage.waitForRequest((r) => r.method() === 'PATCH' && r.url().includes('/api/cart/items/'));
    await quantity.press('ArrowUp');
    await quantity.press('ArrowUp');
    await quantity.press('ArrowUp');
    await cartPage.clock.runFor(400);

    const save = await saving;
    // The first save already carries the last quantity: the page waited for the typing to stop.
    expect(save.postDataJSON()).toEqual({ quantity: 4 });
    expect((await save.response())?.status()).toBe(200);
  });

  test('the server holds the same total as the page', async ({ cartPage }) => {
    await cartPage.getByRole('spinbutton', { name: 'Quantity of Folding Spork' }).press('ArrowUp');
    await expect(new OrderSummary(cartPage).total).toHaveText('$62.00');

    // cartPage.request sends the same cookies as the page, so it reads this test's cart.
    const api = new FernhillApi(cartPage.request);
    await expect
      .poll(async () => (await (await api.cart()).json()).total.amount, { message: 'server-side cart total, in cents' })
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
