// Optional, offline evidence calculator. Never invoked by an advisory hook.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseArgs } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const positive = (n) => Number.isFinite(n) && n > 0;
const label = (s) => typeof s === 'string' && !!s.trim();
function summary(samples) {
  const v = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return { min: v[0], median: v.length % 2 ? v[mid] : v[mid - 1] / 2 + v[mid] / 2, max: v.at(-1) };
}

export function proveSpeedup(input) {
  const { journey, command, baselineRevision, candidateRevision, precisionMs, approaches, pairs, floor } =
    input;
  assert.ok(
    [journey, command, baselineRevision, candidateRevision].every(label),
    'Identify journey, command and revisions'
  );
  assert.notEqual(baselineRevision.trim(), candidateRevision.trim(), 'Identify distinct builds');
  assert.ok(positive(precisionMs), 'State positive timer uncertainty in milliseconds');
  assert.ok(
    Array.isArray(approaches) &&
      approaches.length >= 2 &&
      approaches.every((a) => label(a.method) && label(a.evidence)) &&
      new Set(approaches.map((a) => a.method.trim().toLowerCase())).size === approaches.length,
    'Document distinct approaches and evidence'
  );
  assert.ok(Array.isArray(pairs) && pairs.length >= 5, 'Supply at least five independent pairs');
  const orders = new Set(),
    ids = new Set(),
    observations = new Set(),
    before = [],
    after = [],
    conservative = [];
  for (const { id, order, baseline, candidate } of pairs) {
    assert.ok(label(id) && !ids.has(id.trim()), 'Unique trial IDs required');
    ids.add(id.trim());
    assert.ok(['AB', 'BA'].includes(order), 'Use AB or BA trial order');
    orders.add(order);
    for (const arm of [baseline, candidate]) {
      assert.ok(
        label(arm.conditions) && label(arm.workload) && label(arm.evidence),
        'Record conditions, workload and evidence per arm'
      );
      assert.ok(!observations.has(arm.evidence.trim()), 'Give each arm its own evidence reference');
      observations.add(arm.evidence.trim());
      assert.ok(positive(arm.ms) && arm.ms > precisionMs, 'Below timer resolution or invalid duration');
      assert.ok(
        Number.isSafeInteger(arm.attempted) &&
          arm.attempted > 0 &&
          arm.attempted === arm.completed &&
          arm.errors === 0,
        'Failed, omitted or incomplete work'
      );
      for (const check of ['functionality', 'accuracy', 'reliability', 'scope']) {
        assert.equal(arm.checks?.[check], true, 'Missing or failed ' + check + ' guard');
      }
    }
    for (const field of ['conditions', 'workload', 'attempted']) {
      assert.equal(baseline[field], candidate[field], 'Mismatched ' + field);
      assert.equal(baseline[field], pairs[0].baseline[field], 'Mixed cohorts: ' + field);
    }
    before.push(baseline.ms);
    after.push(candidate.ms);
    conservative.push((baseline.ms - precisionMs) / (candidate.ms + precisionMs));
  }
  assert.equal(orders.size, 2, 'Counterbalance trial order');
  const baseline = summary(before),
    candidate = summary(after);
  const factor = baseline.median / candidate.median;
  assert.ok(positive(factor), 'Invalid speed ratio');
  const targetMs = baseline.median / 100;
  const weakestPair = Math.min(...conservative);
  const upperMedianFactor = (baseline.median + precisionMs) / (candidate.median - precisionMs);
  assert.ok(positive(weakestPair) && positive(upperMedianFactor), 'Invalid timer-adjusted ratios');
  const outcome = {
    journey,
    pairs: pairs.length,
    baselineMs: baseline,
    candidateMs: candidate,
    targetMs,
    factor,
    weakestPairWithTimerAllowance: weakestPair,
    status: weakestPair >= 100 ? 'observed-100x' : upperMedianFactor >= 100 ? 'inconclusive' : 'below-target',
    scope:
      'Declared paired trials only. Review raw data, approach independence, guards and any bound separately.',
  };
  if (floor !== undefined) {
    assert.ok(
      positive(floor.ms) && label(floor.constraint) && label(floor.evidence),
      'Document the unavoidable cost and proof'
    );
    assert.ok(
      floor.ms <= Math.min(baseline.min, candidate.min) + precisionMs,
      'Floor contradicted by observations'
    );
    const upper = (baseline.median + precisionMs) / floor.ms;
    assert.ok(positive(upper));
    outcome.conditionalBound = { ...floor, upperFactor: upper, excludesTargetIfProven: upper < 100 };
  }
  return outcome;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { values, positionals } = parseArgs({
      options: { 'require-100x': { type: 'boolean' } },
      allowPositionals: true,
    });
    if (positionals.length !== 1) throw Error('Usage: node prove-speedup.mjs evidence.json [--require-100x]');
    const report = proveSpeedup(JSON.parse(fs.readFileSync(positionals[0], 'utf8')));
    console.log(JSON.stringify(report, null, 2));
    if (values['require-100x'] && report.status !== 'observed-100x') process.exitCode = 1;
  } catch (error) {
    console.error('Evidence rejected:', error.message);
    process.exitCode = 2;
  }
}
