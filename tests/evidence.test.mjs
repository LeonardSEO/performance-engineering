import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyWorkflow, verifyAgentRun } from '../scripts/evidence.mjs';

test('workflow evidence must match the revision and include all successful jobs', () => {
  const workflow = 'performance-labs.yml',
    sha = 'a'.repeat(40);
  const run = {
    head_sha: sha,
    path: '.github/workflows/' + workflow,
    status: 'completed',
    conclusion: 'success',
  };
  const jobs = ['browser-labs', 'hook-and-proof'].map((name) => ({
    name,
    conclusion: 'success',
    head_sha: sha,
  }));
  verifyWorkflow(run, jobs, sha, workflow);
  assert.throws(() => verifyWorkflow(run, jobs, sha + 'b', workflow));
  assert.throws(() => verifyWorkflow(run, jobs.slice(1), sha, workflow));
  assert.throws(() => verifyWorkflow(run, jobs, sha, 'checks.yml'));
  jobs[1].conclusion = 'skipped';
  assert.throws(() => verifyWorkflow(run, jobs, sha, workflow));
});
test('a dry run, blocked host or stale harness cannot satisfy paired evaluation', () => {
  const example = {
    mode: 'review',
    delivery: 'replay',
    dryRun: false,
    hosts: ['codex'],
    repeats: 1,
    blocked: [],
    harnessHash: 'stale',
  };
  assert.throws(() => verifyAgentRun(example, 'codex', 'review'), /code changed/);
  assert.throws(() => verifyAgentRun({ ...example, dryRun: true }, 'codex', 'review'));
  assert.throws(
    () => verifyAgentRun({ ...example, blocked: [{ host: 'codex' }] }, 'codex', 'review'),
    /blocked/
  );
});
