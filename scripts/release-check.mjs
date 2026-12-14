// Release evidence audit. Read-only apart from its own private status report.
// No model calls, installation, trust changes, publishing or tag creation.
import assert from 'node:assert/strict';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { measure } from '../labs/implementation-checks.mjs';
import { summarize } from '../labs/budget-checks.mjs';
import { proveSpeedup } from '../plugins/performance-engineering/scripts/prove-speedup.mjs';
import { fileHash, checkHash, verifyAgentRun, verifyScores, verifyWorkflow } from './evidence.mjs';
import { repo, meta, treeHash, skills, hash, readJson, writeJson } from './shared.mjs';

const flag = { type: 'boolean' },
  str = { type: 'string' };
const { values: args } = parseArgs({
  options: {
    local: flag,
    'waive-claude': flag,
    'waive-codex-write': flag,
    'checks-run': str,
    'labs-run': str,
  },
});
const folder = path.join(repo, 'validation/private'),
  read = (f) => readJson(path.join(folder, f + '.json'));
const candidate = treeHash();
const checks = [];
function gate(name, fn, waived = false) {
  if (waived) {
    checks.push({ name, status: 'waived' });
    return;
  }
  try {
    fn();
    checks.push({ name, status: 'passed' });
  } catch (e) {
    const reason =
      e.code === 'ENOENT'
        ? 'missing evidence'
        : e.code === 'ERR_ASSERTION'
          ? e.message.split('\n')[0].slice(0, 120)
          : 'invalid or unavailable evidence';
    checks.push({ name, status: 'blocked', reason });
  }
}
function current(r) {
  assert.equal(r.pluginVersion ?? r.version, meta.version, 'Version mismatch');
  assert.equal(r.pluginHash, candidate, 'Stale candidate');
  return r;
}
for (const v of [22, 24])
  gate('Node ' + v + ' checks', () => {
    const r = current(read('check-' + process.platform + '-node' + v));
    assert.equal(r.checkHash, checkHash(), 'Code or check definitions changed');
    assert.equal(r.totals.pass, r.totals.tests);
    assert.ok(r.totals.pass > 0 && r.node.startsWith('v' + v + '.'));
  });
gate('bilingual and legacy routing', () => {
  const r = current(read('routing'));
  assert.ok(r.bilingual.total >= 150 && r.bilingual.silent / r.bilingual.total >= 0.4);
  assert.equal(r.byLanguage.en.total, r.byLanguage.nl.total);
  assert.equal(r.legacy.total, readJson('evals/routing.json').length);
  assert.equal(r.bilingual.total, readJson('evals/bilingual.json').length * 2);
  for (const set of [r.bilingual, ...Object.values(r.byLanguage), r.legacy]) {
    assert.equal(set.passed, set.total);
    assert.deepEqual(set.errors, []);
  }
  for (const lang of Object.values(r.byLanguage))
    for (const name of skills) {
      const c = lang.counts[name];
      assert.ok(c.tp && c.precision === 1 && c.recall === 1);
    }
});
gate('locked source bytes', () => {
  const r = read('sources'),
    lock = readJson('docs/sources.lock.json');
  assert.equal(r.lockHash, hash(JSON.stringify(lock)));
  assert.equal(r.results.length, lock.sources.length);
  for (const source of lock.sources) {
    const row = r.results.find((s) => s.id === source.id);
    assert.ok(row.status === 'verified' && row.verified === source.file_count && !row.mismatches.length);
  }
});
gate('both extracted and rebuilt archives', () => {
  const r = current(read('dist/verification'));
  assert.deepEqual(
    r.results.map((x) => x.kind),
    ['native', 'submission']
  );
  for (const entry of r.results) {
    assert.ok(entry.verified && entry.repeatable);
    assert.equal(entry.sha256, fileHash(path.join(folder, 'dist', entry.name)));
  }
});
gate('isolated installers and loaders', () => {
  const r = current(read('installers/results'));
  assert.deepEqual(r.results.map((t) => t.target).sort(), ['auto', 'claude-code', 'codex']);
  for (const target of r.results) {
    assert.equal(target.exit, 0);
    const hosts = target.target === 'auto' ? ['codex', 'claude-code'] : [target.target];
    for (const host of hosts) {
      const inventory = target.inventories[host];
      assert.equal(inventory.installedHash, candidate);
      assert.deepEqual(inventory.skills, skills);
    }
  }
  const loader = current(read('native-loader-' + process.platform));
  assert.ok(
    loader.codexInstalledSkills === skills.length &&
      loader.claudeNativeValidation &&
      loader.claudeNativeInstallation
  );
});
gate('hook process budgets and silent state', () => {
  const r = current(read('hook-benchmark'));
  assert.equal(r.benchmarkHash, fileHash('scripts/benchmark-hooks.mjs'));
  assert.ok(r.samples >= 45 && r.errors === 0 && r.includesProcessStartup);
  assert.equal(r.checks.length, 6);
  assert.ok(r.checks.every((c) => c.passed && c.p95Ms < 100));
  assert.equal(r.quietStateChecks.length, 2);
  assert.ok(r.quietStateChecks.every((c) => c.passed));
  for (const name of ['codexBash', 'claudeBash'])
    assert.equal(r.results.candidate.events[name].processStarts, 0);
});
gate('browser completion and restoration', () => {
  const r = read('labs');
  assert.equal(r.version, meta.version);
  assert.ok(
    r.samplesPerVariant >= 5 && r.history.persisted && r.history.snapshotMasked && r.history.logoutRestored
  );
  const recomputed = summarize(r.runs, readJson('labs/budgets.json'), r.samplesPerVariant);
  assert.deepEqual(recomputed.checks, r.checks);
  assert.deepEqual(recomputed.summary, r.summary);
  assert.ok(r.checks.every((c) => c.passed) && Object.values(r.correctness).every(Boolean));
  assert.ok(
    r.runs.every(
      (t) =>
        t.shell &&
        t.optional === 'Optional content ready' &&
        (t.scenario !== 'interaction' || t.completedJobs === 120)
    )
  );
});
for (const [key, methods, source] of [
  ['speedup', ['sorted', 'indexed', 'direct'], 'labs/report-lookup.mjs'],
  ['bound', ['parallel', 'overlap'], 'scripts/benchmark-bound.mjs'],
])
  gate('proof ' + key, () => {
    const trials = read(key + '/trials'),
      results = read(key + '/results').results;
    assert.equal(trials.fixtureRevision ?? trials.revision, fileHash(source));
    assert.equal(results.length, methods.length);
    for (const method of methods) {
      const proof = read(key + '/' + method);
      const replay = proveSpeedup(proof);
      assert.deepEqual(
        results.find((r) => r.method === method),
        { method, ...replay }
      );
      const names = [key === 'speedup' ? 'scan' : 'serial', method];
      for (const [i, pair] of proof.pairs.entries())
        for (const [j, arm] of [pair.baseline, pair.candidate].entries()) {
          const raw = trials.raw.filter((row) => row.iteration === i && row.method === names[j]);
          assert.equal(raw.length, 1);
          assert.equal(raw[0].ms, arm.ms);
        }
      if (key === 'bound')
        assert.ok(replay.status === 'below-target' && replay.conditionalBound.excludesTargetIfProven);
    }
  });
