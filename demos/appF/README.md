# Appendix F: component tests

`component-tests.diff` adds a story gallery, 2 stories of the product card and 3 component tests.
From the repository's root:

```bash
git checkout -b component-tests
git apply demos/appF/component-tests.diff
cd app && npm ci && cd ../e2e && npm ci
npm run test:components
```

It is not on `main`: the suite of the book has no component tests, and its commands and counts stay
as they are printed. To undo it, go back to `main`.

What they add: with "Only 1 left", the busy button and the reason for a refusal all broken in
`ProductCard.tsx`, no test of the suite fails in desktop Chromium. The first component test catches
the note; the third catches the other 2.
