import { test, expect } from '../../fixtures';
import { Header } from '../../components/header';

test('a product page shows what a customer needs before buying', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/products/kestrel-stove');

  // Independent facts: a wrong price should not hide a wrong stock badge.
  await expect.soft(page.getByRole('heading', { level: 1 }), 'name').toHaveText('Kestrel Stove');
  await expect.soft(page.getByTestId('price'), 'price').toHaveText('$64.00');
  await expect.soft(page.getByTestId('stock-status'), 'stock badge').toHaveText('Only 1 left');
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
});

test('the out-of-stock pack cannot be added from its page', async ({ page }) => {
  await page.goto('/products/tarn-45-pack');
  await expect(page.getByTestId('stock-status')).toHaveText('Out of stock');
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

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
  const header = new Header(page);
  await header.showNavigation();
  await expect(header.cartLink(3)).toBeVisible();
});

test('a sold-out size cannot be chosen', async ({ page }) => {
  await page.goto('/products/cinder-trail-runner');
  await page.getByRole('radio', { name: 'Ember' }).check();
  await expect(page.getByRole('radio', { name: '9, sold out' })).toBeDisabled();
});

test('adding a product announces it, then the message goes', async ({ page }) => {
  // The page's timers run on this test's clock, held still until the test moves it: the 4 s the
  // message stays are measured, not waited for (Chapter 23).
  await page.clock.install({ time: new Date('2026-11-08T09:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-08T10:00:00Z'));
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();

  const message = page.getByRole('status').getByText('Added Folding Spork to cart');
  await expect(message).toBeVisible();
  // Fernhill keeps the message for 4 s (STATUS_MESSAGE_MS in app/src/state.tsx).
  await page.clock.runFor(3_999);
  await expect(message).toBeVisible();
  await page.clock.runFor(1);
  await expect(message).toBeHidden();
});
