# Dependency graph and shared reads

Draw the request graph with launch, dependency, publish and failure boundaries. For example, login → tenant → permitted orders and summary → owners for visible rows. Start the independent reads after the same scope check. Publish each with its own local error handler. Do not wait for a combined result before showing the first useful section.

Use the current cache's in-flight key including every response input. If several views share a read, remove a departing subscriber without canceling the remaining consumers' request. Abort on the last unsubscribe when supported. On settlement remove the in-flight entry only if it still points at this exact operation. A failed earlier read must not erase a replacement.

For a bounded batch, reuse a worker pool or library limiter. Choose capacity from measured downstream limits. Each worker takes the next input only after settling the current one. Stop scheduling when canceled. Associate outcomes with original positions and decide explicitly whether partial results are usable. The following illustrates a fail-stop scheduler for independent reads with a shared abort signal.

```js
async function readBatch(items, limit, read, signal) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('limit');
  const results = new Array(items.length);
  let next = 0, stopped = false;
  async function worker() {
    while (!stopped && next < items.length) {
      signal?.throwIfAborted();
      const index = next++;
      try { results[index] = await read(items[index], signal); }
      catch (error) { stopped = true; throw error; }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
```

Already running operations may finish after a rejection. Guard publication and supply cancellation to the underlying reads. Verify empty input, partial errors, abort, ordering and peak concurrency. Avoid materializing an unlimited stream into this array.
