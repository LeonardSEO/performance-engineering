# .NET and Azure Functions

For a known local test process, check installed diagnostic tool versions. Observe a steady window with [dotnet-counters](https://learn.microsoft.com/en-us/dotnet/core/diagnostics/dotnet-counters) and, when needed, collect a short [dotnet-trace](https://learn.microsoft.com/en-us/dotnet/core/diagnostics/dotnet-trace) capture in a private directory.

```sh
dotnet-counters monitor --process-id "$PID_UNDER_TEST" --counters System.Runtime
dotnet-trace collect --process-id "$PID_UNDER_TEST" --duration 00:00:00:20
```

Compare CPU, allocation rate, managed heap, GC pauses and thread-pool queue against actual throughput. Rising queued work with low CPU warrants inspecting synchronous waits, locks and blocked I/O. Look for sync-over-async, missing cancellation, large object churn and per-request clients. Respect lifecycle and connection reuse. Inspect EF Core generated SQL for accidental materialization or [N+1](../../database-performance/references/orm-patterns.md).

For [Azure Functions](https://learn.microsoft.com/en-us/azure/azure-functions/functions-best-practices) separate host start, worker initialization, first invocation, queue wait and warm invocation. Group samples by instance lifetime and plan. Compare binding, dependency and serialization spans. Reuse compatible clients within their supported lifetime. Check total concurrent connections across scaled instances, retry policy and duplicate delivery. Keep expensive initialization off the critical path only if first real use and failure behavior remain correct. Hosting-plan, scaling, storage or production configuration changes need their own evidence and approval.
