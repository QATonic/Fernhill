# Maintenance runbook

What keeps the suite worth running. Owners are roles; write the names beside them. A row with no name is a row
nobody does. The time is a limit: when a job takes longer, that is the finding.

| When | What | Owner | Limit |
| --- | --- | --- | --- |
| Every red run | Read the first failure before anyone presses "Re-run failed jobs" (`docs/flake-policy.md`) | Whoever's change it is; the suite's owner for nightly | Same day |
| Weekly | The nightly runs' summary pages: new failures, flaky tests, minutes against last week. No run on a night: start it by hand | Suite owner | 15 minutes |
| Weekly | The quarantine: every test in it has an issue, an owner and a date ahead | Suite owner | 5 minutes |
| Monthly | One upgrade (`docs/upgrade-checklist.md`), Playwright first | Rotates | Half a day |
| Monthly | The slowest 10 tests: does each still earn its time? | Suite owner | 1 hour |
| Quarterly | The risk map: what is new in Fernhill, and which claim has no test? | Product owner and suite owner | 1 hour |
| Quarterly | `demos/ch27/catches.mjs`: which claims hang on one test, which tests overlap | Suite owner | 1 hour |
| Quarterly | The decision records, one by one: does the reason still hold? If not, a new record | The team | 1 hour |
| Quarterly | Known accessibility findings, lint suppressions and `eslint-disable` comments: the list is shorter than last time | Suite owner | 30 minutes |
| When a feature goes | Its tests, page objects, fixtures and pictures go in the same pull request | Whoever removes it | With the change |
| When a person leaves | Every row above that carries the name gets another | Their manager | Before the last day |

## Deleting a test

1. Name its claim in one sentence.
2. Name the test that still checks that claim, at any layer, or say that the claim no longer matters and who agreed.
3. Find a defect that breaks the claim. The other test fails for it.
4. Delete the test, and what only it used, in a pull request that says 1 to 3.

A test that has never failed is not a reason. Nor is a slow one: make it faster or move it to a lower layer first.

## Claims with no test

Looked at on 23 December 2026. Look again by 31 March 2027.

| The claim | Why it has no test yet | Owner |
| --- | --- | --- |
| Page 2 of the search results shows the next products | A break costs sales slowly, and shows in the numbers | Product owner |
| An order status that staff change is saved | Staff see it at the next reload | Suite owner |

Not a test, and still open: the rule that protects `main` (0013, 0016) has to be switched on in the repository's
settings. Owner: the repository's owner.
