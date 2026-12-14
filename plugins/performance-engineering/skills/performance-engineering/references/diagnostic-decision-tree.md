# Find the dominant wait

Choose a single representative slow example and a comparable fast example. Write the start event and the first useful end event. Draw their dependency path, including any client wait before a request. Concurrent spans overlap. Summing them can exceed elapsed time.

| Observation | Next discriminator | Decision |
|---|---|---|
| First visit only | Repeat with cold resources, then warm resources. Separately restart the server in an authorized test environment. | Distinguish client download/initialization from server cold start. |
| High TTFB | Compare request queue, DNS/connect/TLS, edge and origin timings on the same request | Investigate connection setup or edge misses before attributing to database work. |
| Good TTFB, late LCP | Break down discovery, transfer and render delay | Late discovery calls for earlier discovery. A ready image waiting on JS calls for rendering analysis. |
| Fast requests, slow UI | Record interaction through presentation and inspect main-thread stacks | Distinguish state update, layout, paint and background task contention. |
| Immediate feedback, late result | Follow click → dispatch → server → commit → UI reconciliation | Optimize the slow stage while keeping honest pending state. |
| Only under load | Compare throughput, queue depth, retries, pool waits and errors at increasing arrival rates | Stop at the first saturation point and inspect the constrained resource. |
| Degrades over time | Repeat an open/close cycle, compare settled retained sizes and active work | Distinguish a growing cache or subscription from transient allocation. |
| Only on mobile | Hold data and network fixed. Compare CPU, refresh rate, memory and thermal state separately. | Reproduce on a representative device before recommending a platform change. |

## Decide what to tackle

Rank a repeated, visible delay with a small reversible fix above an expensive rewrite supported only by a code smell. Increase priority for widespread or severe regressions. Consider the risk of disrupting an existing contract. Record “investigate” for plausible costs with no attribution and “skip” for unrelated work.

Example with illustrative timings. Four independent 200 ms requests take about 800 ms in sequence. Check authorization prerequisites, concurrency limits and partial failure. Even ideal parallelism cannot eliminate the slowest 200 ms. If requests already overlap, inspect the render or publishing barrier. Do not book the hypothetical 600 ms as a measured result.
