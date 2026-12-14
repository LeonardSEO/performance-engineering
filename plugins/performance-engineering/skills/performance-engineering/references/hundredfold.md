# Pursue 100× and prove the result

**Every performance optimization starts with a 100× speed target for the user's actual operation.** Treat a smaller explicit budget as an acceptance threshold while still investigating the 100× opportunity within scope. Preserve the user's explicit limits. Respect review-only requests. Never replace the work with a stronger prompt and stop.

## 1. Freeze the claim

Write the starting event, meaningful end event, metric, input size and distribution, hardware, software, concurrency, cache state, correctness oracle and stop conditions before changing code. Example: “Reduce median time from submitting this 20,000-row report to a complete, validated export from 8,000 ms to 80 ms under the same conditions.” Measure first. Calculate the target from the measured baseline. For fixed successful work use `before time / after time`. For throughput use `after / before` at the same resources, latency and error limits. A 100× latency speedup requires a 99% reduction.

Preserve functionality, accuracy, reliability, accessibility, authorization, privacy, durability and output semantics. Include all required work and retries. Do not shift the endpoint from confirmed completion to acknowledgment, drop rows, silently lower quality, inflate the baseline or switch to warm cache. If the task is specifically feedback, measure acknowledgment and independently guard final completion. Fewer renders, bytes, requests, allocations or instructions are diagnostic measures. They do not prove elapsed speed.

## 2. Challenge the execution model

Trace the critical path and quantify overlap. Compare at least two fundamentally different approaches, including one that removes or reorganizes work. Consider changing complexity, transmission or data layout, coalescing repeated work, pushing down a projection, or moving independent work off a serial path. Look beyond local tuning. Prototype feasible alternatives in isolation. Record the evidence or concrete constraint for any rejected approach. Test expensive assumptions first.

Implement the highest-impact authorized approach. Measure the new bottleneck and iterate across layers while a credible remaining change can improve the outcome. Keep the fastest reproducibly correct result. Discard only your own unsuccessful experiments. A rewrite, migration or unsafe rollout still needs its normal authorization. Avoid adding complexity for a difference within noise.

## 3. Prove what happened

For a 100× claim run at least five independent matched pairs, alternating AB/BA or randomizing order with recorded balance. Increase samples when noisy. Keep raw values, commands, revisions, seed, conditions, timing resolution, failures and completed work counts. Profile in a separate run. Use the same representative release settings on each side. Check saturation of the load generator and verify the outputs, error rate and tail latency alongside speed. For tiny operations batch an equal number above timer resolution, consume results and separately measure the full journey. Avoid cherry-picking. See [comparison methods](../../performance-testing/references/statistical-comparison.md).

For fixed-work latency the installed **optional** helper runs locally with Node. Use the plugin root as the working directory or resolve the script path from this reference. It checks declared trials only. For field, throughput and tail studies use the appropriate workload methodology rather than feeding unrelated values into it.

```sh
node scripts/prove-speedup.mjs /path/to/evidence.json --require-100x
```

Use [the input guide](speedup-input.md). Inspect the raw evidence yourself. A ratio that straddles the target after timing uncertainty is inconclusive. An unsupported timing, unverified invariant, failed run or mismatched workload cannot prove success.

## 4. Bound a shortfall

Separate “below target in these tests” from “impossible under these constraints.” Establish a lower bound L on unavoidable end-to-end time with the same contract. Then speedup ≤ baseline / L. For example, a **required** 120 ms protocol wait in a 2,000 ms journey caps it at about 16.7× only if the wait cannot be overlapped, bypassed or precomputed under that contract. A measured 120 ms call alone does not establish such a bound. Cite the protocol, physics, minimum data volume at a verified maximum rate or formal dependency argument. Challenge whether a different algorithm can remove the bound.

If only fraction f is changeable, the ideal local speedup limit is 1/(1−f). This constrains that approach alone. Use it to seek larger changes. If no hard lower bound is available, state “100× not demonstrated”, report the best verified factor, rejected alternatives and the next unresolved experiment. Never claim a global maximum from a finite search.

## 5. Report

Give the target, actual factor, absolute timings, sample count and range, commands, work and correctness checks, alternatives tried, remaining bottleneck and strength of any bound. State “unmeasured” when execution is unavailable and supply a runnable plan. Never claim success from a source review. Use the [report](report.md) and make the winning case a regression test when in scope.
