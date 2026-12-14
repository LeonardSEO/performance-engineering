# Deep pages with a consistent contract

For forward pagination on non-null, immutable `created_at` and unique `id`, preserve descending order on both. Use bound parameters in the project's driver.

```sql
SELECT id, created_at, title FROM orders
WHERE tenant_id = :tenant AND status = :status
  AND (created_at < :time OR (created_at = :time AND id < :id))
ORDER BY created_at DESC, id DESC
LIMIT :bounded_limit;
```

The first page omits the cursor condition. Keep timestamp precision and timezone. Bind the cursor to filter, scope and ordering and reauthorize on every request. Define behavior for edits to a sort key, nulls and concurrent inserts. A cursor changes random page access and totals. Keep existing offset semantics when required.

Check duplicate times spanning page boundaries, empty and last pages, reverse traversal, deleted rows and changed scope. Compare deep-page and first-page work separately.
