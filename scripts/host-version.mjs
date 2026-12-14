import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { meta, treeHash } from './shared.mjs';

export function preflight(host) {
  if (!['codex', 'claude'].includes(host)) throw Error('Unsupported host');
  const cli = spawnSync(host, ['--version'], { encoding: 'utf8', timeout: 30000 });
  if (cli.status !== 0) throw Error('Host CLI unavailable');
  if (host === 'codex') {
    const root = path.join(
      process.env.CODEX_HOME ?? path.join(os.homedir(), '.codex'),
      'plugins/cache',
      meta.name,
      meta.name,
      meta.version
    );
    if (!fs.existsSync(root) || treeHash(root) !== treeHash())
      throw Error(
        'Codex candidate missing or stale. Install the exact build and review /hooks before live verification.'
      );
  } else {
    const auth = spawnSync('claude', ['auth', 'status', '--json'], { encoding: 'utf8', timeout: 30000 });
    if (auth.status !== 0 || !JSON.parse(auth.stdout).loggedIn) throw Error('Claude login required');
  }
  return cli.stdout.trim();
}
