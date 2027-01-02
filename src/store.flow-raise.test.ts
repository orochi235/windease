import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  deserialize,
  desktopStrategy,
  floatingStrategy,
  gridStrategy,
  HistoryController,
  LockedError,
  type NodeId,
  pageStrategy,
  type SerializedStore,
  Store,
  serialize,
  shelfStrategy,
  stackStrategy,
  stripStrategy,
  tilt,
  warp,
} from './index.js';
import { paintDepthsFor, paintRankOf } from './paint-rank.js';
import { raiseOnClick } from './store/focus/focus.js';
import { captureTrace } from './test-utils/capture-trace.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);
const Z = id('z');
const order = (s: Store) => s.getContainerView(Z)?.childOrder ?? [];
const rankOf = (s: Store, child: string) => s.truth.getNode(id(child))?.membership?.placement.rank;
const depths = (s: Store) =>
  Object.fromEntries(paintDepthsFor(order(s), (child) => paintRankOf(s.truth.getNode(child))));

/** Zone `z` with `config`, holding focusable panels a, b, c; flow unless `render` says placed. */
function seeded(
  config: Record<string, unknown>,
  render: 'flow' | 'placed' = 'flow',
  s = new Store(),
  strategyId = 'desktop',
): Store {
  s.registerNode(
    createNode({
      kind: 'zone',
      id: Z,
      container: { strategyId, config },
      ...(render === 'flow' ? { hints: { render: 'flow' } } : {}),
    }),
  );
  for (const p of ['a', 'b', 'c']) {
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id(p),
        parentId: Z,
        ...(render === 'placed' ? { hints: { preferredSize: { w: 80, h: 60 } } } : {}),
      }),
    );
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
  it('emits a raise transaction only when focusing raises something', () => {
    const s = seeded({ raise: 'click' });
    s.focusNode(id('a'));
    s.focusNode(id('c'));
    const labels: (string | undefined)[] = [];
    s.events.on('transaction.begin', ({ label }) => labels.push(label));

    s.setLock(Z, { arrange: true });
    s.focusNode(id('b'));
    expect(labels).toEqual([]);

    s.setLock(Z, false);
    s.focusNode(id('a'));
    expect(labels).toEqual(['raise']);
  });

  it('writes a paint rank and leaves childOrder as the on-screen order', () => {
    const s = seeded({ raise: 'focus' });
    s.focusNode(id('a'));
    expect(order(s)).toEqual(['a', 'b', 'c']);
    expect(rankOf(s, 'a')).toBe(1);
    expect(depths(s)).toEqual({ b: 0, c: 1, a: 2 });
  });

  it.each(['focus', 'click'] as const)('raises a covered focused pane on %s', (trigger) => {
    const s = seeded({ raise: 'focus' });
    s.focusNode(id('a'));
    s.raise(id('b'));
    if (trigger === 'focus') s.focusNode(id('a'));
    else raiseOnClick(s, Z, id('a'));
    expect(depths(s).a).toBeGreaterThan(depths(s).b!);
    const before = rankOf(s, 'a');
    s.focusNode(id('a'));
    expect(rankOf(s, 'a')).toBe(before);
  });

  it.each(['flow', 'placed'] as const)(
    'keeps a raise on a pane before it is shown in %s',
    (render) => {
      const s = seeded({ raise: 'focus' }, render);
      s.raise(id('b'));
      s.registerNode(
        createNode({
          id: id('new'),
          parentId: Z,
          focus: true,
          hints: { preferredSize: { w: 80, h: 60 } },
        }),
      );
      s.focusNode(id('new'));
      s.showNode(id('new'));
      expect(depths(s).new).toBeGreaterThan(depths(s).b!);
    },
  );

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

  it('leaves the top flow pane alone when a later sibling is filtered out', () => {
    const store = seeded({});
    const host = new ContainerHost(store, Z, new Map(), {
      includeChild: (child) => child.id !== id('c'),
    });
    store.raise(id('b'));
    expect(rankOf(store, 'b')).toBeUndefined();
    host.destroy();
  });

  it('leaves the top visible pane alone when a higher-ranked sibling is hidden', () => {
    const store = seeded({ raise: 'focus' });
    store.patchPlacement(id('c'), { rank: 10 });
    store.hideNode(id('c'));
    const rec = recordEvents(store, 'node.placementChanged');

    store.raise(id('b'));

    expect(rankOf(store, 'b')).toBeUndefined();
    expect(rec.log).toEqual([]);
  });

  it('raises above a hidden sibling’s held rank when another pane is on top', () => {
    const store = seeded({ raise: 'focus' });
    store.raise(id('b'));
    store.raise(id('c'));
    store.hideNode(id('c'));
    store.raise(id('a'));
    store.showNode(id('c'));
    expect(rankOf(store, 'a')).toBe(3);
    expect(depths(store)).toEqual({ b: 0, c: 1, a: 2 });
  });

  it('does not raise the only surviving pane while unregistering the focused pane', () => {
    const store = seeded({ raise: 'focus' });
    store.unregisterNode(id('c'));
    store.focusNode(id('b'));
    const events = recordEvents(store, 'node.placementChanged');
    store.unregisterNode(id('b'));
    expect(store.truth.focusedId).toBe(id('a'));
    expect(rankOf(store, 'a')).toBeUndefined();
    expect(events.log).toEqual([]);
  });

  it('keeps a focus transition dwelling when it also updates the flow rank', () => {
    const clock = new FakeClock();
    const store = seeded(
      { raise: 'focus' },
      'flow',
      new Store({ clock, throttle: { notifyMs: 5, dwell: { focus: 100 } } }),
    );
    const a = id('a');
    store.flushNow();

    store.focusNode(a);

    expect(rankOf(store, 'a')).toBe(1);
    expect(store.getPending(a)).toMatchObject({ dwellMs: 100, bypass: false });
    clock.advance(5);
    expect(store.getNode(a)?.focus?.state).toBe('blurred');
    clock.advance(110);
    expect(store.getNode(a)?.focus?.state).toBe('focused');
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
    expect(copy.truth.getNode(id('a'))?.membership?.placement.rank).toBe(1);
  });

  it('traces the rank write on store', () => {
    const s = seeded({ raise: 'focus' });
    const capture = captureTrace('store');
    s.raise(id('a'));
    expect(capture.matching(/raise: a in z rank → 1/)).toHaveLength(1);
  });
});

