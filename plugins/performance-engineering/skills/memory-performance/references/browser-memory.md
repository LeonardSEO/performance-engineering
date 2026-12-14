# Browser memory • three snapshots

Use a fresh test profile and a fixed fixture. In DevTools Memory select the correct target. Remove console references and avoid logging objects or retaining selected DOM nodes during the experiment. Profiling itself changes memory and timing.

1. Warm the route, return to its start state and wait for animations and disposal. Take snapshot A.
2. Repeat a fixed sequence (for example open a detail view, subscribe, close) ten times. Return to the same state and capture B.
3. Repeat the same ten cycles and capture C. Use the same GC policy at each point. Never rely on manual GC as an application fix.
4. In Comparison inspect B−A and C−B counts and retained size. Inspect surviving instances and Retainers, including detached trees, closed-over models, document listeners and unresolved promises. Parent and child retained sizes overlap.
5. A bounded cache may grow in the first interval and plateau in the next. If survivors keep accumulating, trace one to its long-lived root and remove the responsible registration at ownership end. Repeat A/B/C, including a reopen.

For heavy allocation with stable settled size use allocation sampling and correlate GC with interaction stalls. A JS heap snapshot alone misses GPU and some browser allocations. [Chrome heap snapshots](https://developer.chrome.com/docs/devtools/memory-problems/heap-snapshots)
