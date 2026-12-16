import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  deserialize,
  desktopStrategy,
  HistoryController,
  LockedError,
  type NodeId,
  type SerializedStore,
  Store,
  serialize,
} from './index.js';
import { paintDepthsFor, paintRankOf } from './paint-rank.js';
import { captureTrace } from './test-utils/capture-trace.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);
const Z = id('z');
const order = (s: Store) => s.getContainerView(Z)?.childOrder ?? [];
const rankOf = (s: Store, child: string) => s.getNodeTruth(id(child))?.membership?.placement.rank;
const depths = (s: Store) =>
  Object.fromEntries(paintDepthsFor(order(s), (child) => paintRankOf(s.getNodeTruth(child))));

/** Zone `z` with `config`, holding focusable panels a, b, c; flow unless `render` says placed. */
function seeded(config: Record<string, unknown>, render: 'flow' | 'placed' = 'flow'): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: { strategyId: 'desktop', config },
      ...(render === 'flow' ? { hints: { render: 'flow' } } : {}),
    }),
  );
  for (const p of ['a', 'b', 'c']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: Z }));
    s.showNode(id(p));
  }
  return s;
}

function bracketedHistory(s: Store) {
  const history = new HistoryController<SerializedStore>();
  history.push(serialize(s));
  s.events.on('transaction.begin', () => history.beginTransaction());
  s.events.on('transaction.end', () => history.endTransaction(serialize(s)));
  return () => {
    const snap = history.undo();
    if (snap) s.withLocksSuspended(() => deserialize(s, snap));
  };
}

describe('raise in a flow container', () => {
  it('writes a paint rank and leaves childOrder as the on-screen order', () => {
    const s = seeded({ raise: 'focus' });
    s.focusNode(id('a'));
    expect(order(s)).toEqual(['a', 'b', 'c']);
    expect(rankOf(s, 'a')).toBe(1);
    expect(depths(s)).toEqual({ b: 0, c: 1, a: 2 });
  });

  it('stacks each raise above the last', () => {
    const s = seeded({ raise: 'focus' });
    s.focusNode(id('a'));
    s.focusNode(id('b'));
    expect(rankOf(s, 'b')).toBe(2);
    expect(depths(s)).toEqual({ c: 0, a: 1, b: 2 });
    expect(order(s)).toEqual(['a', 'b', 'c']);
  });

  it('emits no node.reordered, only the placement change', () => {
    const s = seeded({ raise: 'focus' });
    const rec = recordEvents(s, 'node.reordered', 'node.placementChanged');
    s.focusNode(id('a'));
    expect(rec.of('node.reordered')).toEqual([]);
    expect(rec.of('node.placementChanged')).toEqual([
      { id: id('a'), changes: { rank: { from: undefined, to: 1 } } },
    ]);
  });

  it('is one transaction with the focus change, so one undo step', () => {
    const s = seeded({ raise: 'focus' });
    const rec = recordEvents(s, 'transaction.begin', 'transaction.end');
    const undo = bracketedHistory(s);
    s.focusNode(id('a'));
    expect(rec.of('transaction.begin')).toEqual([{ label: 'raise' }]);
    expect(rec.of('transaction.end')).toHaveLength(1);
    undo();
    expect(rankOf(s, 'a')).toBeUndefined();
    expect(order(s)).toEqual(['a', 'b', 'c']);
  });

  it('leaves the pane that already paints on top alone', () => {
    const s = seeded({ raise: 'focus' });
    const rec = recordEvents(s, 'transaction.begin', 'node.placementChanged');
    s.focusNode(id('c'));
    expect(rankOf(s, 'c')).toBeUndefined();
    s.raise(id('a'));
    s.raise(id('a'));
    expect(rankOf(s, 'a')).toBe(1);
    expect(rec.of('transaction.begin')).toEqual([]);
    expect(rec.of('node.placementChanged')).toHaveLength(1);
  });

  it("refuses under the container's arrange lock", () => {
    const s = seeded({ raise: 'focus' });
    s.setLock(Z, { arrange: true });
    s.focusNode(id('a'));
    expect(rankOf(s, 'a')).toBeUndefined();
    expect(s.focusedId).toBe(id('a'));
    expect(() => s.raise(id('b'))).toThrow(LockedError);
    expect(rankOf(s, 'b')).toBeUndefined();
  });

  it('raises a pinned pane, since a pin holds its slot and not its depth', () => {
    const s = seeded({ raise: 'focus' });
    s.setPinned(id('a'), 0);
    s.focusNode(id('a'));
    expect(order(s)).toEqual(['a', 'b', 'c']);
    expect(rankOf(s, 'a')).toBe(1);
  });

  it('carries ranks through a snapshot', () => {
    const s = seeded({ raise: 'focus' });
    s.focusNode(id('a'));
    const copy = new Store();
    deserialize(copy, JSON.parse(JSON.stringify(serialize(s))));
    expect(copy.getContainerView(Z)?.childOrder).toEqual(['a', 'b', 'c']);
    expect(copy.getNodeTruth(id('a'))?.membership?.placement.rank).toBe(1);
  });

  it('traces the rank write on store', () => {
    const s = seeded({ raise: 'focus' });
    const capture = captureTrace('store');
    s.raise(id('a'));
    expect(capture.matching(/raise: a in z rank → 1/)).toHaveLength(1);
  });
});

