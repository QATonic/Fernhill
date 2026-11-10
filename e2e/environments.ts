// The copies of Fernhill the suite can test. A run tests one, named by FERNHILL_ENV
// (local when it is not set). Each entry says where the copy answers and what it allows;
// its passwords, and the test key, come from its settings file or from real environment
// variables, never from this file.
export interface Environment {
  name: string;
  // Where the storefront, admin and API answer.
  baseURL: string;
  // The file in e2e/ that holds this environment's passwords. Git-ignored.
  settingsFile: string;
  // Playwright Test builds this copy, writes fresh seed data and starts it for every run,
  // then stops it. Pictures, scans and the leak check need it.
  suiteCopy: boolean;
  // The test controls under /api/test are on, and the settings hold the key. Every test
  // that makes its own data needs them.
  testMode: boolean;
  // The seeded staff accounts. Their passwords are ADMIN_PASSWORD and SUPPORT_PASSWORD.
  staff: { admin: string; support: string };
}

const environments: Record<string, Environment> = {
  // The suite's copy of Fernhill, on its own ports, 3100 and 3101, so it never meets the
  // copy you start by hand on 3000.
  local: {
    name: 'local',
    baseURL: 'http://localhost:3100',
    settingsFile: '.env',
    suiteCopy: true,
    testMode: true,
    staff: { admin: 'admin@fernhill.test', support: 'support@fernhill.test' },
  },
  // A shared copy that keeps its data and has no test controls. In this book it is a
  // copy you start by hand on 3200; a real one has its own address.
  staging: {
    name: 'staging',
    baseURL: 'http://localhost:3200',
    settingsFile: '.env.staging',
    suiteCopy: false,
    testMode: false,
    staff: { admin: 'admin@fernhill.test', support: 'support@fernhill.test' },
  },
};

// The environment this run tests. An unknown name stops the run before anything starts.
export function chosenEnvironment(): Environment {
  const name = process.env.FERNHILL_ENV ?? 'local';
  const environment = environments[name];
  if (!environment) {
    throw new Error(`FERNHILL_ENV is "${name}". Choose one of: ${Object.keys(environments).join(', ')}.`);
  }
  return environment;
}
