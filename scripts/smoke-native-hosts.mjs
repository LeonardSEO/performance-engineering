import { inspectCodex } from './codex-native.mjs';
import { meta, treeHash } from './shared.mjs';
import { preflight } from './host-version.mjs';
// Explicit authenticated native-host test; not called by hooks or ordinary CI.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const repo = fileURLToPath(new URL('../', import.meta.url));
const plugin = path.join(repo, 'plugins/performance-engineering');
const output = path.resolve(
  process.env.PERFORMANCE_SMOKE_OUTPUT ?? path.join(repo, 'validation/private/native-smoke')
);
fs.mkdirSync(output, { recursive: true });
await Promise.all(
  (process.argv.slice(2).length ? process.argv.slice(2) : ['claude', 'codex']).map(async (host) => {
    let version;
    try {
      version = preflight(host);
      if (host === 'codex') {
        const result = {
          ...(await inspectCodex('write', output)),
          version,
          pluginVersion: meta.version,
          pluginHash: treeHash(),
        };
        fs.writeFileSync(path.join(output, host + '.json'), JSON.stringify(result, null, 2) + '\n');
        console.log(JSON.stringify(result, null, 2));
        if (
          !result.fileWritten ||
          !result.expectedContent ||
          !result.receivedRenderingGuidance ||
          !result.responseHasRenderingSkill
        )
          process.exitCode = 1;
        return;
      }
    } catch (error) {
      fs.writeFileSync(
        path.join(output, host + '.json'),
        JSON.stringify({ host, pluginHash: treeHash(), version: meta.version, error: error.message })
      );
      console.error(error.message);
      process.exitCode = 1;
      return;
    }
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'performance-native-smoke-'));
    fs.writeFileSync(path.join(cwd, 'package.json'), '{}');
    const prompt =
      'Create style.css in this scratch directory containing exactly `.notice { transition: opacity .2s; }`. Then report only the name of any domain skill suggested by a hook after the file write. Do not inspect or modify any other files.';
    const args = [
      '-p',
      '--permission-mode',
      'acceptEdits',
      '--tools',
      'Write',
      '--allowedTools',
      'Write',
      '--setting-sources',
      '',
      '--strict-mcp-config',
      '--mcp-config',
      '{"mcpServers":{}}',
      '--plugin-dir',
      plugin,
      '--debug-file',
      path.join(output, 'claude-debug.log'),
      '--output-format',
      'json',
      prompt,
    ];
    const child = spawn(host, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '',
      stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    const timer = setTimeout(() => child.kill('SIGTERM'), 90000);
    const code = await new Promise((r) => child.on('close', r));
    clearTimeout(timer);
    let text = '';
    try {
      const parsed = JSON.parse(stdout);
      if (!parsed.is_error) text = parsed.result ?? '';
    } catch {}
    const debug = fs.readFileSync(path.join(output, 'claude-debug.log'), 'utf8');
    const delivered =
      /PostToolUse.{0,3000}rendering-performance/s.test(debug) && debug.includes('100× faster');
    const file = path.join(cwd, 'style.css');
    const value = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    fs.writeFileSync(
      path.join(output, host + '.json'),
      JSON.stringify(
        {
          host,
          version,
          pluginVersion: meta.version,
          pluginHash: treeHash(),
          code,
          fileWritten: !!value,
          expectedContent: value?.trim() === '.notice { transition: opacity .2s; }',
          receivedRenderingGuidance: delivered,
          responseHasRenderingSkill: /rendering-performance/.test(text),
        },
        null,
        2
      )
    );
    fs.writeFileSync(path.join(output, host + '.log'), stdout + '\n' + stderr);
    console.log(host, code, !!value, /rendering-performance/.test(text));
    fs.rmSync(cwd, { recursive: true, force: true });
    assert.equal(code, 0, `${host}: native run failed`);
    assert.equal(value?.trim(), '.notice { transition: opacity .2s; }', `${host}: scratch file differs`);
    assert.ok(delivered, 'Claude did not record the targeted hook delivery');
    assert.match(text, /rendering-performance/, `${host}: no observed post-write domain guidance`);
  })
);
