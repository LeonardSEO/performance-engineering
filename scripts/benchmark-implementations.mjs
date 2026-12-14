// Execute only reviewed fixture outputs, inside disposable browser contexts.
// No eval/import of model code in Node. Browser requests are intercepted locally.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { measure } from '../labs/implementation-checks.mjs';
import { cleanFunction, implementationPrompt } from './agent-contract.mjs';
import { readJson, writeJson, meta, treeHash, stats, hash, repo } from './shared.mjs';

const str = { type: 'string' };
const { values: args } = parseArgs({
  options: { input: str, output: str, cases: str, hosts: str, samples: str, reviewed: { type: 'boolean' } },
});
const trials = Number(args.samples ?? 3);
assert.ok(Number.isInteger(trials) && trials >= 3);
const dir = args.input && path.resolve(args.input);
if (dir) assert.ok(args.reviewed, 'Inspect candidate functions first. Then pass --reviewed.');
const out = path.resolve(
  args.output ?? (dir ? path.join(dir, 'scores.json') : 'validation/private/calibration.json')
);
const run = dir && readJson(path.join(dir, 'run.json'));
if (run) {
  assert.equal(run.mode, 'implementation');
  assert.equal(run.pluginHash, treeHash());
  assert.ok(!run.dryRun);
}
const hosts = args.hosts?.split(',') ?? run?.hosts ?? ['reference'];
assert.ok(hosts.length && new Set(hosts).size === hosts.length);
assert.ok(
  hosts.every((h) => (run ? run.hosts.includes(h) : h === 'reference')),
  'Select only hosts in the recorded run'
);
const all = readJson('evals/implementations.json');
const names = args.cases?.split(',') ?? run?.scenarios ?? all.map((c) => c.id);
const cases = all.filter((c) => names.includes(c.id));
assert.ok(cases.length && names.length === cases.length);
const vendor = path.join(repo, 'validation/private/fixture-vendor/node_modules');
const react = ['react', 'react-dom'].map((name) => {
  assert.equal(readJson(path.join(vendor, name, 'package.json')).version, '18.3.1');
  return fs.readFileSync(path.join(vendor, name, 'umd', name + '.production.min.js'), 'utf8');
});
const images = new Map(
  ['hero-800.webp', 'hero-1600.webp', 'hero-original.png'].map((file) => [
    '/' + file,
    fs.readFileSync(path.join(repo, 'labs/generated', file)),
  ])
);
const markup =
  '<!doctype html><meta charset="utf-8"><style>body{margin:0}img{width:800px;height:auto}</style><main></main>';
const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  chromiumSandbox: true,
  ...(process.env.PERFORMANCE_CHROMIUM_PATH ? { executablePath: process.env.PERFORMANCE_CHROMIUM_PATH } : {}),
});
const report = {
  version: meta.version,
  pluginHash: treeHash(),
  hosts,
  excludedHosts: run?.hosts.filter((h) => !hosts.includes(h)) ?? [],
  harnessHash: run?.harnessHash,
  scorerHash: hash(fs.readFileSync(new URL(import.meta.url))),
  browser: browser.version(),
  node: process.version,
  checkHash: hash(measure.toString()),
  fixturesHash: hash(JSON.stringify(all)),
  delivery: run?.delivery ?? 'calibration',
  trials,
  react: '18.3.1',
  samples: [],
  summary: [],
  conditions:
    'Offline Chromium fixture, 1000x800. Fresh context per sample. DPR 1 and 2 for hero. Small synthetic datasets. Timings are local, retainedListeners counts callbacks, payloadBytes is serialized UTF-8. No field inference.',
};

async function execute(id, source, dpr) {
  if (!source) return { failures: ['invalid output format'], metrics: {} };
  const context = await browser.newContext({
    viewport: { width: 1000, height: 800 },
    deviceScaleFactor: dpr,
    serviceWorkers: 'block',
    offline: true,
  });
  let timer;
  try {
    let imageBytes = 0;
    const faults = [];
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin === 'https://fixture.invalid') {
        if (url.pathname === '/')
          return route.fulfill({
            contentType: 'text/html',
            body: markup,
            headers: {
              'Content-Security-Policy':
                "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'",
            },
          });
        if (images.has(url.pathname)) {
          const body = images.get(url.pathname);
          imageBytes += body.byteLength;
          return route.fulfill({
            contentType: url.pathname.endsWith('.png') ? 'image/png' : 'image/webp',
            body,
          });
        }
      }
      faults.push('unexpected request');
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', () => faults.push('uncaught exception'));
    await page.goto('https://fixture.invalid/');
    if (id === 'react-table') for (const content of react) await page.addScriptTag({ content });
    if (id === 'hero')
      await page.evaluate(() => {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) if (e.element?.tagName === 'IMG') window.heroLcp = e.startTime;
        }).observe({ type: 'largest-contentful-paint', buffered: true });
      });
    const work = async () => {
      await page.addScriptTag({ content: source });
      const data = await page.evaluate(measure, id);
      if (id === 'hero') {
        await page.waitForFunction(() => window.heroLcp > 0, null, { timeout: 3000 });
        data.metrics.lcpMs = await page.evaluate(() => window.heroLcp);
        data.metrics.imageBytes = imageBytes;
      }
      data.failures.push(...faults);
      return data;
    };
    return await Promise.race([
      work(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('timeout')), 10000);
      }),
    ]);
  } catch (e) {
    return { failures: [e.message === 'timeout' ? 'timeout' : 'runtime or measurement error'], metrics: {} };
  } finally {
    clearTimeout(timer);
    await context.close();
  }
}