describe('raise in a placed container', () => {
  it.each(['focus', 'click', 'explicit'] as const)(
    'raises from an admitting desktop even with another filtered view (%s)',
    (how) => {
      for (const filteredFirst of [false, true]) {
        const store = seeded({ raise: how === 'click' ? 'click' : 'focus' }, 'placed');
        store.showNode(Z);
        const registry = new Map([['desktop', desktopStrategy() as never]]);
        const filters = [false, true];
        if (filteredFirst) filters.reverse();
        const hosts = filters.map((filtered) => {
          const host = new ContainerHost(store, Z, registry, {
            includeChild: (child) => (filtered ? child.id === id('c') : child.id !== id('c')),
          });
          host.setViewport({ w: 500, h: 400 });
          host.layout();
          return host;
        });

        if (how === 'focus') store.focusNode(id('a'));
        else if (how === 'click') raiseOnClick(store, Z, id('a'));
        else store.raise(id('a'));

        expect(rankOf(store, 'a')).toBe(1);
        for (const host of hosts) host.destroy();
      }
    },
  );

  it('keeps cascade order when raising before the desktop host attaches', () => {
    const store = seeded({}, 'placed');
    store.raise(id('a'));
    expect(order(store)).toEqual(['a', 'b', 'c']);
    expect(rankOf(store, 'a')).toBe(1);
  });

  it('uses the inner desktop raise setting and ranks only windows on the same page', () => {
    const store = seeded({ inner: { raise: 'focus' } }, 'placed', new Store(), 'paged-desk');
    store.showNode(Z);
    store.patchPlacement(id('b'), { rank: 1 });
    store.patchPlacement(id('c'), { page: 1, rank: 10 });
    const strategy = pageStrategy(desktopStrategy());
    const host = new ContainerHost(store, Z, new Map([['paged-desk', strategy as never]]));
    host.setViewport({ w: 500, h: 400 });
    const before = host.layout().placements.get(id('a'));
    expect(before).toBeDefined();

    store.focusNode(id('a'));

    expect(store.truth.focusedId).toBe(id('a'));
    expect(order(store)).toEqual(['a', 'b', 'c']);
    expect(rankOf(store, 'a')).toBe(2);
    expect(host.layout().placements.get(id('a'))).toMatchObject({ x: before?.x, y: before?.y });
    host.destroy();
  });

  it('leaves the only placed window alone when an icon and a sizeless window follow it', () => {
    const store = seeded({}, 'placed');
    store.showNode(Z);
    store.patchPlacement(id('b'), { icon: true });
    store.registerNode(createNode({ id: id('unmeasured'), parentId: Z }));
    store.showNode(id('unmeasured'));
    store.hideNode(id('c'));
    const strategy = desktopStrategy(shelfStrategy);
    const host = new ContainerHost(store, Z, new Map([['desktop', strategy as never]]));
    host.setViewport({ w: 500, h: 400 });
    expect([...host.layout().placements.keys()]).toEqual([id('b'), id('a')]);
    const rec = recordEvents(store, 'node.placementChanged');

    store.raise(id('a'));

    expect(rankOf(store, 'a')).toBeUndefined();
    expect(rec.of('node.placementChanged')).toEqual([]);
    host.destroy();
  });

  it('leaves the icons a grid lays out unranked, and still ranks those of a nested desktop', () => {
    for (const [inner, rank] of [
      [gridStrategy, undefined],
      [desktopStrategy(), 1],
      [desktopStrategy(gridStrategy), undefined],
    ] as const) {
      const store = seeded({ minimize: 'icon' }, 'placed');
      store.showNode(Z);
      for (const pane of ['a', 'b']) store.patchPlacement(id(pane), { minimized: true });
      const host = new ContainerHost(
        store,
        Z,
        new Map([['desktop', desktopStrategy(inner as never) as never]]),
      );
      host.setViewport({ w: 500, h: 400 });
      store.raise(id('a'));
      expect(rankOf(store, 'a')).toBe(rank);
      host.destroy();
    }
  });

  it.each([
    ['assigned', pageStrategy(desktopStrategy()), {}, 1],
    ['flowed', pageStrategy(desktopStrategy()), { mode: 'flowed' }, 11],
    ['wrapped', warp(pageStrategy(desktopStrategy()), [tilt()]), {}, 1],
    ['wrapping', pageStrategy(warp(desktopStrategy(), [tilt()])), {}, 1],
    ['strip', pageStrategy(stripStrategy), {}, undefined],
  ] as const)(
    'raises an icon among those of its page in the %s pager under a desktop',
    (_name, inner, paging, rank) => {
      const config = { minimize: 'icon', raise: 'focus', inner: paging };
      const store = seeded(config, 'placed');
      store.showNode(Z);
      for (const pane of ['a', 'b', 'c']) store.patchPlacement(id(pane), { minimized: true });
      store.patchPlacement(id('c'), { page: 1, rank: 10 });
      const strategy = desktopStrategy(inner as never);
      const host = new ContainerHost(store, Z, new Map([['desktop', strategy as never]]));
      host.setViewport({ w: 500, h: 400 });

      store.focusNode(id('a'));

      expect(rankOf(store, 'a')).toBe(rank);
      if (rank !== undefined) {
        const { placements } = host.layout();
        expect(placements.get(id('a'))!.z).toBeGreaterThan(placements.get(id('b'))!.z);
      }
      host.destroy();
    },
  );

  it('raises a pane floating over a desktop by child order, and a window only among windows', () => {
    const store = seeded({ raise: 'focus' }, 'placed');
    store.showNode(Z);
    for (const pane of ['a', 'b']) store.patchPlacement(id(pane), { floating: true });
    const strategy = floatingStrategy(desktopStrategy());
    const host = new ContainerHost(store, Z, new Map([['desktop', strategy as never]]));
    host.setViewport({ w: 500, h: 400 });
    const z = (pane: string) => host.layout().placements.get(id(pane))!.z;
    expect(z('b')).toBeGreaterThan(z('a'));

    store.raise(id('c'));
    expect(rankOf(store, 'c')).toBeUndefined();

    store.raise(id('a'));
    expect(rankOf(store, 'a')).toBeUndefined();
    expect(order(store)).toEqual(['b', 'c', 'a']);
    expect(z('a')).toBeGreaterThan(z('b'));

    store.focusNode(id('b'));
    expect(z('b')).toBeGreaterThan(z('a'));
    host.destroy();
  });

  it('raises a window over a shade the full icon layer turned away', () => {
    const store = seeded({ minimize: 'icon', inner: { maxItems: 1, cols: 1 } }, 'placed');
    store.showNode(Z);
    store.patchPlacement(id('b'), { minimized: true });
    store.patchPlacement(id('c'), { minimized: true, rank: 5 });
    store.registerNode(
      createNode({ id: id('d'), parentId: Z, hints: { preferredSize: { w: 80, h: 60 } } }),
    );
    store.showNode(id('d'));
    const strategy = desktopStrategy(gridStrategy);
    const host = new ContainerHost(store, Z, new Map([['desktop', strategy as never]]));
    host.setViewport({ w: 500, h: 400 });
    const z = (pane: string) => host.layout().placements.get(id(pane))!.z;
    expect(host.layout().placements.get(id('c'))?.h).toBe(28);

    store.raise(id('a'));

    expect(z('a')).toBeGreaterThan(z('d'));
    expect(z('d')).toBeGreaterThan(z('c'));
    host.destroy();
  });

  it.each(['alone', 'in an assigned pager', 'under a floating wrapper'] as const)(
    'raises a shade over the other shades, beneath the open windows: %s',
    (how) => {
      const own = { minimize: 'icon', raise: 'focus', inner: { maxItems: 1, cols: 1 } };
      const paged = how === 'in an assigned pager';
      const store = seeded(how === 'alone' ? own : { inner: own }, 'placed');
      store.showNode(Z);
      for (const pane of ['d', 'e']) {
        const hints = { preferredSize: { w: 80, h: 60 } };
        store.registerNode(createNode({ id: id(pane), parentId: Z, focus: true, hints }));
        store.showNode(id(pane));
      }
      for (const pane of ['a', 'b', 'c']) store.patchPlacement(id(pane), { minimized: true });
      // A minimized window on another page is not one of these shades.
      if (paged) store.patchPlacement(id('e'), { minimized: true, page: 1, rank: 9 });
      const desktop = desktopStrategy(gridStrategy);
      const strategy =
        how === 'alone' ? desktop : paged ? pageStrategy(desktop) : floatingStrategy(desktop);
      const host = new ContainerHost(store, Z, new Map([['desktop', strategy as never]]));
      store.raise(id('b'));
      // Unmeasured, nothing has said which windows are shaded.
      expect(rankOf(store, 'b')).toBeUndefined();
      host.setViewport({ w: 500, h: 400 });
      const z = (pane: string) => host.layout().placements.get(id(pane))!.z;
      expect(z('c')).toBeGreaterThan(z('b'));

      store.raise(id('b'));
      expect(z('b')).toBeGreaterThan(z('c'));
      expect(z('d')).toBeGreaterThan(z('b'));
      expect(rankOf(store, 'b')).toBe(1);
      store.focusNode(id('c'));
      expect(z('c')).toBeGreaterThan(z('b'));

      store.raise(id('a'));
      expect(rankOf(store, 'a')).toBeUndefined();
      host.destroy();
    },
  );

  it.each(['click', 'explicit'] as const)(
    'keeps a stack tab in its only showing view on %s',
    (trigger) => {
      const s = seeded({ raise: 'click' }, 'placed', new Store(), 'stack');
      s.showNode(Z);
      const registry = new Map([['stack', stackStrategy as never]]);
      const filtered = new ContainerHost(s, Z, registry, {
        includeChild: (child) => child.id !== id('a'),
      });
      const all = new ContainerHost(s, Z, registry);
      for (const host of [filtered, all]) host.setViewport({ w: 450, h: 350 });
      expect([...filtered.layout().placements.keys()]).toEqual([id('b')]);
      if (trigger === 'click') raiseOnClick(s, Z, id('b'));
      else s.raise(id('b'));
      expect(order(s)).toEqual(['a', 'b', 'c']);
      expect([...filtered.layout().placements.keys()]).toEqual([id('b')]);
      filtered.destroy();
      all.destroy();
    },
  );

  it('keeps the displayed tab in view when an explicit raise would hide it', () => {
    const store = seeded({ raise: 'click' }, 'placed');
    store.showNode(Z);
    store.setStrategy(Z, 'stack');
    const host = new ContainerHost(store, Z, new Map([['stack', stackStrategy as never]]));
    host.setViewport({ w: 450, h: 350 });
    expect([...host.layout().placements.keys()]).toEqual([id('a')]);
    store.focusNode(id('a'));

    store.raise(id('a'));

    expect(order(store)).toEqual(['a', 'b', 'c']);
    expect(store.truth.focusedId).toBe(id('a'));
    expect([...host.layout().placements.keys()]).toEqual([id('a')]);
    host.destroy();
  });

  it('still moves the pane last in childOrder and reports a reorder', () => {
    const s = seeded({ raise: 'focus' }, 'placed', new Store(), 'row');
    const rec = recordEvents(s, 'node.reordered');
    s.focusNode(id('a'));
    expect(order(s)).toEqual(['b', 'c', 'a']);
    expect(rankOf(s, 'a')).toBeUndefined();
    expect(rec.of('node.reordered')).toEqual([
      { parentId: Z, id: id('a'), fromIndex: 0, toIndex: 2 },
    ]);
  });
});

