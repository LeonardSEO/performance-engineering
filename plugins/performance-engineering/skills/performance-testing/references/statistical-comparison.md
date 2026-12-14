# Compare without hiding variance

Keep paired observations in order. Sort a copy for summary statistics. For even counts average the middle pair. Report median, min/max and number of successful and attempted samples. Name the percentile definition, for example nearest rank `ceil(p × n)` with one-based indexing. Report sample sizes per cohort. Pool raw requests or merge compatible histograms, never average percentiles.

For a lower-is-better metric report absolute change `after − before` and percent reduction `100 × (before − after) / before` only for positive baselines. Show direction explicitly. Compute per-pair deltas when runs are matched. Ratios of group medians and median paired savings answer different questions.

Example. Baseline 100, 103, 140 ms and candidate 101, 102, 137 ms yield medians 103 and 102 ms. A one-millisecond difference amid this spread warrants more observations and a check for environment drift. Report inconclusive if uncertainty remains. For enough independent pairs, a paired bootstrap interval can quantify uncertainty. Preserve repeated observations from the same user or session as a cluster.

Do not mix lab medians, field p75 or server p95. Compare equivalent windows, device segments and release exposure. State missing coverage, sampling changes and rollout overlap.
