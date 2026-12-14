# Performance result

Lead with the measured baseline, target (baseline / 100), achieved factor and verdict for the user's operation. Record alternative designs, benchmark command and raw evidence location. Explain any lower bound and its assumptions or state that the limit is unknown. Use [the proof workflow](hundredfold.md). Use the same unit for both arms.

| Journey and primary metric | Conditions, evidence and sample size | Before, median and range | After, median and range | Delta and guard |
|---|---|---|---|---|
| Action → useful result | Build, device, cache, data, tool | Value or unavailable | Value or pending | Project budget, errors, throughput |

- **Cause and priority** — identify the critical span or call site, affected users, evidence type and remaining competing explanation.
- **Change** — state the smallest change and any trade-off in CPU, payload, memory or completion. For review-only work give the proposed next step.
- **Correctness** — list exercised behavior, authorization, recovery and skipped checks. Include a reference to sanitized evidence.
- **Decision** — keep, investigate variance, or remove your speculative change. State what is still unknown, especially field results. Name one regression guard tied to the measured bottleneck.

For distributions, replace the single journey values with relevant percentiles plus counts and workload. Do not average percentiles from separate populations. Omit unneeded rows and never turn missing data into a zero.