it('preserves implicit desktop positions on a forced raise under an arrange lock', () => {
  const store = seeded({}, 'placed');
  store.showNode(Z);
  const host = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy() as never]]));
  host.setViewport({ w: 500, h: 400 });
  const before = host.layout().placements.get(id('a'))!;
  store.setLock(Z, { arrange: true });

  store.raise(id('a'), { force: true });

  expect(order(store)).toEqual(['a', 'b', 'c']);
  expect(store.getPlacement(id('a')).rank).toBe(1);
  expect(host.layout().placements.get(id('a'))).toMatchObject({ x: before.x, y: before.y });
  expect(store.isLocked(Z, 'arrange')).toBe(true);
  host.destroy();
});

// Custom placed strategies can still use a structural raise with placement holds.
// Entries leave out the symbol that marks a desktop, so this one is not recognized as one.
const reorderableStrategy = {
  ...Object.fromEntries(Object.entries(desktopStrategy())),
  name: 'custom-reorderable',
};

it('ranks a raised window in a renamed copy of the desktop strategy', () => {
  const store = seeded({}, 'placed', new Store(), 'workspace');
  store.showNode(Z);
  const renamed = { ...desktopStrategy(), name: 'workspace' };
  const host = new ContainerHost(store, Z, new Map([['workspace', renamed as never]]));
  host.setViewport({ w: 500, h: 400 });
  store.patchPlacement(id('b'), { rank: 4 });

  store.raise(id('a'));

  expect(order(store)).toEqual(['a', 'b', 'c']);
  const { placements } = host.layout();
  expect(placements.get(id('a'))!.z).toBeGreaterThan(placements.get(id('b'))!.z);
  host.destroy();
});

