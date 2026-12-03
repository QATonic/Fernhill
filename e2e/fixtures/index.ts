import path from 'node:path';
import {
  test as base,
  expect as baseExpect,
  type APIRequest,
  type APIRequestContext,
  type BrowserContext,
  type FrameLocator,
  type Locator,
  type Page,
  type TestInfo,
  type WebSocketRoute,
} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type { OrderSummary } from '../components/order-summary';
import { FernhillApi } from '../api/fernhill-api';
import { chosenEnvironment, type Environment } from '../environments';
import { aCustomer, type CustomerData, type TestCustomer } from '../data/customers';
import { anOrder, type OrderData, type TestOrder } from '../data/orders';
import { aCard, type CardData } from '../data/payments';
import { aProduct, line, type ProductData, type TestProduct } from '../data/products';

// What a scan returns.
type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;

// An amount as the page shows it, such as "$1,234.50", in cents.
function cents(text: string | null): number {
  return Math.round(Number((text ?? '').replace(/[^0-9.]/g, '')) * 100);
}

// Playwright's expect, with the suite's own matchers.
export const expect = baseExpect.extend({
  // An order summary whose subtotal and shipping add up to its total. Fernhill draws the
  // three amounts together, but they are read one at a time and a save can land between
  // two reads, so they are read again until they give the answer expected. The amounts
  // before a change add up too: check first what only the change makes true.
  async toAddUp(summary: OrderSummary, options: { timeout?: number } = {}) {
    const amount = async (field: Locator) => cents(await field.textContent());
    let read: { subtotal: number; shipping: number; total: number } | undefined;
    try {
      await baseExpect(async () => {
        read = {
          subtotal: await amount(summary.subtotal),
          shipping: await amount(summary.shipping),
          total: await amount(summary.total),
        };
        // Under .not, wait for the amounts to disagree instead.
        baseExpect(read.subtotal + read.shipping === read.total).toBe(!this.isNot);
      }).toPass({ timeout: options.timeout ?? this.timeout });
    } catch {
      // Reported below, with the amounts read last.
    }
    if (!read) {
      // Nothing to check fails with and without .not.
      return { name: 'toAddUp', pass: this.isNot, message: () => `Found no amounts to read in ${summary.root}` };
    }
    const { subtotal, shipping, total } = read;
    return {
      name: 'toAddUp',
      pass: subtotal + shipping === total,
      message: () =>
        `Expected subtotal ${subtotal} and shipping ${shipping} ${this.isNot ? 'not ' : ''}to add up to total ${total}, in cents`,
    };
  },

  // A scan with no violations but the known ones. A known finding names the rule and, when it
  // is one element, axe's selector for that element. A known finding that is no longer found
  // fails too, so that the list stays true once the developers fix it. It attaches what axe found,
  // so it is async: await it, as a web-first assertion is awaited.
  async toHaveNoViolations(results: AxeResults, known: KnownFinding[] = []) {
    const covers = (k: KnownFinding, f: { rule: string; target: string }) =>
      k.rule === f.rule && (k.target === undefined || k.target === f.target);
    // One entry per element: the rule, where it is, what it is and why axe failed it.
    const found = results.violations.flatMap((v) =>
      v.nodes.map((n) => {
        const target = n.target.join(' ');
        const why = (n.failureSummary ?? '').replace(/\n\s*/g, ' ');
        return { rule: v.id, target, line: `${v.id} (${v.impact}) at ${target}: ${v.help}\n    ${n.html}\n    ${why}` };
      }),
    );
    const unexpected = found.filter((f) => !known.some((k) => covers(k, f))).map((f) => f.line);
    const gone = known
      .filter((k) => !found.some((f) => covers(k, f)))
      .map((k) => `known finding no longer found, remove it: ${k.rule}${k.target ? ` at ${k.target}` : ''} (${k.issue})`);
    const problems = [...unexpected, ...gone];
    // Every finding axe made, kept beside the test in the report (Chapter 23).
    await test.info().attach('axe violations', {
      body: JSON.stringify(results.violations, null, 2),
      contentType: 'application/json',
    });
    return {
      name: 'toHaveNoViolations',
      pass: problems.length === 0,
      message: () => (this.isNot ? 'Expected violations beyond the known ones, and found none' : problems.join('\n')),
    };
  },
});

