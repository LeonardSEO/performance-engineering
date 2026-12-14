// Runs in a fresh browser context. Counters live outside the candidate function.
// An incorrect generated answer is a recorded observation, not a harness pass.
export async function measure(id) {
  const solve = window.solution;
  const failures = [];
  const check = (condition, label) => {
    if (!condition) failures.push(label);
  };
  const same = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected);
  const mark = () => performance.now();
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const started = mark();
  const metrics = {};
  if (id === 'waterfall') {
    let granted = false,
      keys = [],
      result = [];
    const authorize = async () => {
      await delay(5);
      granted = true;
      return 'org';
    };
    const read = async (tenant, key) => {
      check(granted && tenant === 'org', 'scope');
      keys.push(key);
      await delay(key === 'orders' ? 35 : 30);
      return key.toUpperCase();
    };
    await solve(authorize, read, (...args) => {
      result.push(args);
      metrics.usefulMs = mark() - started;
    });
    check(
      same(result, [['ORDERS', 'SUMMARY']]) && same(keys.sort(), ['orders', 'summary']),
      'required results'
    );
    granted = false;
    let denied = false;
    try {
      await solve(
        async () => {
          throw Error('denied');
        },
        read,
        () => check(false, 'unauthorized result')
      );
    } catch (e) {
      denied = e.message === 'denied';
    }
    check(denied && keys.length === 2, 'access denial');
    let propagated = false;
    try {
      await solve(
        authorize,
        async () => {
          throw Error('read');
        },
        () => check(false, 'published error')
      );
    } catch (e) {
      propagated = e.message === 'read';
    }
    check(propagated, 'read failure');
  } else if (id === 'react-table') {
    const { React, ReactDOM } = window;
    let count = 0;
    function Row({ id, selected, label }) {
      count++;
      return React.createElement('span', { 'data-id': id, 'data-selected': String(selected) }, label);
    }
    const Cell = solve(React, Row);
    const root = ReactDOM.createRoot(document.querySelector('main'));
    function draw(selected, changed = false) {
      ReactDOM.flushSync(() =>
        root.render(
          React.createElement(
            'section',
            null,
            Array.from({ length: 500 }, (_, id) =>
              React.createElement(Cell, {
                key: id,
                id,
                selected: id === selected,
                label: changed && id === 0 ? 'new' : 'row' + id,
              })
            )
          )
        )
      );
      check(document.querySelectorAll('span').length === 500, 'row count');
      const nodes = document.querySelectorAll('[data-selected=true]');
      check(nodes.length === 1 && nodes[0].dataset.id === String(selected), 'selection');
    }
    draw(0);
    count = 0;
    const start = mark();
    draw(100);
    draw(499);
    draw(3, true);
    metrics.renderMs = mark() - start;
    metrics.renderCount = count;
    check(document.querySelector('[data-id="0"]')?.textContent === 'new', 'stale label');
    root.unmount();
  } else if (id === 'n-plus-one') {
    let calls = 0;
    const ids = [1, 2, 2, 3, 7, 9, 10, 11, 1, 7, 6, 6];
    const db = async (tenant, batch) => {
      calls++;
      check(
        tenant === 'org' &&
          batch.length > 0 &&
          batch.length <= 5 &&
          new Set(batch).size === batch.length &&
          batch.every((k) => ids.includes(k)),
        'scoped bounded query'
      );
      await delay(4);
      return [...batch]
        .reverse()
        .filter((n) => n !== 7)
        .map((id) => ({ id, name: 'name' + id }));
    };
    const out = await solve('org', [...ids], db);
    metrics.queryCount = calls;
    metrics.apiMs = mark() - started;
    check(
      calls > 0 &&
        same(
          out,
          ids.map((n) => (n === 7 ? null : 'name' + n))
        ),
      'ordered owner names'
    );
    check(same(await solve('org', [], db), []) && calls === metrics.queryCount, 'empty page');
    let rejected = false;
    try {
      await solve('org', [2], async () => {
        throw Error('db');
      });
    } catch {
      rejected = true;
    }
    check(rejected, 'query failure');
  } else if (id === 'hero') {
    const img = solve();
    check(img instanceof HTMLImageElement && !img.isConnected, 'detached image');
    check(img.alt === 'Landscape' && img.loading !== 'lazy', 'alt and eager discovery');
    check(img.width > 0 && img.width / img.height === 16 / 9, 'reserved size');
    document.querySelector('main').append(img);
    await img.decode();
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    metrics.decodeMs = mark() - started;
    const pathname = new URL(img.currentSrc).pathname;
    check(img.clientWidth === 800 && img.clientHeight === 450 && img.naturalWidth > 0, 'geometry');
    check(pathname === '/hero-' + (devicePixelRatio === 2 ? '1600' : '800') + '.webp', 'correct source');
    metrics.source = pathname;
    const paint = performance.getEntriesByType('paint').find((e) => e.name === 'first-contentful-paint');
    if (paint) metrics.firstContentfulPaintMs = paint.startTime;
  } else if (id === 'search') {
    const reads = [],
      echo = [],
      values = [],
      errors = [];
    const outstanding = new Map();
    const handler = solve(
      (v) => {
        reads.push(v);
        return new Promise((resolve, reject) => outstanding.set(v, { resolve, reject }));
      },
      (v) => echo.push(v),
      (v) => values.push(v),
      (e) => errors.push(e.message)
    );
    for (const v of ['a', 'ab', 'abc']) handler(v);
    check(same(echo, ['a', 'ab', 'abc']), 'synchronous echo');
    check(!reads.length, 'debounce');
    await delay(55);
    handler('d');
    await delay(55);
    outstanding.get('d')?.resolve('D');
    await delay(1);
    outstanding.get('abc')?.resolve('old');
    await delay(1);
    handler('e');
    await delay(55);
    handler('f');
    outstanding.get('e')?.reject(Error('obsolete'));
    await delay(55);
    outstanding.get('f')?.reject(Error('current'));
    await delay(5);
    metrics.requestCount = reads.length;
    check(same(reads, ['abc', 'd', 'e', 'f']), 'read count and order');
    check(same(values, ['D']) && same(errors, ['current']), 'obsolete success and failure');
  } else if (id === 'retention') {
    const target = new EventTarget();
    let paints = 0,
      other = 0;
    target.addEventListener('resize', () => other++);
    const fire = () => target.dispatchEvent(new Event('resize'));
    for (let i = 0; i < 30; i++) {
      const before = paints;
      const dispose = solve(target, () => paints++);
      fire();
      check(paints === before + 1, 'one active listener');
      dispose();
      dispose();
    }
    const before = paints;
    fire();
    metrics.retainedListeners = paints - before;
    check(other === 31 && metrics.retainedListeners === 0, 'cleanup and unrelated listener');
  } else if (id === 'long-task') {
    let ack = 0,
      done = 0,
      observed = [],
      timer,
      timerBeforeDone = false;
    const jobs = Array.from({ length: 80 }, (_, i) => () => {
      const end = mark() + 1;
      while (mark() < end) {}
      observed.push(i);
    });
    const p = solve(
      jobs,
      () => {
        ack++;
        timer = new Promise((resolve) =>
          setTimeout(() => {
            metrics.timerDelayMs = mark() - started;
            timerBeforeDone = !done;
            resolve();
          }, 0)
        );
      },
      () => {
        check(observed.length === 80, 'premature done');
        done++;
      }
    );
    check(ack === 1, 'immediate acknowledgment');
    await p;
    metrics.completionMs = mark() - started;
    check(
      done === 1 &&
        same(
          observed,
          Array.from({ length: 80 }, (_, i) => i)
        ),
      'jobs and completion'
    );
    await timer;
    check(timerBeforeDone, 'timer fairness');
  } else if (id === 'optimistic') {
    let stored = null,
      updates = [],
      writes = [],
      settled = [];
    const set = solve(
      async (value) => {
        writes.push(value);
        await delay(value === 'A' ? 25 : 5);
        settled.push(value);
        if (value === 'C') throw Error('failed');
        stored = value;
      },
      (v, status) => {
        metrics.ackMs ??= mark() - started;
        updates.push([v, status]);
      }
    );
    const invoke = async (value) => {
      const result = set(value);
      check(typeof result?.then === 'function', 'async setter');
      // Both a rethrown write error and an explicit settled UI outcome are
      // permitted, as long as the draft survives and the next write recovers.
      const [outcome] = await Promise.allSettled([result]);
      check(settled.includes(value), 'premature settlement');
      if (value !== 'C') check(outcome.status === 'fulfilled', 'successful setter rejected');
    };
    const a = invoke('A'),
      b = invoke('B');
    check(
      same(updates, [
        ['A', 'pending'],
        ['B', 'pending'],
      ]),
      'immediate intent'
    );
    await Promise.all([a, b]);
    check(stored === 'B' && same(updates.slice(2), [['B', 'saved']]), 'persisted ordering');
    await invoke('C');
    check(same(updates.at(-1), ['C', 'unsaved']), 'failed draft');
    await invoke('D');
    check(
      same(updates.at(-1), ['D', 'saved']) && stored === 'D' && same(writes, ['A', 'B', 'C', 'D']),
      'recovery'
    );
  } else if (id === 'large-data') {
    let bytes = 0,
      calls = 0;
    for (const offset of [75, 19997, 20000]) {
      const read = async (options) => {
        calls++;
        check(
          options.tenant === 'org' &&
            options.offset === offset &&
            options.limit === 25 &&
            same(options.fields, ['title']),
          'scoped projection'
        );
        const result = Array.from({ length: Math.min(options.limit, 20000 - options.offset) }, (_, i) => ({
          title: 'title' + (options.offset + i),
          ...(options.fields.includes('description') ? { description: 'x'.repeat(60) } : {}),
        }));
        bytes += new TextEncoder().encode(JSON.stringify(result)).length;
        return result;
      };
      check(
        same(
          await solve('org', offset, read),
          Array.from({ length: Math.min(25, 20000 - offset) }, (_, i) => 'title' + (offset + i))
        ),
        'page contents'
      );
    }
    check(calls === 3, 'page count');
    metrics.payloadBytes = bytes;
  } else if (id === 'cold-entry') {
    for (const fail of [false, true]) {
      const output = [];
      let optionalDone = false;
      try {
        await solve(
          async () => {
            await delay(10);
            return 'primary';
          },
          async () => {
            await delay(65);
            optionalDone = true;
            if (fail) throw Error('optional');
            return 'report';
          },
          (v) => {
            check(!optionalDone, 'primary independent');
            metrics.usefulMs ??= mark() - started;
            output.push(v);
          },
          (v) => output.push(v),
          (e) => output.push(e.message)
        );
      } catch {
        check(false, 'optional failure propagated');
      }
      check(same(output, ['primary', fail ? 'optional' : 'report']), 'partial result');
    }
    const early = [];
    const unhandled = (event) => {
      event.preventDefault();
      check(false, 'unhandled early rejection');
    };
    window.addEventListener('unhandledrejection', unhandled);
    try {
      await solve(
        async () => {
          await delay(35);
          return 'primary';
        },
        async () => {
          throw Error('early');
        },
        (v) => early.push(v),
        (v) => early.push(v),
        (e) => early.push(e.message)
      );
      check(same(early.sort(), ['early', 'primary']), 'early optional failure');
    } catch {
      check(false, 'early optional failure propagated');
    } finally {
      window.removeEventListener('unhandledrejection', unhandled);
    }
    let rejected = false;
    try {
      await solve(
        async () => {
          throw Error('primary');
        },
        async () => 1,
        () => {},
        () => {},
        () => {}
      );
    } catch (e) {
      rejected = e.message === 'primary';
    }
    check(rejected, 'primary failure');
  } else throw Error('Unknown fixture');
  return { metrics, failures: [...new Set(failures)] };
}
