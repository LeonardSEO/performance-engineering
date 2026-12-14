# Node.js runtime

Distinguish event-loop delay, JavaScript CPU, native worker saturation, remote latency and allocator pressure. In a local harness for an existing representative workload, use the supported [performance hooks](https://nodejs.org/api/perf_hooks.html) and bracket the same steady window.

```js
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
const histogram = monitorEventLoopDelay({ resolution: 10 });
histogram.enable();
const start = performance.eventLoopUtilization();
try {
  await runRepresentativeWorkload();
} finally {
  histogram.disable();
  const { utilization } = performance.eventLoopUtilization(start);
  console.table({ utilization, p99DelayMs: histogram.count ? histogram.percentile(99) / 1e6 : null });
}
```

Allow multiple timer samples. Resolution imposes a floor. A busy loop and low CPU can also reflect synchronous I/O. For CPU suspicion profile an approved local reproduction with `node --cpu-prof ./bench.mjs` and inspect self time, serialization, regexes, synchronous transforms and GC. Keep profiles private. Worker threads can help independent heavy computation when transfer and queue costs allow. Bound worker concurrency and preserve cancellation. Compare event-loop metrics, completed responses, errors and process memory.
