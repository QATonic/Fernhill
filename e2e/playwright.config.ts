import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { chosenEnvironment } from './environments';
import type { FernhillOptions } from './fixtures';

// The copy of Fernhill this run tests: local, the suite's own, unless FERNHILL_ENV names
// another (environments.ts).
const environment = chosenEnvironment();

// Its passwords and test key. Copy .env.example to the environment's settings file.
// Real environment variables win over the file.
const settingsFile = path.join(__dirname, environment.settingsFile);
if (existsSync(settingsFile)) process.loadEnvFile(settingsFile);

// Stop before anything starts if a setting is missing, and say where it goes.
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set for the ${environment.name} environment. Copy e2e/.env.example to e2e/${environment.settingsFile} and set it.`);
  }
  return value;
}

// The test controls need the key wherever they are on.
if (environment.testMode) required('FERNHILL_TEST_KEY');

// Builds the app, writes a fresh database from the seed, then starts it: the suite's own
// copy, on the base URL's port, with its payment frame on the next one.
function suiteCopyServer() {
  const port = Number(new URL(environment.baseURL).port);
  return {
    command: 'npm run build && npm run seed && npm start',
    cwd: path.join(__dirname, '..', 'app'),
    url: `${environment.baseURL}/api/health`,
    reuseExistingServer: false,
    // Every setting Fernhill reads but 3, so nothing is filled in from app/.env. The 2 staff
    // passwords and the test key are not listed: the server inherits them from this process,
    // where required() has checked them, and a value listed here is written into every blob
    // report, passing runs included (Chapter 21).
    env: {
      PORT: String(port),
      PAYMENTS_PORT: String(port + 1),
      PAYMENTS_ORIGIN: '',
      DATABASE_FILE: path.join(__dirname, '.data', 'fernhill.sqlite'),
      SESSION_TTL_MINUTES: '30',
      FERNHILL_TEST_MODE: '1',
    },
  };
}

export default defineConfig<FernhillOptions>({
  testDir: './tests',
  // Every report names the copy of Fernhill it tested (Chapter 23).
  metadata: { environment: `${environment.name} at ${environment.baseURL}` },
  // Every test may run beside any other, in any worker: each owns the data it changes, and the
  // few that share a view take a lock. No workers setting: 50% of the cores, or --workers.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // On CI a failed test runs once more, alone, after the first attempts of the tests beside it.
  // A pass there is a lead, not a verdict: read the first attempt (docs/flake-policy.md). A test
  // that needed its retry still fails the run.
  retries: process.env.CI ? 1 : 0,
  retryStrategy: 'isolated',
  failOnFlakyTests: !!process.env.CI,
  // On CI each machine writes a blob report, which the report job merges into one HTML report,
  // the list goes to the job's log and a summary to the run's page (Chapter 23); the nightly run
  // names a history file in FERNHILL_HISTORY. Here, the list, an HTML report and its summary, after
  // html, which empties playwright-report/ when it writes.
  reporter: process.env.CI
    ? [['blob'], ['list'], ['./reporters/run-summary.ts', { historyFile: process.env.FERNHILL_HISTORY }]]
    : [['list'], ['html', { open: 'never' }], ['./reporters/run-summary.ts', { outputFile: 'playwright-report/summary.md' }]],
  // Playwright Test names a picture after the platform it runs on, not the browser's (Chapter 22).
  // Every baseline is drawn in Playwright's Linux image, so every machine compares against -linux.
  expect: {
    toHaveScreenshot: {
      pathTemplate: '{snapshotDir}/{testFileDir}/{testFileName}-snapshots/{arg}{-projectName}-linux{ext}',
    },
  },
  use: {
    baseURL: environment.baseURL,
    // Every test is recorded; the trace is kept when the test fails, and for its retry.
    trace: 'retain-on-failure-and-retries',
    // A picture of the page at the moment of failure, beside the trace in the report.
    screenshot: 'only-on-failure',
    // On CI a video of each failed attempt and of its retry, for those who watch rather than
    // open a trace. Off here, where the trace viewer is a command away.
    video: process.env.CI ? 'retain-on-failure-and-retries' : 'off',
    // An action that cannot happen fails here, with its call log, instead of
    // waiting out the 30 s test timeout.
    actionTimeout: 10_000,
    // A browser borrowed from Playwright's image (npm run browsers), so pictures are drawn as on
    // CI. The browser's own localhost is its container: '<loopback>' sends localhost back here,
    // to Fernhill on 3100 and 3101. Unset, Playwright Test launches a browser on this machine.
    connectOptions: process.env.FERNHILL_BROWSERS
      ? { wsEndpoint: process.env.FERNHILL_BROWSERS, exposeNetwork: '<loopback>' }
      : undefined,
    // The staff accounts the setup project logs in with. Set them here, at the top level:
    // a value set on one project or in a group does not change the saved sessions.
    adminAccount: { email: environment.staff.admin, password: required('ADMIN_PASSWORD') },
    supportAccount: { email: environment.staff.support, password: required('SUPPORT_PASSWORD') },
  },
  projects: [
    // Run-level projects: each runs once per run, whichever projects are chosen, in desktop
    // Chromium. First the target check: the copy of Fernhill at the base URL answers as the
    // environment the run names. Nothing that depends on it runs when it fails.
    { name: 'target', testDir: './setup', testMatch: /target\.setup\.ts/ },
    // Then the logins: the staff sessions saved to .auth/, before any test.
    {
      name: 'setup',
      testDir: './setup',
      testMatch: /auth\.setup\.ts/,
      dependencies: ['target'],
      teardown: 'teardown',
    },
    // After every project that depends on setup: the staff sessions end, and on the suite's
    // copy of Fernhill the leak check counts what the run left.
    { name: 'teardown', testDir: './setup', testMatch: /.*\.teardown\.ts/ },
    // Every test, on desktop Chromium. The API tests run here alone: they open no page.
    // Pictures (tests/visual) run in Chromium only, here and in mobile-chrome: a baseline
    // belongs to one engine, and the two layouts are where Fernhill's pictures differ.
    // Accessibility scans (tests/a11y) run in the same two: axe reads the page's markup and
    // styles, which the layout changes and the engine rarely does.
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'] },
    // WebKit, the engine Safari is built on, at a desktop size. Not Safari itself.
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
      testIgnore: ['**/tests/api/**', '**/tests/visual/**', '**/tests/a11y/**'],
      dependencies: ['setup'],
    },
    // Customers on phones, in Fernhill's phone layout. Staff work at desks, so the admin
    // tests stay on the desktop projects.
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 7'] },
      testIgnore: ['**/tests/api/**', '**/tests/admin/**'],
      dependencies: ['setup'],
    },
    {
      name: 'mobile-safari',
      use: { ...devices['iPhone 15'] },
      testIgnore: ['**/tests/api/**', '**/tests/admin/**', '**/tests/visual/**', '**/tests/a11y/**'],
      dependencies: ['setup'],
    },
    // Runs only when chosen: npx playwright test --project=firefox.
    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
      testIgnore: ['**/tests/api/**', '**/tests/visual/**', '**/tests/a11y/**'],
      dependencies: ['setup'],
      default: false,
    },
    // Where Playwright's test agents start (Chapter 26, AGENTS.md): one test that opens the store
    // with the suite's fixtures. Runs only when chosen.
    { name: 'seed', testDir: './seed', use: { ...devices['Desktop Chrome'] }, dependencies: ['setup'], default: false },
  ],
  // Only the suite's own copy is built and started here. Any other copy is already running,
  // and the target check asks whether it answers.
  webServer: environment.suiteCopy ? suiteCopyServer() : undefined,
});
