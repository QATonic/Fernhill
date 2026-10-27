import { test, expect } from '@playwright/test';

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
