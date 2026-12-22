# 0001: Specs import test and expect from the fixtures file and nothing else from Playwright

- Status: Accepted
- Date: 2026-10-30
- Chapter: 8
- Recorded: 2026-12-04, in Chapter 24

## Context

Every spec needs the same pages, sessions and data, and a spec that builds them itself repeats setup and forgets teardown.

## Decision

`e2e/fixtures/index.ts` exports `test`, with the suite's fixtures, and `expect`, with its matchers. Specs and setup import both from there and nothing else from `@playwright/test`; a Playwright type a spec needs is exported there too.

## Consequences

One place to change how a test starts. The lint's import rule for `tests/` and `setup/` checks it (Chapter 24).

## Alternatives

Fixtures defined in each spec file: setup repeated in 21 files.
