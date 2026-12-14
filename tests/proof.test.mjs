import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { proveSpeedup } from '../plugins/performance-engineering/scripts/prove-speedup.mjs';
import { scan, sorted, indexed, direct, workload } from '../labs/report-lookup.mjs';
import { plugin, skills } from '../scripts/shared.mjs';
import { handleHook } from '../plugins/performance-engineering/scripts/engine.mjs';

function example() {
  const arm = (ms, i) => ({
    conditions: 'fixed',
    workload: '500 rows',
    ms,
    evidence: 'raw-' + i + '-' + ms,
    attempted: 500,
    completed: 500,
    errors: 0,
    checks: { functionality: true, accuracy: true, reliability: true, scope: true },
  });
  return {
    journey: 'complete export',
    command: 'run experiment',
    baselineRevision: 'a',
    candidateRevision: 'b',
    precisionMs: 0.01,
    approaches: [
      { method: 'index', evidence: 'trace-1' },
      { method: 'sort', evidence: 'trace-2' },
    ],
    pairs: Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      order: i % 2 ? 'AB' : 'BA',
      baseline: arm(2000 + i, i),
      candidate: arm(10, i),
    })),
  };
}
test('100× requires reproducibility, timer margin and all guards', () => {
  const ex = example(),
    result = proveSpeedup(ex);
  assert.equal(result.status, 'observed-100x');
  assert.equal(result.baselineMs.median, 2002.5);
  assert.equal(result.targetMs, 20.025);
  assert.equal(result.factor, 200.25);
  ex.pairs[0].candidate.ms = 20;
  assert.equal(proveSpeedup(ex).status, 'inconclusive');
  const near = example();
  for (const p of near.pairs) {
    p.candidate.ms = 20.03;
  }
  assert.equal(proveSpeedup(near).status, 'inconclusive');
  for (const change of [
    (e) => e.pairs.pop() && e.pairs.pop(),
    (e) => (e.pairs[3].id = '1'),
    (e) => e.pairs.forEach((p) => (p.order = 'AB')),
    (e) => (e.pairs[1].candidate.evidence = e.pairs[0].candidate.evidence),
    (e) => (e.pairs[1].candidate.conditions = 'warm'),
    (e) => (e.pairs[1].candidate.workload = '1 row'),
    (e) => (e.pairs[1].candidate.completed = 499),
    (e) => (e.pairs[1].candidate.errors = 1),
    (e) => (e.pairs[1].candidate.checks.accuracy = false),
    (e) => delete e.pairs[0].baseline.checks.scope,
    (e) => (e.pairs[0].candidate.ms = 0),
    (e) => (e.pairs[0].baseline.ms = Infinity),
    (e) => (e.precisionMs = 10),
    (e) => e.approaches.pop(),
    (e) => (e.approaches[0].method = 'SORT'),
    (e) => (e.candidateRevision = 'a'),
    (e) => (e.floor = { ms: 500, constraint: 'contradicted', evidence: 'record' }),
  ]) {
    const invalid = example();
    change(invalid);
    assert.throws(() => proveSpeedup(invalid));
  }
});
test('a shortfall is distinct from a conditional bound and has an enforceable CLI exit', (t) => {
  const ex = example();
  for (const pair of ex.pairs) pair.candidate.ms = 455;
  assert.equal(proveSpeedup(ex).status, 'below-target');
  assert.equal(proveSpeedup(ex).conditionalBound, undefined);
  ex.floor = { ms: 120, constraint: 'required serial wait', evidence: 'protocol' };
  assert.ok(proveSpeedup(ex).conditionalBound.excludesTargetIfProven);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'proof-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'input.json');
  fs.writeFileSync(file, JSON.stringify(ex));
  assert.equal(
    spawnSync(process.execPath, [path.join(plugin, 'scripts/prove-speedup.mjs'), file, '--require-10x'])
      .status,
    2
  );
  for (const [record, code] of [
    [ex, 1],
    [{}, 2],
    [example(), 0],
  ]) {
    fs.writeFileSync(file, JSON.stringify(record));
    const r = spawnSync(process.execPath, [
      path.join(plugin, 'scripts/prove-speedup.mjs'),
      file,
      '--require-100x',
    ]);
    assert.equal(r.status, code);
  }
});
test('all direct skill entries and host guidance carry the proof requirement', (t) => {
  for (const name of skills) {
    const body = fs.readFileSync(path.join(plugin, 'skills', name, 'SKILL.md'), 'utf8');
    assert.match(body, /100× faster.*hundredfold\.md/);
  }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'proof-hook-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cwd = path.join(root, 'app');
  fs.mkdirSync(cwd);
  for (const host of ['claude', 'codex'])
    for (const [hook_event_name, extra] of [
      ['SessionStart', {}],
      ['UserPromptSubmit', { prompt: 'Maak dit 100× sneller.' }],
      [
        'PostToolUse',
        { tool_name: 'Edit', tool_input: { file_path: 'style.css', new_string: 'will-change: transform' } },
      ],
    ]) {
      const response = handleHook(
        { cwd, hook_event_name, session_id: 'proof', ...extra },
        { host, pluginRoot: plugin, dataRoot: root }
      );
      assert.match(response, /100× faster/);
    }
});
test('scan, ordered lookup and index preserve whole report semantics', () => {
  for (const size of [0, 1, 7, 500]) {
    const { rows, ids, expected } = workload(size);
    for (const run of [scan, sorted, indexed, direct]) {
      assert.equal(run(rows, ids, 'current'), expected);
      assert.equal(run(rows, [0, 0, 1], 'absent'), '[null,null,null]');
    }
  }
});
test('direct indexing preserves first-row semantics and falls back on sparse keys', () => {
  const rows = [
    { id: 0, title: null, tenant: 7 },
    { id: 0, title: 'later', tenant: 7 },
    { id: 1000000000, title: 'sparse', tenant: 7 },
  ];
  for (const inputs of [rows, rows.slice(0, 2)]) {
    for (const run of [scan, sorted, indexed, direct])
      assert.equal(
        run(inputs, [0, 1000000000], 7),
        JSON.stringify([null, inputs.length === 3 ? 'sparse' : null])
      );
  }
});
