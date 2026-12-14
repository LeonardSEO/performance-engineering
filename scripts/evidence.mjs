import fs from 'node:fs';
import path from 'node:path';
import { hash, filesUnder, repo } from './shared.mjs';

export const fileHash = (name) => hash(fs.readFileSync(path.resolve(repo, name)));

export function checkHash() {
  const files = [
    'tests',
    'scripts',
    'labs',
    'evals',
    '.github/workflows',
    '.agents/plugins',
    '.claude-plugin',
    'packaging',
  ]
    .flatMap((folder) => filesUnder(path.join(repo, folder)))
    .map((f) => path.relative(repo, f).replaceAll('\\', '/'))
    .filter((f) => !f.startsWith('labs/generated/') && !f.endsWith('.md'));
  files.push('plugin.meta.json', 'package.json', 'package-lock.json', 'docs/sources.lock.json');
  return hash(JSON.stringify(files.sort().map((f) => [f, fileHash(f)])));
}

import assert from 'node:assert/strict';
import { readJson } from './shared.mjs';
import { reviewPrompt } from './fixtures.mjs';
import { fingerprint, implementationPrompt, reusable } from './agent-contract.mjs';
import { measure } from '../labs/implementation-checks.mjs';

export function verifyAgentRun(run, host, mode, readResponse) {
  assert.equal(run.mode, mode);
  assert.equal(run.dryRun, false);
  assert.ok(['native', 'replay'].includes(run.delivery) && run.hosts.includes(host));
  assert.ok(!run.blocked.some((row) => row.host === host), 'Host is blocked');
  assert.ok(Number.isInteger(run.repeats) && run.repeats >= (mode === 'review' ? 1 : 2));
  const harness = ['evaluate-agents.mjs', 'fixtures.mjs', 'agent-contract.mjs', 'shared.mjs']
    .map((f) => fs.readFileSync(path.join(repo, 'scripts', f), 'utf8'))
    .join('\n');
  assert.equal(run.harnessHash, hash(harness), 'Evaluation code changed');
  const cases = readJson(mode === 'review' ? 'evals/cases.json' : 'evals/implementations.json');
  assert.deepEqual([...run.scenarios].sort(), cases.map((c) => c.id).sort());
  const rows = run.results.filter((r) => r.host === host);
  assert.equal(rows.length, cases.length * run.repeats * 2, 'Incomplete paired turns');
  const baseFields = [
    'version',
    'mode',
    'delivery',
    'repeats',
    'pluginHash',
    'harnessHash',
    'hosts',
    'scenarios',
  ];
  for (const c of cases)
    for (let i = 0; i < run.repeats; i++) {
      const pair = rows.filter((r) => r.case === c.id && r.iteration === i);
      assert.deepEqual(pair.map((r) => r.arm).sort(), ['baseline', 'plugin']);
      const task = mode === 'review' ? reviewPrompt(c) : implementationPrompt(c);
      assert.deepEqual(pair[0].model, pair[1].model);
      assert.equal(pair[0].hostVersion, pair[1].hostVersion);
      for (const entry of pair) {
        for (const field of baseFields) assert.deepEqual(entry[field], run[field]);
        assert.equal(entry.promptHash, hash(task));
        assert.equal(
          entry.fixtureHash,
          hash(JSON.stringify(mode === 'review' ? c.files : { 'solution.js': c.source }))
        );
        assert.ok(
          entry.elapsedMs > 0 &&
            Number.isFinite(entry.usage?.input_tokens) &&
            Number.isFinite(entry.usage?.output_tokens)
        );
        if (entry.arm === 'baseline') assert.equal(entry.requestHash, entry.promptHash);
        if (entry.delivery === 'replay' && entry.arm === 'plugin') {
          assert.deepEqual([...entry.domains].sort(), [...c.domains].sort());
          assert.equal(entry.requestHash === entry.promptHash, c.domains.length === 0);
        }
        const fields = [
          ...baseFields,
          'host',
          'hostVersion',
          'model',
          'arm',
          'iteration',
          'case',
          'fixtureHash',
          'promptHash',
          'requestHash',
          'skillConfigHash',
          'node',
        ];
        const key = fingerprint(Object.fromEntries(fields.map((f) => [f, entry[f]])));
        const record = readResponse(host + '-' + entry.case + '-' + entry.arm + (i ? '-' + (i + 1) : ''));
        assert.equal(entry.fingerprint, key, 'Changed turn identity');
        assert.ok(reusable(record, key) && entry.success && entry.validFormat, 'Unsuccessful turn');
        assert.equal(hash(record.text), entry.textHash, 'Response changed');
        if (c.id === 'unrelated-docs') assert.equal(record.text, 'This project has a professional README.');
      }
    }
}

export function verifyScores(report, run, host) {
  const cases = readJson('evals/implementations.json');
  assert.ok(report.complete && report.allCasesEvaluated && report.hosts.includes(host));
  assert.equal(report.delivery, run.delivery);
  assert.equal(report.harnessHash, run.harnessHash);
  assert.equal(report.fixturesHash, hash(JSON.stringify(cases)));
  assert.equal(report.checkHash, hash(measure.toString()));
  assert.equal(report.scorerHash, fileHash('scripts/benchmark-implementations.mjs'));
  assert.ok(report.trials >= 5 && Number.isSafeInteger(report.trials));
  for (const row of run.results.filter((r) => r.host === host)) {
    for (const dpr of row.case === 'hero' ? [1, 2] : [1]) {
      const matches = (r) =>
        r.host === host &&
        r.case === row.case &&
        r.iteration === row.iteration &&
        r.arm === row.arm &&
        r.dpr === dpr;
      const results = report.summary.filter(matches),
        samples = report.samples.filter(matches);
      assert.equal(results.length, 1);
      assert.equal(results[0].textHash, row.textHash);
      assert.equal(samples.length, report.trials);
      assert.equal(new Set(samples.map((s) => s.trial)).size, report.trials);
      assert.ok(
        samples.every((s) => Number.isFinite(s.metrics[results[0].metric])),
        'Missing measurement'
      );
      if (row.arm === 'plugin')
        assert.ok(
          results[0].correct && samples.every((s) => !s.failures.length),
          'Correctness failure in ' + row.case + ' iteration ' + (row.iteration + 1)
        );
    }
  }
}

export function verifyWorkflow(run, jobs, head, workflow) {
  assert.equal(run.head_sha, head, 'Workflow revision differs');
  assert.equal(run.path, '.github/workflows/' + workflow, 'Wrong workflow');
  assert.ok(run.status === 'completed' && run.conclusion === 'success', 'Workflow not successful');
  const os = ['ubuntu-latest', 'macos-latest', 'windows-latest'];
  const expected =
    workflow === 'checks.yml'
      ? os.flatMap((platform) => [
          'native-loaders (' + platform + ')',
          ...['22', '24'].map((v) => 'checks (' + platform + ', ' + v + ')'),
        ])
      : ['browser-labs', 'hook-and-proof'];
  assert.deepEqual(jobs.map((j) => j.name).sort(), expected.sort(), 'Missing or unexpected workflow jobs');
  assert.ok(
    jobs.every((j) => j.conclusion === 'success' && j.head_sha === head),
    'Job failed or skipped'
  );
}