it('forces the position write without suspending locks for a placement owner', () => {
  const store = seeded({}, 'placed');
  store.showNode(Z);
  const host = new ContainerHost(store, Z, new Map([['desktop', reorderableStrategy as never]]));
  host.setViewport({ w: 500, h: 400 });
  host.layout();
  store.setLock(Z, { arrange: true });
  store.setLock(id('b'), { hide: true });
  let refusal: unknown;
  let wrote = false;
  host.registerPlacementControl(id('a'), (placement) => {
    wrote = true;
    try {
      store.hideNode(id('b'));
    } catch (error) {
      refusal = error;
    }
    store.patchPlacement(id('a'), placement, { force: true });
  });
  store.raise(id('a'), { force: true });
  expect(wrote).toBe(true);
  expect(refusal).toBeInstanceOf(LockedError);
  expect(store.truth.getNode(id('b'))?.lifecycle.state).toBe('visible');
  expect(order(store).at(-1)).toBe(id('a'));
  host.destroy();
});

it.each(['lock', 'policy', 'focus', 'reparent'] as const)(
  'checks live %s after a structural raise calls a placement control',
  (change) => {
    const store = new Store();
    const outer = id('outer');
    const last = id('last');
    const destination = id('destination');
    store.registerNode(
      createNode({ id: outer, container: { strategyId: 'row', config: { raise: 'focus' } } }),
    );
    store.registerNode(
      createNode({
        id: Z,
        parentId: outer,
        container: { strategyId: 'desktop', config: { raise: 'focus' } },
      }),
    );
    for (const pane of [id('a'), id('b')]) {
      store.registerNode(
        createNode({
          id: pane,
          parentId: Z,
          focus: true,
          hints: { preferredSize: { w: 80, h: 60 } },
        }),
      );
      store.showNode(pane);
    }
    if (change === 'reparent') {
      store.registerNode(
        createNode({
          id: destination,
          parentId: outer,
          container: { strategyId: 'row', config: {} },
        }),
      );
      store.showNode(destination);
    }
    store.registerNode(createNode({ id: last, parentId: outer, focus: true }));
    for (const target of [outer, Z, last]) store.showNode(target);
    const host = new ContainerHost(store, Z, new Map([['desktop', reorderableStrategy as never]]));
    host.setViewport({ w: 500, h: 400 });
    host.layout();
    host.registerPlacementControl(id('a'), () => {
      if (change === 'lock') store.setLock(outer, { arrange: true });
      if (change === 'policy') store.updateContainerConfig(outer, { raise: undefined });
      if (change === 'focus') store.focusNode(last);
      if (change === 'reparent') store.moveNode(id('a'), destination);
    });

    store.focusNode(id('a'));

    expect(store.isLocked(outer, 'arrange')).toBe(change === 'lock');
    expect(store.truth.focusedId).toBe(change === 'focus' ? last : id('a'));
    expect(store.truth.getParent(id('a'))?.id).toBe(change === 'reparent' ? destination : Z);
    expect(store.truth.getContainerView(outer)?.childOrder).toEqual(
      change === 'reparent' ? [Z, last, destination] : [Z, last],
    );
    host.destroy();
  },
);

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

