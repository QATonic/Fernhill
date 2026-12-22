# 0020: An agent may change how a test finds things, never what it expects

- Status: Accepted
- Date: 2026-12-23
- Chapter: 26

## Context

Playwright's test agents write tests that run, and its healer edits a failing test until it passes. A test that runs may check nothing, and a changed expectation can hide a broken product. Lint, types and a green run show neither.

## Decision

A generated test is merged once it has failed for a defect that breaks its claim, as a migrated one is (0019). An agent may repair how a test finds or reaches something. A new expected value, a skipped test, a redrawn picture and a known accessibility finding are proposals, which a person accepts after naming the change in the product behind them. The rules for agents are in `e2e/AGENTS.md` and come before a generated definition.

## Consequences

The lint rejects `test.fixme()` as well as `test.skip()` without a condition (amends 0016's rules). On a pull request, `ci/list-changed-checks.mjs` lists every check the change touches on the run's summary page, whoever wrote it; it does not fail the run, since honest changes to expectations happen. It reads lines, so a value deep in a many-line expectation can escape it. Agents work against the suite's own copy of Fernhill, with made-up values.

## Alternatives

A required check with a label to clear it: people learn to add the label; no agents: the rules would still be needed for people; amended agent definitions in the repository: merged by hand at each update of Playwright.
