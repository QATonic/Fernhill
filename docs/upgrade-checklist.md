# Upgrade checklist

One tool per pull request (0021). Playwright by itself, first. The chapters behind each step are in parentheses.

## Before

- [ ] Read the release notes of every version in between, the breaking changes first. Search the suite for each.
- [ ] The nightly run is green, and nothing is in quarantine: a failure afterwards belongs to the upgrade.

## Playwright

- [ ] `e2e/package.json` and its lockfile, every image tag, the `browsers` script, `README.md` and
      `docs/suite-guide.md`, in one commit.
      `node ci/check-image-tags.mjs` names what was missed (22).
- [ ] `npm ci`, then `npx playwright install chromium webkit` on every machine that runs its own browsers (2).
- [ ] Types, lint, and the same number of tests in `npx playwright test --list`.
- [ ] The nightly workflow on the branch: all 5 projects.
- [ ] If pictures differ, read every difference, then redraw them with `baselines.yml` in a commit of its own (16, 22).
- [ ] The phones' widths still select the phone layout (15). The saved sessions still load (9).
- [ ] Break Fernhill 3 ways and see the suite fail each time (25).
- [ ] `npx playwright init-agents` again, and read the healer's instructions (26).
- [ ] A trace from a newer version can need the newer viewer. Open one report before you tell the team (6).

## The others, one at a time

- [ ] `@axe-core/playwright` and `axe-core` together. Read every new finding; none goes on the known list unread (17).
- [ ] The lint tools. TypeScript 6 stays for the lint until typescript-eslint accepts TypeScript 7 (0017).
- [ ] The major versions of the GitHub actions (21).

## After

- [ ] Every new entry on the known-findings list, suppression or skip in the pull request has a reason and an end.
- [ ] A red run is not fixed by going back and staying there: open an issue with a date.
