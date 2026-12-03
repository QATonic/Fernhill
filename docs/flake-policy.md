# Fernhill flake policy

What the suite does when a test fails some of the time. Chapter 20; the decision is `docs/decisions/0012-flake-policy.md`.

## What a flaky test is

A test that passes and fails with no change to the code. Playwright Test calls a test
"flaky" when it failed and then passed on a retry. It has one of 3 causes: a bug in the test,
which will one day hide a real failure; a bug in Fernhill, which customers meet too; or a
machine or network that failed it. A retry does not say which.

## The settings (`e2e/playwright.config.ts`)

- `retries: process.env.CI ? 1 : 0`. On a laptop a failure stays a failure. On CI one retry
  sorts "fails every time" from "fails sometimes"; a second adds time, not evidence.
- `retryStrategy: 'isolated'`. A retry waits until the first attempts of the tests beside it
  have finished, then runs alone, one at a time. A pass there is a lead (the failure needed
  something else running, or something only the first attempt had), not a verdict. The cost:
  a run with many failures ends slowly.
- `failOnFlakyTests: !!process.env.CI`. A test that needed its retry fails the run.
- `trace: 'retain-on-failure-and-retries'`. The failed attempt's trace and its retry's are
  both kept, to compare.

## When a run fails with a flaky test

1. Read the first attempt, not the retry: its error, its error context and its trace.
2. Name the source from Chapter 6's table: timing, locator, state, environment or product
   defect, with the evidence that shows it.
3. Measure the rate where it failed, with CI's worker count and no retries:
   `npx playwright test <file> -g "<title>" --project=<project> --repeat-each=20 --workers=<n> --retries=0`.
   Measure at 1 worker too: a test that fails only beside others is state or timing.

When no source can be named, keep the first attempt's files in an issue and measure. Quarantine
the test only if it fails again; never retry past it.

## Three ways out

- **Fix it now**, when the source is clear and the fix is small.
- **Quarantine it**, when the fix needs more than a day. Tag the test `@quarantine` and give
  it two annotations: `issue`, naming the issue that holds its owner and its evidence, and
  `quarantined until`, a date (`YYYY-MM-DD`) at most 14 days ahead. The quarantine ends as that
  date starts, in UTC. The `quarantine` fixture skips the test in every run but the quarantine
  run, with the reason in the report. It fails the test if either annotation is missing, if the date is not
  `YYYY-MM-DD` or is more than 14 days ahead, and once the date has passed. Run the quarantine
  on its own:

  | Shell | Set it, then run `npx playwright test --grep "@quarantine" --pass-with-no-tests` |
  | --- | --- |
  | macOS or Linux | Put it in front of the command: `FERNHILL_QUARANTINE=1 npx playwright test --grep "@quarantine" --pass-with-no-tests` |
  | Windows PowerShell | `$env:FERNHILL_QUARANTINE = "1"`, and afterwards `Remove-Item Env:FERNHILL_QUARANTINE` |
  | Windows Command Prompt | `set FERNHILL_QUARANTINE=1`, and afterwards `set FERNHILL_QUARANTINE=` |

  There is no npm script for it: a variable set in front of a command does not work in Command
  Prompt. A quarantined test is not a passing test. A date may be moved once, in the issue,
  with the reason.
- **File the bug**, when the source is a product defect. Never quarantine it: customers meet
  it too. A defect that fails some attempts leaves the test as it is, failing CI at the
  defect's rate. Only a defect that fails every attempt may be marked
  `test.fail(true, reason)`, with the bug as its `issue` annotation (Chapter 7), if the team
  ships with it.

## Leaving quarantine

Fix the test, then prove the fix with a count against the old rate: 0 failures in at least
3 ÷ the measured rate runs, at the worker count where it failed. That is the rule of three:
had the fix changed nothing, so many clean runs in a row would happen less than 1 time in 20.
A test that failed 1 run in 10 needs 30 clean runs; to rule out 1 in 100, run 300. Then remove
the tag and both annotations, and close the issue.

## Never

- Raise `retries` to make a run pass.
- Retry by hand, or with an API call's `maxRetries`, to step past a failure no one has
  explained. On CI, "Re-run failed jobs" on a red run that no one has read is a retry by hand.
- Leave the quarantine with tests in it at a release. At every chapter tag it is empty: in
  `e2e/`, `npx playwright test --list --grep "@quarantine" --pass-with-no-tests` prints
  `Total: 0 tests in 0 files`.