// A violation reviewed and raised with Fernhill's developers: the rule, axe's selector for the
// element when the finding is one element, and the issue raised.
export interface KnownFinding {
  rule: string;
  target?: string;
  issue: string;
}

// A seeded staff account. Its password comes from the environment.
export interface StaffAccount {
  email: string;
  password: string;
}

// Values the config, or a group with test.use(), can set. The setup project makes the
// saved sessions from the staff accounts, so set them in the config's top-level use.
export interface FernhillOptions {
  adminAccount: StaffAccount;
  supportAccount: StaffAccount;
  cartProducts: string[];
}

interface FernhillFixtures {
  adminPage: Page;
  supportPage: Page;
  customerPage: Page;
  cartPage: Page;
  secondRole: (role: 'admin' | 'support') => Promise<Page>;
  requestAs: (who: 'guest' | 'admin' | 'support' | TestCustomer) => Promise<APIRequestContext>;
  makeProduct: (data?: ProductData) => Promise<TestProduct>;
  ownProduct: TestProduct;
  makeCustomer: (data?: CustomerData) => Promise<TestCustomer>;
  makeOrder: (customer: TestCustomer, data: OrderData) => Promise<TestOrder>;
  ownCustomer: TestCustomer;
  newAccount: { name: string; email: string; password: string };
  armFault: (fault: 'search-slow' | 'order-submit-500', options?: { delayMs?: number; times?: number }) => Promise<void>;
  stubPaymentFrame: (card?: CardData) => Promise<void>;
  makeAxeBuilder: () => AxeBuilder;
  quarantine: void;
}

interface FernhillWorkerFixtures {
  environment: Environment;
  testControls: APIRequestContext;
}

// A test that makes its own data needs the test controls, to make it and to delete it.
// Where the environment has none, the test stops here, skipped, with the reason in the report.
function needTestControls(environment: Environment, testInfo: TestInfo) {
  testInfo.skip(!environment.testMode, `Makes its own data, which needs the test controls; the ${environment.name} environment has none`);
}

// Where setup/auth.setup.ts saves each staff session, once per run.
export function sessionFile(role: 'admin' | 'support'): string {
  return path.join(__dirname, '..', '.auth', `${role}.json`);
}

// Loads a saved session into the test's own context and checks that it still logs
// the page in. If it does not, the test stops here and says why, instead of
// failing later on a page it never reached.
export async function startSavedSession(page: Page, role: 'admin' | 'support') {
  await page.context().setStorageState(sessionFile(role));
  await expectSessionLogsIn(page.request, role);
  // A logout, a login or a sign-up here would end the session every staff test shares.
  // The route is on the context, so it also covers a tab the page opens. The request
  // never leaves the browser: the test stops at the click and says why.
  await page.context().route('**/api/auth/{logout,login,signup}', async (route) => {
    await route.abort();
    test.abort(`This test tried to log out of, or log in again over, the saved ${role} session, which other tests share. A test that does either needs a session of its own.`);
  });
}

// Fails with a message that names the likely causes when a saved staff session no longer
// logs in. Used by every fixture that hands a test a staff session, in a page or not.
async function expectSessionLogsIn(request: APIRequestContext, role: 'admin' | 'support') {
  const me = await request.get('/api/auth/me');
  expect(
    me.status(),
    `The saved ${role} session does not log in. Did a test log out? Is the file from an earlier run, or did the session go unused for 30 minutes?`,
  ).toBe(200);
}

