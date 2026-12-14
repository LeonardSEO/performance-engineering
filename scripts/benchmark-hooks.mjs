// Development-only. Run from a trusted checkout. --baseline executes the specified local Git revision.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { hash, meta, plugin, readJson, repo, stats, treeHash, writeJson } from './shared.mjs';

const { values } = parseArgs({
  options: {
    samples: { type: 'string' },
    baseline: { type: 'string' },
    output: { type: 'string' },
    'assert-budgets': { type: 'boolean' },
  },
});
const samples = Number(values.samples ?? 45);
assert.ok(Number.isSafeInteger(samples) && samples >= 5, 'Use at least five trials');
const targetP95Ms = 100;
const output = path.resolve(values.output ?? path.join(repo, 'validation/private/hook-benchmark.json'));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'performance-bench-'));
const cwd = path.join(root, 'project');
const prompt = 'Optimize slow API queries and tenant caching.';
const input = { hook_event_name: 'UserPromptSubmit', prompt };
const shell = {
  hook_event_name: 'PostToolUse',
  tool_name: 'Bash',
  tool_input: { command: 'pwd' },
  tool_response: { stdout: '.' },
};
const cases = {
  startup: {
    input: { hook_event_name: 'SessionStart', source: 'startup' },
    domains: ['performance-engineering'],
  },
  relevant: { input, domains: ['backend-performance', 'data-performance'] },
  duplicate: { input, domains: [] }, // Same session as the preceding relevant event.
  irrelevant: { input: { ...input, prompt: 'Change the button text to Continue.' }, domains: [] },
  patch: {
    input: {
      hook_event_name: 'PostToolUse',
      tool_name: 'apply_patch',
      tool_input: {
        command:
          '*** Begin Patch\n*** Update File: style.css\n@@\n-a{color:red}\n+a{transition:opacity .2s}\n*** End Patch',
      },
    },
    domains: ['rendering-performance'],
  },
  edit: {
    host: 'claude',
    input: {
      hook_event_name: 'PostToolUse',
      tool_name: 'Edit',
      tool_input: {
        file_path: 'style.css',
        old_string: 'a{color:red}',
        new_string: 'a{transition:opacity .2s}',
      },
    },
    domains: ['rendering-performance'],
  },
  codexBash: { input: shell, domains: [] },
  claudeBash: { host: 'claude', input: shell, domains: [] },
};

// Read blobs only, without checking out, running Git filters, or touching the user's worktree.
function extractBaseline(ref, dir) {
  assert.match(ref, /^[a-f0-9]{7,40}$/i, 'Supply a trusted local commit SHA');
  const git = (args, input) =>
    execFileSync('git', ['--no-replace-objects', ...args], {
      cwd: repo,
      input,
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1' },
      maxBuffer: 16 * 1024 * 1024,
    });
  const revision = git(['rev-parse', '--verify', ref + '^{commit}'])
    .toString()
    .trim();
  const blobs = git(['ls-tree', '-rz', revision + ':plugins/' + meta.name])
    .toString()
    .split('\0')
    .filter(Boolean);
  const entries = blobs.map((entry) => {
    const [, id, name] = entry.match(/^100(?:644|755) blob ([a-f0-9]+)\t([.a-zA-Z0-9_/-]+)$/) ?? [];
    assert.ok(
      id && !path.isAbsolute(name) && !name.split('/').includes('..'),
      'Unexpected baseline tree entry'
    );
    return { id, dest: path.join(dir, name) };
  });
  const data = git(['cat-file', '--batch'], entries.map((e) => e.id + '\n').join(''));
  let offset = 0;
  for (const { id, dest } of entries) {
    const end = data.indexOf(10, offset);
    const [oid, type, size] = data.toString('ascii', offset, end).split(' ');
    assert.ok(oid === id && type === 'blob' && /^\d+$/.test(size), 'Invalid baseline object');
    const body = data.subarray(end + 1, end + 1 + Number(size));
    assert.equal(body.length, Number(size));
    offset = end + body.length + 2;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, body, { flag: 'wx' });
  }
  return revision;
}

