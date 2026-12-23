// Breaks one thing in this checkout of Fernhill, to see which tests notice (Chapter 25).
// node demos/ch25/defects/break.mjs <name>; undo with: git checkout app
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const defects = {
  'sort-ignored': ['server/store.ts', "'price-asc': 'p.price ASC, p.id ASC'", "'price-asc': 'p.id ASC'"],
  'search-ignored': ['server/store.ts', 'if (query.q) {', "if (query.q === 'never') {"],
  'any-password': ['server/routes/auth.ts', '!verifyPassword(password, row.password_hash)', "password === ''"],
  'email-reusable': ['server/routes/auth.ts', 'if (existing) {', "db.prepare('UPDATE accounts SET email = id WHERE email = ?').run(input.email); if (!db) {"],
  'add-does-nothing': ['src/pages/ProductDetail.tsx', 'onClick={onAdd}', 'onClick={() => void onAdd}'],
  'quantity-not-saved': ['src/pages/CartPage.tsx', 'await setQuantity(line.id, quantity);', 'await Promise.resolve(setQuantity);'],
  'clear-without-asking': ['src/pages/CartPage.tsx', "if (!window.confirm('Remove everything from your cart?')) return;", ''],
  'retry-does-nothing': ['src/pages/Search.tsx', 'setAttempt((a) => a + 1)', 'setAttempt((a) => a)'],
  // Chapter 26's two.
  'cart-lost-at-login': ['server/routes/auth.ts', 'if (guestSessionId) mergeCarts', "if (guestSessionId === 'never') mergeCarts"],
  'shipping-forgotten': ['server/store.ts', '? 0 : FLAT_SHIPPING', '? 0 : FLAT_SHIPPING * 0'],
  // Chapter 27's two.
  'logout-does-nothing': ['src/state.tsx', "await api.post('/api/auth/logout');", 'await Promise.resolve();'],
  'summary-stays-busy': ['src/pages/CartPage.tsx', 'aria-busy={busy}', 'aria-busy={true}'],
};

const [file, from, to] = defects[process.argv[2]] ?? [];
if (!file) throw new Error(`Name one of: ${Object.keys(defects).join(', ')}`);
// The undo throws away every change in app/, so there must be none to lose.
const app = new URL('../../../app/', import.meta.url);
if (execFileSync('git', ['status', '--porcelain', '.'], { cwd: app, encoding: 'utf8' })) {
  throw new Error('app/ has uncommitted changes: commit them first, or undo the last defect with git checkout app');
}
const path = new URL(file, app);
const source = readFileSync(path, 'utf8');
if (source.split(from).length < 2) throw new Error(`${file} no longer contains the text to break`);
writeFileSync(path, source.replace(from, to));
console.log(`${process.argv[2]}: ${file} changed`);
