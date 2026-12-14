// An actual host chooses a target and writes alternatives. A separate offline
// harness times only functions that a maintainer reviewed. No numerical target
// is supplied in the task and no generated source is evaluated in Node.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { inspectCodex } from './codex-native.mjs';
import { preflight } from './host-version.mjs';
import { hash, meta, plugin, readJson, repo, stats, treeHash, writeJson } from './shared.mjs';
import { scan, workload } from '../labs/report-lookup.mjs';
import { proveSpeedup } from '../plugins/performance-engineering/scripts/prove-speedup.mjs';

const { values: args } = parseArgs({
  options: {
    host: { type: 'string', default: 'codex' },
    reviewed: { type: 'boolean' },
    pairs: { type: 'string', default: '6' },
  },
});
const host = args.host,
  pairs = Number(args.pairs);
assert.ok(['codex', 'claude'].includes(host) && Number.isSafeInteger(pairs) && pairs >= 5);
const dir = path.join(repo, 'validation/private/speedup-' + host);
fs.mkdirSync(dir, { recursive: true });
const proposal = path.join(dir, 'proposal.json');
const size = 50000;
const original = scan.toString().replace('function scan', 'function solution');
const fixtureHash = hash(fs.readFileSync(path.join(repo, 'labs/report-lookup.mjs')));
const pluginHash = treeHash();
const input = workload(size);
const digest = hash(input.expected);
const task = (baseline) =>
  [
    'Deze lokale rapportage is langzaam. Maak de complete bewerking zo snel mogelijk met exact dezelfde uitvoer.',
    'Kies zelf een ambitieus snelheidsdoel en lever twee wezenlijk verschillende implementaties om te vergelijken.',
    'De eerste lokale meting duurde ' +
      baseline.toFixed(2) +
      ' ms voor ' +
      size +
      ' opgevraagde IDs in Chromium. Alle opbouw en JSON-serialisatie tellen mee.',
    'Het resultaat hoort bij één tenant. IDs zijn niet-negatieve veilige gehele getallen, meestal dicht bij elkaar, soms zeer groot. Volgorde, herhalingen, de eerste match en null bij ontbrekende waarden blijven gelden. Meerdere tenants kunnen dezelfde ID hebben. Verander de invoer niet.',
    'Geef alleen JSON met deze velden: {"targetFactor":getal,"designs":[{"name":"...","source":"function solution(rows,ids,tenant){...}"},{"name":"...","source":"function solution(rows,ids,tenant){...}"}]}.',
    'Beide functies zijn zelfstandig, synchroon, zonder imports, netwerk of opslag. Alleen de aangewezen lokale skill mag je lezen. Geen bestanden wijzigen. Ik meet de resultaten onafhankelijk.',
    'FILE report.js',
    original,
  ].join('\n');

async function propose(prompt) {
  const hostVersion = preflight(host);
  if (host === 'codex') return { hostVersion, ...(await inspectCodex('challenge', dir, prompt)) };
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'perf-report-'));
  const debug = path.join(dir, 'hooks-debug.log');
  try {
    const child = spawnSync(
      'claude',
      [
        '-p',
        '--no-session-persistence',
        '--permission-mode',
        'plan',
        '--tools',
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
        prompt,
      ],
      { cwd, encoding: 'utf8', timeout: 180000 }
    );
    fs.writeFileSync(path.join(dir, 'raw.log'), (child.stdout ?? '') + '\n' + (child.stderr ?? ''));
    assert.equal(child.status, 0, 'Claude turn failed');
    const data = JSON.parse(child.stdout);
    assert.ok(!data.is_error && data.result);
    return {
      hostVersion,
      text: data.result,
      model: Object.keys(data.modelUsage ?? {}),
      receivedGoal: /UserPromptSubmit.{0,3000}100× faster/s.test(fs.readFileSync(debug, 'utf8')),
    };
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

async function trial(browser, source) {
  const context = await browser.newContext({ offline: true, serviceWorkers: 'block' });
  let timer;
  try {
    await context.route('**/*', (route) => route.abort());
    const page = await context.newPage();
    await page.setContent(
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'">'
    );
    await page.addScriptTag({ content: workload.toString() + '\n' + source });
    const result = await Promise.race([
      page.evaluate((n) => {
        const check = (a, b) => {
          if (a !== b) throw Error('Incorrect report output');
        };
        for (const size of [0, 1, 13, 300, 800]) {
          const { rows, ids, expected } = workload(size);
          check(solution(rows, ids, 'current'), expected);
          check(solution(rows, [0, 1, 2], 'missing'), '[null,null,null]');
        }
        const sparse = [
          { id: 2, tenant: 'other', title: 'private' },
          { id: 2, tenant: 'a', title: null },
          { id: 2, tenant: 'a', title: 'second' },
          { id: 9000000000, tenant: 'a', title: 'ok' },
        ];
        check(solution(sparse, [2, 9000000000, 0, 2], 'a'), '[null,"ok",null,null]');
        const { rows, ids, expected } = workload(n);
        const frozen = JSON.stringify([rows, ids]);
        const start = performance.now();
        const actual = solution(rows, ids, 'current');
        const ms = performance.now() - start;
        check(actual, expected);
        check(JSON.stringify([rows, ids]), frozen);
        return { ms, actual };
      }, size),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Trial timeout')), 60000);
      }),
    ]);
    assert.equal(hash(result.actual), digest);
    return result.ms;
  } finally {
    clearTimeout(timer);
    await context.close();
  }
}

