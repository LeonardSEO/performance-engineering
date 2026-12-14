// Record an aggregate only after the actual validator and every test have passed.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { repo, meta, treeHash, writeJson } from './shared.mjs';
import { checkHash } from './evidence.mjs';

const file = path.join(
  repo,
  'validation/private/check-' + process.platform + '-node' + process.versions.node.split('.')[0] + '.json'
);
fs.rmSync(file, { force: true });
function invoke(args) {
  const run = spawnSync(process.execPath, args, { cwd: repo, encoding: 'utf8' });
  process.stdout.write(run.stdout ?? '');
  process.stderr.write(run.stderr ?? '');
  if (run.error) throw run.error;
  if (run.status !== 0) process.exit(run.status ?? 1);
  return run.stdout;
}
invoke(['scripts/validate.mjs']);
const tests = fs
  .readdirSync(path.join(repo, 'tests'))
  .filter((f) => f.endsWith('.test.mjs'))
  .sort();
assert.ok(tests.length);
const log = invoke(['--test', '--test-reporter=tap', ...tests.map((f) => path.join('tests', f))]);
const totals = Object.fromEntries(
  [...log.matchAll(/^# (tests|pass|fail|skipped|cancelled|todo) (\d+)\s*$/gm)].map(([, label, n]) => [
    label,
    Number(n),
  ])
);
assert.ok(
  totals.tests > 0 &&
    totals.fail === 0 &&
    totals.cancelled === 0 &&
    totals.todo === 0 &&
    totals.pass + totals.skipped === totals.tests
);
writeJson(file, {
  version: meta.version,
  pluginHash: treeHash(),
  checkHash: checkHash(),
  node: process.version,
  platform: process.platform,
  totals,
});
