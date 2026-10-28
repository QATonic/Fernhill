import { test, expect } from '@playwright/test';

// A phone-sized viewport, where the filters panel is a drawer.
// Chapter 15 moves this spec into a mobile project.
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
