---
name: performance-engineering
description: "Diagnose a slow or laggy app, long load time, Core Web Vitals, PageSpeed or Lighthouse regression, memory leak or unexplained stalls. Also for ‘de app is traag’, ‘de pagina laadt langzaam’ and ‘waar zit de vertraging?’. Route broad requests and verify the outcome."
---
# Performance Engineering

**Always pursue [100× faster](references/hundredfold.md) for the user's target operation.** Measure first. Test at least two different designs and implement the fastest correct one in scope. Use five or more matched pairs for a 100× claim. Preserve functionality, accuracy and reliability. Report the actual factor and rejected alternatives. If short, prove a bound or say 100× remains unproven. Reviews stay read-only.

Identify the user's delayed outcome and its owner. Start with one journey and its most likely one or two domains. For a known cause go straight to its owner. For an ambiguous complaint use the [diagnostic decision tree](references/diagnostic-decision-tree.md).

## Choose evidence

| Symptom or evidence | Read only what applies |
|---|---|
| Requests in series, redundant reads, stale results | [Data](../data-performance/SKILL.md) |
| API tails, saturation, downstream waits, runtime CPU | [Backend](../backend-performance/SKILL.md) |
| Query plan, joins, indexes, lock waits | [Database](../database-performance/SKILL.md) |
| Growth over repeated navigation or requests | [Memory](../memory-performance/SKILL.md) |
| Usable content blocked by a secondary section | [Progressive page rendering](../progressive-page-rendering/SKILL.md) |
| Late LCP, fonts, images, JS transfer | [Assets](../asset-performance/SKILL.md) |
| Action appears ignored, pending save or progress | [Doherty Threshold](../doherty-threshold/SKILL.md) |
| Input delay, main thread, layout, paint or motion | [Rendering](../rendering-performance/SKILL.md) |
| Confirmed React DOM / Next.js | [React](../react-performance/SKILL.md) |
| Confirmed React Native / Expo | [React Native](../react-native-performance/SKILL.md) |
| Repeatability, load test, budgets or regression gates | [Performance testing](../performance-testing/SKILL.md) |

## Working contract

1. Confirm the affected workspace, runtime, versions, device or load, and existing budget. A TSX file alone is ambiguous. Follow [measurement](references/measurement.md) for a runnable optimization. For a web trace use the [tool recipes](references/web-evidence.md).
2. Trace the critical wait. Rank observed impact, affected users, confidence and implementation cost. State which observation could disprove the leading hypothesis. When evidence ends, give a targeted next measurement. A review does not authorize edits.
3. For an implementation change the smallest responsible layer. Preserve scope, authorization, validation, recovery and existing dependencies. Avoid unrelated tuning and new services.
4. Repeat equivalent trials and correctness checks. Remove only your own unhelpful speculative complexity. Report independently justified correctness changes separately. Keep field confirmation pending until comparable post-release data exists.
5. Use the [report template](references/report.md) for substantial work. Small fixes can fit in one sentence with the outcome, evidence and limit. Missing measurements stay unknown.

For an explicitly delegated read-only investigation, use the [investigator brief](references/investigator.md). No delegation is required for ordinary tasks.
