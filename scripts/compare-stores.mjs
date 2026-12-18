// Drives two builds of the store with the same random operations and stops at the first difference in
// state or events. For a refactor that should change neither. From the repo root, with OLD a directory
// holding `git archive <before> src | tar -x -C OLD`:
//
//   npx rolldown OLD/src/index.ts --format esm --platform node --file OLD/old.mjs
//   npx rolldown src/index.ts --format esm --platform node --file OLD/new.mjs
//   node scripts/compare-stores.mjs OLD/old.mjs OLD/new.mjs [rounds] [seed] [throttle]
//
// With `throttle`, each store publishes late on a fake clock and collapses empty containers, and the
// published tree and every host's layout are compared too, with time passing between operations.
// `truthOf` and `publishedOf` hide how each build spells its reads; a renamed one needs a line there.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [oldPath, newPath] = process.argv.slice(2, 4);
const load = (path) => import(pathToFileURL(resolve(path)).href);
const [Old, New] = await Promise.all([load(oldPath), load(newPath)]);
const rounds = Number(process.argv[4] ?? 2000),
  steps = 25;
let seed = Number(process.argv[5] ?? 11);
const throttled = process.argv[6] === 'throttle';
class FakeClock {
  t = 0;
  seq = 0;
  timers = new Map();
  now() {
    return this.t;
  }
  setTimeout(fn, ms) {
    this.timers.set(++this.seq, { at: this.t + ms, fn });
    return this.seq;
  }
  clearTimeout(h) {
    this.timers.delete(h);
  }
  advance(ms) {
    const target = this.t + ms;
    for (;;) {
      let due;
      for (const [h, e] of this.timers)
        if (e.at <= target && (!due || e.at < due[1].at)) due = [h, e];
      if (!due) break;
      this.timers.delete(due[0]);
      this.t = Math.max(this.t, due[1].at);
      due[1].fn();
    }
    this.t = target;
  }
}
const truthOf = (s) =>
  s.truth ?? { nodes: s.nodesTruth, rootIds: s.rootIdsTruth, focusedId: s.focusedIdTruth };
const publishedOf = (s) => s.published ?? s;
const rnd = (n) => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};
const pick = (a) => a[rnd(a.length)];
const strip = (p) =>
  JSON.stringify(p, (k, v) => (k === 'pinned' ? (v === undefined ? undefined : true) : v));
function build(L) {
  const clock = new FakeClock();
  const s = new L.Store(
    throttled
      ? {
          throttle: { notifyMs: 16, dwell: { lifecycle: 40 }, stagger: { batch: 2, ms: 8 } },
          clock,
          collapsePolicy: L.collapse({ to: 4 }),
        }
      : {},
  );
  const events = [];
  for (const n of [
    'node.moved',
    'node.reordered',
    'node.registered',
    'node.unregistered',
    'focus.successor',
    'node.placementChanged',
    'container.configChanged',
  ])
    s.events.on(n, (p) => events.push(n + strip(p)));
  // Pins and unpins; the old store also reported every shifted slot.
  s.events.on('node.pinnedChanged', (p) => {
    if ((p.from === null) !== (p.to === null)) events.push(`pin${p.id}${p.to === null}`);
  });
  for (const [id, strategyId] of [
    ['r', 'strip'],
    ['q', 'grid'],
    ['t', 'stack'],
  ])
    s.registerNode(
      L.createNode({ kind: 'zone', id, container: { strategyId, config: { focus: 'raise' } } }),
    );
  let n = 0;
  for (const p of ['r', 'q', 't'])
    for (let i = 0; i < 5; i++) {
      const id = `n${n++}`;
      s.registerNode(L.createNode({ kind: 'panel', id, parentId: p, focus: true }));
      s.showNode(id);
    }
  const hosts = throttled
    ? ['r', 'q', 't'].map((id) => {
        const host = new L.ContainerHost(s, id, registry(L));
        host.setViewport({ w: 900, h: 600 });
        return host;
      })
    : [];
  return { s, events, clock, hosts };
}
const registry = (L) =>
  new Map([
    ['strip', L.stripStrategy],
    ['grid', L.gridStrategy],
    ['stack', L.stackStrategy],
  ]);
const layouts = ({ hosts }) =>
  JSON.stringify(
    hosts.map((h) => {
      const { placements, unplaced, affordances } = h.layout();
      return [[...placements], unplaced, affordances.map(({ id, rect }) => [id, rect])];
    }),
  );
