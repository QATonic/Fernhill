import { existsSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test, expect } from '../fixtures';

// Runs after every project that depends on setup. Fixtures delete what they make; this
// counts what is left in the suite's own copy of Fernhill, read-only, so a leak shows up
// in the run that made it. It knows three tables of Fernhill's schema.
test('the run left no test data behind', ({ environment }) => {
  test.skip(!environment.suiteCopy, 'Counts what is left in the suite\'s own copy of Fernhill, which this run did not start');
  // The DATABASE_FILE that playwright.config.ts gives the suite's copy of Fernhill.
  const file = path.join(__dirname, '..', '.data', 'fernhill.sqlite');
  expect(existsSync(file), `No database at ${file}. The leak check counts the suite's own copy of Fernhill.`).toBe(true);
  const db = new DatabaseSync(file, { readOnly: true });
  const count = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
  const left = {
    // The seed has no customers and no orders.
    customers: count("SELECT count(*) AS n FROM accounts WHERE role = 'customer'"),
    orders: count('SELECT count(*) AS n FROM orders'),
    // The seed's products are prod_0001 to prod_0024; any other id came from a test.
    testProducts: count("SELECT count(*) AS n FROM products WHERE id NOT GLOB 'prod_00[0-9][0-9]'"),
  };
  db.close();
  expect(left, 'Records left behind. Look first for a test that failed in teardown, then for one that makes data outside the factories.').toEqual({
    customers: 0,
    orders: 0,
    testProducts: 0,
  });
});
