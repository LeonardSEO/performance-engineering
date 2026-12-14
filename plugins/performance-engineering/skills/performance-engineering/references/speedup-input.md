# Paired latency evidence input

Create a local JSON object with `journey`, `command`, distinct `baselineRevision` and `candidateRevision` strings, `precisionMs` (a conservative positive timing uncertainty per measurement), `approaches` (at least two distinct `{"method":"…","evidence":"…"}` records) and `pairs`. Keep private captures local. Each pair has a unique string `id`, `order` of `AB` (baseline first) or `BA`, and both `baseline` and `candidate` objects. Example of **one arm** for shape only:

```json
{
  "conditions": "device-1 / production build / cold / concurrency 1",
  "workload": "seed-31 / 20000 rows / report-v2",
  "ms": 8150,
  "attempted": 20000,
  "completed": 20000,
  "errors": 0,
  "checks": {"functionality":true,"accuracy":true,"reliability":true,"scope":true},
  "evidence": "trial-01-A.json"
}
```

Keep the same workload, completed units and conditions for every arm. Provide both trial orders and at least five measured pairs. Use a distinct evidence reference for each arm of each pair. A file plus a unique trial ID and arm fragment can identify the raw timing and correctness result. Do not copy one observation into multiple trials. Record failures separately too. This helper rejects failed work rather than treating it as faster. If an irreducible bound is established, add an optional top-level `floor` with positive `ms` plus `constraint` and `evidence` strings.

The output includes each median/range, ratio of medians and the weakest matched ratio with a conservative timer allowance `(before − precision)/(after + precision)`. Every adjusted pair must reach 100 for `observed-100x`. If even the optimistic timer-adjusted ratio of medians is below 100 the result is below target. Other misses are inconclusive. This is a conservative screening rule for the supplied runs, not a population confidence interval. A lower result does not prove impossibility. The helper does not read referenced files or certify user declarations. Check actual traces and outputs independently. With `--require-100x` exit 1 denotes insufficient speedup. Invalid input exits 2.
