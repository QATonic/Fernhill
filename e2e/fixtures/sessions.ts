// Pages and request contexts that speak for a role: staff from the sessions the setup project
// saved (Chapter 9), a customer the test owns, a second role beside the first.
import path from 'node:path';
import { test as base, type APIRequest, type APIRequestContext, type BrowserContext, type Page } from '@playwright/test';
import type { TestCustomer } from '../data/customers';
import { expect } from './matchers';
import { test as data } from './data';

interface SessionFixtures {
  adminPage: Page;
  supportPage: Page;
  customerPage: Page;
  secondRole: (role: 'admin' | 'support') => Promise<Page>;
  requestAs: (who: 'guest' | 'admin' | 'support' | TestCustomer) => Promise<APIRequestContext>;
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
    base.abort(`This test tried to log out of, or log in again over, the saved ${role} session, which other tests share. A test that does either needs a session of its own.`);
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

export const test = data.extend<SessionFixtures>({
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
});
