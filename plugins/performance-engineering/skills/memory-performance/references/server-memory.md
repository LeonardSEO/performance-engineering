# Process memory under a fixed workload

Record process and worker counts, container limit, uptime, concurrency, dataset, completed requests and cache state. Compare quiet windows before and after identical request batches. Catch dropped or failed work. Track retained bytes per completed request alongside high-water marks.

- Node.js — sample `process.memoryUsage()` at phase boundaries from an existing diagnostic harness. Compare `heapUsed` with `rss`, `external` and `arrayBuffers`. The buffer measure overlaps external memory. Stable JS heap with growing RSS warrants allocator, buffer, worker or native investigation. Avoid hot-loop sampling.
- .NET — compare managed heap size, allocation rate, collections, working set and thread-pool queue via [runtime diagnostics](../../backend-performance/references/dotnet-runtime.md). If requested and safe, inspect object roots in a local test dump. Compare object lifetime with service lifetime and event registrations.
- Other runtimes — use their allocator and native views separately. Correlate spikes with queues, large response buffers or expensive serialization. A heap dump may pause the process or exhaust remaining memory. Prefer a disposable reproduction with space for the capture.

Check that canceled requests release readers, pending jobs and buffers, shared pooled clients remain usable, and cache eviction has a tested upper bound.
