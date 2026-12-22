# 0006: A mock stands in for the server only when the claim is about the page

- Status: Accepted
- Date: 2026-11-07
- Chapter: 13
- Recorded: 2026-12-04, in Chapter 24

## Context

A mocked response can make a test pass against a server that is broken.

## Decision

Routes and waits live in tests and fixtures. A mock starts from `route.fetch()` and changes only what the test is about; a claim about the server is tested against the server, with a fault armed for the test's customer.

## Consequences

The lint rejects routes and waits in the page layer (Chapter 24). A wait starts before its action (review standard).

## Alternatives

Mocking every call for speed: tests that agree with themselves.
