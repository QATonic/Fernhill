import { existsSync } from 'node:fs';
import path from 'node:path';

/** Walks up from this file until it finds the app's package.json. */
function findAppRoot(): string {
  let dir = import.meta.dirname;
  for (let i = 0; i < 5; i++) {
    if (existsSync(path.join(dir, 'package.json'))) return dir;
    dir = path.dirname(dir);
  }
  return process.cwd();
}

export const appRoot = findAppRoot();

// A local .env file is optional. Real environment variables win over it.
const envFile = path.join(appRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(
      `Missing required environment variable ${name}. Copy .env.example to .env and set it.`,
    );
    process.exit(1);
  }
  return value;
}

function integer(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    console.error(`Environment variable ${name} must be a positive integer, got "${raw}".`);
    process.exit(1);
  }
  return value;
}

const testMode = process.env.FERNHILL_TEST_MODE === '1';

export const config = {
  port: integer('PORT', 3000),
  paymentsPort: integer('PAYMENTS_PORT', 3001),
  /** Optional. When unset, the payments origin is the request's host name on the payments port. */
  paymentsOrigin: process.env.PAYMENTS_ORIGIN || null,
  databaseFile: path.resolve(appRoot, process.env.DATABASE_FILE || './data/fernhill.sqlite'),
  sessionTtlMinutes: integer('SESSION_TTL_MINUTES', 30),
  adminPassword: required('ADMIN_PASSWORD'),
  supportPassword: required('SUPPORT_PASSWORD'),
  testMode,
  testKey: testMode ? required('FERNHILL_TEST_KEY') : null,
};

export const uploadsDir = path.join(path.dirname(config.databaseFile), 'uploads');
