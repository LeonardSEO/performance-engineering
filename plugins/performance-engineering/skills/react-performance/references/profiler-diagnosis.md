# Read the expensive commit

Capture the same interaction and list size in React DevTools Profiler. Use a matched profiling build where available. In a supported [Profiler](https://react.dev/reference/react/Profiler) callback record `id`, `phase`, `actualDuration`, `baseDuration` and `commitTime`. Group by commit time and inspect the flamegraph. Do not sum nested profiler durations or interpret a render duration as presentation latency.

Example. Typing in one row changes a provider value and the entire list commits. Compare the affected subscribers, time in expensive leaves and effect-driven follow-up commits. Select a smaller slice, move draft state closer to the editor or split an existing provider only if this cuts actual work. Stable callbacks help only at a boundary that compares them. Check compiler coverage and supported version before adding manual memoization.

Look for a second render caused by setting derived state in an effect. Derive pure values during render when appropriate. Keep effects for real synchronization with correct cleanup. Do not silence dependency checks or leave stale closures. For controlled search inputs keep the typed value urgent, defer only expensive derived rendering and independently cancel old reads.

Repeat the profile and a browser trace. Verify context changes still propagate, identity is stable across reorders, selection and focus survive and errors surface. Development Strict Mode repeats some work. Compare like builds and validate the interaction in release conditions.
