import { existsSync } from 'node:fs';
import { test, expect, sessionFile } from '../fixtures';

// Runs after every project that depends on setup. A saved staff session is a key to the
// server until it expires, 30 minutes after its last use, and a copy that keeps its data
// keeps the session too. Logging out ends it with the run, whatever copy the run tested.
for (const role of ['admin', 'support'] as const) {
  test(`the saved ${role} session ends with the run`, async ({ playwright }, testInfo) => {
    test.skip(!existsSync(sessionFile(role)), `No saved ${role} session: the setup project did not save one`);
    const saved = await playwright.request.newContext({
      baseURL: testInfo.project.use.baseURL,
      storageState: sessionFile(role),
    });
    try {
      const before = await saved.get('/api/auth/me');
      expect(before.status(), `The saved ${role} session no longer logs in, so this run cannot end it`).toBe(200);
      const logout = await saved.post('/api/auth/logout');
      expect(logout.status(), await logout.text()).toBe(204);
      const me = await saved.get('/api/auth/me');
      expect(me.status(), `The saved ${role} session still logs in after a logout`).toBe(401);
    } finally {
      await saved.dispose();
    }
  });
}
