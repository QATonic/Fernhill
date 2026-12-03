// Fails when a Playwright image tag in the repository names another version than the one
// e2e/package-lock.json installs (Chapter 22). The image's browsers belong to one version.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const lock = JSON.parse(readFileSync(path.join(root, 'e2e/package-lock.json'), 'utf8'));
const installed = lock.packages['node_modules/@playwright/test'].version;
const files = [
  ...readdirSync(path.join(root, '.github/workflows')).map((f) => `.github/workflows/${f}`),
  'e2e/package.json',
];
const wrong = [];
for (const file of files) {
  const text = readFileSync(path.join(root, file), 'utf8');
  for (const [, version] of text.matchAll(/mcr\.microsoft\.com\/playwright:v([\d.]+)/g)) {
    if (version !== installed) wrong.push(`${file}: v${version}`);
  }
  for (const [, version] of text.matchAll(/playwright@([\d.]+)/g)) {
    if (version !== installed) wrong.push(`${file}: playwright@${version}`);
  }
}
if (wrong.length) {
  console.error(`@playwright/test is ${installed}, but these name another version:\n  ${wrong.join('\n  ')}`);
  process.exit(1);
}
console.log(`Every Playwright image and server names ${installed}.`);
