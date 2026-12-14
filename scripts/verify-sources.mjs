// Explicit development check. Compare bytes from the locked commit, never execute upstream content.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const repo = fileURLToPath(new URL('../', import.meta.url));
const lock = JSON.parse(fs.readFileSync(path.join(repo, 'docs/sources.lock.json')));
const arg = process.argv.indexOf('--original');
const strict = process.argv.includes('--require-original');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pe-sources-'));
const results = [];
const digest = (data) => createHash('sha256').update(data).digest('hex');
try {
  for (const source of lock.sources) {
    const { id, repository, revision, file_sha256: files } = source;
    const result = { id, revision, expected: source.file_count, verified: 0, mismatches: [] };
    results.push(result);
    assert.equal(Object.keys(files).length, source.file_count);
    if (!repository) {
      if (arg === -1) {
        result.status = 'original unavailable';
        continue;
      }
      if (digest(fs.readFileSync(process.argv[arg + 1])) === files['SKILL.md']) result.verified++;
      else result.mismatches.push('SKILL.md');
    } else {
      assert.match(repository, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
      assert.match(revision, /^[0-9a-f]{40}$/);
      const cwd = fs.mkdtempSync(path.join(tmp, 'source-'));
      const git = (...args) =>
        execFileSync('git', args, {
          cwd,
          timeout: 90000,
          maxBuffer: 32 * 1024 * 1024,
          stdio: ['ignore', 'pipe', 'pipe'],
          env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        });
      try {
        git('init', '--quiet');
        git('fetch', '--quiet', '--no-tags', '--depth=1', repository, revision);
        assert.equal(git('rev-parse', 'FETCH_HEAD').toString().trim(), revision);
        for (const [file, expected] of Object.entries(files)) {
          if (digest(git('cat-file', 'blob', revision + ':' + file)) === expected) result.verified++;
          else result.mismatches.push(file);
        }
      } catch {
        result.status = 'unavailable or incomplete revision';
        continue;
      }
    }
    result.status = result.verified === result.expected ? 'verified' : 'mismatch';
  }
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
const dest = path.resolve(repo, 'validation/private/sources.json');
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify({ lockHash: digest(JSON.stringify(lock)), results }, null, 2) + '\n');
for (const result of results) console.log(result.id, result.status, result.verified + '/' + result.expected);
if (results.some((r) => r.status !== 'verified' && (strict || r.status !== 'original unavailable')))
  process.exitCode = 1;
