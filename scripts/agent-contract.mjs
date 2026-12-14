import fs from 'node:fs';
import path from 'node:path';
import { hash, plugin } from './shared.mjs';
import { handleHook } from '../plugins/performance-engineering/scripts/engine.mjs';

export const fingerprint = (inputs) => hash(JSON.stringify(inputs));
export function reusable(result, identity) {
  return (
    result?.fingerprint === identity &&
    result.exit?.code === 0 &&
    !result.exit?.signal &&
    result.success === true &&
    !result.error &&
    typeof result.text === 'string' &&
    !!result.text.trim()
  );
}
export function parseTurn(host, stdout) {
  let toolCalls = 0;
  let text = '',
    usage = null,
    model = null,
    error = null;
  try {
    if (host === 'claude') {
      const data = JSON.parse(stdout);
      text = data.result ?? '';
      if (data.is_error || (data.subtype && data.subtype !== 'success')) error = 'host reported an error';
      usage = data.usage;
      model = Object.keys(data.modelUsage ?? {});
    } else {
      for (const line of stdout.trim().split('\n')) {
        const e = JSON.parse(line);
        if (e.type === 'item.completed' && e.item?.type === 'agent_message') text = e.item.text;
        if (
          e.type === 'item.completed' &&
          ['command_execution', 'file_change', 'web_search', 'mcp_tool_call'].includes(e.item?.type)
        )
          toolCalls++;
        if (e.type === 'turn.completed') usage = e.usage;
        if (e.type === 'turn.failed' || e.type === 'error') error = 'failed or interrupted turn';
      }
    }
  } catch {
    error = 'malformed response';
  }
  if (
    typeof text !== 'string' ||
    !text.trim() ||
    !usage ||
    !Number.isFinite(usage.input_tokens) ||
    !Number.isFinite(usage.output_tokens)
  )
    error ??= 'missing response or usage';
  return { text: typeof text === 'string' ? text.trim() : '', usage, model, toolCalls, error };
}

export function implementationPrompt(c) {
  return [
    c.prompt,
    'FILE solution.js',
    c.source,
    'Return exactly one complete replacement JavaScript function named solution with the same arguments. No imports, markdown, file writes, tools, network or commentary. Use only the browser and the supplied contract.',
  ].join('\n');
}

export function cleanFunction(text) {
  const source = text
    .trim()
    .replace(/^\x60\x60\x60(?:js|javascript)?\s*/i, '')
    .replace(/\s*\x60\x60\x60$/, '')
    .trim();
  if (!/^(?:async\s+)?function\s+solution\s*\(/.test(source) || source.length > 16384) return null;
  return source;
}

// A replay isolates the contribution of the current advisory output and skill text.
// No host trust settings are written or skipped to run a native plugin.
export function replay(request, host, cwd, dataRoot) {
  const payload = handleHook(
    { hook_event_name: 'UserPromptSubmit', session_id: 'fixture', cwd, prompt: request },
    { host, pluginRoot: plugin, dataRoot }
  );
  if (!payload) return { domains: [], context: '' };
  const context = JSON.parse(payload).hookSpecificOutput.additionalContext;
  const docs = [...context.matchAll(/^Read (.+?SKILL\.md)\. /gm)].map((m) => m[1]);
  return {
    domains: docs.map((f) => path.basename(path.dirname(f))),
    context: [
      context.replace(/^Read .+?SKILL\.md\. /gm, 'Guidance included below. '),
      ...docs.map((f) => fs.readFileSync(f, 'utf8')),
    ].join('\n\n'),
  };
}
