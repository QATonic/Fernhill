import { test, expect } from '../../fixtures';
import { SearchResults } from '../../pages/search-results.page';

// A picture shows the seed's products as a fresh copy holds them.
test.skip(({ environment }) => !environment.suiteCopy, 'Pictures need the suite\'s copy of Fernhill, with fresh seed data');

// Each test pictures one part of a page and compares it with a baseline in the -snapshots
// folder beside this file, one per project. A failure attaches the expected, actual and diff.

test('a long product name wraps inside its card', async ({ page }) => {
  const results = new SearchResults(page);
  await results.open({ q: 'summit' });
  const card = results.card('Summit Expedition Four-Season Mountaineering Tent with Vestibule');
  await expect(card.root).toHaveScreenshot('long-name-card.png');
});

test('the home page\'s carousel and deal, held still', async ({ page }) => {
  // The carousel's timer and the deal's countdown run on the page's clock: paused before
  // the page loads, neither moves however long the page takes. The clock runs from install()
  // and pauseAt() only moves it forward, so it is installed an hour before the time it stops at.
  await page.clock.install({ time: new Date('2026-11-08T09:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-08T10:00:00Z'));
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Seasonal picks' })).toHaveScreenshot('carousel.png');
  await expect(page.getByRole('region', { name: 'Today\'s deal' })).toHaveScreenshot('deal.png');
});
