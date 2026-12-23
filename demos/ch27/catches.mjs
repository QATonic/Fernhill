// Which tests catch which defects (Chapter 27). Runs the suite in desktop Chromium once as it is and
// once for each defect of demos/ch25/defects/break.mjs, then prints a line for each test.
// From the repository's root: node demos/ch27/catches.mjs [spec files]
// app/ must have no uncommitted changes. With no spec named it runs the whole project once per defect and once without.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const breaker = path.join(root, 'demos/ch25/defects/break.mjs');
const report = path.join(tmpdir(), `catches-${process.pid}.json`);
const names = spawnSync(process.execPath, [breaker], { encoding: 'utf8' }).stderr.match(/^Error: Name one of: (.*)$/m)[1].split(', ');

// With a listener, Ctrl+C no longer ends this process at once, in the middle of a defect.
process.on('SIGINT', () => {});
const stopped = () => !existsSync(report);

function run() {
  rmSync(report, { force: true });
  const child = spawnSync('npx', ['playwright', 'test', '--project=chromium', '--workers=2', '--reporter=json', ...process.argv.slice(2)], {
    cwd: path.join(root, 'e2e'), stdio: 'ignore', shell: process.platform === 'win32',
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: report },
  });
  // Ctrl+C reaches the test run too: stop here, so that finally undoes the defect.
  if (stopped() || child.signal || child.status === 130) throw new Error('Stopped. The defect was undone.');
  const results = new Map();
  const walk = (suite, file) => {
    for (const spec of suite.specs ?? [])
      for (const test of spec.tests)
        if (test.projectName === 'chromium')
          results.set(`${file} › ${spec.title}`, { failed: test.status === 'unexpected', ms: test.results.reduce((sum, r) => sum + r.duration, 0) });
    for (const child of suite.suites ?? []) walk(child, file);
  };
  for (const suite of JSON.parse(readFileSync(report, 'utf8')).suites) walk(suite, suite.file);
  rmSync(report);
  return results;
}

const before = run();
const already = [...before].filter(([, r]) => r.failed).map(([name]) => name);
if (already.length) console.log(`Fail with nothing broken, left out: ${already.length}\n  ${already.join('\n  ')}\n`);
const caught = new Map([...before.keys()].filter((name) => !already.includes(name)).map((name) => [name, []]));
for (const defect of names) {
  execFileSync(process.execPath, [breaker, defect], { cwd: root });
  try {
    for (const [name, r] of run()) if (r.failed) caught.get(name)?.push(defect);
  } finally {
    execFileSync('git', ['checkout', '--quiet', 'app'], { cwd: root });
  }
  const failed = [...caught.values()].filter((d) => d.includes(defect)).length;
  console.log(`${defect}: ${failed} ${failed === 1 ? 'test fails' : 'tests fail'}`);
}
console.log(`\n${[...caught.values()].filter((d) => d.length).length} of ${caught.size} tests caught at least one of ${names.length} defects\n`);
for (const [name, defects] of [...caught].sort((a, b) => b[1].length - a[1].length))
  console.log(`${String(defects.length).padStart(2)}  ${name}${defects.length ? `  [${defects.join(', ')}]` : ''}`);
