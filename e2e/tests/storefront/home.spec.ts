import { test, expect } from '../../fixtures';
import { Header } from '../../components/header';

test('home page shows the store tagline', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gear for the long way round');
});

test('the main navigation opens a category', async ({ page }) => {
  await page.goto('/');

  // Hold the carousel on its "Shop packs" slide, so two links contain "Packs".
  await page.getByRole('button', { name: 'Pause carousel' }).click();
  await page.getByRole('button', { name: 'Next slide' }).click();

  // Scoped to the header: the customer is choosing from the main navigation.
  const header = new Header(page);
  await header.showNavigation();
  await header.mainNav.getByRole('link', { name: 'Packs' }).click();

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Packs');
});

test('Help opens in a new tab and leaves the page open', async ({ page }) => {
  await page.goto('/');

  // The link has target="_blank": the help page is a second page in the same context.
  const opening = page.waitForEvent('popup');
  await page.getByRole('link', { name: 'Help' }).click();
  const help = await opening;

  await expect(help.getByRole('heading', { level: 1 })).toHaveText('Help');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gear for the long way round');
});