function state(s, view) {
  const out = {};
  for (const [id, node] of view.nodes)
    out[id] = [
      node.membership?.parentId,
      node.container?.childOrder,
      node.container?.allowsPinning,
      s.getPinnedIndex(id),
      node.lifecycle.state,
      strip(node.membership?.placement ?? null),
      node.container?.config,
    ];
  out.focus = view.focusedId;
  out.roots = view.rootIds;
  return JSON.stringify(out);
}
let minted = 0;
function op(s0) {
  const { nodes } = truthOf(s0);
  const ids = [...nodes.keys()];
  const kids = ids.filter((i) => nodes.get(i).membership),
    boxes = ids.filter((i) => nodes.get(i).container);
  const a = pick(kids),
    b = pick(kids),
    box = pick(boxes),
    i = rnd(7),
    many = [pick(kids), pick(kids), pick(kids)],
    g = `g${++minted}`;
  const flag = rnd(2) === 1,
    perm = rnd(1e6);
  const names = [
    ['setPinned', (_L, s) => s.setPinned(a, i)],
    ['setPinned', (_L, s) => s.setPinned(a)],
    ['setPinned', (_L, s) => s.setPinned(b, i)],
    ['unpin', (_L, s) => s.unpin(a)],
    ['reorder', (_L, s) => s.reorderInParent(a, i)],
    [
      'setChildOrder',
      (_L, s) => {
        const o = [...truthOf(s).nodes.get(box).container.childOrder];
        let p = perm;
        for (let k = o.length - 1; k > 0; k--) {
          const j = p % (k + 1);
          p = Math.floor(p / 3) + 1;
          [o[k], o[j]] = [o[j], o[k]];
        }
        s.setChildOrder(box, o);
      },
    ],
    ['moveNode', (_L, s) => s.moveNode(a, box, i)],
    ['moveNode', (_L, s) => s.moveNode(a, box)],
    ['moveNodes', (_L, s) => s.moveNodes(many, box, i)],
    ['unregister', (_L, s) => s.unregisterNode(a)],
    ['rehome', (_L, s) => s.unregisterNode(a, { rehome: box })],
    [
      'register',
      (L, s) => {
        s.registerNode(L.createNode({ kind: 'panel', id: g, parentId: box, focus: true }));
        s.showNode(g);
      },
    ],
    ['stack', (_L, s) => s.stackNodes(a, b, { id: g })],
    [
      'splitInto',
      (_L, s) =>
        s.splitInto(a, b, { id: g, axis: flag ? 'x' : 'y', edge: i % 2 ? 'start' : 'end' }),
    ],
    ['unsplit', (_L, s) => s.unsplit(box)],
    [
      'split',
      (_L, s) => s.split(a, { direction: flag ? 'x' : 'y', newIds: [`${g}a`], groupId: g }),
    ],
    ['raise', (_L, s) => s.raise(a)],
    ['focus', (_L, s) => s.focusNode(a)],
    ['hide', (_L, s) => s.hideNode(a)],
    ['show', (_L, s) => s.showNode(a)],
    ['allows', (_L, s) => s.setAllowsPinning(box, i > 1)],
    ['prune', (_L, s) => s.setAutoPrune(box, flag)],
    ['autoUnsplit', (_L, s) => s.setAutoUnsplit(box, flag)],
    [
      'regraft',
      (L, s) => {
        const snap = JSON.parse(JSON.stringify(L.serialize(s, { root: a })));
        s.unregisterNode(a);
        L.graft(s, snap, box, { at: i });
      },
    ],
    [
      'hydrate',
      (L, s) => {
        L.deserialize(s, JSON.parse(JSON.stringify(L.serialize(s))));
      },
    ],
  ];
  return [...pick(names), { a, b, box, i, many, g }];
}
let done = 0,
  late = 0,
  threw = 0;
const tally = {};
for (let r = 0; r < rounds; r++) {
  const x = build(Old),
    y = build(New),
    log = [];
  for (let k = 0; k < steps; k++) {
    if (![...truthOf(x.s).nodes.values()].some((n) => n.membership)) break;
    const [name, run, args] = op(x.s);
    log.push([name, args]);
    const before = state(x.s, truthOf(x.s));
    const split = (e) =>
      e
        .filter((l) => !l.startsWith('pin'))
        .concat(e.filter((l) => l.startsWith('pin')).sort())
        .join('\n');
    let ex, ey;
    try {
      run(Old, x.s);
    } catch (e) {
      ex = e.code ?? e.message;
    }
    try {
      run(New, y.s);
    } catch (e) {
      ey = e.code ?? e.message;
    }
    if (ex !== undefined) threw++;
    else tally[name] = (tally[name] ?? 0) + 1;
    done++;
    const all = (b) =>
      throttled
        ? `${state(b.s, truthOf(b.s))}\n${state(b.s, publishedOf(b.s))}\n${layouts(b)}`
        : state(b.s, truthOf(b.s));
    let sx = all(x),
      sy = all(y);
    if (throttled && sx === sy) {
      if (state(x.s, truthOf(x.s)) !== state(x.s, publishedOf(x.s))) late++;
      const ms = rnd(30);
      x.clock.advance(ms);
      y.clock.advance(ms);
      sx = all(x);
      sy = all(y);
    }
    if (ex !== ey || sx !== sy || split(x.events) !== split(y.events)) {
      console.log('DIFF round', r, 'step', k, JSON.stringify(log.at(-1)), 'errors', ex, '|', ey);
      if (sx !== sy) console.log('before', before, '\nold', sx, '\nnew', sy);
      else console.log('events old', x.events, '\nnew', y.events);
      process.exit(1);
    }
    x.events.length = y.events.length = 0;
  }
}
console.log(
  'same over',
  done,
  'operations,',
  threw,
  'refused alike,',
  late,
  'with the published tree behind',
  JSON.stringify(tally),
);
