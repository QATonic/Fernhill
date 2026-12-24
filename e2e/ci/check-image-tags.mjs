// Fails when a Playwright image or server in the repository names another version than the one
// e2e/package-lock.json installs (Chapter 22). The image's browsers belong to one version, so every
// image reads :v<version>-noble, with a digest after it if you pin one; :latest, a bare digest or
// another tag fails, and so does a server that npx downloads without the exact version.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const lock = JSON.parse(readFileSync(path.join(root, 'e2e/package-lock.json'), 'utf8'));
const installed = lock.packages['node_modules/@playwright/test'].version;
const image = new RegExp(`^:v${installed.replaceAll('.', '\\.')}-noble(@sha256:[0-9a-f]{64})?$`);
// Every Dockerfile, Containerfile and compose file in the repository, outside node_modules and .git.
function imageFiles(dir) {
  return readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const file = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) return ['node_modules', '.git'].includes(entry.name) ? [] : imageFiles(file);
    return /^(Dockerfile|Containerfile)|^(docker-)?compose\.ya?ml$/.test(entry.name) ? [file] : [];
  });
}
const files = [
  ...readdirSync(path.join(root, '.github/workflows')).map((f) => `.github/workflows/${f}`),
  'e2e/package.json',
  'README.md',
  'docs/suite-guide.md',
  ...imageFiles('.'),
];
const wrong = [];
for (const file of files) {
  const text = readFileSync(path.join(root, file), 'utf8');
  for (const [, reference] of text.matchAll(/mcr\.microsoft\.com\/playwright([:@][^\s"'`]+)?/g)) {
    if (!image.test(reference ?? '')) wrong.push(`${file}: mcr.microsoft.com/playwright${reference ?? ''}`);
  }
  for (const [, version] of text.matchAll(/(?<!\/)playwright@([^\s"'`]+)/g)) {
    if (version !== installed) wrong.push(`${file}: playwright@${version}`);
  }
  for (const [unpinned] of text.matchAll(/npx (?:-y |--yes )playwright(?!@)/g)) wrong.push(`${file}: ${unpinned}`);
}
if (wrong.length) {
  console.error(`@playwright/test is ${installed}, but these name another image or version:\n  ${wrong.join('\n  ')}`);
  process.exit(1);
}
console.log(`Every Playwright image and server names ${installed}.`);
