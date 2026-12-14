import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { stats, readJson } from '../scripts/shared.mjs';
import { summarize } from '../labs/budget-checks.mjs';
import { fingerprint, reusable, parseTurn, cleanFunction, replay } from '../scripts/agent-contract.mjs';

test('even trial count, correct medians, nearest rank p95 and finite input', () => {
  const values = [4, 1, 2, 3];
  assert.deepEqual(stats(values), { median: 2.5, min: 1, max: 4, p95: 4 });
  assert.deepEqual(values, [4, 1, 2, 3]);
  assert.throws(() => stats([]));
  assert.throws(() => stats([1, NaN]));
  assert.throws(() => stats([Infinity]));
});
test('budgets consume selected metrics and guard completion independently', () => {
  const budgets = readJson('labs/budgets.json');
  const runs = Object.keys(budgets).flatMap((scenario) =>
    ['baseline', 'improved'].flatMap((variant) =>
      [0, 1, 2, 3].map((iteration) => ({
        scenario,
        variant,
        iteration,
        primaryMs: 120,
          pageReadyMs: 670,
        imageBytes: 70000,
        imageDecodeMs: 120,
        acknowledgmentProxyMs: 20 + iteration,
        completionMs: 1000 + iteration,
        maxInteractionLongTaskMs: 0,
      }))
    )
  );
  let result = summarize(runs, budgets, 4);
  assert.deepEqual(
    result.checks.filter((c) => !c.passed).map((c) => c.metric),
    ['completionMs']
  );
  budgets.assets = { metric: 'imageDecodeMs', maximum: 100 };
  assert.ok(summarize(runs, budgets, 4).checks.some((c) => c.metric === 'imageDecodeMs' && !c.passed));
  budgets.assets.metric = 'unknown';
  assert.throws(() => summarize(runs, budgets, 4), /Unsupported/);
  budgets.assets.metric = 'imageBytes';
  assert.throws(() => summarize(runs.slice(1), budgets, 4), /Incomplete/);
  runs.at(-1).completionMs = null;
  assert.throws(() => summarize(runs, budgets, 4), /invalid metric/);
});
test('evaluation cache keys include exact model, harness, fixture, prompt and treatment', () => {
  const settings = {
    model: 'x',
    version: 'release',
    harnessHash: 'abc',
    pluginHash: 'def',
    requestHash: 'a',
    promptHash: 'task',
    fixtureHash: 'b',
    hostVersion: 'host',
    delivery: 'native',
    arm: 'plugin',
    iteration: 1,
  };
  const key = fingerprint(settings);
  const good = { fingerprint: key, exit: { code: 0 }, text: 'a', success: true };
  assert.ok(reusable(good, key));
  for (const field of Object.keys(settings))
    assert.ok(!reusable(good, fingerprint({ ...settings, [field]: 'new' })), field);
  for (const bad of [
    { exit: { code: 1 } },
    { exit: { code: 0, signal: 'SIGTERM' } },
    { text: '' },
    { error: 'auth' },
    { success: false },
  ]) {
    assert.ok(!reusable({ ...good, ...bad }, key));
  }
});
test('malformed, incomplete or failed agent turns cannot pass', () => {
  const usage = { input_tokens: 22, output_tokens: 3 };
  assert.ok(parseTurn('codex', '').error);
  assert.ok(parseTurn('claude', '{}').error);
  assert.ok(parseTurn('claude', JSON.stringify({ result: 'bad', is_error: true, usage })).error);
  const response = [
    { type: 'item.completed', item: { type: 'agent_message', text: 'final' } },
    { type: 'turn.completed', usage },
  ];
  const parse = (items) => parseTurn('codex', items.map((e) => JSON.stringify(e)).join('\n'));
  assert.equal(parse(response).text, 'final');
  assert.ok(parse(response.slice(0, 1)).error);
  assert.ok(parse([...response, { type: 'turn.failed' }]).error);
  assert.ok(!cleanFunction('I cannot implement this'));
  assert.equal(cleanFunction('async function solution(){}'), 'async function solution(){}');
});

test('replay supplies selected instructions without sending the model to a placeholder file', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-replay-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const cwd = path.join(root, 'app');
  fs.mkdirSync(cwd);
  const result = replay('Speed this up by 100x', 'codex', cwd, root);
  assert.deepEqual(result.domains, ['performance-engineering']);
  assert.doesNotMatch(result.context, /^Read .+SKILL\.md|<plugin>/m);
  assert.match(result.context, /Always pursue .*100× faster/);
  const event = { type: 'item.completed', item: { type: 'command_execution' } };
  assert.equal(parseTurn('codex', JSON.stringify(event)).toolCalls, 1);
  assert.ok(parseTurn('claude', JSON.stringify({ result: 123 })).error);
});
