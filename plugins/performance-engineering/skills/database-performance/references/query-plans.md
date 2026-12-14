# Read a plan from the expensive work outward

Examples assume synthetic orders in a disposable test database. Replace with the actual authorized query shape, including its scope predicate. Start with plain `EXPLAIN SELECT …`. The analyzing forms below execute the query, can take locks and consume resources. Do not run them against arbitrary writes or production.

```sql
-- PostgreSQL
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, created_at FROM orders
WHERE tenant_id = 7 AND status = 'open'
ORDER BY created_at DESC, id DESC LIMIT 50;

-- MySQL versions supporting EXPLAIN ANALYZE
EXPLAIN ANALYZE
SELECT id, created_at FROM orders
WHERE tenant_id = 7 AND status = 'open'
ORDER BY created_at DESC, id DESC LIMIT 50;
```

Read estimated versus actual rows, loops and filters. Look for large intermediate results, disk sorts and repeated nested work. In PostgreSQL account for per-loop actuals and inclusive parent times. A shared buffer read is not proof of physical disk I/O. MySQL's tree reports iterator timings. Avoid importing PostgreSQL options. Check representative common and rare parameter values, prepared versus ad hoc plans and cold/warm states.

If already enabled, use aggregated PostgreSQL counters without exposing statement text. Compare deltas over a known interval, check resets, and divide total-time delta by call delta only for positive counts.

```sql
SELECT dbid, userid, queryid, calls, total_exec_time, mean_exec_time, rows
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 20;
```

In MySQL use approved existing slow-query summaries. Check sample period, threshold, rows examined versus returned and missing short frequent calls. Installing extensions or changing log configuration is separate work.

[PostgreSQL EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html) · [pg_stat_statements](https://www.postgresql.org/docs/current/pgstatstatements.html) · [MySQL EXPLAIN](https://dev.mysql.com/doc/refman/8.4/en/explain.html) · [Slow query log](https://dev.mysql.com/doc/refman/8.4/en/slow-query-log.html)
