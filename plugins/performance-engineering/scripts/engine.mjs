import { routePrompt } from './router.mjs';
export { routePrompt };
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

export const DOMAINS = Object.freeze({
  'performance-engineering':
    'Classify the bottleneck and compare equivalent measurements; source-only findings are hypotheses.',
  'memory-performance':
    'Compare retained objects after repeated cycles, distinguish JS and native growth and verify cleanup.',
  'database-performance':
    'Compare plan estimates with actual rows, round trips, lock waits and write cost under equivalent load and scope.',
  'performance-testing':
    'Define the workload and budgets, compare repeated trials and guard correctness, completion and errors.',
  'data-performance':
    'Authorize before scoped reads. Bound concurrency and cache lifetime. For lost writes verify server revisions and durable receipts.',
  'backend-performance':
    'Trace server/query/pool time; preserve tenant isolation and inspect plans before tuning indexes or caches.',
  'progressive-page-rendering':
    'Publish independent regions as ready. Handle rejections when each request starts. Keep incomplete editors unavailable.',
  'asset-performance':
    'Inspect the critical path; filenames do not establish file sizes or dimensions. Source-only claims are hypotheses.',
  'doherty-threshold':
    'Acknowledge immediately, reconcile safe optimistic changes, and show honest progress without artificial waits.',
  'rendering-performance':
    'Measure input and completion. Yield between timed slices, avoid per-item timers and respect reduced motion.',
  'react-performance':
    'Check React DOM/Next.js versions, request-local state, streaming boundaries and actual render cost.',
  'react-native-performance':
    'Use native JS/UI and release-device evidence; avoid DOM/CSS fixes and speculative compiler migrations.',
});
const goal =
  'For performance optimization, pursue 100× faster on the actual journey. Measure first, test two distinct designs, implement the best in scope and prove the gain with paired trials. Preserve accuracy and reliability. Prove any claimed limit.';
const EVENTS = new Set(['SessionStart', 'UserPromptSubmit', 'PostToolUse']);
const MAX_FILE = 256 * 1024;
const within = (root, target) => {
  const rel = path.relative(root, target);
  return rel === '' || (!rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel));
};
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

function safeRead(root, file, max = MAX_FILE) {
  try {
    // Callers supply a canonical root.
    const absolute = path.resolve(file);
    const stat = fs.lstatSync(absolute, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size > max) return null;
    const real = fs.realpathSync.native(absolute);
    if (!within(root, real)) return null;
    return fs.readFileSync(real, 'utf8');
  } catch {
    return null;
  }
}

// macOS /var and /private/var may identify the same location. Resolve existing
// ancestors also for added/deleted files, while retaining containment checks.
function canonicalPath(file) {
  try {
    return fs.realpathSync.native(file);
  } catch {
    const parent = path.dirname(file);
    return parent === file ? file : path.join(canonicalPath(parent), path.basename(file));
  }
}

export function detectStack(cwd, file) {
  cwd = canonicalPath(path.resolve(cwd));
  return nearestStack(cwd, file ? canonicalPath(path.resolve(cwd, file)) : undefined);
}
function nearestStack(cwd, file) {
  let dir = file ? path.dirname(file) : cwd;
  if (!within(cwd, dir)) return 'unknown';
  for (let depth = 0; depth < 16 && within(cwd, dir); depth++) {
    const raw = safeRead(cwd, path.join(dir, 'package.json'));
    if (raw !== null) {
      try {
        const pkg = JSON.parse(raw);
        const deps = { ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies };
        // The nearest package is authoritative: never inherit a sibling/root app's platform.
        if (deps['react-native'] || deps.expo) return 'native';
        if (deps.next || deps['react-dom']) return 'react';
        return 'generic';
      } catch {
        return 'unknown';
      }
    }
    if (dir === cwd) break;
    dir = path.dirname(dir);
  }
  return 'unknown';
}

const ignored =
  /(?:^|\/)(?:node_modules|\.git|dist|build|coverage|\.next|licenses?)(?:\/|$)|\.(?:md|txt|lock|map)$/i;

