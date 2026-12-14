import assert from 'node:assert/strict';
import { stats } from '../scripts/shared.mjs';

const metrics = {
  loading: ['primaryMs', 'pageReadyMs'],
  assets: ['imageBytes', 'imageDecodeMs'],
  interaction: ['acknowledgmentProxyMs', 'completionMs', 'maxInteractionLongTaskMs'],
};

export function summarize(runs, budgets, samples) {
  const summary = [],
    checks = [];
  assert.deepEqual(
    Object.keys(budgets).sort(),
    Object.keys(metrics).sort(),
    'Missing or unexpected scenario'
  );
  assert.ok(Number.isInteger(samples) && samples > 0);
  assert.equal(
    runs.length,
    samples * Object.keys(budgets).length * 2,
    'Incomplete trials or unexpected records'
  );
  for (const [scenario, config] of Object.entries(budgets)) {
    const definitions = [config, ...(config.guards ?? [])];
    assert.equal(new Set(definitions.map((d) => d.metric)).size, definitions.length, 'Duplicate metric');
    for (const { metric, maximum } of definitions) {
      assert.ok(metrics[scenario].includes(metric), 'Unsupported ' + scenario + ' metric ' + metric);
      assert.ok(Number.isFinite(maximum) && maximum >= 0, 'Invalid ceiling');
      function collect(variant) {
        const group = runs.filter((r) => r.scenario === scenario && r.variant === variant);
        assert.equal(group.length, samples, 'Incomplete trials');
        assert.deepEqual(
          group.map((r) => r.iteration).sort((a, b) => a - b),
          Array.from({ length: samples }, (_, i) => i),
          'Repeated or missing trial'
        );
        const values = group.map((r) => r[metric]);
        assert.ok(
          values.every(
            (v) => Number.isFinite(v) && v >= 0 && (v !== 0 || metric === 'maxInteractionLongTaskMs')
          ),
          'Missing or invalid metric ' + metric
        );
        return stats(values);
      }
      const baseline = collect('baseline'),
        improved = collect('improved');
      summary.push({
        scenario,
        metric,
        baseline,
        improved,
        medianReductionPercent:
          baseline.median > 0 ? ((baseline.median - improved.median) / baseline.median) * 100 : null,
      });
      checks.push({ scenario, metric, actual: improved.median, maximum, passed: improved.median <= maximum });
    }
  }
  return { summary, checks };
}