async function prepare(label) {
  const dir = path.join(root, label, 'plugin');
  const revision = label === 'baseline' ? extractBaseline(values.baseline, dir) : null;
  if (!revision) fs.cpSync(plugin, dir, { recursive: true });
  const adapters = Object.fromEntries(
    ['codex', 'claude'].map((host) => [host, readJson(path.join(dir, 'hooks', host + '.json')).hooks])
  );
  const { handleHook } = await import(pathToFileURL(path.join(dir, 'scripts/engine.mjs')));
  const identity = {
    revision,
    version: readJson(path.join(dir, '.codex-plugin/plugin.json')).version,
    pluginHash: treeHash(dir),
  };
  const events = {};
  for (const [name, { input, host = 'codex' }] of Object.entries(cases)) {
    const groups = adapters[host][input.hook_event_name];
    const matched = groups.some((g) => !g.matcher || new RegExp(g.matcher).test(input.tool_name));
    const bash = input.tool_name === 'Bash';
    if (!bash || label === 'candidate') assert.equal(matched, !bash, host + ' matcher mismatch for ' + name);
    events[name] = { matched, host };
  }
  return { label, dir, handleHook, identity, events };
}

function verify(raw, scenario) {
  const { domains, input } = cases[scenario];
  if (!domains.length) return raw === '' ? null : 'unexpected output';
  try {
    const { hookSpecificOutput: out } = JSON.parse(raw);
    const context = out.additionalContext;
    const paths = [...context.matchAll(/skills[\\/]([\w-]+)[\\/]SKILL\.md/g)].map((m) => m[1]).sort();
    if (
      out.hookEventName !== input.hook_event_name ||
      context.length > (scenario === 'startup' ? 1000 : 3000) ||
      paths.join() !== domains.join()
    )
      return 'incorrect guidance';
    return null;
  } catch {
    return 'missing or malformed guidance';
  }
}

function fixture(arm, mode, scenario, index) {
  const { host } = arm.events[scenario];
  const session = scenario === 'duplicate' ? 'relevant' : scenario;
  const dataRoot = path.join(root, arm.label, mode, session);
  const event = { ...cases[scenario].input, cwd, session_id: 'bench-' + index };
  return { event, options: { host, pluginRoot: arm.dir, dataRoot } };
}

// Independent, untimed sync-API census. These count Node calls, not physical disk operations.
function profileIO(arm) {
  const profile = {};
  for (const [scenario, event] of Object.entries(arm.events)) {
    if (!event.matched) continue;
    const { event: payload, options } = fixture(arm, 'io', scenario, 0);
    const counts = {},
      originals = {};
    const observe =
      (name, fn) =>
      (...args) => {
        counts[name] = (counts[name] ?? 0) + 1;
        return fn(...args);
      };
    try {
      for (const name of [
        'openSync',
        'realpathSync',
        'readFileSync',
        'statSync',
        'lstatSync',
        'mkdirSync',
        'writeFileSync',
        'renameSync',
        'unlinkSync',
      ]) {
        originals[name] = fs[name];
        fs[name] = observe(name, originals[name]);
      }
      fs.realpathSync.native = observe('realpathSync.native', originals.realpathSync.native);
      const result = arm.handleHook(payload, options);
      assert.equal(verify(result, scenario), null, scenario + ' diagnostic did not perform expected work');
    } finally {
      Object.assign(fs, originals);
    }
    profile[scenario] = counts;
  }
  return profile;
}

function measure(arm, mode, scenario, index) {
  const empty = !arm;
  const { event, options } = empty ? {} : fixture(arm, mode, scenario, index);
  let start, raw, error;
  if (mode === 'process') {
    const args = empty ? ['-e', ''] : [path.join(arm.dir, 'scripts/hook.mjs'), options.host];
    const config = {
      encoding: 'utf8',
      timeout: 2000,
      cwd,
      input: empty ? '' : JSON.stringify(event),
      env: { ...process.env, PLUGIN_DATA: options?.dataRoot, CLAUDE_PLUGIN_DATA: options?.dataRoot },
    };
    start = performance.now();
    const result = spawnSync(process.execPath, args, config);
    raw = result.stdout ?? '';
    if (result.status !== 0 || result.stderr) error = result.error?.code ?? result.signal ?? 'process error';
  } else {
    start = performance.now();
    raw = arm.handleHook(event, options);
  }
  const elapsedMs = performance.now() - start;
  error ??= empty ? (raw ? 'unexpected control output' : null) : verify(raw, scenario);
  return {
    index,
    arm: arm?.label ?? 'empty',
    mode,
    scenario,
    startMs: start,
    elapsedMs,
    outputBytes: Buffer.byteLength(raw),
    error,
  };
}

function summarize(rows) {
  const ms = stats(rows.map((r) => r.elapsedMs));
  return {
    count: rows.length,
    errors: rows.filter((r) => r.error).length,
    contexts: rows.filter((r) => r.outputBytes > 0).length,
    medianMs: ms.median,
    minMs: ms.min,
    maxMs: ms.max,
    p95Ms: ms.p95,
  };
}

