// Lists what a change does to the suite's checks, for a person to read (Chapter 26): an expected value
// changed or removed, a step added to an existing test or taken from it, a value typed or opened that
// changed, a test skipped, a picture redrawn. A locator that changes alone is not listed. It never
// fails the run.
// node ci/list-changed-checks.mjs [base]; the base is origin/main unless named.
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const CHECK = /\bexpect\b|\.to(Have|Be|Equal|Match|Contain|Pass|AddUp)|\btest\(/;
const SKIP = /\b(test|describe)\.(skip|fixme|fail|only)\b|\bquarantine\b|eslint-disable/;
const input = (line) => line.match(/\.(?:fill|press|pressSequentially|selectOption|goto)\((.*)\)/)?.[1];
const isCode = (line) => /\S/.test(line) && !/^\s*(\/\/|import\b)/.test(line);

// A value deep in a check of many lines: walk back to where its statement starts.
function insideCheck(lines, index) {
  for (let i = index - 1; i >= 0 && lines[i].trim() && !/(;|=> \{)$/.test(lines[i].trimEnd()); i--)
    if (CHECK.test(lines[i])) return true;
  return false;
}

/** diff: git diff --unified=0; before(file): the file's text at the base. */
export function changedChecks(diff, before) {
  const found = [];
  for (const part of diff.split(/^diff --git /m).slice(1)) {
    const file = part.split('\n', 1)[0].split(' b/').at(-1);
    if (/^Binary files/m.test(part) && file.includes('-snapshots/')) found.push([file, 'a picture']);
    if (!file.endsWith('.ts') || /^new file/m.test(part)) continue;
    // The old name, for a file that was renamed. A rename alone has none, and changes no line.
    const from = part.match(/^--- a\/(.*)$/m)?.[1];
    if (!from) continue;
    const old = before(from).split('\n');
    for (const hunk of part.split(/^@@ -/m).slice(1)) {
      const start = parseInt(hunk, 10) - 1;
      const body = hunk.split('\n').slice(1);
      const removed = body.filter((l) => l.startsWith('-')).map((l) => l.slice(1));
      const added = body.filter((l) => l.startsWith('+')).map((l) => l.slice(1));
      removed.forEach((line, i) => {
        if (CHECK.test(line) || insideCheck(old, start + i)) found.push([file, `- ${line.trim()}`]);
        else if (added[i] && input(line) !== input(added[i])) found.push([file, `- ${line.trim()}`]);
      });
      for (const line of added) if (SKIP.test(line)) found.push([file, `+ ${line.trim()}`]);
      const more = added.filter(isCode).length - removed.filter(isCode).length;
      if (more && file.includes('/tests/') && !added.concat(removed).some((l) => /\btest\(/.test(l)))
        found.push([file, `${Math.abs(more)} lines ${more > 0 ? 'added to' : 'taken from'} a test, from line ${start + 1}`]);
    }
  }
  return found;
}

if (import.meta.main) {
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1e8 });
  const base = process.argv[2] ?? 'origin/main';
  const found = changedChecks(git('diff', '--unified=0', base, '--', '.'), (file) => git('show', `${base}:${file}`));
  const report = found.length
    ? `### Checks and steps this change touches: ${found.length}\n\n${found.map(([f, l]) => `- ${f}: \`${l}\``).join('\n')}\n`
    : '### Checks and steps this change touches: none\n';
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
}
