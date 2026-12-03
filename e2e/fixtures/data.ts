// Data a test owns, made through the test controls and deleted after the test (Chapter 11).
import type { APIRequestContext, TestInfo } from '@playwright/test';
import type { Environment } from '../environments';
import { aCustomer, type CustomerData, type TestCustomer } from '../data/customers';
import { anOrder, type OrderData, type TestOrder } from '../data/orders';
import { aProduct, type ProductData, type TestProduct } from '../data/products';
import { expect } from './matchers';
import { test as run } from './run';

interface DataFixtures {
  makeProduct: (data?: ProductData) => Promise<TestProduct>;
  ownProduct: TestProduct;
  makeCustomer: (data?: CustomerData) => Promise<TestCustomer>;
  makeOrder: (customer: TestCustomer, data: OrderData) => Promise<TestOrder>;
  expireSessions: (customer: TestCustomer) => Promise<void>;
  ownCustomer: TestCustomer;
  newAccount: { name: string; email: string; password: string };
  armFault: (fault: 'search-slow' | 'order-submit-500', options?: { delayMs?: number; times?: number }) => Promise<void>;
}

// A test that makes its own data needs the test controls, to make it and to delete it.
// Where the environment has none, the test stops here, skipped, with the reason in the report.
function needTestControls(environment: Environment, testInfo: TestInfo) {
  testInfo.skip(!environment.testMode, `Makes its own data, which needs the test controls; the ${environment.name} environment has none`);
}

// Deletes each record through the test controls. It tries every one, then fails once,
// naming each record that is still there and what the server answered.
// A 404 means the test deleted the record itself.
async function deleteAll(testControls: APIRequestContext, kind: 'products' | 'customers', records: { id: string; label: string }[]) {
  const failed: string[] = [];
  for (const { id, label } of records) {
    const deleted = await testControls.delete(`/api/test/${kind}/${id}`);
    if (![204, 404].includes(deleted.status())) failed.push(`${label} (${id}): ${deleted.status()} ${await deleted.text()}`);
  }
  expect(failed, `Teardown could not delete these ${kind}`).toEqual([]);
}

export const test = run.extend<DataFixtures>({
  // Makes products for this test through the test controls and deletes each one after
  // the test, passed or failed.
  makeProduct: async ({ testControls, environment }, use, testInfo) => {
    needTestControls(environment, testInfo);
    const made: { id: string; label: string }[] = [];
    await use(async (data) => {
      const response = await testControls.post<TestProduct>('/api/test/products', { data: aProduct(data) });
      // A refused body names the field, so the failure names it too.
      expect(response.status(), await response.text()).toBe(201);
      const product = await response.json();
      made.push({ id: product.id, label: product.name });
      return product;
    });
    await deleteAll(testControls, 'products', made);
  },

  // Ends every session of a customer on the server, as a timeout would. A spec writes no
  // /api/ path (Chapter 24's lint), so the call lives here.
  expireSessions: async ({ testControls, environment }, use, testInfo) => {
    needTestControls(environment, testInfo);
    await use(async (customer) => {
      const expired = await testControls.post('/api/test/sessions/expire', { data: { customerId: customer.id } });
      expect(expired.status(), await expired.text()).toBe(200);
    });
  },

  // A product this test owns: unpublished, $25.00, 10 in stock. Admin specs name its
  // row in the products table, never count the rows.
  ownProduct: async ({ makeProduct }, use) => {
    await use(await makeProduct());
  },

  // Makes customers for this test. Deleting a customer takes their cart, orders and
  // sessions with it.
  makeCustomer: async ({ testControls, environment }, use, testInfo) => {
    needTestControls(environment, testInfo);
    const made: { id: string; label: string }[] = [];
    await use(async (data) => {
      const response = await testControls.post<TestCustomer>('/api/test/customers', { data: aCustomer(data) });
      expect(response.status(), await response.text()).toBe(201);
      const customer = await response.json();
      made.push({ id: customer.id, label: customer.email });
      return customer;
    });
    await deleteAll(testControls, 'customers', made);
  },

  // Places orders for customers this test owns. Nothing to delete: an order goes with
  // its customer, and the test controls cannot delete one alone.
  makeOrder: async ({ testControls, environment }, use, testInfo) => {
    needTestControls(environment, testInfo);
    await use(async (customer, data) => {
      const response = await testControls.post<TestOrder>('/api/test/orders', { data: anOrder(customer.id, data) });
      expect(response.status(), await response.text()).toBe(201);
      return response.json();
    });
  },

  // A customer this test owns, with no cart and no orders.
  ownCustomer: async ({ makeCustomer }, use) => {
    await use(await makeCustomer());
  },

  // Details for an account the test makes through the sign-up form. Only the server
  // knows its id, so after the test the fixture logs in with the details, in a request
  // context of its own, and deletes the account it finds. A 401 means none was made.
  newAccount: async ({ playwright, testControls, environment }, use, testInfo) => {
    needTestControls(environment, testInfo);
    const { name, email, password } = aCustomer();
    await use({ name, email, password });
    const probe = await playwright.request.newContext({
      baseURL: testInfo.project.use.baseURL,
      storageState: { cookies: [], origins: [] },
    });
    try {
      const login = await probe.post('/api/auth/login', { data: { email, password } });
      if (login.status() === 401) return;
      expect(login.status(), `Teardown could not log in as ${email} to delete the account: ${await login.text()}`).toBe(200);
      const me = await (await probe.get('/api/auth/me')).json();
      await deleteAll(testControls, 'customers', [{ id: me.account.id, label: email }]);
    } finally {
      await probe.dispose();
    }
  },

  // Arms one of Fernhill's faults for this test's customer: search-slow delays its
  // searches, order-submit-500 fails its next order. Deleting the customer after the
  // test clears every fault armed for it, used or not.
  armFault: async ({ testControls, ownCustomer }, use) => {
    await use(async (fault, options = {}) => {
      const armed = await testControls.post('/api/test/faults', { data: { fault, customerId: ownCustomer.id, ...options } });
      expect(armed.status(), await armed.text()).toBe(201);
    });
  },
});
