// Lists the checks a change touches, for a person to read (Chapter 26): an expected value changed or
// removed, a test skipped or renamed, a picture redrawn. It never fails the run.
// node ci/list-changed-checks.mjs [base]; the base is origin/main unless named.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const base = process.argv[2] ?? 'origin/main';
const diff = execFileSync('git', ['diff', '--unified=0', base, '--', '.'], { encoding: 'utf8', maxBuffer: 1e8 });
const removedCheck = /^-.*(\bexpect\b|\.to(Have|Be|Equal|Match|Contain|Pass|AddUp)|\btest\()/;
const addedSkip = /^\+.*(\b(test|describe)\.(skip|fixme|fail)\b|\bquarantine\b|eslint-disable)/;

const found = [];
let file = '';
for (const line of diff.split('\n')) {
  if (line.startsWith('diff --git ')) file = line.split(' b/').at(-1);
  else if (line.startsWith('Binary files') && file.includes('-snapshots/')) found.push([file, 'a picture']);
  else if (file.endsWith('.ts') && !/^(---|\+\+\+)/.test(line) && (removedCheck.test(line) || addedSkip.test(line)))
    found.push([file, line]);
}
const report = found.length
  ? `### Checks this change touches: ${found.length}\n\n${found.map(([f, l]) => `- ${f}: \`${l.trim()}\``).join('\n')}\n`
  : '### Checks this change touches: none\n';
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