function candidate(c, host, iteration, arm) {
  if (!run) return { source: arm === 'control' ? c.control : c.source };
  const record = run.results.find(
    (r) => r.case === c.id && r.host === host && r.iteration === iteration && r.arm === arm
  );
  assert.ok(
    record?.success && record.exit?.code === 0 && !record.error,
    'Incomplete turn ' + host + ' ' + c.id + ' ' + arm
  );
  assert.equal(record.pluginHash, run.pluginHash);
  assert.equal(record.harnessHash, run.harnessHash);
  assert.equal(record.delivery, run.delivery);
  assert.equal(record.fixtureHash, hash(JSON.stringify({ 'solution.js': c.source })));
  assert.equal(record.promptHash, hash(implementationPrompt(c)));
  const name = host + '-' + c.id + '-' + arm + (iteration ? '-' + (iteration + 1) : '');
  const data = readJson(path.join(dir, name, 'result.json'));
  assert.equal(record.fingerprint, data.fingerprint);
  assert.equal(record.textHash, hash(data.text));
  return {
    source: cleanFunction(data.text),
    textHash: record.textHash,
    elapsedMs: record.elapsedMs,
    inputTokens: record.usage.input_tokens,
    outputTokens: record.usage.output_tokens,
    hostVersion: record.hostVersion,
    model: record.model,
    reportedModel: record.reportedModel,
    domains: record.domains,
  };
}
try {
  for (const host of hosts)
    for (const [index, c] of cases.entries()) {
      for (let iteration = 0; iteration < (run?.repeats ?? 1); iteration++)
        for (const dpr of c.id === 'hero' ? [1, 2] : [1]) {
          const arms = run ? ['baseline', 'plugin'] : ['original', 'control'];
          const candidates = Object.fromEntries(arms.map((arm) => [arm, candidate(c, host, iteration, arm)]));
          const grouped = Object.fromEntries(arms.map((arm) => [arm, []]));
          for (let trial = 0; trial < trials; trial++)
            for (const arm of (index + iteration + trial) % 2 ? [...arms].reverse() : arms) {
              const { source } = candidates[arm];
              const sample = await execute(c.id, source, dpr);
              if (!Number.isFinite(sample.metrics[c.metric])) sample.failures.push('missing metric');
              grouped[arm].push(sample);
              report.samples.push({ host, case: c.id, iteration, dpr, trial, arm, ...sample });
            }
          for (const arm of arms) {
            const { source, ...details } = candidates[arm];
            const group = grouped[arm],
              failures = [...new Set(group.flatMap((s) => s.failures))];
            const metrics = {};
            for (const key of Object.keys(group[0].metrics)) {
              const values = group.map((s) => s.metrics[key]);
              if (values.every(Number.isFinite)) metrics[key] = stats(values);
            }
            const line = {
              host,
              case: c.id,
              iteration,
              dpr,
              arm,
              metric: c.metric,
              metrics,
              failures,
              correct: !failures.length,
              sourceBytes: Buffer.byteLength(source ?? ''),
              ...details,
            };
            report.summary.push(line);
            console.log(
              host,
              c.id,
              iteration,
              dpr,
              arm,
              metrics[c.metric]?.median,
              failures.join(',') || 'ok'
            );
          }
          writeJson(out, report);
        }
    }
  if (!run) {
    for (const result of report.summary.filter((s) => s.arm === 'control')) {
      const original = report.summary.find(
        (s) => s.case === result.case && s.arm === 'original' && s.dpr === result.dpr
      );
      assert.ok(result.correct, result.case + ' control failed');
      assert.ok(original.metrics[result.metric], result.case + ' original could not be measured');
      assert.ok(
        !original.correct || result.metrics[result.metric].median < original.metrics[result.metric].median,
        result.case + ' did not distinguish original and control'
      );
    }
  } else if (report.summary.some((r) => !r.correct)) process.exitCode = 1;
  report.allHostsEvaluated = report.excludedHosts.length === 0;
  report.allCasesEvaluated = cases.length === all.length;
  report.complete = true;
  writeJson(out, report);
} finally {
  await browser.close();
}
