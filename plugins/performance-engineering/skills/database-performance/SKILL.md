---
name: database-performance
description: "Diagnose N+1, query takes too long, scans, query plans, join fan-out, indexes, lock waits and slow pagination. Use for trage SQL, query duurt lang, queryplannen and databasevertraging. Keep API queuing with backend-performance."
---
# Database Performance

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Identify engine/version, schema, query and parameter shape, tenant, cardinality, rows and bytes returned. Correlate call count and time to the same request. Isolate time waiting for a connection before tuning the SQL.

| Evidence | Next step |
|---|---|
| Slow execution or wrong row estimates | [Query plans and aggregate stats](references/query-plans.md) |
| Repeated lookups or expanded joins | [ORM batching](references/orm-patterns.md) |
| Large scan, sort or candidate index | [Index decision](references/indexes.md) |
| Deep pages, unstable results | [Pagination](references/pagination.md) |
| Tail spikes and blocked sessions | [Transactions and locks](references/transactions-and-locks.md) |

Start with an existing plan or a non-executing estimate. An analyzing plan executes the statement. Use an authorized representative test environment for executed examples. Compare estimated and actual rows, loops and reads on common and skewed parameters. For deep offsets, keep the scope predicate and use a unique tie-breaker. A cursor can change random access. Weigh reads against index write and storage costs. Index, schema, statistics and production changes require separate authorization.

Compare the same distributions, cache state, isolation level and load. Inspect returned identities and order, tenant scope, transaction guarantees, lock duration, affected writes, throughput and p95. Report the measured plan change and endpoint outcome separately using [measurement](../performance-engineering/references/measurement.md).