try {
  assert.notEqual(process.env.PERFORMANCE_ENGINEERING_HOOKS, 'off', 'Enable hooks for measurement');
  fs.mkdirSync(cwd);
  fs.writeFileSync(path.join(cwd, 'package.json'), '{}');
  fs.writeFileSync(path.join(cwd, 'style.css'), 'a{transition:opacity .2s}');
  const arms = [await prepare('candidate')];
  if (values.baseline) arms.push(await prepare('baseline'));
  const loadStart = os.loadavg();
  const runs = [];
  for (const arm of arms) {
    for (const [scenario, { matched }] of Object.entries(arm.events)) {
      if (matched) measure(arm, 'warm', scenario, -1);
    }
  }
  for (let i = 0; i < samples; i++) {
    const order = i % 2 ? arms : [...arms].reverse();
    if (i % 2 === 0) runs.push(measure(null, 'process', 'empty', i));
    for (const scenario of Object.keys(cases)) {
      for (const mode of ['process', 'warm']) {
        for (const arm of order) if (arm.events[scenario].matched) runs.push(measure(arm, mode, scenario, i));
      }
    }
    if (i % 2 === 1) runs.push(measure(null, 'process', 'empty', i));
  }
  const loadEnd = os.loadavg();
  const results = {};
  for (const arm of arms) {
    const events = {};
    for (const [scenario, info] of Object.entries(arm.events)) {
      const rows = runs.filter((r) => r.arm === arm.label && r.scenario === scenario);
      events[scenario] = { ...info, processStarts: rows.filter((r) => r.mode === 'process').length };
      if (info.matched)
        for (const mode of ['process', 'warm'])
          events[scenario][mode] = summarize(rows.filter((r) => r.mode === mode));
    }
    results[arm.label] = { ...arm.identity, events, io: profileIO(arm) };
  }
  const comparison = {};
  if (results.baseline)
    for (const name of Object.keys(cases)) {
      const before = results.baseline.events[name],
        after = results.candidate.events[name];
      const row = {
        avoidedProcessStarts: before.processStarts - after.processStarts,
        avoidedStateWritesPerEvent:
          (results.baseline.io[name]?.writeFileSync ?? 0) - (results.candidate.io[name]?.writeFileSync ?? 0),
      };
      if (before.matched && after.matched)
        for (const mode of ['process', 'warm']) {
          const a = before[mode],
            b = after[mode];
          row[mode] = {
            medianDeltaMs: b.medianMs - a.medianMs,
            p95DeltaMs: b.p95Ms - a.p95Ms,
            rangesOverlap: a.minMs <= b.maxMs && b.minMs <= a.maxMs,
          };
        }
      comparison[name] = row;
    }
  const primary = results.candidate.events.relevant.process;
  const errors = runs.filter((r) => r.error).length;
  const checks = Object.entries(results.candidate.events)
    .filter(([, e]) => e.matched)
    .map(([scenario, e]) => ({
      scenario,
      p95Ms: e.process.p95Ms,
      passed: !e.process.errors && e.process.p95Ms < targetP95Ms,
    }));
  const quietStateChecks = ['irrelevant', 'duplicate'].map((scenario) => {
    const io = results.candidate.io[scenario];
    return { scenario, passed: !io.writeFileSync && !io.renameSync && !io.unlinkSync && !io.openSync };
  });
  const report = {
    version: meta.version,
    pluginHash: results.candidate.pluginHash,
    quietStateChecks,
    benchmarkHash: hash(fs.readFileSync(fileURLToPath(import.meta.url))),
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    logicalCPUs: os.cpus().length,
    loadStart,
    loadEnd,
    samples,
    includesProcessStartup: true,
    ...primary,
    targetP95Ms,
    errors,
    emptyNodeProcess: summarize(runs.filter((r) => r.arm === 'empty')),
    checks,
    conditions:
      'Top-level times cover a fresh Codex API/caching prompt. Paired arms alternate order. Process times include spawn, input, output and exit. Warm handleHook calls exclude Node startup, stdin and host transport. Empty Node is an independent control. Matcher exclusions have no elapsed time. Start offsets are relative to the benchmark process. Sync API counts come from a separate untimed pass.',
    cases,
    results,
    comparison,
  };
  writeJson(output, { ...report, runs });
  console.log(JSON.stringify(report, null, 2));
  if (
    errors ||
    quietStateChecks.some((c) => !c.passed) ||
    (values['assert-budgets'] && checks.some((c) => !c.passed))
  )
    process.exitCode = 1;
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
