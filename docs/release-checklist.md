# Performance Engineering 1.0.0 release checklist

The milestones below describe one release cycle. The [validation report](validation-v1.0.0.md) covers the evidence, including unsuccessful trials. The [release assets](https://github.com/LeonardSEO/performance-engineering/releases/tag/v1.0.0) carry the final commit-specific audit. A waived live check has no pass result.

## 0.2.2 • Routing, overhead and evaluation integrity

- [x] Separate strong technical symptoms and context-dependent language. Cover duration, perceived lag, profile, startup, CLS, INP, cache, loading, Dutch complaints, exclusions and unrelated editing.
- [x] Parse complete tasks, attachment-first prompts, fenced code, desktop headers, nested workspaces and platform precedence. Keep explicit intent ahead of incidental source.
- [x] Evaluate 248 balanced English and Dutch inputs with 104 expected silences, precision and recall per domain and language, 26 earlier prompts, README examples and complete model requests.
- [x] Route changed lines and structured file evidence. Exclude unchanged patch context, cosmetic edits, generated files, unknown shell side effects and unrelated markup. Add notebook matching and remove Bash from both adapters.
- [x] Avoid state on irrelevant events and writes for duplicates. Drop the unused active flag, preserve version 1 records, exercise contention, pruning, expiry, opt-out and compaction.
- [x] Measure fresh process time, empty process controls, internal work, skipped starts and state operations for both releases. Keep slower observations.
- [x] Fix budget field selection, missing or duplicated samples, even medians, failure propagation, stale evaluation reuse and provenance verification.

## 0.3.0 • Diagnosis and context

- [x] Add Dutch and English trigger descriptions and UI prompts to all nine existing skills. Use a short decision tree, prioritized hypotheses, selective links and one reporting template.
- [x] Make 100× the default goal in direct skills, startup, prompt routing and edit guidance. Require an initial baseline, alternative designs, complete work, equal outputs, measured results, and a defensible ceiling or an explicit unknown.
- [x] Cover Lighthouse, attribution builds of web-vitals, LoAF, field evidence via CrUX and PSI, Server-Timing, INP phases and trace interpretation.
- [x] Cover scoped requests, retries, backpressure, deduplication, partial failure, large datasets, pagination, multi-writer recovery, receipt replay and lost replies.
- [x] Cover immediate feedback, safe optimistic edits, completion, offline drafts, cold entry, refresh, incomplete editors, page patterns and real history restoration.
- [x] Cover critical path, speculation, service workers, bundle inspection, CSS, delivery and caches. Add Vue/Nuxt, Svelte and Angular guidance for assets and rendering.
- [x] Cover render scheduling, React profiling, Next.js boundaries, release-device React Native diagnostics, server runtimes, distributed waits and cloud startup.
- [x] Add the optional read-only investigator and a portable brief. Update the artwork to distinguish hosts from agents.

## 0.4.0 • Specialists

- [x] Memory covers three-snapshot retention, listener and resource ownership, RSS, native allocations, browsers, servers and devices.
- [x] Database covers PostgreSQL and MySQL plans, aggregate and slow-query evidence, indexes, ORM work, cursors, lock waits and transaction costs.
- [x] Performance testing covers repeatable baselines, browser evidence, load generation, k6, autocannon, wrk, comparison statistics and regression guards.
- [x] Register all twelve names, UI metadata and local references, including the offline proof calculator and positive and negative controls.

## 1.0.0 • Release gate

- [x] Validate functionality, measurement contracts and the full package with Node 22 and 24. Keep runtime dependencies at zero.
- [x] Exercise browser completion and correctness budgets, HTTP writes and validators, bfcache on account change and sign-out, plus the reference implementation controls.
- [x] Verify pinned public source files and the original local contribution by digest. Preserve attribution and licenses without redistributing the private source.
- [x] Verify the universal installer, explicit hosts, pinned and system native loaders, native and portable ZIPs, contents, checksums and a clean rebuild.
- [x] Run paired Codex reviews and implementation tasks, inspect generated functions, run independent browser checks, retain the first failure and repeat after the targeted repair.
- [x] Verify native Codex startup, prompt delivery, compaction, restored guidance and an independently measured goal chosen without a factor in the task.
- [ ] **Waived for this release.** Live Codex post-edit delivery needs the changed definition to be reviewed in `/hooks`. The adapter, fixtures and extracted-package tests cover its output without making a native delivery claim.
- [ ] **Waived for this release.** Claude Code requires an authenticated local session for paired turns, actual post-edit delivery and compaction. CLI validation and isolated installation are covered.
- [x] Provide a six-job Node/OS matrix, three native loader jobs, two separately dispatched lab jobs and a release audit tied to the exact Git revision. The audit checks the actual run outcomes at publication.

## Reproduction and publication

Use a fresh checkout. Run `npm ci`, `npm run generate` and `git diff --exit-code`. Run `npm run check` with Node 22 and 24. Then follow the commands in [validation](validation-v1.0.0.md). Generated work stays under `validation/private/`. The [evaluation guide](../evals/README.md) explains the authenticated steps and manual source review.

```bash
npm run release:check -- --local
npm run export:evidence -- --reviewed
npm run release:check -- --checks-run "$CHECKS_RUN" --labs-run "$LABS_RUN"
```

The strict default requires both hosts. The two approved exceptions for this publication are `--waive-claude` and `--waive-codex-write`. Each leaves a visible `waived` record and `allChecksPassed: false`. Never infer approval from an unavailable host. Before publication verify the matching clean commit, workflow job set and artifact hashes. The release checker never pushes, creates a tag or publishes by itself.
