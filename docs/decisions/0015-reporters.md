# 0015: Reporters chosen by reader; a summary on every run's page

- Status: Accepted
- Date: 2026-12-04
- Chapter: 23
- Recorded: 2026-12-04, in Chapter 24

## Context

The HTML report is complete and few people open it; error messages can quote what a test typed.

## Decision

Locally list, HTML and a summary; on CI blob, list and the summary, `github` in smoke and the shards; the summary prints titles and places only; the nightly run keeps 14 runs of outcomes in the cache.

## Consequences

Reports from runs with real passwords never leave the machine.

## Alternatives

Publishing the HTML report: complete, and it carries the passwords' step titles.
