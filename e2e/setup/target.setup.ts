import { rmSync } from 'node:fs';
import { test as setup, expect, sessionFile } from '../fixtures';

// Checks, once per run, that the copy of Fernhill at the base URL is up and is the
// environment the run names. When it fails, the logins and every test project wait unrun.
setup('the target answers as the environment it is named for', async ({ request, environment }) => {
  // A session file from an earlier run belongs to a session this run did not make: remove
  // it, so the teardown ends only sessions this run saved.
  for (const role of ['admin', 'support'] as const) rmSync(sessionFile(role), { force: true });
  // Names the copy in the report, passing runs included.
  setup.info().annotations.push({ type: 'environment', description: `${environment.name} at ${environment.baseURL}` });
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
