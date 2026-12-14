# Regression gates

Pick a budget from an existing requirement or measured baseline with the owner. Give every check a scenario, metric, unit, direction, aggregation, limit, missing-data policy and minimum trial count. Reject mismatched metrics, non-finite observations and incomplete sample sets. Keep timing gates on controlled runners. Run deterministic correctness checks on every change.

Example for the repository's synthetic interaction. Guard acknowledgment and completion separately, require the same 120 successful jobs and keep the raw timings. A new yielding strategy can improve response while worsening throughput. A successful benchmark requires both budgets and all correctness assertions.

Distinguish an absolute ceiling from a regression against the last comparable release. If a repeatable slowdown remains below the ceiling, report it too. Treat a noisy or infrastructure-failed run as unresolved. Retain the failed report before a justified rerun. Document an explicit review process for changing budgets. [Lighthouse CI assertions](https://googlechrome.github.io/lighthouse-ci/docs/configuration.html#assert)
