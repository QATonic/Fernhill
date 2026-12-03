// The run's own fixtures: the staff accounts and the products a cart starts with, which the config
// sets; the quarantine check on every test; the copy of Fernhill under test and its test controls.
import { test as base, type APIRequestContext } from '@playwright/test';
import { chosenEnvironment, type Environment } from '../environments';
import { expect } from './matchers';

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

interface RunWorkerFixtures {
  environment: Environment;
  testControls: APIRequestContext;
}

export const test = base.extend<FernhillOptions & { quarantine: void }, RunWorkerFixtures>({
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
});
