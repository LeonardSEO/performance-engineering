// Independent ZIP reader, byte comparison and executed smoke from extracted artifacts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { hash, meta, treeHash, repo, writeJson } from './shared.mjs';

const dir = path.resolve(process.argv[2] ?? 'validation/private/dist');
const prefix = meta.name + '-v' + meta.version;
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pe-release-'));
const python = process.platform === 'win32' ? 'python' : 'python3';
const results = [];
const verify = String.raw`
from zipfile import ZipFile
from pathlib import PurePosixPath
import sys
with ZipFile(sys.argv[1]) as archive:
    assert not archive.testzip()
    assert len(archive.namelist()) == len(set(archive.namelist()))
    for item in archive.infolist():
        p=PurePosixPath(item.filename)
        assert not p.is_absolute() and p.parts[0]==sys.argv[3] and '..' not in p.parts
        assert '\\' not in item.filename and str(p)==item.filename
        assert item.external_attr >> 16 == 0o100644
    archive.extractall(sys.argv[2])
`;

try {
  const repeat = path.join(temp, 'rebuild');
  execFileSync(process.execPath, [
    path.join(repo, 'scripts/build-release.mjs'),
    '--out',
    repeat,
    '--submission',
  ]);
  const sums = fs
    .readFileSync(path.join(dir, prefix + '-SHA256SUMS.txt'), 'utf8')
    .trim()
    .split('\n');
  assert.equal(sums.length, 2);
  for (const kind of ['native', 'submission']) {
    const name = prefix + (kind === 'native' ? '' : '-submission') + '.zip';
    const zip = path.join(dir, name);
    const bytes = fs.readFileSync(zip);
    const sha256 = hash(bytes);
    assert.ok(sums.includes(sha256 + '  ' + name));
    assert.equal(hash(fs.readFileSync(path.join(repeat, name))), sha256, 'Non-repeatable archive');
    const dest = path.join(temp, kind),
      root = path.join(dest, meta.name);
    execFileSync(python, ['-c', verify, zip, dest, meta.name]);
    const portable = path.join(root, 'plugin.json');
    if (kind === 'submission') {
      assert.ok(
        fs.readFileSync(portable).equals(fs.readFileSync(path.join(repo, 'packaging/portable-plugin.json')))
      );
      fs.unlinkSync(portable);
    } else assert.ok(!fs.existsSync(portable));
    assert.equal(treeHash(root), treeHash(), 'Archive does not match the candidate');
    const cwd = path.join(temp, kind + '-project');
    fs.mkdirSync(cwd);
    for (const host of ['codex', 'claude']) {
      const invoke = (hook_event_name, body = {}) => {
        const text = execFileSync(process.execPath, [path.join(root, 'scripts/hook.mjs'), host], {
          cwd,
          env: { ...process.env, PLUGIN_DATA: path.join(temp, 'state'), PERFORMANCE_ENGINEERING_HOOKS: 'on' },
          encoding: 'utf8',
          timeout: 2000,
          input: JSON.stringify({ cwd, hook_event_name, session_id: kind, ...body }),
        });
        if (!text) return '';
        const data = JSON.parse(text).hookSpecificOutput;
        assert.equal(data.hookEventName, hook_event_name);
        return data.additionalContext;
      };
      assert.match(invoke('SessionStart'), /100×/);
      const prompt = { prompt: 'De pagina wordt steeds trager door een geheugenlek.' };
      assert.match(invoke('UserPromptSubmit', prompt), /memory-performance/);
      assert.equal(invoke('UserPromptSubmit', prompt), '');
      assert.equal(invoke('UserPromptSubmit', { prompt: 'Update my profile photo' }), '');
      assert.match(
        invoke('PostToolUse', {
          tool_name: 'Edit',
          tool_input: { file_path: 'screen.css', new_string: 'transition: opacity .2s' },
        }),
        /rendering-performance/
      );
      invoke('SessionStart', { source: 'compact' });
      assert.match(invoke('UserPromptSubmit', prompt), /memory-performance/);
    }
    results.push({ kind, name, sha256, bytes: bytes.length, repeatable: true, verified: true });
  }
  const report = {
    version: meta.version,
    pluginHash: treeHash(),
    node: process.version,
    platform: process.platform,
    results,
  };
  writeJson(path.join(dir, 'verification.json'), report);
  console.log(JSON.stringify(report, null, 2));
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
