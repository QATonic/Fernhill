import { test, expect } from '../../fixtures';
import { Header } from '../../components/header';
import { OrderSummary } from '../../components/order-summary';
import { SearchResults } from '../../pages/search-results.page';
import { inPhoneLayout } from '../../components/layout';

// Fernhill's answer to a request it cannot serve, as its error handler sends it.
const serverError = { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' } };

test('search from the header lists matching products', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/');

  await new Header(page).searchFor('spork');

  await expect(page).toHaveURL(/\/search\?q=spork/);
  await expect(new SearchResults(page).card('Folding Spork').root).toBeVisible();
});

test('the tent and its footprint are told apart', async ({ page }) => {
  const results = new SearchResults(page);
  await results.open({ q: 'ridgeline' });

  // "Ridgeline 2 Tent" is also the start of "Ridgeline 2 Tent Footprint"; a card
  // matches its product's name exactly.
  const tent = results.card('Ridgeline 2 Tent');
  const footprint = results.card('Ridgeline 2 Tent Footprint');

  await expect(tent.chooseOptions).toBeVisible();
  await expect(tent.price).toHaveText('$329.00');
  await expect(footprint.addToCart).toBeEnabled();
});

test('the sold-out pack cannot be added', async ({ page }) => {
  const results = new SearchResults(page);
  await results.open({ category: 'packs' });

  await expect(results.card('Tarn 45 Pack').addToCart).toBeDisabled();
});

test('a product can be added to the cart from the results page', async ({ page }) => {
  const results = new SearchResults(page);
  await results.open({ category: 'packs' });

  await results.card('Wren 12 Hip Pack').addToCart.click();
  const header = new Header(page);
  await header.showNavigation();
  await header.cartLink(1).click();

  // $49.00 plus $9.00 shipping.
  await expect(new OrderSummary(page).total).toHaveText('$58.00');
});

test('a search that fails can be tried again', async ({ page }) => {
  // The first search answers 500, as Fernhill does when it fails; "Try again" reaches the server.
  await page.route('**/api/products?*', (route) => route.fulfill({ status: 500, json: serverError }), { times: 1 });
  const results = new SearchResults(page);
  await results.open({ q: 'spork' });

  const failed = page.getByRole('alert');
  await expect(failed).toContainText('Products could not be loaded.');
  await failed.getByRole('button', { name: 'Try again' }).click();

  await expect(results.card('Folding Spork').root).toBeVisible();
  await expect(failed).toBeHidden();
});

// It counts a listing, so it takes the catalog lock: a pack another test publishes
// would change the count (tests/admin/products.spec.ts).
test('the category filter narrows the results to packs', { lock: 'catalog' }, async ({ page }) => {
  const results = new SearchResults(page);
  await results.open();

  await results.filterByCategory('Packs');

  await expect(page).toHaveURL(/category=packs/);
  await expect(results.heading).toHaveText('Packs');
  await expect(results.summary).toHaveText('Showing 1 to 6 of 6 products');
});

test('a minimum price above the maximum is refused', async ({ page }) => {
  const results = new SearchResults(page);
  await results.open();

  await results.filterByPrice('200', '50');

  await expect(results.filters.getByRole('alert')).toHaveText('The minimum price is higher than the maximum.');
  await expect(page).toHaveURL('/search');
});

test('a pack can be added from the filtered results in the phone layout', async ({ page }) => {
  test.skip(!inPhoneLayout(page), 'The filters are a drawer only in the phone layout, below 768 px');
  const results = new SearchResults(page);
  await results.open();
  // Applying the filters must also close the drawer: its backdrop would take the click on the card.
  await results.filterByCategory('Packs');
  await expect(results.heading).toHaveText('Packs');

  await results.card('Wren 12 Hip Pack').addToCart.click();

  const header = new Header(page);
  await header.showNavigation();
  await expect(header.cartLink(1)).toBeVisible();
});

// Migrated from the Selenium suite's TC-03. Two seeded products share the word, and the featured
// order shows the tent first, so only sorting puts the footprint first.
test('results can be sorted by price, lowest first', async ({ page }) => {
  const results = new SearchResults(page);
  await results.open({ q: 'ridgeline' });
  const names = page.getByTestId('product-card').getByRole('heading');
  await expect(names).toHaveText(['Ridgeline 2 Tent', 'Ridgeline 2 Tent Footprint']);

  await results.sort.selectOption('Price: low to high');

  await expect(names).toHaveText(['Ridgeline 2 Tent Footprint', 'Ridgeline 2 Tent']);
});
