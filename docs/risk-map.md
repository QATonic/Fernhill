# Fernhill risk map

Which parts of Fernhill are most likely to produce unreliable tests, and what a
failure there would cost. Chapter 1, advanced challenge.

- Failure sources: timing, locator, state, environment, product defect.
- Likelihood (that the feature's test will be unreliable) and cost (of the feature
  breaking unnoticed): low, medium or high.
- Ranking rule: highest cost first. Among features of equal cost, lower likelihood
  first, because those tests are cheapest to make reliable.
- Sources of features to consider: the "What is in it" and "Deliberate
  imperfections" sections of `app/README.md`.

| Rank | Feature | Main failure source | Why | Likelihood | Cost of a failure |
| --- | --- | --- | --- | --- | --- |
|  | Example: cart totals | Timing | The total updates a moment after a quantity changes | High | High |
|  |  |  |  |  |  |

## Automate first

1.
2.
3.
