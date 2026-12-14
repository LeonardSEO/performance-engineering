# Large reads, small visible slices

Measure returned rows, fields, encoded bytes, parsed size, parse time, displayed rows and number of requests. A table showing 25 rows from a 20,000-record response needs a contract review before optimizing paint.

1. Reuse scoped server projection, filtering, stable ordering and pagination when available. Preserve totals, exports and deep links. Avoid filtering only the current page when the product promises global results.
2. Bound simultaneous page fetches. Invalidate or supersede older pages on filter, sort or tenant change. Preserve selection by identity. For streaming input use a consumption window and stop the producer on cancellation.
3. Store reusable page keys in a bounded cache with explicit freshness and eviction. Invalidate affected detail, list memberships, counts and dependent aggregates after a confirmed mutation. Avoid resetting unrelated scopes.
4. For virtualized display verify overscan, variable row heights, keyboard focus, screen-reader position, restoration and recycled row state. Virtualizing DOM alone leaves full payload and parsing costs intact.

Measure cold and repeat lookup, last page, scope switch, extremely large record and export parity. Coordinate [cursor semantics](../../database-performance/references/pagination.md) before changing an API.
