# Fernhill flake policy

What the suite does when a test fails some of the time. Chapter 20.

## What a flaky test is

A test that passes and fails with no change to the code. Playwright Test calls a test
"flaky" when it failed and then passed on a retry. Either it has a bug of its own that will
one day hide a real failure, or Fernhill has one that customers meet at about the same rate.
A retry does not say which.

## The settings (`e2e/playwright.config.ts`)

- `retries: process.env.CI ? 1 : 0`. On a laptop a failure stays a failure. On CI one retry
  sorts "fails every time" from "fails sometimes"; a second adds time, not evidence.
- `retryStrategy: 'isolated'`. Retries wait until every first attempt has finished, then run
  one by one in one worker. A pass there is a lead (the failure needed something else
  running), not a verdict.
- `failOnFlakyTests: !!process.env.CI`. A test that needed its retry fails the run.
- `trace: 'retain-on-failure-and-retries'`. The failed attempt's trace and its retry's are
  both kept, to compare.

## When a run fails with a flaky test

1. Read the first attempt, not the retry: its error, its error context and its trace.
2. Name the source from Chapter 6's table: timing, locator, state, environment or product
   defect, with the evidence that shows it.
3. Measure the rate where it failed, with CI's worker count:
   `npx playwright test <file> -g "<title>" --repeat-each=20 --workers=<n>`. Measure at 1
   worker too: a test that fails only beside others is state or timing.

## Three ways out

- **Fix it now**, when the source is clear and the fix is small.
- **Quarantine it**, when the fix needs more than a day. Tag the test `@quarantine` and give
  it two annotations: `issue`, naming the issue that holds its owner and its evidence, and
  `quarantined until`, a date (`YYYY-MM-DD`) at most 14 days ahead. The `quarantine` fixture
  skips it in every run, with the reason in the report, and fails it once the date has
  passed or if either annotation is missing. Run the quarantine on its own:

  | Shell | Set it, then run `npx playwright test --grep "@quarantine"` |
  | --- | --- |
  | macOS or Linux | Put it in front of the command: `FERNHILL_QUARANTINE=1 npx playwright test --grep "@quarantine"` |
  | Windows PowerShell | `$env:FERNHILL_QUARANTINE = "1"`, and afterwards `Remove-Item Env:FERNHILL_QUARANTINE` |
  | Windows Command Prompt | `set FERNHILL_QUARANTINE=1`, and afterwards `set FERNHILL_QUARANTINE=` |

  A quarantined test is not a passing test. A date may be moved once, in the issue, with the
  reason.
- **File the bug**, when the source is a product defect. Never quarantine it: customers meet
  it too. The test keeps failing until Fernhill is fixed, or, if the team ships with the
  defect, it is marked `test.fail()` with the bug as its `issue` annotation (Chapter 7).

## Leaving quarantine

Fix the test, then prove the fix with a count: 0 failures in at least 3 ÷ the measured rate
runs, at the worker count where it failed (the rule of three: 0 failures in n runs puts the
rate below about 3 in n). A test that failed 1 run in 10 needs 30 clean runs. Then remove the
tag and both annotations, and close the issue.

## Never

- Raise `retries` to make a run pass.
- Retry inside a test, or with a request's `maxRetries`, to step past a failure no one has
  explained.
- Leave the quarantine with tests in it at a release. At every chapter tag it is empty.
