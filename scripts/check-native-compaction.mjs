import { meta, treeHash } from './shared.mjs';
import { preflight } from './host-version.mjs';
// Explicit authenticated host check. Raw host events stay in git-ignored storage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspectCodex } from './codex-native.mjs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const repo = fileURLToPath(new URL('../', import.meta.url)),
  plugin = path.join(repo, 'plugins/performance-engineering');
const output = path.join(repo, 'validation/private/compaction');
fs.mkdirSync(output, { recursive: true });
async function claude() {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'performance-compact-'));
  fs.writeFileSync(path.join(cwd, 'package.json'), '{}');
  const run = async (label, extra, prompt) => {
    const debug = path.join(output, 'claude-' + label + '.log');
    const args = [
      '-p',
      '--permission-mode',
      'plan',
      '--tools',
      'Read',
      '--allowedTools',
      'Read',
      '--setting-sources',
      '',
      '--strict-mcp-config',
      '--mcp-config',
      '{"mcpServers":{}}',
      '--plugin-dir',
      plugin,
      '--debug-file',
      debug,
      '--output-format',
      'json',
      ...extra,
      prompt,
    ];
    const child = spawn('claude', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '',
      err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    const timer = setTimeout(() => child.kill(), 120000);
    const code = await new Promise((r) => child.on('close', r));
    clearTimeout(timer);
    fs.writeFileSync(path.join(output, 'claude-' + label + '.json'), out);
    if (code !== 0) throw Error('Claude compaction stage failed: ' + label);
    const result = JSON.parse(out);
    if (result.is_error) throw Error('Claude returned an error during ' + label);
    return { result, debug };
  };
  try {
    const first = await run(
      'before',
      [],
      'Review slow LCP image loading. Do not use tools. Reply only with the hook-suggested asset skill name.'
    );
    const compact = await run('compact', ['--resume', first.result.session_id], '/compact');
    const last = await run(
      'after',
      ['--resume', first.result.session_id],
      'Review slow LCP image loading again. Do not use tools. Reply only with the hook-suggested asset skill name.'
    );
    const compactLog = fs.readFileSync(compact.debug, 'utf8');
    const logs = fs.readFileSync(last.debug, 'utf8');
    return {
      host: 'claude',
      nativeCompactionCompleted: !compact.result.is_error,
      sessionStartOnCompact: /SessionStart.*compact|source.*compact/i.test(compactLog),
      postCompactionAssetGuidance: /UserPromptSubmit.{0,3000}asset-performance/s.test(logs),
      afterResponseHasAssetSkill: /asset-performance/.test(last.result.result),
    };
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}
const results = await Promise.all(
  (process.argv.slice(2).length ? process.argv.slice(2) : ['codex', 'claude']).map(async (host) => {
    try {
      const version = preflight(host);
      const result = await (host === 'codex' ? inspectCodex('compact', output) : claude());
      return { ...result, version, pluginVersion: meta.version, pluginHash: treeHash() };
    } catch (e) {
      return { host, pluginHash: treeHash(), error: e.message };
    }
  })
);
const file = path.join(output, 'results.json');
const prior = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
const retained = prior.filter((p) => p.pluginHash === treeHash() && !results.some((r) => r.host === p.host));
fs.writeFileSync(file, JSON.stringify([...retained, ...results], null, 2) + '\n');
console.log(JSON.stringify(results, null, 2));
if (
  results.some(
    (r) =>
      r.error ||
      !r.nativeCompactionCompleted ||
      !r.postCompactionAssetGuidance ||
      !r.sessionStartOnCompact ||
      !r.afterResponseHasAssetSkill ||
      (r.host === 'codex' && (!r.initialGuidance || !r.beforeResponseHasAssetSkill))
  )
)
  process.exitCode = 1;
