import { test, expect, type KnownFinding } from '../../fixtures';
import { FernhillApi } from '../../api/fernhill-api';
import { Header } from '../../components/header';
import { inPhoneLayout } from '../../components/layout';
import { OrderSummary } from '../../components/order-summary';
import { line } from '../../data/products';
import { anAddress } from '../../data/payments';
import { Checkout } from '../../pages/checkout.page';
import { SearchResults } from '../../pages/search-results.page';

// The scans' known findings and the aria snapshot's amounts assume the seed's data as a fresh
// copy holds it. The keyboard check does not, and skips with them until it has a file of its own.
test.skip(({ environment }) => !environment.suiteCopy, 'Scans and the aria snapshot need the suite\'s copy of Fernhill, with fresh seed data');

// Raised with Fernhill's developers: the cart link shows "Cart" and its count with no space
// between them, which axe reads as one word, "cart0", not in the name "Cart, 0 items"
// (WCAG 2.5.3, Label in Name, reported since axe-core 4.14). The target is axe's own label
// for the link, compared with axe's report; it never reaches Playwright as a locator.
const cartLinkName: KnownFinding = {
  rule: 'label-content-name-mismatch',
  target: '.cart-link',
  issue: 'Fernhill: no space between "Cart" and the count in the cart link',
};

// A seed product that a search for "tent" lists.
const tent = 'Ridgeline 2 Tent';

test('the home page passes the scan', async ({ page, makeAxeBuilder }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await new Header(page).showNavigation();
  await expect(await makeAxeBuilder().analyze()).toHaveNoViolations([cartLinkName]);
});

test('search results pass the scan', async ({ page, makeAxeBuilder }) => {
  const results = new SearchResults(page);
  await results.open({ q: 'tent' });
  await expect(results.card(tent).root).toBeVisible();
  await new Header(page).showNavigation();
  await expect(await makeAxeBuilder().analyze()).toHaveNoViolations([cartLinkName]);
});

test('the filters drawer passes the scan, open', async ({ page, makeAxeBuilder }) => {
  test.skip(!inPhoneLayout(page), 'The filters are a drawer only in the phone layout, below 768 px');
  const results = new SearchResults(page);
  await results.open({ q: 'tent' });
  await expect(results.card(tent).root).toBeVisible();
  await results.showFilters();
  // The drawer slides in over 250 ms: scan it once it is fully in view. It covers the page,
  // and the navigation stays closed, so no known finding applies.
  await expect(results.filters).toBeInViewport({ ratio: 1 });
  await expect(await makeAxeBuilder().analyze()).toHaveNoViolations();
});

test('a product page passes the scan', async ({ page, makeAxeBuilder }) => {
  // A product in stock: "In stock" and "Only 1 left" have colors of their own, and a scan
  // reads only the one it opens.
  await page.goto('/products/folding-spork');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Folding Spork');
  await new Header(page).showNavigation();
  await expect(await makeAxeBuilder().analyze()).toHaveNoViolations([cartLinkName]);
});

test.describe('with a spork in the cart', () => {
  // cartPage puts a spork in the cart, in this test's own browser context, so each test
  // starts from a cart of $12.00 and $9.00 shipping.
  test.use({ cartProducts: ['folding-spork'] });

  test('the cart passes the scan', async ({ cartPage, makeAxeBuilder }) => {
    // The cart has loaded once the total shows.
    await expect(new OrderSummary(cartPage).total).toHaveText('$21.00');
    await new Header(cartPage).showNavigation();
    await expect(await makeAxeBuilder().analyze()).toHaveNoViolations([cartLinkName]);
  });

  test('the order summary reads as a screen reader meets it', async ({ cartPage }) => {
    await expect(new OrderSummary(cartPage).root).toMatchAriaSnapshot(`
      - region "Order summary":
        - heading "Order summary" [level=2]
        - term: Subtotal
        - definition: $12.00
        - term: Shipping
        - definition: $9.00
        - term: Total
        - definition: $21.00
        - paragraph: Add $138.00 more for free shipping.
        - link "Checkout"
    `);
  });
});

test('the payment step passes the scan, its frame included', async ({ customerPage, makeProduct, makeAxeBuilder }) => {
  const lantern = await makeProduct({ price: 4200, stock: 3 });
  const added = await new FernhillApi(customerPage.request).addToCart(line(lantern));
  expect(added.status(), await added.text()).toBe(201);
  const checkout = new Checkout(customerPage);
  await checkout.open();
  await checkout.enterAddress(anAddress());
  // The frame has loaded once its first field shows.
  await expect(checkout.paymentFrame.nameOnCard).toBeVisible();
  await new Header(customerPage).showNavigation();
  await expect(await makeAxeBuilder().analyze()).toHaveNoViolations([cartLinkName]);
});

test('the first Tab reaches "Skip to main content", and Enter moves focus to the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});