describe('raise in a placed container', () => {
  it('still moves the pane last in childOrder and reports a reorder', () => {
    const s = seeded({ raise: 'focus' }, 'placed');
    const rec = recordEvents(s, 'node.reordered');
    s.focusNode(id('a'));
    expect(order(s)).toEqual(['b', 'c', 'a']);
    expect(rankOf(s, 'a')).toBeUndefined();
    expect(rec.of('node.reordered')).toEqual([
      { parentId: Z, id: id('a'), fromIndex: 0, toIndex: 2 },
    ]);
  });
});

describe('paintDepthsFor', () => {
  it('orders by rank, ties in childOrder', () => {
    const ranks: Record<string, number> = { a: 2, b: 0, c: 2, d: 1 };
    const out = paintDepthsFor(['a', 'b', 'c', 'd'] as NodeId[], (child) => ranks[child] ?? 0);
    expect(Object.fromEntries(out)).toEqual({ b: 0, d: 1, a: 2, c: 3 });
  });
});

it('raises above the highest rank when all ranks are negative', () => {
  const s = seeded({});
  for (const [child, rank] of [
    ['a', -3],
    ['b', -2],
    ['c', -4],
  ] as const) {
    s.patchPlacement(id(child), { rank });
  }
  s.raise(id('a'));
  expect(rankOf(s, 'a')).toBe(-1);
});

it('brackets the prior blur when that listener unlocks the target raise', () => {
  const s = seeded({ raise: 'focus' }, 'placed');
  s.focusNode(id('a'));
  s.setLock(Z, { arrange: true });
  const before: (NodeId | null)[] = [];
  s.events.on('transaction.begin', ({ label }) => {
    if (label === 'raise') before.push(s.focusedIdTruth);
  });
  s.events.on('node.transitioned', ({ id: pane, machine, to }) => {
    if (pane === id('a') && machine === 'focus' && to === 'blurred')
      s.setLock(Z, { arrange: false });
  });
  s.focusNode(id('b'));
  expect(before).toEqual([id('a')]);
  expect(order(s).at(-1)).toBe(id('b'));
});

it('holds desktop cascade positions when an earlier reorder observer flushes', () => {
  const s = new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() });
  s.registerNode(createNode({ id: Z, container: { strategyId: 'desktop', config: {} } }));
  s.showNode(Z);
  for (const pane of ['a', 'b']) {
    s.registerNode(
      createNode({
        id: id(pane),
        parentId: Z,
        hints: { preferredSize: { w: 80, h: 60 } },
      }),
    );
    s.showNode(id(pane));
  }
  s.flushNow();
  s.events.on('node.reordered', () => s.flushNow());
  const h = new ContainerHost(s, Z, new Map([['desktop', desktopStrategy() as never]]));
  h.setViewport({ w: 200, h: 150 });
  const before = h.layout().placements.get(id('a'))!;
  const published: number[] = [];
  s.subscribe(() => {
    if (order(s).at(-1) === id('a')) published.push(h.layout().placements.get(id('a'))!.x);
  });
  s.raise(id('a'));
  expect(published).toEqual([before.x]);
  expect(h.layout().placements.get(id('a'))).toMatchObject({ x: before.x, y: before.y, z: 2 });
  h.destroy();
});

it('keeps focus on the successor when the destroyed record is focused again', () => {
  const s = seeded({});
  const a = id('a');
  s.focusNode(a);
  const destroyed = s.getNodeTruth(a)!;
  destroyed.lifecycle.send('destroy');
  const successor = s.focusedIdTruth;
  expect(successor).not.toBeNull();
  expect(successor).not.toBe(a);
  s.focusNode(a);
  destroyed.focus?.send('focus');
  expect(s.focusedIdTruth).toBe(successor);
  expect(s.getNodeTruth(a)?.focus?.state).toBe('blurred');
});
