---
name: data-performance
description: "Reduce request waterfalls, duplicate reads, overfetching, stale responses, cache misses and writes arriving out of order. Use for dubbele verzoeken, gegevens komen te laat, oude resultaten or onnodig veel data. SQL plans belong to database-performance."
---
# Data Performance

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Own request scheduling and data correctness, independently of the UI framework. Inspect the existing component-to-data-layer path and reuse its query/cache facilities.

## Diagnose and change

- Draw the dependency graph. Resolve authentication, capability and tenant/selection scope before dependent reads. Starting every request earlier is wrong if it broadens access or loads data the user cannot need.
- Start independent work concurrently with bounded concurrency. Use all-or-nothing aggregation only where the consumer needs every result; independently useful sections publish separately. Moving `await` does not remove a dependency or cancel abandoned work.
- Reuse valid data and in-flight requests. Request keys include every input affecting the answer, including tenant/account, filters, locale, and permissions where applicable. Declare freshness, eviction and invalidation rather than adding an unbounded Map.
- Protect new intent from old results. Abort obsolete reads when supported and also guard publication by current request/scope identity. Client cancellation does not prove server work stopped.
- Prefetch only likely read-only work on intent. Bound bytes and concurrency, reuse cache entries, and prioritize the current task. HTTP GET alone does not prove an endpoint is side-effect-free.
- Preserve immediate local editing while choosing ordering/versioning for persistent writes. A request ID that only suppresses an old UI response cannot stop an older server write from winning.

Read [Scheduling, cache and concurrency](references/data-contracts.md) for multi-request, prefetch or persistence changes. For immediate feedback and recovery behavior, use [Doherty Threshold](../doherty-threshold/SKILL.md); skeletons and section availability belong to [Progressive page rendering](../progressive-page-rendering/SKILL.md).

## Select the request pattern

| Symptom | Read next |
|---|---|
| Shared reads, batching, bounded concurrency | [Orchestration](references/request-orchestration.md) |
| 429 responses, queue growth, retries | [Retries and backpressure](references/retries-and-backpressure.md) |
| Too many rows, fields or retained pages | [Large datasets](references/large-datasets.md) |

## Verify

Use the shared [measurement contract](../performance-engineering/references/measurement.md). Exercise cold/warm reads, scope switches, deduplication, failure and retry, late responses, repeated writes, and invalidation after mutation. Confirm that tenant changes never display another scope's cached data and that the persisted final value matches the latest intended state.

For multiple writers or a lost reply, pair atomic server version checks with a durable operation receipt scoped to the authorized actor and entity. Retry the same identity and payload. Preserve newer drafts while reconciling. See [Concurrent mutation protocol](references/mutation-protocol.md).
