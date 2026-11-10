import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { FernhillOptions } from './fixtures';

// Passwords and the test key for the suite's own copy of Fernhill.
// Copy .env.example to .env. Real environment variables win over the file.
const envFile = path.join(__dirname, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

// Stop before anything starts if a setting is missing, and say where it goes.
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set. Copy e2e/.env.example to e2e/.env and set it.`);
  }
  return value;
}

// The suite's copy of Fernhill runs on its own ports, so it never meets
// the copy you start by hand on 3000.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig<FernhillOptions>({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    // Every test is recorded; the trace is kept only when the test fails.
    trace: 'retain-on-failure',
    // A picture of the page at the moment of failure, beside the trace in the report.
    screenshot: 'only-on-failure',
    // An action that cannot happen fails here, with its call log, instead of
    // waiting out the 30 s test timeout.
    actionTimeout: 10_000,
    // The staff accounts the setup project logs in with. Set them here, at the top level:
    // a value set on one project or in a group does not change the saved sessions.
    adminAccount: { email: 'admin@fernhill.test', password: required('ADMIN_PASSWORD') },
    supportAccount: { email: 'support@fernhill.test', password: required('SUPPORT_PASSWORD') },
  },
  projects: [
    // Logs in once per run and saves the staff sessions to .auth/, before any test. It runs
    // in desktop Chromium whichever projects are chosen.
    { name: 'setup', testDir: './setup', testMatch: /.*\.setup\.ts/, teardown: 'teardown' },
    // Runs after every project that depends on setup, and checks that no data was left.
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
  ],
  webServer: {
    // Build the app, write a fresh database from the seed, then start it.
    command: 'npm run build && npm run seed && npm start',
    cwd: path.join(__dirname, '..', 'app'),
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    // Every setting Fernhill reads, so nothing is filled in from app/.env.
    env: {
      PORT: String(PORT),
      PAYMENTS_PORT: String(PORT + 1),
      PAYMENTS_ORIGIN: '',
      DATABASE_FILE: path.join(__dirname, '.data', 'fernhill.sqlite'),
      SESSION_TTL_MINUTES: '30',
      ADMIN_PASSWORD: required('ADMIN_PASSWORD'),
      SUPPORT_PASSWORD: required('SUPPORT_PASSWORD'),
      FERNHILL_TEST_MODE: '1',
      FERNHILL_TEST_KEY: required('FERNHILL_TEST_KEY'),
    },
  },
});
