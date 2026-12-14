// Opt-in development export of reviewed synthetic results only. Raw logs,
// process environments, arguments, temporary paths and failed replies stay private.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { repo, readJson, writeJson, meta, treeHash, stats, hash } from './shared.mjs';

assert.ok(
  process.argv.includes('--reviewed'),
  'Review all synthetic replies and benchmark inputs before exporting'
);
const dir = path.join(repo, 'validation/private');
const out = path.join(repo, 'validation', 'v' + meta.version);
const read = (name) => readJson(path.join(dir, name + '.json'));
function save(name, report) {
  const serialized = JSON.stringify(report);
  assert.doesNotMatch(
    serialized,
    /\/Users\/|\/var\/folders\/|\/home\/|[A-Z]:\\\\Users\\\\|\/tmp\/pe-|@[^ /"]+\.(?:org|com)\b/i,
    'Unreviewed identifiers in ' + name
  );
  writeJson(path.join(out, name + '.json'), report);
}
const current = treeHash();
const decision = read('release-check');
assert.ok(
  decision.passedRequired && decision.pluginHash === current,
  'Run the release audit on this build first'
);
save('local-checks', decision);
for (const source of [
  'routing',
  'labs',
  'sources',
  'calibration',
  'installers/results',
  'dist/verification',
  'speedup/results',
  'speedup/trials',
  'speedup/direct',
  'speedup/indexed',
  'speedup/sorted',
  'bound/results',
  'bound/trials',
  'bound/parallel',
  'bound/overlap',
  'speedup-codex/proposal',
  'speedup-codex/method-1',
  'speedup-codex/method-2',
  'speedup-codex/results',
  'speedup-codex/trials',
  'implementation-evals/scores',
  'hook-benchmark',
])
  save(source, read(source));
for (const file of fs
  .readdirSync(dir)
  .filter((f) =>
    /^(?:hook-benchmark-contended\w*|check-\w+-node\d+|native-loader-\w+(?:-system)?)\.json$/.test(f)
  )) {
  const name = file.slice(0, -5);
  const data = read(name);
  if (data.pluginHash === current) save(name, data);
}
const compactions = read('compaction/results').filter((r) => r.pluginHash === current && !r.error);
const writes = [];
for (const host of ['codex', 'claude']) {
  const report = read('native-smoke/' + host);
  if (!report.error && report.pluginHash === current) writes.push(report);
}
save('native', {
  version: meta.version,
  pluginHash: current,
  compactions,
  writes,
  waived: decision.checks.filter((c) => c.status === 'waived').map((c) => c.name),
});
for (const name of ['agent-evals', 'implementation-evals']) {
  const run = read(name + '/run');
  assert.equal(run.pluginHash, current);
  const rows = [];
  for (const entry of run.results.filter((r) => r.success)) {
    const { host, hostVersion, model, reportedModel, arm, iteration, domains, elapsedMs, textHash, usage } =
      entry;
    const file = host + '-' + entry.case + '-' + arm + (iteration ? '-' + (iteration + 1) : '');
    const data = read(name + '/' + file + '/result');
    assert.equal(hash(data.text), textHash);
    const response = data.text.replace(/\/(?:private\/)?var\/folders\/[^\s)]+?\/pe-eval-[\w-]+\/app\//g, '');
    rows.push({
      host,
      hostVersion,
      model,
      reportedModel,
      case: entry.case,
      arm,
      iteration,
      domains,
      elapsedMs,
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
      toolCalls: entry.toolCalls,
      taskHash: entry.promptHash,
      requestHash: entry.requestHash,
      originalTextHash: textHash,
      response,
    });
  }
  const summary = [];
  for (const host of new Set(rows.map((r) => r.host)))
    for (const arm of ['baseline', 'plugin']) {
      const group = rows.filter((r) => r.host === host && r.arm === arm);
      const agg = (key) => stats(group.map((r) => r[key]));
      summary.push({
        host,
        arm,
        turns: group.length,
        elapsedMs: agg('elapsedMs'),
        inputTokens: agg('inputTokens'),
        outputTokens: agg('outputTokens'),
      });
    }
  save(name + '/turns', {
    version: run.version,
    pluginHash: run.pluginHash,
    harnessHash: run.harnessHash,
    delivery: run.delivery,
    mode: run.mode,
    repeats: run.repeats,
    requested: run.expected,
    completed: rows.length,
    unavailableHosts: run.blocked.map((r) => r.host),
    redactions:
      'Temporary local fixture directory prefixes removed. Synthetic prompts and files are under evals/.',
    summary,
    rows,
  });
}
console.log('Exported reviewed evidence for', meta.version, current);
