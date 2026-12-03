# 0017: TypeScript 7 type-checks the suite; TypeScript 6 reads it for the lint

- Status: Accepted
- Date: 2026-12-04
- Chapter: 24

## Context

typescript-eslint 8.74.0 parses through TypeScript's JavaScript API and accepts TypeScript `>=4.8.4 <6.1.0`; the suite's TypeScript 7.0.2 has no such API. npm refuses the install; forced, ESLint stops with "typescript-eslint does not support TS 7.0".

## Decision

TypeScript's own side-by-side setup in `e2e/package.json`: `"@typescript/native": "npm:typescript@7.0.2"`, whose `tsc` runs the type check, and `"typescript": "npm:@typescript/typescript6@6.0.2"`, whose API the lint tools load. One lockfile.

## Consequences

A syntax TypeScript 6 cannot parse fails the lint before the type check. When typescript-eslint supports TypeScript 7, a new record drops the alias.

## Alternatives

The lint tools in a folder of their own with their own lockfile: works, 2 installs and a loader; the suite on TypeScript 6: a downgrade for a lint tool.
