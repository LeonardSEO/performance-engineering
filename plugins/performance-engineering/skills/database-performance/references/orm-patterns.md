# N+1 without a Cartesian explosion

Count database calls per request as parent count varies (for example 1, 10 and 50). Separate repeated identical queries from one query per related ID. Inspect generated SQL and payload, including serialization-triggered lazy loading.

For an authorized, bounded list of orders, collect unique non-null owner IDs. Use one scoped repository batch per bounded chunk, projecting only allowed fields. Map by ID and rebuild in original parent order. Use the product's missing-owner policy. Keep tenant, visibility, soft-delete, cancellation and transaction snapshot constraints on both reads.

A join can be cheaper for a single small relation. Two collections of ten items each can produce 100 rows per parent. Compare join versus split reads on row and byte counts, latency and snapshot semantics. Verify empty pages, repeated IDs, inaccessible owners, ties, query count growth and time under concurrency. Avoid a concurrent request per row.
