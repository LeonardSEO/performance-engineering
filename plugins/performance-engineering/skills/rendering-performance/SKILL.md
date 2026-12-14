---
name: rendering-performance
description: "Investigate page freezes, laggy typing, INP, layout shift, scroll jank, paint, long tasks and virtualized lists on the web. Use for stroef scrollen, pagina loopt vast, typen hapert or verspringende layout. Native frames have a separate owner."
---
# Rendering Performance

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Optimize the work that prevents the next useful frame. Use a trace of the target interaction to separate input delay, JavaScript execution, style/layout, paint and presentation. Do not treat every perceived pause as an animation problem.

## Main thread and DOM

- Inspect long tasks and expensive call stacks. `async` alone does not move CPU work off the main thread. Group short jobs into timed slices, then yield between slices. A timer per item can multiply total latency through clamping. Compare both input delay and full completion. Use a worker only when transfer and overhead are justified.
- Batch layout reads before writes and reduce unnecessary style invalidation. A small intentional layout change is not automatically a performance failure.
- For long lists, distinguish DOM reduction through virtualization from `content-visibility`, which skips some rendering work but retains DOM and has different accessibility/find-in-page behavior.
- Preserve stable item identity, keyboard navigation and scroll anchoring when virtualizing. Measure retained memory over repeated navigation, removing observers/listeners/timers that outlive their owner.

Read [Motion and rendering cost](references/motion-and-runtime.md) for animations or state choreography.

## Motion

Prefer CSS transitions/keyframes for simple state changes, WAAPI for imperative playback, and the project's existing library for gestures or shared-layout work. Do not mandate a library migration.

Prefer transform/opacity for frequent motion; filters, intrinsic-size/grid transitions, and snapshots can still have substantial rendering cost. Profile the affected surface. Avoid `transition: all` and permanent layer-promotion hints.

Honor reduced motion in CSS and JS; keep static state/status feedback. Interrupt or retarget motion on new intent rather than queuing it. Business state and focus recovery must not depend solely on an animation-end event. Opacity alone does not hide a focusable element from keyboard or assistive technology.

## Profile the affected renderer

Use the [trace workflow](references/trace-workflow.md) for INP phases, LoAF, forced layout, canvas, SVG and worker trade-offs. Check overlapping updates before changing a framework.

**Vue / Nuxt.** In [Vue profiling](https://vuejs.org/guide/best-practices/performance.html) inspect prop stability and broad reactive dependencies. Compare component update counts and flush timing. Verify SSR hydration separately from client updates.

**Svelte.** Inspect [store](https://svelte.dev/docs/svelte/stores) subscriptions, expensive derived work and lifecycle cleanup. Check list keys and narrow invalidations in the installed reactivity model. Test rapid changes and teardown.

**Angular.** Inspect change detection and template work in the profiler. Determine the version's actual [change detection strategy](https://angular.dev/best-practices/skipping-subtrees) and event boundaries before narrowing checks. Preserve input identity semantics, signals and list tracking. Verify updates still propagate.

## Verify

Exercise keyboard/focus, reduced motion, cancellation, rapid reversals and supported feature fallbacks. Inspect dropped frames, paint regions, layout, memory and CPU under representative conditions. A 60 Hz frame is about 16.7 ms and a 120 Hz frame about 8.3 ms, shared by all rendering work; neither is wholly a JavaScript allowance. Follow [Measurement](../performance-engineering/references/measurement.md).

For cooperative browser work, read [Task scheduling](references/task-scheduling.md), including `scheduler.yield()` and a task-based fallback.
