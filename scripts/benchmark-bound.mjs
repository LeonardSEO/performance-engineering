// Negative control for the 100× protocol. The verifier, not an observed dependency
// duration, defines validity. The earliest legal completion is 120 ms after start.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { hash, writeJson, meta } from './shared.mjs';
import { proveSpeedup } from '../plugins/performance-engineering/scripts/prove-speedup.mjs';

const floorMs = 120;
const revision = hash(fs.readFileSync(new URL(import.meta.url)));
const dir = path.resolve('validation/private/bound');
const conditions = [
  process.version,
  process.platform,
  process.arch,
  'loopback-free synthetic clock contract',
].join(' / ');
const raw = [];
const now = () => process.hrtime.bigint();
const msSince = (start) => Number(now() - start) / 1e6;
async function waitUntil(start) {
  while (msSince(start) < floorMs) await delay(Math.max(1, Math.ceil(floorMs - msSince(start))));
}
async function run(method, iteration) {
  const start = now(),
    calls = [];
  const read = async (n) => {
    calls.push(n);
    await delay(n);
    return 2 * n;
  };
  // Every design obtains both independent results. Only overlap changes.
  let values;
  if (method === 'serial') {
    values = [await read(30), await read(55)];
    await waitUntil(now());
  } else if (method === 'parallel') {
    values = await Promise.all([read(30), read(55)]);
    await waitUntil(now());
  } else {
    [values] = await Promise.all([Promise.all([read(30), read(55)]), waitUntil(start)]);
  }
  const elapsed = msSince(start);
  assert.ok(elapsed >= floorMs, 'Premature result rejected');
  assert.deepEqual(calls, [30, 55]);
  assert.deepEqual(values, [60, 110]);
  raw.push({ iteration, method, calls, values, ms: elapsed });
}
const methods = ['serial', 'parallel', 'overlap'];
for (let i = 0; i < 6; i++)
  for (const method of i % 2 ? [...methods].reverse() : methods) await run(method, i);
writeJson(path.join(dir, 'trials.json'), { version: meta.version, conditions, revision, raw });
const results = [];
for (const method of methods.slice(1)) {
  const arm = (name, i) => ({
    conditions,
    workload: 'exactly 2 reads and validated completion',
    ms: raw.find((r) => r.iteration === i && r.method === name).ms,
    attempted: 2,
    completed: 2,
    errors: 0,
    checks: { functionality: true, accuracy: true, reliability: true, scope: true },
    evidence: 'trials.json#' + name + '-' + i,
  });
  const input = {
    journey: 'Start to accepted result under the mandatory 120 ms contract',
    command: 'npm run bench:bound',
    precisionMs: 0.001,
    baselineRevision: revision + '#serial',
    candidateRevision: revision + '#' + method,
    approaches: methods.slice(1).map((name) => ({ method: name, evidence: 'trials.json#' + name })),
    floor: {
      ms: floorMs,
      constraint: 'No valid output may be accepted earlier than 120 ms after start.',
      evidence: 'scripts/benchmark-bound.mjs checks elapsed >= floorMs on the complete operation.',
    },
    pairs: Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      order: i % 2 ? 'BA' : 'AB',
      baseline: arm('serial', i),
      candidate: arm(method, i),
    })),
  };
  writeJson(path.join(dir, method + '.json'), input);
  const proof = proveSpeedup(input);
  assert.equal(proof.status, 'below-target');
  assert.ok(proof.conditionalBound.excludesTargetIfProven);
  results.push({ method, ...proof });
  console.log(
    method,
    'measured',
    proof.factor.toFixed(3),
    'ceiling',
    proof.conditionalBound.upperFactor.toFixed(3)
  );
}
writeJson(path.join(dir, 'results.json'), { results });
