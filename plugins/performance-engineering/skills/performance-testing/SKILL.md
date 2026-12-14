---
name: performance-testing
description: "Design benchmarks, load tests, before/after comparisons, performance budgets and regression checks. Use for meetplan, voor- en nameting, belastingstest, prestatiebudget or regressiemeting. Separate lab, field and device results."
---
# Performance Testing

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Choose one primary outcome and correctness guards before collecting data. Use the project's available harness. Scope the test to an authorized local fixture or approved test environment and avoid unrequested infrastructure, traffic or telemetry.

| Question | Read |
|---|---|
| What counts as an equivalent run? | [Baseline design](references/baseline-design.md) |
| What did the browser actually measure? | [Browser benchmarks](references/browser-benchmarks.md) |
| How does a service behave near saturation? | [Load testing](references/load-testing.md) |
| Is the difference meaningful? | [Statistical comparison](references/statistical-comparison.md) |
| What should fail CI? | [Regression budgets](references/regression-budgets.md) |

For feasibility reviews calculate the required latency, measured factor and any provable ceiling. Distinguish a required wait from one observed duration. Specify how to compare alternatives under the same contract.

Keep the raw, sanitized trial sequence, configuration, target build and any failures. Repeat comparable trials, inspect distributions and state uncertainty. A faster response that lost data, skipped a job or increased errors fails correctness. Distinguish hand-written fixtures, actual agent-generated solutions, synthetic runs and field observations in the [result](../performance-engineering/references/report.md).
