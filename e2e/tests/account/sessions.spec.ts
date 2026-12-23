import { test, expect } from '../../fixtures';
import { Header } from '../../components/header';
import { LoginForm } from '../../components/login-form';

test('a guest who opens their orders logs in and comes back to them', { tag: '@smoke' }, async ({ page, ownCustomer }) => {
  await page.goto('/account/orders');
  await expect(page).toHaveURL('/login?returnTo=%2Faccount%2Forders');

  await new LoginForm(page).logIn(ownCustomer);
  await expect(page).toHaveURL('/account/orders');
  await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible();
});

// Migrated from the Selenium suite's TC-06.
test('a wrong password is refused, and the guest stays logged out', async ({ page, ownCustomer }) => {
  await page.goto('/login');
  await new LoginForm(page).logIn({ email: ownCustomer.email, password: 'not-the-password' });

  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.');
  await expect(page).toHaveURL('/login');
});

// Assembled from the log of Playwright's test generator, then corrected (demos/ch26).
test("a guest's cart comes along when they log in", async ({ page, ownCustomer }) => {
  await page.goto('/products/folding-spork');
  await page.getByRole('button', { name: 'Add to cart' }).click();
  const header = new Header(page);
  await header.showNavigation();
  await expect(header.cartLink(1)).toBeVisible();

  await page.goto('/login');
  await new LoginForm(page).logIn(ownCustomer);
  await expect(page).toHaveURL('/account/orders');

  await page.goto('/cart');
  await expect(page.getByLabel('Quantity of Folding Spork')).toHaveValue('1');
});

// Found by a quarterly look for claims with no test (Chapter 27).
test('a customer who logs out has to log in to see their orders', async ({ customerPage }) => {
  await customerPage.goto('/');
  await new Header(customerPage).showNavigation();
  await customerPage.getByRole('button', { name: 'Log out' }).click();
  await expect(customerPage.getByRole('status').getByText('You are logged out.')).toBeVisible();

  await customerPage.goto('/account/orders');
  await expect(customerPage).toHaveURL('/login?returnTo=%2Faccount%2Forders');
});

test('a customer whose session ends logs in again and comes back', async ({ customerPage, ownCustomer, expireSessions }) => {
  await customerPage.goto('/');
  await new Header(customerPage).showNavigation();
  await expect(customerPage.getByRole('link', { name: 'Orders' })).toBeVisible();

  // The server ends every session of this customer, as a timeout would.
  await expireSessions(ownCustomer);

  // The page still shows the customer as logged in, until its next request.
  await customerPage.getByRole('link', { name: 'Orders' }).click();
  await expect(customerPage).toHaveURL('/login?reason=expired&returnTo=%2Faccount%2Forders');
  await expect(customerPage.getByRole('status').getByText('Your session expired.')).toBeVisible();

  await new LoginForm(customerPage).logIn(ownCustomer);
  await expect(customerPage.getByRole('heading', { name: 'Your orders' })).toBeVisible();
});

test.describe('an idle customer', () => {
  // Fernhill ends a session 30 minutes after its last answer (SESSION_TTL_MINUTES in playwright.config.ts) and
  // warns 2 minutes before (IDLE_WARNING_MS in the app); the warning names the end in the browser's time zone.
  test.use({ timezoneId: 'UTC' });

  test('is warned two minutes before the session ends, and can stay', async ({ customerPage }) => {
    // The page's clock, from before the page starts its timers. Fernhill's own clock runs on.
    await customerPage.clock.install({ time: new Date('2026-11-07T10:00:00Z') });
    // Every answer moves the end of the session, so the clock jumps only once they are in.
    const answered = ['**/api/auth/session', '**/api/cart', '**/api/orders'].map((url) => customerPage.waitForResponse(url));
    await customerPage.goto('/account/orders');
    await Promise.all(answered);
    const warning = customerPage.getByRole('alertdialog', { name: 'Are you still there?' });

    await customerPage.clock.fastForward('27:50');
    await expect(warning).toBeHidden();
    await customerPage.clock.fastForward('00:20');
    await expect(warning).toContainText('you will be logged out at 10:30 AM unless you continue.');

    // Staying asks Fernhill, which renews the real session; the page counts the new 30 minutes on its own clock.
    await warning.getByRole('button', { name: 'Stay logged in' }).click();
    await expect(warning).toBeHidden();
    await customerPage.clock.fastForward('27:50');
    await expect(warning).toBeHidden();
  });
});
