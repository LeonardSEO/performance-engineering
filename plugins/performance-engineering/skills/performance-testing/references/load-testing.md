# Choose the workload

Use an explicitly authorized fixture with safe read-only endpoints. Establish a rate/concurrency cap, duration, error and queue stop conditions, and recovery period. Run only one generator at a time. Examples use loopback and installed tools. Check the target belongs to the test first.

For a fixed number of active connections choose one [autocannon](https://github.com/mcollina/autocannon) or [wrk](https://github.com/wg/wrk) example. Check the response content and status independently.

```sh
autocannon -c 4 -d 15 http://127.0.0.1:4173/api/primary
wrk -t1 -c4 -d15s --latency http://127.0.0.1:4173/api/primary
```

When responses slow, fixed clients can submit fewer requests. For an independent offered rate, use an existing [k6 arrival-rate](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/) test such as this small local example. Run the saved module with `k6 run local.js`.

```js
import http from 'k6/http';
import { check } from 'k6';
export const options = {
  scenarios: { primary: { executor: 'constant-arrival-rate', rate: 4,
    timeUnit: '1s', duration: '15s', preAllocatedVUs: 4, maxVUs: 8 } },
  thresholds: { checks: ['rate==1'], dropped_iterations: ['count==0'] }
};
export default function () {
  const response = http.get('http://127.0.0.1:4173/api/primary', { timeout: '2s' });
  check(response, { valid: r => r.status === 200 && r.json('label') === 'Primary content ready' });
}
```

These short examples exercise configuration. Establish tails with a representative longer run. Record achieved versus offered load, dropped iterations, successes, timeouts, status mix, p50/p95/p99, queue depth, pool, CPU, memory and generator saturation. Inspect the first resource to saturate, stop at the agreed limits and confirm recovery. Avoid stress traffic against production or third-party services.
