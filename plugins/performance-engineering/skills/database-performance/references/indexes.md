# Decide whether an index pays for itself

Use a real filter and sort shape. For equality on tenant and status followed by descending time and ID, examine whether an existing ordered index already provides the necessary prefix. Compare a candidate such as `(tenant_id, status, created_at DESC, id DESC)` on representative test data. Evaluate independent queries that omit status too. Selectivity, collation, expression transforms, null ordering and engine-specific scan direction matter.

If expected and actual row counts differ sharply, investigate parameter skew and statistics before proposing an index. A scan can be appropriate when most rows qualify. Check whether reducing projections avoids large values or whether a covering index would duplicate expensive payloads.

Compare read latency and buffers with write cost, storage, maintenance, build duration, deployment locks and rollback. State the engine's supported migration method. Do not issue production DDL as part of diagnosis.
