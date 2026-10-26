import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import path from 'node:path';

// Passwords and the test key for the suite's own copy of Fernhill.
// Copy .env.example to .env. Real environment variables win over the file.
const envFile = path.join(__dirname, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

// The suite's copy of Fernhill runs on its own ports, so it never meets
// the copy you start by hand on 3000.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    // A fresh database from the seed, then the app, on every run.
    command: 'npm run seed && npm start',
    cwd: path.join(__dirname, '..', 'app'),
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: false,
    env: {
      PORT: String(PORT),
      PAYMENTS_PORT: String(PORT + 1),
      DATABASE_FILE: path.join(__dirname, '.data', 'fernhill.sqlite'),
      FERNHILL_TEST_MODE: '1',
    },
  },
});
