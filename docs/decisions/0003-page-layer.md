# 0003: A page layer that acts and never checks

- Status: Accepted
- Date: 2026-11-01
- Chapter: 10
- Recorded: 2026-12-04, in Chapter 24

## Context

Locators repeated across specs drift apart, and page objects that assert hide what a test claims.

## Decision

`components/` names the parts several files act on; `pages/` holds page objects built from them. The page layer hands tests locators and actions, imports `test` and types from the fixtures file and never `expect`, and never decides who is logged in. A class named `…Page` lives in `pages/`.

## Consequences

The lint checks the imports and the class names (Chapter 24). What a test checks stays in the test.

## Alternatives

No page layer: every spec spells out its locators; page objects with assertions: shorter specs that hide their claims.
