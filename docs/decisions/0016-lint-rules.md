# 0016: The decisions a tool can check are lint rules, errors only, each naming its chapter

- Status: Accepted
- Date: 2026-12-04
- Chapter: 24

## Context

Rules kept in README paragraphs and `grep` checks miss cases and are not run; rules a tool enforces without a reason get disabled.

## Decision

`e2e/eslint.config.mjs` encodes the decisions above that a tool can check, every rule of the suite's own an error with a message that names its chapter; `npm run lint` fails on any warning too (`--max-warnings=0`), so a recommended rule left at a warning cannot pile up. The script names the config (`--config`), because ESLint would otherwise obey a second config placed nearer to a file. The rules about waits, `force` and raw locators cover the page layer and the fixtures as well as the specs. An exception is an `eslint-disable-next-line <rule> -- <reason>` comment; one without a reason, or one that disables nothing, fails. What a tool cannot judge is in `docs/review.md`.

## Consequences

`npm run lint` in smoke, before any test. Changing a rule starts with a new record. `.github/CODEOWNERS` names who approves a change to the rules, the records, the review standard or the gate, so the change that breaks a rule cannot remove it unseen; the ruleset on `main` makes that approval required.

## Alternatives

Warnings: decay into noise; review only: inconsistent and slow.
