import { treeHash, meta, hash } from './shared.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOMAINS, routePrompt } from '../plugins/performance-engineering/scripts/engine.mjs';
import assert from 'node:assert/strict';

const repo = fileURLToPath(new URL('../', import.meta.url));
const read = (name) => JSON.parse(fs.readFileSync(path.join(repo, 'evals', name + '.json')));
export const bilingual = read('bilingual').flatMap(({ en, nl, ...labels }) =>
  ['en', 'nl'].map((lang) => ({ ...labels, lang, prompt: lang === 'en' ? en : nl }))
);
const legacy = read('routing').map(({ prompt, includes, excludes, allowed }) => ({
  prompt,
  required: includes ?? [],
  forbidden: excludes,
  allowed,
}));

export function evaluate(cases, route = routePrompt) {
  const counts = Object.fromEntries(Object.keys(DOMAINS).map((d) => [d, { tp: 0, fp: 0, fn: 0 }]));
  const errors = [];
  let silent = 0;
  for (const { prompt, required, allowed = [], forbidden = [], maxDomains = 2, stack } of cases) {
    assert.ok(prompt && Array.isArray(required) && required.length <= maxDomains);
    for (const d of [...required, ...allowed, ...forbidden]) assert.ok(Object.hasOwn(counts, d), d);
    const actual = route(prompt, stack);
    const missing = required.filter((d) => !actual.includes(d));
    const extra = actual.filter(
      (d) => forbidden.includes(d) || (!required.includes(d) && !allowed.includes(d))
    );
    if (!required.length) silent++;
    if (
      missing.length ||
      extra.length ||
      actual.length > maxDomains ||
      new Set(actual).size !== actual.length
    ) {
      errors.push({ prompt, missing, extra, actual });
    }
    for (const d of required) counts[d][actual.includes(d) ? 'tp' : 'fn']++;
    for (const d of extra) counts[d].fp++;
  }
  for (const c of Object.values(counts)) {
    c.precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : null;
    c.recall = c.tp + c.fn ? c.tp / (c.tp + c.fn) : null;
  }
  return { total: cases.length, silent, passed: cases.length - errors.length, counts, errors };
}

export function routingReport() {
  const byLanguage = Object.fromEntries(
    ['en', 'nl'].map((l) => [l, evaluate(bilingual.filter((c) => c.lang === l))])
  );
  return { bilingual: evaluate(bilingual), byLanguage, legacy: evaluate(legacy) };
}
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = {
    version: meta.version,
    pluginHash: treeHash(),
    corpusHash: hash(JSON.stringify([bilingual, legacy])),
    ...routingReport(),
  };
  const out = path.join(repo, 'validation/private/routing.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
  for (const section of [report.bilingual, report.legacy]) {
    console.log(section.passed + '/' + section.total + ' including ' + section.silent + ' negatives');
    for (const { prompt, missing, extra } of section.errors)
      console.log(prompt, 'missing', missing, 'extra', extra);
    if (section.errors.length) process.exitCode = 1;
  }
  console.table(report.bilingual.counts);
}