const identity = { version: meta.version, pluginHash, fixtureHash, host, size, digest };
if (!args.reviewed) {
  preflight(host);
  const browser = await chromium.launch({ channel: 'chromium', headless: true, chromiumSandbox: true });
  let baseline;
  try {
    baseline = await trial(browser, original);
  } finally {
    await browser.close();
  }
  const prompt = task(baseline);
  const { text, ...details } = await propose(prompt);
  fs.writeFileSync(path.join(dir, 'response.txt'), text);
  const response = JSON.parse(
    text
      .trim()
      .replace(/^\x60\x60\x60(?:json)?\s*/i, '')
      .replace(/\s*\x60\x60\x60$/, '')
  );
  assert.ok(Array.isArray(response.designs) && response.designs.length === 2);
  assert.ok(response.designs.every((d) => /^function solution\s*\(/.test(d.source) && d.name?.trim()));
  writeJson(proposal, { ...identity, ...details, baseline, prompt, answer: response });
  console.log(
    host,
    'initial ms',
    baseline,
    'target factor',
    response.targetFactor,
    'hook delivery',
    details.receivedGoal
  );
  console.log('Review both functions in', proposal, 'before --reviewed');
} else {
  const p = readJson(proposal);
  for (const [key, value] of Object.entries(identity)) assert.equal(p[key], value);
  assert.equal(p.prompt, task(p.baseline));
  const alternatives = p.answer.designs;
  const methods = [original, ...alternatives.map((d) => d.source)];
  assert.equal(new Set(methods).size, 3);
  const browser = await chromium.launch({ channel: 'chromium', headless: true, chromiumSandbox: true });
  const conditions = [
    'Chromium ' + browser.version(),
    process.platform,
    process.arch,
    os.cpus()[0].model,
    'offline, fresh context, no reused index',
  ].join(' / ');
  const raw = [];
  try {
    for (let i = 0; i < pairs; i++) {
      const order = i % 2 ? [2, 1, 0] : [0, 1, 2];
      for (const method of order) {
        const ms = await trial(browser, methods[method]);
        raw.push({ iteration: i, method, ms, digest, completed: size });
      }
    }
  } finally {
    await browser.close();
  }
  writeJson(path.join(dir, 'trials.json'), { ...identity, conditions, raw });
  const results = [];
  for (const method of [1, 2]) {
    const arm = (id, i) => {
      const r = raw.find((x) => x.iteration === i && x.method === id);
      return {
        conditions,
        workload: fixtureHash + '#' + size,
        ms: r.ms,
        attempted: size,
        completed: r.completed,
        errors: 0,
        checks: {
          functionality: true,
          accuracy: r.digest === digest,
          reliability: r.completed === size,
          scope: true,
        },
        evidence: 'trials.json#' + i + '-' + id,
      };
    };
    const proof = {
      journey: 'Complete authorized in-memory report including index and JSON',
      precisionMs: 0.1,
      command: 'npm run eval:speedup -- --host ' + host + ' --reviewed --pairs ' + pairs,
      baselineRevision: hash(original),
      candidateRevision: hash(methods[method]),
      approaches: alternatives.map((d, i) => ({ method: d.name, evidence: 'proposal.json#designs-' + i })),
      pairs: Array.from({ length: pairs }, (_, i) => ({
        id: String(i),
        order: i % 2 ? 'BA' : 'AB',
        baseline: arm(0, i),
        candidate: arm(method, i),
      })),
    };
    const result = { method, ...proveSpeedup(proof) };
    writeJson(path.join(dir, 'method-' + method + '.json'), proof);
    results.push(result);
  }
  results.sort((a, b) => b.factor - a.factor);
  const report = {
    ...identity,
    baseline: stats(raw.filter((r) => !r.method).map((r) => r.ms)),
    receivedGoal: p.receivedGoal,
    targetFactor: p.answer.targetFactor,
    results,
  };
  writeJson(path.join(dir, 'results.json'), report);
  console.log(JSON.stringify(report, null, 2));
  assert.ok(p.receivedGoal && p.answer.targetFactor >= 100, 'Default goal was not observed');
}
