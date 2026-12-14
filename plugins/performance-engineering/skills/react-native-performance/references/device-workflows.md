# Device workflows

Use [supported tooling](https://reactnative.dev/docs/profiling) for this React Native version, architecture and build. Keep the device, OS, refresh rate, dataset, app state and thermal conditions fixed. Record cold and resumed launches separately.

| Platform | Startup and frames | Memory and energy |
|---|---|---|
| Android | Capture a system trace using Android Studio or Perfetto. Mark process start, first frame and first successful action. Inspect main, render and JS work over the same gesture. | Compare heap and bitmap owners after repeated visits, background/foreground and low-memory recovery. Inspect CPU, wakeups and available power data. |
| iOS | Use Instruments App Launch and Time Profiler or Animation Hitches where supported. Separate prewarming from launch. Align the screen-ready marker with the native timeline. | Mark Allocations generations, inspect retained screens and image caches, then compare energy observations under the same interaction. |

For a scrolling stall compare JS stalls with UI/render stalls. Check measured row cost, invalidated props, recycled identity, overscan and blank cells. Verify focus, scroll restoration and orientation. For a stalled transition count active off-screen subscriptions and whether navigation intentionally keeps screens mounted.

Inspect native-module call count, thread, payload bytes and blocking behavior. Only diagnose bridge overhead where that architecture is in use. Batch redundant calls without losing ordering, cancellation or error delivery. For images compare decoded dimensions with actual display needs using [native memory checks](../../memory-performance/references/native-memory.md).

Repeat on a representative lower-powered physical device. Record thermal throttling, plugged state and background work. If only a simulator trace is available, return the likely stage, missing physical evidence and an exact repeat gesture. Do not extrapolate battery, launch time or FPS.
