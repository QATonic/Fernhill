import { test, expect } from '@playwright/test';

test('search from the header lists matching products', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/');

  const search = page.getByRole('searchbox', { name: 'Search products' });
  await search.fill('spork');
  await search.press('Enter');

  await expect(page).toHaveURL(/\/search\?q=spork/);
  await expect(page.getByRole('heading', { name: 'Folding Spork' })).toBeVisible();
});

test('the tent and its footprint are told apart', async ({ page }) => {
  await page.goto('/search?q=ridgeline');

  // "Ridgeline 2 Tent" is also the start of "Ridgeline 2 Tent Footprint".
  const tent = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Ridgeline 2 Tent', exact: true }),
  });
  const footprint = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Ridgeline 2 Tent Footprint' }),
  });

  await expect(tent.getByRole('link', { name: 'Choose options' })).toBeVisible();
  await expect(tent.getByTestId('price')).toHaveText('$329.00');
  await expect(footprint.getByRole('button', { name: 'Add to cart' })).toBeEnabled();
});

test('the sold-out pack cannot be added', async ({ page }) => {
  await page.goto('/search?category=packs');

  const card = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Tarn 45 Pack' }),
  });
  await expect(card.getByRole('button', { name: 'Add to cart' })).toBeDisabled();
});

test('the category filter narrows the results to packs', async ({ page }) => {
  await page.goto('/search');

  // Scoped to the filters form: the fields and buttons below are the ones in it.
  const filters = page.getByRole('form', { name: 'Filters' });
  await filters.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Packs' });
  await filters.getByRole('button', { name: 'Apply filters' }).click();

  await expect(page).toHaveURL(/category=packs/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Packs');
  await expect(page.getByTestId('result-summary')).toHaveText('Showing 1 to 6 of 6 products');
});

test('a minimum price above the maximum is refused', async ({ page }) => {
  await page.goto('/search');

  const filters = page.getByRole('form', { name: 'Filters' });
  await filters.getByLabel('Minimum price ($)').fill('200');
  await filters.getByLabel('Maximum price ($)').fill('50');
  await filters.getByRole('button', { name: 'Apply filters' }).click();

  await expect(filters.getByRole('alert')).toHaveText('The minimum price is higher than the maximum.');
  await expect(page).toHaveURL('/search');
});

test('a product can be added to the cart from the results page', async ({ page }) => {
  await page.goto('/search?category=packs');

  const card = page.getByRole('article').filter({
    has: page.getByRole('heading', { name: 'Wren 12 Hip Pack' }),
  });
  await card.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart, 1 item' }).click();

  // $49.00 plus $9.00 shipping.
  await expect(page.getByTestId('cart-total')).toHaveText('$58.00');
});

test.describe('in the phone layout', () => {
  // A phone-sized viewport, where the filters panel is a drawer.
  // Chapter 15 moves these tests into a mobile project.
  test.use({ viewport: { width: 390, height: 844 } });

  test('a pack can be added from the filtered results in the phone layout', async ({ page }) => {
    await page.goto('/search');
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    // getByLabel finds the select even while the drawer is closed, so a missing
    // "Filters" click fails with "element is not visible".
    await page.getByLabel('Category').selectOption({ label: 'Packs' });
    // Applying the filters also closes the drawer and its backdrop.
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Packs');

    const wren = page.getByRole('article').filter({
      has: page.getByRole('heading', { name: 'Wren 12 Hip Pack' }),
    });
    await wren.getByRole('button', { name: 'Add to cart' }).click();

    // Below 768 px the cart link sits behind "Menu".
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.getByRole('link', { name: 'Cart, 1 item' })).toBeVisible();
  });
});
