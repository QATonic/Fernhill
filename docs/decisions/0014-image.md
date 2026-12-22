# 0014: Every CI job runs in Playwright's image, and a check holds its version

- Status: Accepted
- Date: 2026-12-03
- Chapter: 22
- Recorded: 2026-12-04, in Chapter 24

## Context

Browsers, fonts and system packages that differ between machines change what a test sees.

## Decision

Every CI job runs in `mcr.microsoft.com/playwright:v<version>-noble`; `e2e/ci/check-image-tags.mjs` fails the first step when any tag names another version than the lockfile.

## Consequences

An upgrade moves the lockfile and every tag in one commit (Chapter 27).

## Alternatives

Installing browsers in each job: drifts with the host.
