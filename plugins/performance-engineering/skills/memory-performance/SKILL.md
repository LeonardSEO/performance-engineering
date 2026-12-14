---
name: memory-performance
description: "Investigate memory leaks, growing heap or RSS, detached nodes, GC pauses and crashes after repeated navigation on web, server or native. Dutch signals include geheugenlek, geheugengebruik groeit and steeds trager na openen."
---
# Memory Performance

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Identify which process and memory pool grows. Separate retained objects, allocation churn, native buffers, GPU resources and expected cache warm-up. Compare the same completed cycles at rest with the same build, data and tooling.

| Evidence | Follow |
|---|---|
| Detached DOM, growing listeners or closures | [Browser snapshots](references/browser-memory.md) |
| Server RSS, managed heap, GC pauses or buffers | [Server memory](references/server-memory.md) |
| Screens, bitmaps, native ownership, device pressure | [Native allocations](references/native-memory.md) |
| Unclear owner or suspected cache | [Retention analysis](references/retention-analysis.md) |

Trace a retaining path back to a real owner. Remove a listener with the same callback reference and capture mode, or abort its owning signal. Check that unrelated listeners still run. Fix disposal, subscriptions, pending work, cache lifetime or object size at that boundary. Preserve reuse, current drafts, shared consumers and cancellation semantics. A larger heap limit or forced GC can mask an ownership problem.

Use [comparable measurements](../performance-engineering/references/measurement.md). Report retained bytes and counts per cycle, high-water mark, settling point, pause cost and correctness of a later reopen. A source-only suspicion or one high reading cannot establish a leak. Heap profiles can contain complete user data. Keep captures local, minimized and out of shared artifacts.
