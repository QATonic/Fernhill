# Review standard

What a reviewer checks in a change to the suite that the lint cannot (Chapter 24). The lint
(`npm run lint`) checks the rest; a number in parentheses is the record behind the item,
in `docs/decisions/`. A reviewer who finds a rule here that a tool could check proposes the lint rule.

## Every test

- [ ] The title says the behavior a customer or a staff member sees, and the test checks that and
      nothing else: one claim per test.
- [ ] Every check is written in the test, not in the page layer or a helper (0003).
- [ ] The test makes the data it changes, through a fixture (0004), and asks for one page
      fixture: `page`, `adminPage`, `supportPage`, `customerPage` or `cartPage` (0002).
- [ ] No page is made in `beforeAll`: each test gets its own page from a fixture (0001).
- [ ] A wait starts before the action that causes what it waits for (0006).
- [ ] A test that reads or counts a listing every test can change takes the `catalog` lock (0011).
- [ ] A skip says why; the lint checks that a condition decides it.

- [ ] A new expected value, or a step added to an existing test, names the change in the product behind
      it. The run's summary page lists the ones a script can see; read each, and read changes to
      the config, the fixtures and the page objects yourself (0020).
- [ ] A generated test has failed for a defect that breaks its claim (0020).

## Fixtures

- [ ] Teardown sits beside its setup, after `use()`, and runs when the test failed (0004).
- [ ] A teardown that deletes a record treats a 404 as already deleted (0004).
- [ ] Worker scope only for what no test can change: the environment and the test controls (0001).
- [ ] A fixture that hands out a staff session never logs in, out or signs up through it (0002).
- [ ] A dialog handler, a route or a clock a fixture installs is the fixture's to remove (0006).
- [ ] A new fixture goes in the module of its concern (0018).

## Responses and the server

- [ ] `toBeOK()` only on a context the test owns; a staff or test-control response is checked by
      its status, with its text in the message (0005).
- [ ] A mock stands in for the server only when the claim is about the page (0006).

## Pictures and scans

- [ ] A renamed spec, project or picture moves its baselines with it, through `baselines.yml` (0008).
- [ ] A change to the known accessibility findings names the issue raised (0009).

## The suite itself

- [ ] A quarantined test's issue names its owner and the date it ends (0012).
- [ ] A change to a rule, a layer or a workflow comes with a new decision record, or the record it
      supersedes (`docs/decisions/README.md`).
- [ ] Every `eslint-disable` comment's reason would convince the next reader (0016).