gate('implementation scorer controls', () => {
  const r = read('calibration');
  assert.equal(r.checkHash, hash(measure.toString()));
  assert.equal(r.scorerHash, fileHash('scripts/benchmark-implementations.mjs'));
  assert.ok(r.complete && r.allCasesEvaluated && r.delivery === 'calibration');
  const controls = r.summary.filter((x) => x.arm === 'control');
  assert.equal(controls.length, readJson('evals/implementations.json').length + 1);
  assert.ok(controls.every((x) => x.correct));
});
for (const host of ['codex', 'claude']) {
  const skip = host === 'claude' && args['waive-claude'];
  gate(
    host + ' native post-edit hook',
    () => {
      const r = current(read('native-smoke/' + host));
      assert.ok(!r.error && r.expectedContent && r.receivedRenderingGuidance && r.responseHasRenderingSkill);
    },
    skip || (host === 'codex' && args['waive-codex-write'])
  );
  gate(
    host + ' native compaction',
    () => {
      const r = current(read('compaction/results').find((row) => row.host === host));
      assert.ok(
        r.nativeCompactionCompleted &&
          r.sessionStartOnCompact &&
          r.postCompactionAssetGuidance &&
          r.afterResponseHasAssetSkill
      );
      if (host === 'codex') assert.ok(r.initialGuidance && r.beforeResponseHasAssetSkill);
    },
    skip
  );
  for (const mode of ['review', 'implementation'])
    gate(
      host + ' ' + mode + ' pairs',
      () => {
        const name = mode === 'review' ? 'agent-evals' : 'implementation-evals';
        const run = current(read(name + '/run'));
        verifyAgentRun(run, host, mode, (dir) => read(name + '/' + dir + '/result'));
        if (mode === 'implementation') verifyScores(current(read(name + '/scores')), run, host);
      },
      skip
    );
}
gate('automatic 100x target on live Codex', () => {
  const r = current(read('speedup-codex/results'));
  assert.equal(r.fixtureHash, fileHash('labs/report-lookup.mjs'));
  assert.ok(r.receivedGoal && r.targetFactor >= 100 && r.results.length === 2);
  for (const row of r.results)
    assert.deepEqual(row, {
      method: row.method,
      ...proveSpeedup(read('speedup-codex/method-' + row.method)),
    });
});
let head;
if (!args.local) {
  const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  gate('clean committed revision', () => {
    head = git('rev-parse', 'HEAD');
    assert.equal(git('status', '--porcelain'), '', 'Uncommitted files');
  });
  for (const [key, workflow] of [
    ['checks-run', 'checks.yml'],
    ['labs-run', 'performance-labs.yml'],
  ]) {
    gate('GitHub ' + workflow, () => {
      assert.match(args[key] ?? '', /^[0-9]+$/, 'Supply --' + key);
      const endpoint = 'repos/' + new URL(meta.repository).pathname.slice(1) + '/actions/runs/' + args[key];
      const get = (url) =>
        JSON.parse(execFileSync('gh', ['api', url], { cwd: repo, encoding: 'utf8', timeout: 30000 }));
      verifyWorkflow(get(endpoint), get(endpoint + '/jobs?per_page=100').jobs, head, workflow);
    });
  }
}
const passed = checks.every((c) => c.status !== 'blocked');
const report = {
  version: meta.version,
  pluginHash: candidate,
  head,
  scope: args.local ? 'local' : 'release',
  runs: args.local ? undefined : { checks: args['checks-run'], labs: args['labs-run'] },
  passedRequired: passed,
  allChecksPassed: checks.every((c) => c.status === 'passed'),
  checks,
};
writeJson(path.join(folder, 'release-check.json'), report);
for (const c of checks) console.log(c.status.toUpperCase(), c.name, c.reason ?? '');
if (!passed) process.exitCode = 1;
