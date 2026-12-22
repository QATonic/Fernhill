# 0002: Staff log in once a run; customers are made per test

- Status: Accepted
- Date: 2026-10-31
- Chapter: 9
- Recorded: 2026-12-04, in Chapter 24

## Context

A login through the page in every test costs every test that login, and a shared staff account changed by one test changes it for all.

## Decision

A setup project logs in as admin and support once a run and saves their sessions to `.auth/`; staff fixtures start from them and check after the test that the session still logs in. A customer is made for each test that needs one, through the test controls.

## Consequences

A test that logs out of a shared session fails by name. `.auth/` is never committed. One `…Page` fixture per test (review standard).

## Alternatives

A login per test: slower, and no shared state to protect; one account per worker: fewer logins, harder to read.