it('raises from the next focus on when a blur listener unlocks the container', () => {
  const s = seeded({ raise: 'focus' }, 'placed', new Store(), 'row');
  s.focusNode(id('a'));
  s.setLock(Z, { arrange: true });
  s.events.on('node.transitioned', ({ id: pane, machine, to }) => {
    if (pane === id('a') && machine === 'focus' && to === 'blurred')
      s.setLock(Z, { arrange: false });
  });
  s.focusNode(id('b'));
  expect(s.focusedId).toBe(id('b'));
  expect(order(s)).toEqual(['b', 'c', 'a']);
  s.focusNode(id('c'));
  expect(order(s)).toEqual(['b', 'a', 'c']);
});

it('holds custom cascade positions when an earlier reorder observer flushes', () => {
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
  const h = new ContainerHost(s, Z, new Map([['desktop', reorderableStrategy as never]]));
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
  const destroyed = s.truth.getNode(a)!;
  destroyed.lifecycle.send('destroy');
  const successor = s.truth.focusedId;
  expect(successor).not.toBeNull();
  expect(successor).not.toBe(a);
  s.focusNode(a);
  destroyed.focus?.send('focus');
  expect(s.truth.focusedId).toBe(successor);
  expect(s.truth.getNode(a)?.focus?.state).toBe('blurred');
});

