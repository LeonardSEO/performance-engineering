![Performance Engineering. Twelve skills, two hosts, three advisory hooks and zero runtime package dependencies.](assets/banner.svg)

[![Checks](https://github.com/LeonardSEO/performance-engineering/actions/workflows/checks.yml/badge.svg)](https://github.com/LeonardSEO/performance-engineering/actions/workflows/checks.yml)
[![Release](https://img.shields.io/github/v/release/LeonardSEO/performance-engineering?color=c4fa75)](https://github.com/LeonardSEO/performance-engineering/releases/latest)
[![MIT license](https://img.shields.io/badge/license-MIT-c4fa75)](LICENSE)

**Ask for a faster app. The plugin gives Codex and Claude Code a 100× target and makes the evidence part of the task.**

Performance Engineering 1.0.0 has one router, eleven specialists and three advisory hooks. Describe the problem in English or Dutch. The workflow identifies what the user is waiting for, measures the baseline, tries different designs and implements the fastest verified option in scope. It protects functionality, accuracy, authorization and reliability.

[Install](#install) · [Choose a skill](#twelve-skills) · [Check a 100× claim](#prove-the-speedup) · [Read the evidence](docs/validation-v1.0.0.md) · [Release status](docs/release-checklist.md)

## How it works

> De rapportage is langzaam. Zorg dat het volledige rapport sneller klaar is en bewijs wat de wijziging oplevert.

At **8 seconds** for the complete report, the target is **80 ms**, even when the user gives no factor. Compare at least two designs, for example replacing repeated scans with an index or changing the data layout. Include setup, serialization and required writes in the timer. Verify equivalent output and failures. Recheck the new bottleneck if the first improvement falls short.

A faster acknowledgment is useful for feedback. It cannot establish earlier completion of the report. If the contract requires 120 ms before any valid completion, that rule caps this example at about 66.7×. A dependency that happened to take 120 ms in one trace gives no such proof. With no demonstrated bound, report the best verified factor and what remains unknown. Review-only requests remain read-only.

## Install

To install the version available from GitHub, let the installer detect supported hosts.

```bash
npx plugins add LeonardSEO/performance-engineering
```

### Codex

```bash
npx plugins add LeonardSEO/performance-engineering --target codex
```

Open a new session and use `/hooks` to review the three hook definitions. Updated definitions can require renewed trust. You can also invoke the skills directly.

### Claude Code

```bash
npx plugins add LeonardSEO/performance-engineering --target claude-code
```

Open a new session or use the plugin reload flow.

<details>
<summary>Native marketplace installation</summary>

**Codex**

```bash
codex plugin marketplace add LeonardSEO/performance-engineering
codex plugin add performance-engineering@performance-engineering
```

**Claude Code**

```bash
claude plugin marketplace add LeonardSEO/performance-engineering
claude plugin install performance-engineering@performance-engineering
```

</details>

To try a **local checkout** before publication, run `npx plugins add .` from its root, or launch `claude --plugin-dir ./plugins/performance-engineering`. The native ZIP contains a plugin directory. The submission ZIP additionally contains the portable root manifest. Use the native package for the tested Codex hook loader. See [format compatibility](docs/hooks.md#tested-codex-format-limitation).

Use Node.js **22+** on the host’s execution PATH and a host with plugin and command-hook support. The runtime has **zero package dependencies**. It needs no separate service, MCP server or plugin API key. Model evaluations use your own host sessions. Development labs and packaging checks have separate prerequisites.

<a id="nine-skills-one-workflow"></a>
## Twelve skills

![The router leads to nine general domains and two framework specialists.](assets/skill-map.svg)

Start with the router for an unexplained delay, or go straight to the specialist that owns the bottleneck. All twelve entry points share the [100× workflow](plugins/performance-engineering/skills/performance-engineering/references/hundredfold.md). Load just the relevant diagnostic recipes.

| Skill | When to use it |
|---|---|
| [performance-engineering](plugins/performance-engineering/skills/performance-engineering/SKILL.md) | Diagnose a slow journey, isolate the critical wait and organize equivalent verification |
| [data-performance](plugins/performance-engineering/skills/data-performance/SKILL.md) | Remove request waterfalls, scope caches and reconcile concurrent reads and writes |
| [backend-performance](plugins/performance-engineering/skills/backend-performance/SKILL.md) | Break down API tails, pool waits, service dependencies and server resources |
| [progressive-page-rendering](plugins/performance-engineering/skills/progressive-page-rendering/SKILL.md) | Reveal ready sections and restore pages without showing stale account data |
| [asset-performance](plugins/performance-engineering/skills/asset-performance/SKILL.md) | Investigate LCP, discovery, images, fonts, bundles, compression and HTTP caching |
| [doherty-threshold](plugins/performance-engineering/skills/doherty-threshold/SKILL.md) | Acknowledge actions, show truthful progress and recover failed changes |
| [rendering-performance](plugins/performance-engineering/skills/rendering-performance/SKILL.md) | Trace INP, layout, paint, scrolling, motion and main-thread scheduling |
| [memory-performance](plugins/performance-engineering/skills/memory-performance/SKILL.md) | Find retaining paths and separate managed heap, native allocations and RSS |
| [database-performance](plugins/performance-engineering/skills/database-performance/SKILL.md) | Inspect plans, N+1, locks, indexes and deep pagination |
| [performance-testing](plugins/performance-engineering/skills/performance-testing/SKILL.md) | Design benchmarks, measure load, compare distributions and enforce budgets |
| [react-performance](plugins/performance-engineering/skills/react-performance/SKILL.md) | Analyze React and Next.js rendering, hydration and streaming using installed versions |
| [react-native-performance](plugins/performance-engineering/skills/react-native-performance/SKILL.md) | Profile startup, JS and UI frames, lists, memory and Hermes on release devices |

The optional [read-only investigator](plugins/performance-engineering/agents/perf-investigator.md) can review supplied evidence in Claude Code when explicitly requested. Other hosts can use the [same brief](plugins/performance-engineering/skills/performance-engineering/references/investigator.md) directly.

## Try it on a real problem

**Codex**

```text
Use $performance-engineering:performance-engineering to speed up this slow dashboard.
Preserve tenant isolation. Show me the measurements and any remaining limits.
```

**Claude Code**

```text
/performance-engineering:performance-engineering
Speed up this dashboard. Preserve tenant isolation and verify the full journey.
```

These everyday requests also exercise automatic routing.

- “Keep useful sections available while optional reports load.”
- “Make this toggle respond immediately and preserve the latest saved value when requests finish out of order.”
- “Find the actual LCP bottleneck and verify resource priorities.”
- “Profile this Next.js interaction before adding memoization.”
- “Investigate React Native startup using release-device evidence.”

## Prove the speedup

Use the [report template](plugins/performance-engineering/skills/performance-engineering/references/report.md). For fixed-work latency, the bundled offline calculator accepts [paired trial records](plugins/performance-engineering/skills/performance-engineering/references/speedup-input.md). Run from the installed plugin root.

```bash
node scripts/prove-speedup.mjs evidence.json --require-100x
```

It checks the declared work, conditions, timing uncertainty and correctness guards. It requires at least five matched pairs in both orders. Each timer-adjusted pair must reach 100× for that claim to pass. Exit 1 means the requested factor was unproven, exit 2 means invalid evidence. Inspect original data, trace attribution and lower-bound assumptions separately. A benchmark on one workload cannot guarantee the same result elsewhere.

From a source checkout, try both a successful optimization and a deliberately constrained operation with no extra packages.

```bash
npm run bench:speedup
npm run bench:bound
node plugins/performance-engineering/scripts/prove-speedup.mjs validation/private/speedup/direct.json
node plugins/performance-engineering/scripts/prove-speedup.mjs validation/private/bound/overlap.json
```

## Make every interaction count

![Acknowledge taps, show safe changes immediately, start useful work early, reveal stable skeletons and show truthful progress.](assets/interaction-playbook.svg)

The commonly cited 400 ms Doherty figure is a heuristic. Measure acknowledgment, usable results and persisted completion separately. Preserve recovery, keyboard access and reduced motion.

## Hooks that stay in scope

| Event | Behavior |
|---|---|
| `SessionStart` | A compact guide, the speed target and root-package detection |
| `UserPromptSubmit` | English or Dutch performance intent selects at most two skills |
| `PostToolUse` | Supported edits can introduce a newly relevant domain |

The hooks advise. They never run benchmarks, install packages, contact services, execute project code or write into your repository. They cap startup context at 1,000 characters, targeted advice at 3,000 and command time at two seconds. Irrelevant prompts skip state. Duplicate guidance does not rewrite it. Session restart or compaction restores eligibility. See [execution and privacy](docs/hooks.md).

To silence hooks while keeping the skills available, launch the host with `PERFORMANCE_ENGINEERING_HOOKS=off`. For example, use `PERFORMANCE_ENGINEERING_HOOKS=off codex` or `PERFORMANCE_ENGINEERING_HOOKS=off claude`. In PowerShell, set `$env:PERFORMANCE_ENGINEERING_HOOKS = "off"` first.

## Measured and reviewable

In a [synthetic 50,000-ID report](docs/validation-v1.0.0.md#default-100-target), Codex chose the 100× goal without a factor in the prompt. Indexing cut the median from 6,199.05 ms to 11.10 ms (558.47×). In a second experiment, a mandatory delay capped the possible gain at 1.76×. Each result applies to its specific workload.

- The [bilingual corpus](evals/bilingual.json) includes 248 prompts split evenly across English and Dutch, including 104 expected silences. The [legacy cases](evals/routing.json) remain separate.
- The [labs](labs/README.md) measure complete reports, page readiness, asset bytes, feedback, completion, history restoration and write recovery. The [agent evaluation](evals/README.md) checks model-produced solutions independently.
- The [validation report](docs/validation-v1.0.0.md) distinguishes observed gains, failed checks, host coverage and outstanding release gates. The [changelog](CHANGELOG.md) covers the single-cycle roadmap.

## Update or remove

Rerun the matching installer command to refresh a universal installation. Inspect the host’s plugin list before removing a registration made by another installer.

```bash
# Codex
codex plugin marketplace upgrade performance-engineering
codex plugin add performance-engineering@performance-engineering
codex plugin remove performance-engineering@performance-engineering

# Claude Code
claude plugin update performance-engineering@performance-engineering
claude plugin disable performance-engineering@performance-engineering
claude plugin uninstall performance-engineering@performance-engineering
```

## Contribute a measured improvement

```bash
npm ci
npm run generate
npm run check
npm run eval:routing
npm run bench:hooks -- --assert-budgets
npm run build:release -- --submission --out validation/private/dist
npm run verify:release
```

`plugin.meta.json` holds the identity and version. Generation synchronizes native manifests, hook configurations, marketplace catalogs and the portable export. The archive verifier also requires Python 3. See the [release checklist](docs/release-checklist.md) for other checks and [editable artwork](assets/README.md) for the diagrams.

## License and acknowledgments

Published by **Leonard van Hemert**, free of charge under the [MIT license](LICENSE).

Built on guidance from [Addy Osmani](https://github.com/addyosmani/web-quality-skills), [Vercel](https://github.com/vercel-labs/agent-skills), [Callstack](https://github.com/callstackincubator/agent-skills) and [Doherty Threshold](https://github.com/LeonardSEO/doherty-threshold). [Upstream licenses](licenses/) · [Pinned sources](docs/sources.lock.json).
