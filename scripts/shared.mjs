import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

export const repo = fileURLToPath(new URL('../', import.meta.url));
export const readJson = (p) => JSON.parse(fs.readFileSync(path.resolve(repo, p), 'utf8'));
export const meta = readJson('plugin.meta.json');
export const plugin = path.join(repo, 'plugins', meta.name);
export const skills = fs.readdirSync(path.join(plugin, 'skills')).sort();
export const hash = (value) => createHash('sha256').update(value).digest('hex');
export const writeJson = (p, data) => {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
};

export function filesUnder(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) => {
      const f = path.join(dir, e.name);
      if (e.isSymbolicLink()) throw Error('Unexpected symlink in package: ' + e.name);
      return e.isDirectory() ? filesUnder(f) : [f];
    })
    .sort();
}

export function treeHash(dir = plugin) {
  return hash(
    JSON.stringify(
      filesUnder(dir).map((f) => [path.relative(dir, f).split(path.sep).join('/'), hash(fs.readFileSync(f))])
    )
  );
}

export function stats(values) {
  if (!values.length || !values.every(Number.isFinite)) throw Error('Missing or non-finite observations');
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return {
    median: sorted.length % 2 ? sorted[mid] : sorted[mid - 1] / 2 + sorted[mid] / 2,
    min: sorted[0],
    max: sorted.at(-1),
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
  };
}
