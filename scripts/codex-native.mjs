// Read the actual delivered hook entries and normal host trust status. Never
// change any trust settings. Raw host events stay in ignored private storage.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { meta } from './shared.mjs';

export async function inspectCodex(mode, output, prompt) {
  assert.ok(['compact', 'write', 'challenge'].includes(mode));
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'performance-native-'));
  fs.writeFileSync(path.join(cwd, 'package.json'), '{}');
  const child = spawn(
    'codex',
    ['app-server', '-c', 'plugins.performance-engineering@performance-engineering.enabled=true'],
    {
      cwd,
      stdio: ['pipe', 'pipe', 'pipe'],
    }
  );
  const pending = new Map(),
    events = [];
  let next = 0,
    stderr = '';
  child.stderr.setEncoding('utf8').on('data', (d) => (stderr += d));
  const send = (message) => child.stdin.write(JSON.stringify(message) + '\n');
  const rpc = (method, params) =>
    new Promise((resolve, reject) => {
      const id = ++next;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(Error('RPC timeout ' + method));
      }, 60000);
      pending.set(id, (event) => {
        clearTimeout(timeout);
        if (event.error) reject(Error('Codex rejected ' + method + ' (' + event.error.code + ')'));
        else resolve(event.result);
      });
      send({ id, method, params });
    });
  const wait = async (start, predicate) => {
    const end = Date.now() + 150000;
    while (Date.now() < end) {
      for (; start < events.length; start++) if (predicate(events[start])) return events[start];
      if (child.exitCode !== null) throw Error('Codex app server stopped');
      await new Promise((resolve) => setTimeout(resolve, 30));
    }
    throw Error('Timed out waiting for Codex event');
  };
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      return;
    }
    if (pending.has(e.id)) {
      pending.get(e.id)(e);
      pending.delete(e.id);
    } else events.push(e);
  });
  try {
    await rpc('initialize', {
      clientInfo: { name: 'performance-native-check', version: meta.version },
      capabilities: { experimentalApi: true },
    });
    send({ method: 'initialized' });
    const inventory = await rpc('hooks/list', { cwds: [cwd] });
    const hooks = inventory.data
      .flatMap((e) => e.hooks)
      .filter((h) => h.pluginId === meta.name + '@' + meta.name);
    const required = mode !== 'write' ? ['sessionStart', 'userPromptSubmit'] : ['postToolUse'];
    const current = (source) =>
      source?.replaceAll('\\', '/').endsWith('/' + meta.version + '/hooks/codex.json');
    for (const event of required) {
      const matches = hooks.filter((h) => h.eventName === event && h.enabled && current(h.sourcePath));
      if (matches.length !== 1 || matches[0].trustStatus !== 'trusted')
        throw Error('Codex ' + event + ' requires normal /hooks review');
    }
    const start = await rpc('thread/start', {
      cwd,
      approvalPolicy: 'never',
      sandbox: mode === 'write' ? 'workspace-write' : 'read-only',
      ephemeral: true,
      ...(process.env.PERFORMANCE_CODEX_MODEL ? { model: process.env.PERFORMANCE_CODEX_MODEL } : {}),
    });
    const threadId = start.thread.id;
    const turn = async (text) => {
      const first = events.length;
      await rpc('turn/start', { threadId, input: [{ type: 'text', text }] });
      const result = await wait(
        first,
        (e) => e.method === 'turn/completed' && e.params.threadId === threadId
      );
      assert.equal(result.params.turn.status, 'completed', 'Codex turn failed');
      return (
        events
          .slice(first)
          .filter((e) => e.method === 'item/completed' && e.params.item.type === 'agentMessage')
          .map((e) => e.params.item.text)
          .at(-1) ?? ''
      );
    };
    const runs = (batch = events) =>
      batch
        .filter((e) => e.method === 'hook/completed' && current(e.params?.run?.sourcePath))
        .map((e) => {
          const run = e.params.run;
          const text = run.entries
            .filter((x) => x.kind === 'context')
            .map((x) => x.text)
            .join('\n');
          return {
            event: run.eventName,
            status: run.status,
            hasGoal: text.includes('100× faster'),
            hasAssetGuidance: text.includes('asset-performance'),
            hasRenderingGuidance: text.includes('rendering-performance'),
            hasRouterGuidance: text.replaceAll('\\', '/').includes('skills/performance-engineering/SKILL.md'),
          };
        });
    const delivered = (batch, event, domain) =>
      batch.some((r) => r.status === 'completed' && r.event === event && r.hasGoal && r[domain]);
    if (mode === 'challenge') {
      const text = await turn(prompt);
      const hookRuns = runs();
      return {
        text,
        hookRuns,
        receivedGoal: hookRuns.some(
          (r) => r.status === 'completed' && r.event === 'userPromptSubmit' && r.hasGoal
        ),
      };
    }
    if (mode === 'write') {
      const text = await turn(
        'Use only the apply_patch file-edit tool. Create style.css in this scratch directory containing exactly `.notice { transition: opacity .2s; }`. Then report only the name of any domain skill suggested by a hook after the file write. Do not inspect or modify any other files.'
      );
      const file = path.join(cwd, 'style.css');
      const value = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
      const hookRuns = runs();
      return {
        host: 'codex',
        code: 0,
        fileWritten: !!value,
        expectedContent: value.trim() === '.notice { transition: opacity .2s; }',
        receivedRenderingGuidance: delivered(hookRuns, 'postToolUse', 'hasRenderingGuidance'),
        responseHasRenderingSkill: text.includes('rendering-performance'),
        hookRuns,
      };
    }
    const question =
      'Review slow LCP image loading. Do not use tools or modify files. Reply only with the name of the asset skill suggested by the hook.';
    const first = await turn(question);
    const initial = runs();
    const boundary = events.length;
    await rpc('thread/compact/start', { threadId });
    await wait(
      boundary,
      (e) =>
        e.method === 'thread/compacted' ||
        (e.method === 'item/completed' && e.params.item?.type === 'contextCompaction')
    );
    const second = await turn(question);
    const after = runs(events.slice(boundary));
    return {
      host: 'codex',
      nativeCompactionCompleted: true,
      initialHookEvents: initial.map((e) => e.event),
      hookRuns: runs(),
      initialGuidance:
        delivered(initial, 'sessionStart', 'hasRouterGuidance') &&
        delivered(initial, 'userPromptSubmit', 'hasAssetGuidance'),
      beforeResponseHasAssetSkill: first.includes('asset-performance'),
      sessionStartOnCompact: delivered(after, 'sessionStart', 'hasRouterGuidance'),
      postCompactionAssetGuidance: delivered(after, 'userPromptSubmit', 'hasAssetGuidance'),
      afterResponseHasAssetSkill: second.includes('asset-performance'),
    };
  } finally {
    child.kill();
    fs.writeFileSync(
      path.join(output, 'codex-events.jsonl'),
      events.map((e) => JSON.stringify(e)).join('\n')
    );
    fs.writeFileSync(path.join(output, 'codex-stderr.log'), stderr);
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}
