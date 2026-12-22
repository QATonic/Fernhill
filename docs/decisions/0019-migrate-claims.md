# 0019: A migrated test replaces an old one when it fails for the same defect

- Status: Accepted
- Date: 2026-12-23
- Chapter: 25

## Context

A legacy test ported line for line brings its sleeps, its order and its empty checks with it, and two green suites show only that both can pass.

## Decision

The unit of migration is the claim, not the file. Each legacy test is listed with its claim and gets one of 4 fates: covered, new, fix the claim first, or drop. A new Playwright test replaces an old one once both have been run against a defect that breaks the claim and the new one failed. The defect breaks what the product does, not only the message it shows. The old test is deleted in the pull request that proves it.

## Consequences

Three of the chapter's 10 legacy tests stayed green while their claim was broken. A small script breaks the product on purpose (`demos/ch25/defects/break.mjs`). A migrated test follows every other rule of the suite; a comment names the test it replaces. No new test is written in the old tool.

## Alternatives

File by file: easier to count, keeps the habits; both suites green for some weeks: proves nothing about what they catch; a freeze and a rewrite: no value until the end.
