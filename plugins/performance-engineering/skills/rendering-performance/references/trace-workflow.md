# Input to presentation

In [DevTools Performance](https://developer.chrome.com/docs/devtools/performance/reference) record one representative slow interaction plus the work immediately before it. Select the interaction in the Interactions track and inspect the call tree, bottom-up self time, layout and paint. Compare the same action and data.

| Dominant part | Trace check | Candidate |
|---|---|---|
| Input delay | Previous task monopolizes the main thread | Defer optional initialization or split measured work |
| Processing | Expensive listeners or synchronous component work | Reduce handler work, bound invalidations, keep input immediate |
| Presentation delay | Style, layout, paint, frames after handler | Batch geometry reads then writes, reduce affected area, inspect layer costs |

For supplementary [long animation frames](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongAnimationFrameTiming) on supported browsers, collect aggregates for the chosen interval and disconnect when done. A LoAF entry can cover several tasks and is not an INP measurement.

```js
function observeFrames() {
  if (!globalThis.PerformanceObserver?.supportedEntryTypes?.includes('long-animation-frame')) return null;
  const observer = new PerformanceObserver(list => {
    for (const frame of list.getEntries()) {
      console.table({ start: frame.startTime, duration: frame.duration,
        blocking: frame.blockingDuration, scriptCount: frame.scripts.length });
    }
  });
  observer.observe({ type: 'long-animation-frame' });
  return () => observer.disconnect();
}
```

If unsupported, report unavailable and use the trace. Missing script attribution does not rule out rendering cost. For cross-session evidence use the [web measurement recipe](../../performance-engineering/references/web-evidence.md).

## Forced layout and large surfaces

Inspect a stack that writes layout and immediately reads offsets in a loop. Collect measurements first, then apply writes together when semantics permit. Count affected DOM nodes and forced layout events. Check hit testing and dynamic row heights. For canvas and charts compare draw frequency, resolution and per-frame points. Aggregate only if data meaning survives. For large SVGs inspect element count and paint area. Keep keyboard and textual access.

For a heavy pure transform, compare one worker round trip including startup, serialization, transfer and output publication with synchronous self time. Transfer an ArrayBuffer only if the sender can relinquish it. Bound queues, guard result identity, terminate owned workers at lifecycle end and handle failure. Measure total completion and interaction responsiveness. For suspected leaks use [three snapshots](../../memory-performance/references/browser-memory.md).
