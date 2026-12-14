# Validation of Performance Engineering 1.0.0

This release upgrades 0.2.1 (commit `ab56187425a946a903f31de624a79c051296eb9e`) in one cycle. See the [milestone checklist](release-checklist.md), [sanitized local evidence](../validation/v1.0.0/) and [GitHub release](https://github.com/LeonardSEO/performance-engineering/releases/tag/v1.0.0) for commit-specific CI status. Measurements below are local macOS arm64 results. Earlier reports for [0.2.0](validation-v0.2.0.md) and [0.1.0](validation.md) are historical.

## Default 100× target

An authenticated Codex CLI 0.159.3 session loaded the installed candidate. The Dutch request described a slow report, provided one starting measurement and asked the model to choose a target and supply two designs. No speed factor appeared in the task. The actual startup and request hook entries carried the goal and the model chose **100×**. Reviewers inspected both generated functions before executing them in separate offline Chromium contexts.

| Complete in-memory report, 50,000 requested IDs | Median | Range | Ratio of medians | Weakest pair with timer allowance |
|---|---:|---:|---:|---:|
| Original repeated scan | 6,199.05 ms | 6,038.3–7,063.7 ms | 1× | — |
| Generated Map index | 11.10 ms | 9.2–18.0 ms | 558.47× | 334.62× |
| Generated null-prototype object index | 11.10 ms | 8.0–16.1 ms | 558.47× | 436.02× |

The first standalone reading was 6,305.5 ms. The factor uses the six subsequent counterbalanced pairs, including construction and serialization. Each result had to match the expected JSON and leave inputs unchanged. Additional checks exercised tenant filtering, duplicate keys, missing and sparse IDs and null values. The 100× target was 61.99 ms. These two generated designs use the same indexing strategy with different representations. Their medians tie. They do not establish an effect size for installing the plugin, a device-independent speedup or a global optimum.

A separate hand-authored Node.js experiment compares different algorithms on 30,000 IDs. Repeated scans took 677.21 ms median. Sorting and binary search achieved 45.55×, the Map achieved 116.94× with a weakest adjusted pair of 67.60×, and direct addressing with a sparse fallback achieved **199.33×** with a weakest adjusted pair of 173.51×. The calculator classified the Map result as inconclusive. The seven paired observations include the slow baseline outlier of 2,589.65 ms.

The negative control has an explicit, independently enforced 120 ms minimum before valid completion. For a 210.72 ms baseline, even the ideal result cannot exceed about 1.76×. Overlapping the required work reduced the median to 120.97 ms, or 1.74×. The bound comes from the test contract. A slow observation on its own cannot establish that ceiling.

See the [laboratory commands](../labs/README.md) and [native challenge](../evals/README.md#native-goal-challenge). The proof calculator audits declared records. It cannot certify an arbitrary user's files, independence, timer quality or physical limits.

## Routing and context

The [bilingual corpus](../evals/bilingual.json) passed 248/248, including 104 expected silences. English and Dutch each have 124 prompts. All required domains and exclusions passed in the 26 earlier cases. Precision and recall were 1.0 for each represented domain in both languages on this maintained corpus. Unseen language may behave differently. Tests additionally exercise README prompts, complete review requests, attachment-first tasks, mixed platforms, language exclusions and repeated state.

The plugin ships 12 skills and 48 focused references. Heavy recipes load by link. Three advisory events use the same bounded Node engine. No runtime package dependencies were added. Session-start and targeted guidance are capped at 1,000 and 3,000 characters.

## Hook cost

[Paired measurements](../validation/v1.0.0/hook-benchmark.json) alternated the two releases on Node 22.24.0, with 45 samples per scenario. The process measurement starts before spawn and ends after exit. The isolated handler measurement excludes host transport and Node startup. All times below are p95 in milliseconds.

| Event | 0.2.1 process | 1.0.0 process | 0.2.1 handler | 1.0.0 handler |
|---|---:|---:|---:|---:|
| Startup | 72.51 | 63.06 | 2.740 | 0.255 |
| Relevant prompt | 80.62 | 84.76 | 2.099 | 3.375 |
| Duplicate | 86.30 | 90.78 | 6.980 | 2.197 |
| Irrelevant | 74.66 | 81.75 | 2.056 | 0.068 |
| Patch | 71.22 | 75.72 | 2.134 | 1.746 |
| Edit | 67.36 | 74.94 | 2.062 | 1.466 |

The empty Node control took 34.51 ms median and 53.30 ms p95. Excluding Bash avoided 90 starts across the two adapter scenarios. Irrelevant prompts skipped session state and duplicates skipped rewriting it. Five of six remaining fresh process p95s increased. The handler also did more work on a relevant prompt. Every scenario met the 100 ms budget in this run.

The [contended run](../validation/v1.0.0/hook-benchmark-contended.json) on Node 24.24.0 missed that budget in all six scenarios (210.00–382.15 ms). Even the empty control reached 120.58 ms p95. Runtime and load both varied, so these runs cannot isolate the cause or guarantee a particular latency on another host.

## Paired model work

The [reviews](../validation/v1.0.0/agent-evals/turns.json) and [implementation turns](../validation/v1.0.0/implementation-evals/turns.json) used Codex CLI 0.159.3 with the requested model recorded in each row. Replay supplies the selected skill text in one arm and the same base task in both. It isolates guidance from native discovery. The native goal and compaction checks above and below cover delivery separately.

| Task and arm | Turns | Median input tokens | Median output tokens | Median elapsed |
|---|---:|---:|---:|---:|
| Review, baseline | 14 | 10,141.5 | 249 | 9.684 s |
| Review, guided | 14 | 11,338 | 274.5 | 8.966 s |
| Implementation, baseline | 20 | 10,094 | 75 | 5.988 s |
| Implementation, guided | 20 | 10,935 | 68 | 6.380 s |

In the Dutch eight-second example, the baseline chose four seconds. The guided review chose 80 ms, suggested indexing and a sorted merge and requested five matched pairs. Both declined to claim measured success. On the explicit proof fixture, the guided reply calculated the 16.67× bound correctly but called the trials matched without verification. Other guided reviews added scoped recovery receipts and history masking, yet omitted details such as index write costs and listener disposal. These are qualitative observations from one pair per review task.

Each of ten implementation tasks ran twice per arm. The [first comparison](../validation/v1.0.0/first-comparison.json) exposed an early optional rejection in all five trials of one guided cold-entry solution. Guidance now attaches error handling before awaiting other work. After that change, the [independent browser scorer](../validation/v1.0.0/implementation-evals/scores.json) recorded 220 successful observations for 40 generated solutions, including two pixel densities for hero images. Both arms passed all correctness checks. Both produced long-task solutions that yielded frequently, taking 411–416 ms to finish against 99.4 ms for the grouped reference control. There is no overall performance advantage established for either arm. Model outputs and service latency can vary between runs.

## Browser and HTTP evidence

The controlled [browser labs](../labs/README.md) ran in Chromium 156.0.8078.4 with five fresh contexts per variant, interleaved at 1,000 × 800 CSS pixels, DPR 1. Both regions finish in each loading trial. The browser results are for hand-authored fixtures, independent of the installed skill text. The stored report identifies the checkout when those fixtures ran.

| Metric | Baseline median | Improved median | Improved budget |
|---|---:|---:|---:|
| Primary DOM update | 667.50 ms | 118.50 ms | 450 ms |
| Primary and optional regions complete | 667.60 ms | 672.00 ms | 1,200 ms |
| Encoded image body | 320,535 bytes | 17,500 bytes | 100,000 bytes |
| Double-frame feedback proxy | 176.90 ms | 72.60 ms | 100 ms |
| All 120 work units complete | 120.20 ms | 193.70 ms | 500 ms |

The primary result arrived earlier with similar overall readiness. Feedback improved at the expense of total completion. Neither proxy measures field INP or LCP. The browser also verified a decoded 800 × 450 image, independent primary and optional failures, actual bfcache restoration after an account switch and a second restoration after sign-out. HTTP tests covered conditional responses, contention, precondition failure, malformed writes, lost replies, replay of an old receipt and subsequent state. The store is a single-process fixture.

Three local [Lighthouse runs](../validation/v1.0.0/lighthouse.json) against the improved loading page measured 850.58 ms median LCP, zero CLS and zero total blocking time. All three warning thresholds held. This is a local page measurement.

## Runtime and source checks

All 42 tests passed on macOS with [Node 22.24.0](../validation/v1.0.0/check-darwin-node22.json) and [Node 24.24.0](../validation/v1.0.0/check-darwin-node24.json) without skips. The local release audit records each [passed and waived check](../validation/v1.0.0/local-checks.json).

Both native CLIs installed exact copies of the package with all twelve skills, using isolated homes. Pinned versions were Codex 0.163.0 and Claude Code 2.1.303. System versions were Codex 0.159.3 and Claude Code 2.1.312. The universal installer `plugins@1.3.5` also installed exact copies using auto-detection and both explicit target modes. Package verification rebuilt the ZIPs, checked file bytes, paths, permissions and CRCs with an independent reader, and ran both adapter scripts from extracted copies. See [native format limits](hooks.md#tested-codex-format-limitation).

Authenticated native Codex compaction delivered the router and asset guidance with the speed goal before and after the boundary. The release owner waived live Codex post-edit verification pending review of the modified definition, and live Claude Code verification pending login. Neither is counted as a pass. No trust setting was altered by these checks.

The source verifier checked all 142 public files at the commits in [the source lock](sources.lock.json) and one original local contribution against its digest. Public verification works without the private file and reports that omission. The strict release audit requires its verification record.

## Reproduce

Run from the checkout with Node 22+ and Python 3 for independent ZIP inspection. Use the same Node major and platform when comparing timings. Run `npm run check` under Node 22 and 24 on the release machine. Use a trusted full clone for the Git baseline.

```bash
npm ci
npm run generate
git diff --exit-code
npm run check
npm run eval:routing
npm run bench:hooks -- --baseline ab56187425a946a903f31de624a79c051296eb9e --assert-budgets
npm run verify:sources -- --original "$ORIGINAL_SKILL" --require-original
npm run build:release -- --submission --out validation/private/dist
npm run verify:release
npm install --prefix validation/private/host-clis --no-audit --no-fund @openai/codex@0.163.0 @anthropic-ai/claude-code@2.1.303
node scripts/smoke-host-loaders.mjs
node scripts/smoke-host-loaders.mjs --system
node scripts/smoke-installers.mjs
```

Follow [labs](../labs/README.md) and [evaluations](../evals/README.md) for controlled experiments and model work. With authorized logged-in hosts and reviewed hooks, `node scripts/smoke-native-hosts.mjs` checks a real scratch edit and `node scripts/check-native-compaction.mjs` checks actual compaction. Append `codex` or `claude` to select one. The [release checklist](release-checklist.md) explains strict and waived checks.