// Use the actual hunk, not unchanged neighbouring code. A full Write is a
// replacement and has no previous text. Never parse shell command strings.
function changes(input, cwd) {
  const args = input?.tool_input;
  if (!args || typeof args !== 'object' || Array.isArray(args)) return [];
  const found = new Map();
  const add = (name, change) => {
    if (
      typeof name !== 'string' ||
      !name ||
      name.length >= 4096 ||
      /[\x00-\x1f]/.test(name) ||
      found.size >= 24
    )
      return;
    const absolute = path.resolve(cwd, name);
    if (ignored.test(path.relative(cwd, absolute).replaceAll('\\', '/'))) return;
    const file = canonicalPath(absolute);
    if (!within(cwd, file)) return;
    if (typeof change === 'string') {
      const earlier = found.get(file);
      found.set(file, (earlier ? earlier + '\n' + change : change).slice(0, 65536));
    } else if (!found.has(file)) found.set(file, undefined);
  };
  switch (input.tool_name) {
    case 'Edit':
      add(
        args.file_path,
        [args.old_string, args.new_string].filter((s) => typeof s === 'string').join('\n') || undefined
      );
      break;
    case 'Write':
      add(args.file_path, args.content);
      break;
    case 'MultiEdit':
      add(
        args.file_path,
        Array.isArray(args.edits)
          ? args.edits.flatMap((e) => [e.old_string, e.new_string]).join('\n')
          : undefined
      );
      break;
    case 'NotebookEdit':
      add(args.notebook_path ?? args.file_path, args.new_source);
      break;
    case 'apply_patch': {
      const body = [args.command, args.input, args.patch].find((v) => typeof v === 'string');
      if (!body) break;
      for (const section of body.split(/^\*\*\* (?:Update|Add|Delete) File: /m).slice(1)) {
        const [name, ...lines] = section.split(/\r?\n/);
        const destination = lines.find((s) => s.startsWith('*** Move to: '))?.slice(13);
        const hunk = lines
          .filter((s) => /^[+-]/.test(s))
          .map((s) => s.slice(1))
          .join('\n');
        add(name.trim(), hunk);
        if (destination) add(destination.trim(), hunk);
      }
      break;
    }
    case 'Bash': {
      // Compatibility for callers providing explicit records. Neither shipped
      // host registers an every-command Bash matcher.
      const response = input.tool_response;
      add(response?.filePath);
      if (Array.isArray(response?.changed_files)) for (const name of response.changed_files) add(name);
    }
  }
  return [...found];
}

export function extractFiles(input, cwd) {
  return changes(input, canonicalPath(path.resolve(cwd))).map(([file]) => file);
}