it.each([
  floatingStrategy(desktopStrategy()),
  pageStrategy(floatingStrategy(desktopStrategy())),
  floatingStrategy(pageStrategy(desktopStrategy())),
])('raises minimized windows that reach a desktop through %s', (inner) => {
  const store = seeded({ minimize: 'icon' }, 'placed');
  store.showNode(Z);
  for (const pane of ['a', 'b']) store.patchPlacement(id(pane), { minimized: true });
  const strategy = desktopStrategy(inner as never);
  const host = new ContainerHost(store, Z, new Map([['desktop', strategy as never]]));
  host.setViewport({ w: 500, h: 400 });
  const depth = (pane: string) => host.layout().placements.get(id(pane))?.z ?? -1;
  expect(depth('a')).toBeLessThan(depth('b'));
  store.raise(id('a'));
  expect(depth('a')).toBeGreaterThan(depth('b'));
  host.destroy();
});

it('raises a pane that enters the desktop when it receives focus', () => {
  const store = seeded({ raise: 'focus' }, 'placed');
  const host = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy()]]), {
    includeChild: (child) => child.id !== 'a' || child.focus?.state === 'focused',
  });
  host.setViewport({ w: 320, h: 240 });

  store.focusNode(id('a'));

  expect(rankOf(store, 'a')).toBe(1);
  host.destroy();
});

