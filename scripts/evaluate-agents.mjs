// Explicit, authenticated development evaluation. Never called by CI or installed hooks.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { repo, meta, plugin, hash, readJson, writeJson, treeHash } from './shared.mjs';
import { reviewPrompt } from './fixtures.mjs';
import {
  cleanFunction,
  implementationPrompt,
  fingerprint,
  parseTurn,
  replay,
  reusable,
} from './agent-contract.mjs';

const str = { type: 'string' },
  flag = { type: 'boolean' };
const { values: args } = parseArgs({
  options: {
    mode: str,
    hosts: str,
    cases: str,
    output: str,
    rerun: flag,
    reuse: flag,
    delivery: str,
    repeats: str,
    'codex-model': str,
    'claude-model': str,
    'codex-plugin': str,
    'dry-run': flag,
  },
});
const mode = args.mode ?? 'review',
  delivery = args.delivery ?? 'native',
  repeats = Number(args.repeats ?? (mode === 'implementation' ? 2 : 1));
assert.ok(['implementation', 'review'].includes(mode) && ['replay', 'native'].includes(delivery));
assert.ok(Number.isInteger(repeats) && repeats > 0);
const hosts = [...new Set((args.hosts ?? 'codex,claude').split(','))];
assert.ok(hosts.every((h) => ['codex', 'claude'].includes(h)));
const all = readJson(mode === 'review' ? 'evals/cases.json' : 'evals/implementations.json');
const selected = args.cases?.split(',') ?? all.map((c) => c.id);
const cases = all.filter((c) => selected.includes(c.id));
assert.ok(cases.length && cases.length === selected.length, 'Unknown or duplicate case');
const output = path.resolve(
  args.output ??
    path.join(repo, 'validation/private', mode === 'review' ? 'agent-evals' : 'implementation-evals')
);
const pluginHash = treeHash();
const harnessHash = hash(
  ['evaluate-agents.mjs', 'fixtures.mjs', 'agent-contract.mjs', 'shared.mjs']
    .map((f) => fs.readFileSync(path.join(repo, 'scripts', f), 'utf8'))
    .join('\n')
);
const config = {
  version: meta.version,
  mode,
  delivery,
  repeats,
  pluginHash,
  harnessHash,
  hosts,
  scenarios: selected,
};
const results = [],
  blocked = [];
const disabled = [];
if (hosts.includes('codex')) {
  function visit(dir, depth = 0) {
    if (depth > 6 || !fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(file, depth + 1);
      else if (entry.name === 'SKILL.md') disabled.push(file);
    }
  }
  for (const name of ['.agents', '.codex']) visit(path.join(os.homedir(), name, 'skills'));
}
const skillConfig =
  'skills.config=[' + disabled.map((p) => '{path=' + JSON.stringify(p) + ',enabled=false}').join(',') + ']';