export function routeFiles(files, cwd, evidence) {
  cwd = canonicalPath(path.resolve(cwd));
  const scores = new Map();
  const add = (key, n) => scores.set(key, Math.max(scores.get(key) ?? 0, n));
  for (const file of files) {
    const rel = path.relative(cwd, file).replaceAll('\\', '/');
    if (!within(cwd, canonicalPath(file)) || ignored.test(rel)) continue;
    if (/\.(?:avif|webp|jpe?g|png|woff2?)$/i.test(rel)) {
      add('asset-performance', 50);
      continue;
    }
    if (
      !/\.(?:[cm]?[jt]sx?|html?|vue|svelte|astro|css|scss|sass|sql|prisma|py|ipynb|cs|java|swift|mm?|kt|cpp|php|rb|go|rs)$/i.test(
        rel
      )
    )
      continue;
    const delta = evidence?.get(file);
    const source = delta ?? safeRead(cwd, file, 65536) ?? '';
    if (!source) continue;
    const query =
      /\b(?:SELECT\b[\s\S]{0,300}\bFROM|EXPLAIN|CREATE\s+(?:UNIQUE\s+)?INDEX|findMany|findUnique|Include|ToListAsync|JOIN\s+\w+)\b/i.test(
        source
      );
    const data =
      /\b(?:fetch|useQuery|invalidateQueries|AbortController|prefetch|Promise\.(?:all|allSettled)|axios\.\w+)\s*\(/.test(
        source
      );
    const media =
      /<(?:img|picture|video|iframe)\b|<(?:script|link)\b[^>]{0,512}(?:src\s*=|stylesheet|preload)|\b(?:fetchpriority|srcset|font-display|loading\s*=\s*['"]lazy|import\s*\()|Cache-Control/i.test(
        source
      );
    const ready = /aria-busy|data-loading|skeleton|<Suspense\b|isLoading|loading\s*\?\s*</i.test(source);
    const motion =
      /(?:animation|transition)(?:-\w+)?\s*:|@keyframes|content-visibility|will-change|requestAnimationFrame|scheduler\.yield|getBoundingClientRect|offset(?:Width|Height)|virtualiz|IntersectionObserver|ResizeObserver/i.test(
        source
      );
    const action =
      /\b(?:useOptimistic|onMutate|isSaving|savePending|rollback|aria-live|progressbar|autosave)\b/i.test(
        source
      );
    const react =
      /\b(?:useMemo|useCallback|useTransition|useDeferredValue|memo|createContext|useContext|hydrateRoot|startTransition)\s*\(/.test(
        source
      );
    const nativeOp =
      /<(?:FlatList|SectionList|FlashList)|\b(?:Hermes|runOnUI|useAnimatedStyle|TurboModule)\b/.test(source);
    const trace = /\b(?:tracemalloc|memoryUsage|takeHeapSnapshot|measureUserAgentSpecificMemory)\b/.test(
      source
    );
    const benchmark = /(?:['"]k6\/(?:http|metrics)['"]|\bautocannon\s*\(|\bbenchmark\.Suite\b)/.test(source);
    if (
      evidence &&
      !(query || data || media || ready || motion || action || react || nativeOp || trace || benchmark)
    )
      continue;
    const stack = nearestStack(cwd, canonicalPath(file));
    const imports = /(?:from\s*|require\s*\()\s*['"](?:react-native|expo(?:-[^'"]+)?)['"]/;
    const native =
      !/\.web\.[jt]sx?$/.test(rel) &&
      (stack === 'native' ||
        (nativeOp && stack === 'unknown') ||
        imports.test(source) ||
        (delta !== undefined && /\.[jt]sx?$/.test(rel) && imports.test(safeRead(cwd, file, 65536) ?? '')));
    if (benchmark) add('performance-testing', 100);
    if (trace) add('memory-performance', 95);
    if (query) add('database-performance', 85);
    if (data) add('data-performance', 60);
    if (action) add('doherty-threshold', 70);
    if (ready) add('progressive-page-rendering', 65);
    if (native && /\.(?:[cm]?[jt]sx?|swift|kt|java|mm?|cpp)$/.test(rel)) {
      add('react-native-performance', 80);
      continue;
    }
    if (media) add('asset-performance', 72);
    if (motion) add('rendering-performance', 55);
    if ((query || data) && /(?:^|\/)(?:api|server|backend|repositories)(?:\/|$)/i.test(rel))
      add('backend-performance', 75);
    if (stack === 'react' && react) add('react-performance', 70);
  }
  return [...scores]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 2)
    .map(([domain]) => domain);
}

function stateDirectory(cwd, base, create) {
  const root =
    base ||
    process.env.PLUGIN_DATA ||
    process.env.CLAUDE_PLUGIN_DATA ||
    path.join(os.tmpdir(), 'performance-engineering');
  const dir = path.resolve(root, 'hook-state-v1');
  let stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (!stat) {
    if (!create) return null;
    if (within(cwd, canonicalPath(dir))) throw Error('State must remain outside the project');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    stat = fs.lstatSync(dir);
  }
  const real = fs.realpathSync.native(dir);
  if (!stat.isDirectory() || within(cwd, real)) throw Error('Unsafe state path');
  return real;
}
function cleanup(dir, now) {
  const entries = fs
    .readdirSync(dir)
    .filter((n) => /^[a-f0-9]{64}\.json$/.test(n))
    .map((n) => {
      const file = path.join(dir, n);
      return { file, time: fs.lstatSync(file, { throwIfNoEntry: false })?.mtimeMs ?? 0 };
    })
    .sort((a, b) => b.time - a.time);
  for (const [i, item] of entries.entries())
    if (i >= 127 || now - item.time > 86_400_000) {
      try {
        fs.unlinkSync(item.file);
      } catch {
        /* Another hook may have cleaned it. */
      }
    }
}
function readDomains(dir, file, now) {
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat || now - stat.mtimeMs > 86_400_000) return [];
  const raw = safeRead(dir, file, 4096);
  if (!raw) return [];
  try {
    const prior = JSON.parse(raw);
    if (prior.v === 1 && Array.isArray(prior.domains))
      return [...new Set(prior.domains.filter((d) => typeof d === 'string' && Object.hasOwn(DOMAINS, d)))];
  } catch {
    /* Invalid metadata is replaced on a real change. */
  }
  return [];
}

function useState(dir, key, now, requested, fn) {
  const file = path.join(dir, `${key}.json`),
    lock = `${file}.lock`;
  const previous = readDomains(dir, file, now);
  if (requested.length && requested.every((d) => previous.includes(d))) return '';
  if (!requested.length && !previous.length) return fn({ domains: [] });
  let fd;
  try {
    try {
      fd = fs.openSync(lock, 'wx', 0o600);
    } catch (error) {
      if (error.code !== 'EEXIST' || now - fs.lstatSync(lock).mtimeMs < 5000) return '';
      fs.unlinkSync(lock);
      fd = fs.openSync(lock, 'wx', 0o600);
    }
    const domains = readDomains(dir, file, now);
    const state = { v: 1, domains };
    const out = fn(state);
    if (state.domains.length === domains.length) return out;
    if (!state.domains.length) {
      fs.rmSync(file, { force: true });
      return out;
    }
    const temp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    try {
      fs.writeFileSync(temp, JSON.stringify(state), { mode: 0o600, flag: 'wx' });
      fs.renameSync(temp, file);
    } catch (error) {
      try {
        fs.unlinkSync(temp);
      } catch {}
      throw error;
    }
    return out;
  } finally {
    if (fd !== undefined) {
      fs.closeSync(fd);
      try {
        fs.unlinkSync(lock);
      } catch {}
    }
  }
}

export function handleHook(input, options = {}) {
  try {
    if (!input || typeof input !== 'object' || Array.isArray(input) || !EVENTS.has(input.hook_event_name))
      return '';
    if (
      typeof input.cwd !== 'string' ||
      typeof input.session_id !== 'string' ||
      !input.session_id ||
      input.session_id.length > 256
    )
      return '';
    const event = input.hook_event_name;
    let domains = [],
      root;
    const project = () => (root ??= fs.realpathSync.native(input.cwd));
    if (event === 'UserPromptSubmit') {
      domains = routePrompt(input.prompt, () => nearestStack(project()));
      if (!domains.length) return '';
    }
    const cwd = project();
    if (!fs.statSync(cwd).isDirectory()) return '';
    const host = options.host;
    if (!['codex', 'claude'].includes(host)) return '';
    const pluginRoot = path.resolve(options.pluginRoot);
    if (event === 'PostToolUse') {
      const evidence = new Map(changes(input, cwd));
      if (!evidence.size) return '';
      domains = routeFiles([...evidence.keys()], cwd, evidence);
      if (!domains.length) return '';
    }
    const advise = (state) => {
      if (event === 'SessionStart') {
        state.domains = [];
        const stack = nearestStack(cwd);
        const context = `Performance Engineering is available. ${goal} For performance work only, read ${path.join(pluginRoot, 'skills/performance-engineering/SKILL.md')} and select the relevant domain. Detected root package: ${stack}; nested workspaces may differ. Preserve correctness and authorization; compare equivalent measurements. Unrelated tasks do not need an audit. Hooks only advise and do not run benchmarks.`;
        return context.length <= 1000 ? context : '';
      }
      const fresh = domains.filter((d) => !state.domains.includes(d));
      if (!fresh.length) return '';
      const lines = ['Performance Engineering. ' + goal];
      const included = [];
      for (const domain of fresh.slice(0, 2)) {
        const line = `Read ${path.join(pluginRoot, 'skills', domain, 'SKILL.md')}. ${DOMAINS[domain]}`;
        if ([...lines, line].join('\n').length <= 3000) {
          lines.push(line);
          included.push(domain);
        }
      }
      if (!included.length) return '';
      state.domains = [...new Set([...state.domains, ...included])];
      return lines.join('\n');
    };
    const stateDir = stateDirectory(cwd, options.dataRoot, event !== 'SessionStart');
    const now = options.now ?? Date.now();
    if (event === 'SessionStart' && stateDir) cleanup(stateDir, now);
    const text = stateDir
      ? useState(stateDir, hash([host, cwd, input.session_id].join('\0')), now, domains, advise)
      : advise({ domains: [] });
    return text
      ? JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: text } })
      : '';
  } catch {
    return '';
  }
}
