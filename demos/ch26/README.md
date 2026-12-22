# Chapter 26: a generated test and two repairs

- `guest-cart-survives-sign-up.spec.ts` is the test as it came: its locators are the lines Playwright's agent
  server logged (`run-test-mcp-server`, 1.64.1, 23 December 2026) while each step was carried out by
  hand, through its tools. No AI model wrote it. It passes when sign-up is refused.
- `healed-value.diff` and `healed-fixme.diff` turn the `shipping-forgotten` defect into a green run. Both
  were made by hand, following the healer's shipped instructions. Do not merge either.

To run the test as it came, copy it to `e2e/tests/scratch.spec.ts`, and delete it afterwards. It leaves an
account behind, so the run's leak check fails. To try a diff, from the repository's root:

```bash
node demos/ch25/defects/break.mjs shipping-forgotten
git apply demos/ch26/healed-value.diff
```

`git checkout app e2e` undoes both, with every other change in the 2 folders.
