# Reproducible performance labs

These development fixtures illustrate how to prove a speedup, catch a correctness regression and bound an unattainable target. Hooks never start them.

## Two offline experiments

```bash
npm run bench:speedup -- --size 30000 --pairs 7
npm run bench:bound
node plugins/performance-engineering/scripts/prove-speedup.mjs validation/private/speedup/direct.json --require-100x
node plugins/performance-engineering/scripts/prove-speedup.mjs validation/private/bound/overlap.json
```

The [lookup](report-lookup.mjs) uses a deterministic distribution with repeated and missing IDs, duplicate rows and different tenants. A repeated linear scan, sorted search, hash index and dense direct indexing all include construction and JSON serialization. Alternate execution order, retain all trials and compare the expected output digest and unchanged input. Direct indexing falls back to a map on sparse keys. The speed factor is specific to size, workload and environment. A smaller dataset can favor a different design.

The [negative control](../scripts/benchmark-bound.mjs) requires two results and an earliest legal completion 120 ms after start. Compare serial work, concurrent reads and overlapping the reads with that mandatory interval. The acceptance check imposes the lower bound. External systems require independent evidence for such a rule. The second command with `--require-100x` should exit 1 on this fixture. A benchmark miss alone proves no such impossibility.

## Browser and HTTP

```bash
npm ci
npm run labs:assets
npx playwright install chromium
npm run bench:labs -- --assert-budgets --output validation/private/labs.json
```

For manual inspection, start `npm run labs:start` and open the loopback URL. Choose `variant=baseline|improved` and `case=loading|assets|interaction`. The hand-authored variants demonstrate specific techniques. The [paired implementations](../evals/README.md) measure agent-written code separately.

| Case | Measured outcome | Guard |
|---|---|---|
| Loading | Navigation to primary DOM update and both regions ready | Same 100 ms primary and 650 ms optional delays, both finish. Test either failure independently. |
| Images | Encoded body bytes from the same artwork | Real decode at the same 800 × 450 CSS geometry |
| Interaction | Double-frame feedback proxy and full completion | Both variants complete all 120 work units |
| HTTP | Bodyless conditional 304 and transferred responses | Matching and nonmatching validators |
| Writes | Status, entity revision and receipt replay | Concurrent tabs, restart, malformed bodies, preconditions, lost response, later writes and scope |
| History | Real `pageshow.persisted` after back navigation | Mask on exit, switch accounts, then sign out in another tab |

Five fresh-context trials per variant alternate ordering. Use full headless Chromium with bfcache enabled. A handler simulation cannot verify restoration. The DOM timestamp and double-frame callback are local proxies. Use browser traces and field data for LCP and INP. An encoded-byte reduction does not measure page latency.

The server binds to loopback with two synthetic identities. The store is in-memory and its receipt history is bounded. A production system requires real authentication, authorization, a conflict policy and durable atomic persistence across instances.

## Budgets

[Configuration](budgets.json) selects metrics and ceilings per scenario. The scorer validates complete trials and even-sample medians. Additional guards cover all page regions and interaction completion. The manually dispatched Performance labs workflow runs synthetic browser checks, implementation controls, hooks, positive and negative proof examples and public source verification. CI never needs model credentials.

An optional [Lighthouse CI configuration](lighthouserc.cjs) provides LCP, CLS and TBT warnings. With the fixture server running and a compatible browser, collect and assert locally. No upload step is needed.

```bash
npx --yes @lhci/cli@0.15.1 collect --config=./labs/lighthouserc.cjs
npx --yes @lhci/cli@0.15.1 assert --config=./labs/lighthouserc.cjs
```

The [validation report](../docs/validation-v1.0.0.md) records the environments, timings and limits.
