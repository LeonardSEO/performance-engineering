# Follow one request through services

Match the browser waterfall with an existing request ID or trace. Record start, end and outcome for edge, application queue, connection wait, query, downstream call, serialization and final response. A parent span includes its children. Use the overlap of parallel calls rather than adding all durations. Check clocks before comparing absolute timestamps across hosts.

Example. A 900 ms origin request contains a 650 ms dependency and a parallel 300 ms query. Improving only that query might not move completion. Inspect the remaining 250 ms, the caller's deadline, retries and contention in the longer dependency. Validate by repeating a comparable trace under stable load.

Distinguish time to headers from body transfer and parsing. For a large response compare projection, payload bytes, allocation and encoding cost. Retain the API's schema, pagination and error semantics. Use approved [Server-Timing](../../performance-engineering/references/web-evidence.md) aggregates when available. Keep identifiers and payloads out of public reports.

At saturation compare concurrent in-flight work, queue age, retry amplification, downstream limits, pool occupancy and failure rates. Apply one deadline across attempts. Reuse [backpressure guidance](../../data-performance/references/retries-and-backpressure.md) and verify degraded mode, cancellation and recovery.
