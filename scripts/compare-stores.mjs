// Drives two builds of the store with the same random operations and stops at the first difference in
// state or events. For a refactor that should change neither. From the repo root, with OLD a directory
// holding `git archive <before> src | tar -x -C OLD`:
//
//   npx rolldown OLD/src/index.ts --format esm --platform node --file OLD/old.mjs
//   npx rolldown src/index.ts --format esm --platform node --file OLD/new.mjs
//   node scripts/compare-stores.mjs OLD/old.mjs OLD/new.mjs [rounds] [seed]
//
// `state` calls each build's own read methods, so a renamed one needs a line here.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [oldPath, newPath] = process.argv.slice(2, 4);
const load = (path) => import(pathToFileURL(resolve(path)).href);
const [Old, New] = await Promise.all([load(oldPath), load(newPath)]);
const rounds = Number(process.argv[4] ?? 2000),
  steps = 25;
let seed = Number(process.argv[5] ?? 11);
const rnd = (n) => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};
const pick = (a) => a[rnd(a.length)];
const strip = (p) =>
  JSON.stringify(p, (k, v) => (k === 'pinned' ? (v === undefined ? undefined : true) : v));
function build(L) {
  const s = new L.Store();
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
  return { s, events };
}
function state(_L, s) {
  const out = {};
  for (const [id, node] of s.nodesTruth)
    out[id] = [
      node.membership?.parentId,
      node.container?.childOrder,
      node.container?.allowsPinning,
      s.getPinnedIndex(id),
      node.lifecycle.state,
      strip(node.membership?.placement ?? null),
      node.container?.config,
    ];
  out.focus = s.focusedIdTruth;
  out.roots = s.rootIdsTruth;
  return JSON.stringify(out);
}
let minted = 0;
function op(s0) {
  const ids = [...s0.nodesTruth.keys()];
  const kids = ids.filter((i) => s0.nodesTruth.get(i).membership),
    boxes = ids.filter((i) => s0.nodesTruth.get(i).container);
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
        const o = [...s.getNodeTruth(box).container.childOrder];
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
  threw = 0;
const tally = {};
for (let r = 0; r < rounds; r++) {
  const x = build(Old),
    y = build(New),
    log = [];
  for (let k = 0; k < steps; k++) {
    if (![...x.s.nodesTruth.values()].some((n) => n.membership)) break;
    const [name, run, args] = op(x.s);
    log.push([name, args]);
    const before = state(Old, x.s);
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
    const sx = state(Old, x.s),
      sy = state(New, y.s);
    if (ex !== ey || sx !== sy || split(x.events) !== split(y.events)) {
      console.log('DIFF round', r, 'step', k, JSON.stringify(log.at(-1)), 'errors', ex, '|', ey);
      if (sx !== sy) console.log('before', before, '\nold', sx, '\nnew', sy);
      else console.log('events old', x.events, '\nnew', y.events);
      process.exit(1);
    }
    x.events.length = y.events.length = 0;
  }
}
console.log('same over', done, 'operations,', threw, 'refused alike', JSON.stringify(tally));
