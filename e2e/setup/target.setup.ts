import { test as setup, expect } from '../fixtures';

// Checks, once per run, that the copy of Fernhill at the base URL is up and is the
// environment the run names. A failure here stops every project that depends on setup.
setup('the target answers as the environment it is named for', async ({ request, environment }) => {
  const health = await request.get('/api/health').catch(() => undefined);
  expect(health?.status(), `No Fernhill answers at ${environment.baseURL}. Is the ${environment.name} copy running?`).toBe(200);
  // GET /api/config tells every visitor whether the test controls are on.
  const { testMode } = await (await request.get('/api/config')).json();
  expect(
    testMode,
    environment.testMode
      ? `The ${environment.name} copy has no test controls. Start it with FERNHILL_TEST_MODE=1, or change environments.ts.`
      : `The ${environment.name} copy has its test controls on, which can delete any customer. Tell whoever runs it.`,
  ).toBe(environment.testMode);
});