// After a staff test: asks the server, with nothing but the saved cookie, whether the
// session still logs in. A logout, or a login sent with that cookie, ends the session
// for every test that holds it, so the test that did it fails here, by name.
async function checkSavedSession(request: APIRequest, role: 'admin' | 'support') {
  const saved = await request.newContext({ storageState: sessionFile(role) });
  const me = await saved.get('/api/auth/me');
  await saved.dispose();
  expect(
    me.status(),
    `The saved ${role} session ended during this test. A test that logs out, or logs in again, needs a session of its own; a reset or another run's teardown ends it too.`,
  ).toBe(200);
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

export const test = base.extend<FernhillOptions & FernhillFixtures, FernhillWorkerFixtures>({
  // playwright.config.ts sets both accounts, with passwords from the environment.
  adminAccount: [{ email: '', password: '' }, { option: true }],
  supportAccount: [{ email: '', password: '' }, { option: true }],
  cartProducts: [[], { option: true }],

  // Runs for every test. A test tagged @quarantine names its issue and the date its
  // quarantine ends, at most 14 days ahead (docs/flake-policy.md). Past that date it fails in
  // every run; until then it is skipped, with the reason in the report, unless
  // FERNHILL_QUARANTINE is set. A YYYY-MM-DD date is read as midnight UTC, so the quarantine
  // ends as that day starts, in UTC, on every machine.
  quarantine: [
    async ({}, use, testInfo) => {
      if (testInfo.tags.includes('@quarantine')) {
        const issue = testInfo.annotations.find((a) => a.type === 'issue')?.description;
        const until = testInfo.annotations.find((a) => a.type === 'quarantined until')?.description ?? '';
        expect(issue, 'A quarantined test names its issue').toBeTruthy();
        expect(until, 'A quarantined test names the date its quarantine ends, as YYYY-MM-DD').toMatch(/^\d{4}-\d{2}-\d{2}$/);
        const ends = Date.parse(until);
        expect(ends > Date.now(), `The quarantine ended on ${until}: fix the test or delete it`).toBe(true);
        expect(ends - Date.now() <= 14 * 86_400_000, `A quarantine lasts at most 14 days, not until ${until}`).toBe(true);
        testInfo.skip(!process.env.FERNHILL_QUARANTINE, `Quarantined until ${until}: ${issue}`);
      }
      await use();
    },
    { auto: true },
  ],

  // The copy of Fernhill this run tests, as the config chose it. The base URL, the server
  // and the saved sessions belong to the whole run. Not an option, so the config cannot set
  // it for the run or a project, and a describe group cannot either; a spec file could, with
  // test.use() at its top, and the suite never does.
  environment: [
    async ({}, use) => {
      await use(chosenEnvironment());
    },
    { scope: 'worker' },
  ],

  // One request context per worker for the test controls. It holds no state
  // a test could change: just the base URL and the test key header.
  testControls: [
    async ({ playwright, environment }, use, workerInfo) => {
      const controls = await playwright.request.newContext({
        baseURL: workerInfo.project.use.baseURL,
        // No cookies. A request context made during a test takes that test's context
        // options, a saved session among them, unless it says otherwise.
        storageState: { cookies: [], origins: [] },
        // Where the test controls are on, required() in the config has already stopped a
        // run without the key. Elsewhere every test that uses it also asks for a factory, which
        // skips the test first; a test that needs only the test controls must ask for one too.
        extraHTTPHeaders: environment.testMode ? { 'x-fernhill-test-key': process.env.FERNHILL_TEST_KEY! } : {},
      });
      await use(controls);
      await controls.dispose();
    },
    { scope: 'worker' },
  ],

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

  // Replaces the payment frame on the test's page with a stub that hands the page a new
  // real token for the card each time the frame loads, in the message the frame sends.
  // The tokens come from the payments server, so the order the page places is real.
  // Chapter 14 tests the frame itself.
  stubPaymentFrame: async ({ page }, use) => {
    await use(async (card = aCard()) => {
      await page.route('**/frame?*', async (route) => {
        const tokenized = await new FernhillApi(page.request).tokenize(card);
        if (tokenized.status() !== 201) {
          await route.abort();
          test.abort(`The payments server refused the card: ${await tokenized.text()}`);
        }
        const message = { type: 'fernhill:payment-token', ...(await tokenized.json()) };
        await route.fulfill({
          contentType: 'text/html',
          body: `<script>parent.postMessage(${JSON.stringify(message)}, new URLSearchParams(location.search).get('parentOrigin'));</script>`,
        });
      });
    });
  },

  // A scan of the test's own page, limited to WCAG 2.2 A and AA. Scan the page in the state
  // under test: axe checks only what is in the page when it runs. The name is the one
  // Playwright's accessibility guide uses; unlike makeProduct, it makes nothing to delete.
  // options() replaces every earlier choice, these tags included, and each disableRules()
  // replaces the last: a test that calls either undoes what the fixture chose.
  makeAxeBuilder: async ({ page }, use) => {
    await use(() => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']));
  },

  // The test's own page, starting from the admin session the setup project saved.
  adminPage: async ({ page, playwright }, use) => {
    await startSavedSession(page, 'admin');
    await use(page);
    await checkSavedSession(playwright.request, 'admin');
  },

  // The same for the read-only support account.
  supportPage: async ({ page, playwright }, use) => {
    await startSavedSession(page, 'support');
    await use(page);
    await checkSavedSession(playwright.request, 'support');
  },

  // The test's own page, logged in as the test's own customer through the API.
  // page.request shares the page's cookies, so the page is logged in too.
  customerPage: async ({ page, ownCustomer }, use) => {
    const response = await page.request.post('/api/auth/login', {
      data: { email: ownCustomer.email, password: ownCustomer.password },
    });
    expect(response.status()).toBe(200);
    await use(page);
  },

  // A staff role's page in a browser context of its own, beside the test's own page.
  // Its contexts close after the test, and each saved session it used is checked.
  secondRole: async ({ browser, playwright }, use) => {
    const opened: { role: 'admin' | 'support'; context: BrowserContext }[] = [];
    await use(async (role) => {
      const context = await browser.newContext();
      opened.push({ role, context });
      const page = await context.newPage();
      await startSavedSession(page, role);
      return page;
    });
    for (const { role, context } of opened) {
      await context.close();
      await checkSavedSession(playwright.request, role);
    }
  },

  // A request context that speaks for one role, beside the test's own page: a guest, a
  // staff role from the session the setup project saved, or a customer this test owns,
  // logged in through the API. Each is disposed of after the test, and each saved session
  // it used is checked, as secondRole does.
  requestAs: async ({ playwright }, use, testInfo) => {
    const opened: { role?: 'admin' | 'support'; context: APIRequestContext }[] = [];
    await use(async (who) => {
      const role = who === 'admin' || who === 'support' ? who : undefined;
      const context = await playwright.request.newContext({
        baseURL: testInfo.project.use.baseURL,
        storageState: role ? sessionFile(role) : { cookies: [], origins: [] },
      });
      opened.push({ role, context });
      if (who === 'admin' || who === 'support') {
        await expectSessionLogsIn(context, who);
      } else if (who !== 'guest') {
        const login = await context.post('/api/auth/login', { data: { email: who.email, password: who.password } });
        expect(login.status(), await login.text()).toBe(200);
      }
      return context;
    });
    for (const { role, context } of opened) {
      await context.dispose();
      if (role) await checkSavedSession(playwright.request, role);
    }
  },

  // The test's own page, on the cart, holding one of each product in cartProducts.
  // page.request shares the page's cookies, so the cart it fills is the page's own.
  cartPage: async ({ page, cartProducts }, use) => {
    for (const slug of cartProducts) {
      const found = await page.request.get<TestProduct>(`/api/products/${slug}`);
      expect(found.status(), `No product ${slug} in cartProducts: ${await found.text()}`).toBe(200);
      const product = await found.json();
      const added = await page.request.post('/api/cart/items', { data: line(product) });
      expect(added.status(), await added.text()).toBe(201);
    }
    await page.goto('/cart');
    await use(page);
  },
});

export type { APIRequestContext, FrameLocator, Locator, Page, TestCustomer, TestOrder, TestProduct, WebSocketRoute };