function cliArgs(host, arm, model, request, dir) {
  const native = delivery === 'native',
    enabled = arm === 'plugin' && native;
  if (host === 'claude')
    return [
      '-p',
      '--no-session-persistence',
      '--permission-mode',
      'plan',
      '--tools',
      native ? 'Read,Glob,Grep' : '',
      '--setting-sources',
      '',
      '--strict-mcp-config',
      '--mcp-config',
      '{"mcpServers":{}}',
      '--output-format',
      'json',
      ...(model ? ['--model', model] : []),
      ...(enabled ? ['--plugin-dir', plugin, '--debug-file', path.join(dir, 'hooks-debug.log')] : []),
      request,
    ];
  return [
    'exec',
    '--ephemeral',
    '--skip-git-repo-check',
    '--sandbox',
    'read-only',
    '--json',
    ...(!native
      ? [
          '--ignore-user-config',
          '--disable',
          'plugins',
          '--disable',
          'apps',
          '--disable',
          'shell_tool',
          '-c',
          'web_search="disabled"',
          '--enable',
          'skip_host_skill_discovery',
          '-c',
          'mcp_servers={}',
        ]
      : []),
    ...(model ? ['--model', model] : []),
    '-c',
    skillConfig,
    '-c',
    'plugins.performance-engineering@performance-engineering.enabled=' + enabled,
    request,
  ];
}
async function turn(host, cli, cwd) {
  const env = { ...process.env };
  delete env.CLAUDECODE;
  const child = spawn(host, cli, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '',
    stderr = '',
    timedOut = false,
    force;
  child.stdout.setEncoding('utf8').on('data', (d) => (stdout += d));
  child.stderr.setEncoding('utf8').on('data', (d) => (stderr += d));
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill('SIGTERM');
    force = setTimeout(() => child.kill('SIGKILL'), 5000);
  }, 180000);
  const exit = await new Promise((resolve) => {
    child.once('error', () => resolve({ code: null, spawnError: true }));
    child.once('close', (code, signal) => resolve({ code, signal }));
  });
  clearTimeout(timer);
  clearTimeout(force);
  return { exit, stdout, stderr, timedOut };
}
async function run(host, hostVersion, c, arm, iteration) {
  const model = args[host + '-model'] ?? null;
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'pe-eval-'));
  const cwd = path.join(fixture, 'app');
  fs.mkdirSync(cwd);
  try {
    const files = mode === 'review' ? c.files : { 'solution.js': c.source };
    for (const [name, body] of Object.entries(files)) {
      const dest = path.resolve(cwd, name);
      assert.ok(dest.startsWith(cwd + path.sep));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, body);
    }
    const base = mode === 'review' ? reviewPrompt(c) : implementationPrompt(c);
    const guidance =
      arm === 'plugin' && delivery === 'replay' ? replay(base, host, cwd, path.join(fixture, 'state')) : null;
    const request = guidance?.context
      ? [
          'The selected local skill text is included in full below. Use only this input. Do not fetch any files or follow links. The requested output format takes priority.',
          guidance.context,
          'User task',
          base,
        ].join('\n\n')
      : base;
    const identity = {
      ...config,
      host,
      hostVersion,
      model,
      arm,
      iteration,
      case: c.id,
      fixtureHash: hash(JSON.stringify(files)),
      promptHash: hash(base),
      requestHash: hash(request),
      skillConfigHash: hash(skillConfig),
      node: process.version,
    };
    const key = fingerprint(identity);
    const name = host + '-' + c.id + '-' + arm + (iteration ? '-' + (iteration + 1) : '');
    const dir = path.join(output, name);
    const file = path.join(dir, 'result.json');
    if (args.reuse && !args.rerun && model && fs.existsSync(file)) {
      try {
        const last = readJson(file);
        if (reusable(last, key) && last.textHash === hash(last.text)) return last;
      } catch {
        /* Corrupt or incomplete results need a new turn. */
      }
    }
    if (args['dry-run']) {
      if (guidance)
        assert.deepEqual([...guidance.domains].sort(), [...(c.domains ?? [c.domain])].sort(), c.id);
      return { ...identity, success: true, dryRun: true };
    }
    fs.mkdirSync(dir, { recursive: true });
    const start = Date.now();
    const { stdout, stderr, timedOut, exit } = await turn(host, cliArgs(host, arm, model, request, dir), cwd);
    const parsed = parseTurn(host, stdout);
    const error = timedOut
      ? 'timeout'
      : exit.code !== 0
        ? 'host exit'
        : (parsed.error ??
          (delivery === 'replay' && parsed.toolCalls > 0 ? 'unexpected tool use during replay' : null));
    const authFailure =
      !!error &&
      /not logged in|authentication|failed to authenticate|oauth session expired|login required|please run .?login/i.test(
        stdout + stderr
      );
    const modelUnavailable =
      !!error && /model_not_found|model_not_in_accessible_catalog/i.test(stdout + stderr);
    const result = {
      ...identity,
      fingerprint: key,
      domains: guidance?.domains ?? null,
      elapsedMs: Date.now() - start,
      exit,
      text: parsed.text,
      textHash: hash(parsed.text),
      usage: parsed.usage,
      reportedModel: parsed.model,
      toolCalls: host === 'codex' ? parsed.toolCalls : null,
      validFormat: mode === 'review' || !!cleanFunction(parsed.text),
      success: !error,
      error,
      authFailure,
      modelUnavailable,
    };
    fs.writeFileSync(path.join(dir, 'stdout.log'), stdout);
    fs.writeFileSync(path.join(dir, 'stderr.log'), stderr);
    writeJson(file, result);
    console.log(error ? 'FAILED' : 'DONE', name, result.elapsedMs + 'ms', error ?? '');
    return result;
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
}

for (const host of hosts) {
  const version = spawnSync(host, ['--version'], { encoding: 'utf8', timeout: 30000 });
  if (version.status !== 0) {
    blocked.push({ host, reason: 'CLI unavailable' });
    continue;
  }
  if (delivery === 'native' && host === 'codex' && !args['dry-run']) {
    const installed =
      args['codex-plugin'] ??
      path.join(
        process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex'),
        'plugins/cache',
        meta.name,
        meta.name,
        meta.version
      );
    if (!fs.existsSync(installed) || treeHash(installed) !== pluginHash) {
      blocked.push({
        host,
        reason:
          'Installed candidate absent or differs. Install and review via /hooks, or select explicit replay.',
      });
      continue;
    }
  }
  hostLoop: for (let i = 0; i < repeats; i++)
    for (const [index, c] of cases.entries()) {
      const arms = (index + i) % 2 ? ['plugin', 'baseline'] : ['baseline', 'plugin'];
      for (const arm of arms) {
        const result = await run(host, version.stdout.trim(), c, arm, i);
        const { text, ...summary } = result;
        results.push(summary);
        if (result.modelUnavailable) {
          blocked.push({ host, reason: 'Requested model unavailable' });
          break hostLoop;
        }
        if (result.authFailure) {
          blocked.push({ host, reason: 'Authentication required' });
          break hostLoop;
        }
      }
    }
}
const expected = hosts.length * cases.length * repeats * 2;
const passed = results.filter((r) => r.success).length;
const report = { ...config, expected, passed, blocked, results, dryRun: !!args['dry-run'] };
if (!args['dry-run']) writeJson(path.join(output, 'run.json'), report);
console.log(args['dry-run'] ? 'DRY RUN' : 'Completed turns', passed + '/' + expected, blocked);
if (passed !== expected || blocked.length) process.exitCode = 1;
