---
name: react-native-performance
description: "Profile React Native or Expo startup, scrolling, JS/UI thread stalls, frame drops, Hermes and native memory. Use for app start traag, haperende FlatList and hoog geheugengebruik op iOS of Android. Use release-device evidence."
---
# React Native Performance

**Always pursue [100× faster](../performance-engineering/references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Confirm React Native/Expo, architecture, runtime, platform, library versions and device/build type. Diagnose the actual interaction; component count or tree depth alone is not evidence for a memoization fix.

Carry forward the reported build and device as observations. Distinguish what the source establishes from what the reporter saw.

## Choose evidence

- Separate cold, warm/hot, prewarmed and background launches. For cold-start comparisons, use consistent release builds and process state; define interactive completion as meaningful usable content, not merely a mount effect.
- Capture JS and UI frame behavior separately. JS stalls and native rendering stalls require different investigation. A debug build or emulator can guide diagnosis but cannot establish release-device speed.
- Use existing React Native DevTools/profiling tools, Instruments, Android Studio or Perfetto as available. Optional agent-device/inspector tools are not prerequisites; provide a manual/exported-profile path when unavailable.
- Profile retained JS and native memory across repeated navigation or gestures. Inspect listeners, subscriptions, timers, native ownership and cancellation.

Read [Native diagnosis](references/native-diagnosis.md) for startup, lists, native calls and bundling.

## Change only the bottleneck

Use a virtualized list for a proven large-list problem, with stable keys and version-appropriate library configuration. Do not suggest FlashList's v1-only props for v2. Profile renders before adding memoization, React Compiler, or a new state library.

Keep gesture/animation work on the appropriate existing runtime when supported; DOM, CSS, View Transitions and browser INP are not native substitutes. Sync native calls block their caller; async work can still saturate a shared executor, so use suitable owned background queues for measured heavy work and respect UI-thread requirements.

Inspect actual app and JS bundle composition before removing polyfills, changing Hermes settings, enabling code splitting or altering minification. Runtime coverage and release policy are version-sensitive. Do not propose a compiler, architecture or bundler migration as a routine performance fix.

For Android traces, iOS Instruments, energy, off-screen work, module calls or decoded images use [device workflows](references/device-workflows.md). State the exact target device, gesture and repetitions before profiling.

## Verify

Follow [Measurement](../performance-engineering/references/measurement.md) with native-specific startup, frame and memory units. Re-run the same interaction on the same representative release/device configuration; compare errors and correctness too. State clearly when no device or native toolchain is available. Never claim FPS, startup gains or release readiness from source-only inspection.
