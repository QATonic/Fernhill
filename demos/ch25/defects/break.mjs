// Breaks one thing in this checkout of Fernhill, to see which tests notice (Chapter 25).
// node demos/ch25/defects/break.mjs <name>; undo with: git checkout app
import { readFileSync, writeFileSync } from 'node:fs';

const defects = {
  'sort-ignored': ['server/store.ts', "'price-asc': 'p.price ASC, p.id ASC'", "'price-asc': 'p.id ASC'"],
  'search-ignored': ['server/store.ts', 'if (query.q) {', "if (query.q === 'never') {"],
  'login-error-hidden': ['src/pages/Account.tsx', '{formError && (', "{formError === 'never' && ("],
  'email-error-lost': ['server/routes/auth.ts', 'An account with this email already exists.', 'Something went wrong.'],
  'quantity-not-saved': ['src/pages/CartPage.tsx', 'await setQuantity(line.id, quantity);', 'await Promise.resolve(setQuantity);'],
  'clear-without-asking': ['src/pages/CartPage.tsx', "if (!window.confirm('Remove everything from your cart?')) return;", ''],
  'retry-does-nothing': ['src/pages/Search.tsx', 'setAttempt((a) => a + 1)', 'setAttempt((a) => a)'],
};

const [file, from, to] = defects[process.argv[2]] ?? [];
if (!file) throw new Error(`Name one of: ${Object.keys(defects).join(', ')}`);
const path = new URL(`../../../app/${file}`, import.meta.url);
const source = readFileSync(path, 'utf8');
if (source.split(from).length < 2) throw new Error(`${file} no longer contains the text to break`);
writeFileSync(path, source.replace(from, to));
console.log(`${process.argv[2]}: ${file} changed`);
