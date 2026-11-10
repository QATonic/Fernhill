import { test, expect } from '../../fixtures';
import { LoginForm } from '../../components/login-form';

test('a guest who opens their orders logs in and comes back to them', { tag: '@smoke' }, async ({ page, ownCustomer }) => {
  await page.goto('/account/orders');
  await expect(page).toHaveURL('/login?returnTo=%2Faccount%2Forders');

  await new LoginForm(page).logIn(ownCustomer);
  await expect(page).toHaveURL('/account/orders');
  await expect(page.getByRole('heading', { name: 'Your orders' })).toBeVisible();
});

test('a customer whose session ends logs in again and comes back', async ({ customerPage, ownCustomer, testControls }) => {
  await customerPage.goto('/');
  await expect(customerPage.getByRole('link', { name: 'Orders' })).toBeVisible();

  // The server ends every session of this customer, as a timeout would.
  const expired = await testControls.post('/api/test/sessions/expire', { data: { customerId: ownCustomer.id } });
  expect(expired.status()).toBe(200);

  // The page still shows the customer as logged in, until its next request.
  await customerPage.getByRole('link', { name: 'Orders' }).click();
  await expect(customerPage).toHaveURL('/login?reason=expired&returnTo=%2Faccount%2Forders');
  await expect(customerPage.getByRole('status').getByText('Your session expired.')).toBeVisible();

  await new LoginForm(customerPage).logIn(ownCustomer);
  await expect(customerPage.getByRole('heading', { name: 'Your orders' })).toBeVisible();
});