it('raises the successor above the held rank of the pane being hidden', () => {
  const store = seeded({ raise: 'focus' });
  store.patchPlacement(id('a'), { rank: 10 });
  store.patchPlacement(id('c'), { rank: 1 });
  store.focusNode(id('a'));

  store.hideNode(id('a'));

  expect(store.truth.focusedId).toBe('b');
  expect(rankOf(store, 'b')).toBe(11);
});

it('does not open a raise transaction when the layout would lose the focused pane', () => {
  const store = seeded({ maxItems: 1, raise: 'focus' }, 'placed', new Store(), 'grid');
  const host = new ContainerHost(store, Z, new Map([['grid', gridStrategy]]));
  host.setViewport({ w: 500, h: 400 });
  const events = recordEvents(store, 'transaction.begin');
  store.focusNode(id('a'));
  expect(store.truth.focusedId).toBe('a');
  expect(order(store)).toEqual(['a', 'b', 'c']);
  expect(events.log).toEqual([]);
  host.destroy();
});

it.each([false, true])(
  'raises in an order-based floating view and a desktop filtered=%s',
  (filtered) => {
    const store = seeded({}, 'placed');
    for (const pane of ['a', 'b', 'c']) store.patchPlacement(id(pane), { floating: true });
    const desktop = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy()]]), {
      includeChild: (child) => !filtered || child.id !== id('a'),
    });
    const floating = new ContainerHost(
      store,
      Z,
      new Map([['desktop', floatingStrategy(desktopStrategy())]]),
    );
    desktop.setViewport({ w: 500, h: 400 });
    floating.setViewport({ w: 500, h: 400 });

    store.raise(id('a'));

    expect(order(store)).toEqual(['b', 'c', 'a']);
    expect(rankOf(store, 'a')).toBe(filtered ? undefined : 1);
    floating.destroy();
    desktop.destroy();
  },
);

it('does not reorder around a pin for a pane filtered out of every view', () => {
  const store = seeded({}, 'placed', new Store(), 'strip');
  store.setPinned(id('b'), 1);
  const host = new ContainerHost(store, Z, new Map([['strip', stripStrategy]]), {
    includeChild: (child) => child.id !== id('a'),
  });
  host.setViewport({ w: 500, h: 400 });

  store.raise(id('a'));

  expect(order(store)).toEqual(['a', 'b', 'c']);
  host.destroy();
});

it('clears the held rank of a desktop window filtered while hidden', () => {
  const store = seeded({}, 'placed');
  const host = new ContainerHost(store, Z, new Map([['desktop', desktopStrategy()]]), {
    includeChild: (child) => child.lifecycle.state === 'visible',
  });
  host.setViewport({ w: 500, h: 400 });
  store.patchPlacement(id('c'), { rank: 10 });
  store.hideNode(id('c'));

  store.raise(id('a'));

  expect(rankOf(store, 'a')).toBe(11);
  host.destroy();
});

it('does not raise a window against peers on other flowed pages', () => {
  const store = seeded({ mode: 'flowed' }, 'placed');
  store.setHints(id('b'), { preferredSize: undefined, sizing: { w: 'content' } });
  const strategy = pageStrategy(desktopStrategy());
  const host = new ContainerHost(store, Z, new Map([['desktop', strategy]]));
  host.setViewport({ w: 500, h: 400 });

  store.raise(id('a'));

  expect(rankOf(store, 'a')).toBeUndefined();
  host.destroy();
});

it('ignores a hidden rank that belongs to another filtered flow view', () => {
  const store = seeded({});
  const subset = new ContainerHost(store, Z, new Map(), {
    includeChild: (pane) => pane.id !== id('c'),
  });
  const other = new ContainerHost(store, Z, new Map(), {
    includeChild: (pane) => pane.id === id('c'),
  });
  store.patchPlacement(id('c'), { rank: 10 });
  store.hideNode(id('c'));

  store.raise(id('a'));

  expect(rankOf(store, 'a')).toBe(1);
  other.destroy();
  subset.destroy();
});
