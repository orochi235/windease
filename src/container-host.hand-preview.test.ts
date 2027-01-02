import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { tryHandPreview } from './dnd/hand-preview.js';
import { DropTrials } from './drag-engine/accept/outcomes.js';
import { DragEngine } from './drag-engine/index.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { HostPreview, LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';
import { floatNode } from './tear.js';
import { commitDrop } from './test-utils/drop-outcome.js';
import { FakeClock } from './test-utils/fake-clock.js';

const Z = asNodeId('z');
const OUT = asNodeId('out');
const P = asNodeId('p');
const A = asNodeId('a');
const B = asNodeId('b');
const C = asNodeId('c');
const VIEWPORT = { w: 400, h: 100 };
const cursor = { x: 10, y: 10 };
const REGISTRY: StrategyRegistry = new Map([
  ['strip', stripStrategy as never],
  ['grid', gridStrategy as never],
]);

function pane(store: Store, id: NodeId, parentId: NodeId, w = 60) {
  store.registerNode(createNode({ id, parentId, hints: { preferredSize: { w, h: 50 } } }));
  store.showNode(id);
}

/** `z` holding `a`, `b` and `c`, and `p` waiting outside it. */
function scene(
  strategyId = 'strip',
  config: Record<string, unknown> = { axis: 'x' },
  shelf?: NodeId,
): Store {
  const store = new Store();
  if (shelf) {
    store.registerNode(
      createNode({
        id: shelf,
        container: { strategyId: 'strip', config: { axis: 'x', overflowMode: 'unplaced' } },
      }),
    );
    store.showNode(shelf);
    pane(store, asNodeId('shelf-lead'), shelf, 80);
  }
  store.registerNode(
    createNode({ id: Z, ...(shelf ? { parentId: shelf } : {}), container: { strategyId, config } }),
  );
  if (shelf) store.showNode(Z);
  store.registerNode(createNode({ id: OUT, container: { strategyId: 'strip', config: {} } }));
  for (const id of [A, B, C]) pane(store, id, Z);
  pane(store, P, OUT, 90);
  return store;
}

function hostOn(store: Store, id = Z): ContainerHost {
  const host = new ContainerHost(store, id, REGISTRY);
  host.setViewport(VIEWPORT);
  return host;
}

/** What `host` lays out once `preview`'s drop commits. */
function committed(store: Store, host: ContainerHost, preview: HostPreview) {
  commitDrop(store, Z, preview, REGISTRY);
  host.setPreview(null);
  return host.layout().placements;
}

describe('a preview set by hand', () => {
  it.each([false, true])(
    'retries docking when resize locks change (suspended first: %s)',
    (first) => {
      const store = scene('stack', { tear: 'float', show: 'all' });
      const desktop = desktopStrategy();
      const desk = asNodeId('desk');
      store.registerNode(
        createNode({ id: desk, container: { strategyId: 'desktop', config: {} } }),
      );
      floatNode(store, desktop as never, A, desk, {
        at: { x: 10, y: 20 },
        size: { w: 200, h: 140 },
      });
      store.setLock(A, { resize: true });
      const host = new ContainerHost(
        store,
        Z,
        new Map([
          ['desktop', desktop as never],
          ['stack', stackStrategy as never],
        ]),
      );
      host.setViewport(VIEWPORT);
      host.setPreview({ insertId: A, insertIndex: 0, cursor });
      const read = () => host.layout().isPreview;
      const under = (suspended: boolean) => (suspended ? store.withLocksSuspended(read) : read());
      expect(under(first)).toBe(first);
      expect(under(!first)).toBe(!first);
      host.destroy();
    },
  );

  it('lays out an insert among pins as the commit does', () => {
    const store = scene();
    store.setPinned(B, 1);
    const host = hostOn(store);
    const plain = host.layout().placements;
    const preview = { insertId: P, insertIndex: 1, cursor };
    host.setPreview(preview);
    const shown = host.layout();
    expect(shown.isPreview).toBe(true);
    expect(shown.placements).not.toEqual(plain);
    expect(shown.placements).toEqual(committed(store, host, preview));
    host.destroy();
  });

  it('lays out a cell drop as the commit does', () => {
    const store = scene('grid', { cols: 2 });
    const host = hostOn(store);
    const plain = host.layout().placements;
    const preview = { insertId: P, cursor, cell: { col: 1, row: 1 } };
    host.setPreview(preview);
    const shown = host.layout();
    expect(shown.isPreview).toBe(true);
    expect(shown.placements).not.toEqual(plain);
    expect(shown.placements.get(P)).toEqual(committed(store, host, preview).get(P));
    host.destroy();
  });

  it.each(['hand-set', 'policy-allowed'] as const)(
    'lays out the already admitted %s drop at grid capacity',
    (kind) => {
      const store = scene('grid', { cols: 1, maxItems: 1 });
      const host = hostOn(store);
      const preview = { insertId: P, insertIndex: 0, cursor };
      if (kind === 'hand-set') {
        host.setPreview(preview);
        expect([...host.layout().placements.keys()]).toEqual([P]);
        store.moveNode(P, Z, 0);
        host.setPreview(null);
        expect([...host.layout().placements.keys()]).toEqual([P]);
      } else {
        const drag = new DragEngine(store, { getStrategy: (name) => REGISTRY.get(name) });
        drag.addDropTarget(Z, {
          bounds: () => ({ x: 0, y: 0, z: 0, ...VIEWPORT }),
          getInsertionIndex: () => 0,
          acceptPolicy: () => true,
        });
        expect(drag.tryBegin(P)).toBe(true);
        drag.updateHoverByPoint(cursor.x, cursor.y);
        const outcome = drag.previewOutcome;
        expect(outcome).toBeDefined();
        if (!outcome) throw new Error('expected a policy-admitted outcome');
        host.setPreview({ ...preview, outcome });
        expect([...host.layout().placements.keys()]).toEqual([P]);
        drag.drop();
        host.setPreview(null);
        expect([...host.layout().placements.keys()]).toEqual([P]);
      }
      host.destroy();
    },
  );

  it('lays out a split as the commit does', () => {
    const store = scene();
    const host = hostOn(store);
    const plain = host.layout().placements;
    const preview: HostPreview = {
      insertId: P,
      cursor,
      split: { ontoId: B, edge: 'start', axis: 'y' },
    };
    host.setPreview(preview);
    const shown = host.layout();
    expect(shown.isPreview).toBe(true);
    expect(shown.placements).not.toEqual(plain);
    const outer = committed(store, host, preview);
    const group = asNodeId('split-1');
    const slot = outer.get(group)!;
    const inner = hostOn(store, group);
    inner.setViewport({ w: slot.w, h: slot.h });
    for (const id of [P, B]) {
      const rect = inner.layout().placements.get(id)!;
      expect(shown.placements.get(id)).toEqual({
        ...rect,
        x: slot.x + rect.x,
        y: slot.y + rect.y,
        z: slot.z,
      });
    }
    inner.destroy();
    host.destroy();
  });

  it('clears a split preview after its pane is hidden', () => {
    const store = scene();
    const host = hostOn(store);
    host.setPreview({
      insertId: P,
      cursor,
      split: { ontoId: B, edge: 'start', axis: 'y' },
    });
    expect(host.layout().isPreview).toBe(true);
    store.hideNode(B);
    expect(host.layout().isPreview).toBe(false);
    expect(host.layout().placements.has(P)).toBe(false);
    host.destroy();
  });

  it('keeps a floating pane in a split wrapper drawn by a custom stack ID', () => {
    const store = scene();
    const nested = asNodeId('nested');
    store.registerNode(
      createNode({
        id: nested,
        parentId: Z,
        container: {
          strategyId: 'strip',
          config: { drop: { wrap: { strategyId: 'stack', config: { tear: 'float' } } } },
        },
      }),
    );
    store.showNode(nested);
    store.moveNode(B, nested);
    const desktop = desktopStrategy();
    const desk = asNodeId('desk');
    store.registerNode(createNode({ id: desk, container: { strategyId: 'desktop', config: {} } }));
    floatNode(store, desktop as never, P, desk, { at: { x: 10, y: 20 }, size: { w: 200, h: 140 } });
    const registry = new Map(REGISTRY);
    registry.set('desktop', desktop as never);
    registry.set('stack', { layout: stripStrategy.layout } as never);
    const preview: HostPreview = {
      insertId: P,
      cursor,
      split: { ontoId: B, edge: 'start', axis: 'x' },
    };
    const before = store.getPlacement(P);
    expect(before.x).toBeDefined();
    const outcome = tryHandPreview(store, Z, preview, registry, new DropTrials(store));
    expect(outcome?.reader.getNode(P)?.membership?.placement.x).toBe(before.x);
    commitDrop(store, Z, preview, registry);
    expect(store.getPlacement(P).x).toBe(before.x);
  });

  it('reserves the explicit split wrapper before naming its source wrapper', () => {
    const store = scene('strip', { drop: { wrap: { strategyId: 'stack', config: {} } } });
    const outcome = tryHandPreview(
      store,
      Z,
      { insertId: P, cursor, split: { ontoId: B, edge: 'start', axis: 'x', wrapperId: 'stack-1' } },
      REGISTRY,
      new DropTrials(store),
    );
    const inner = outcome?.reader.getParent(P);
    expect(inner?.id).toBe('stack-2');
    expect(outcome?.reader.getParent(inner!.id)?.id).toBe('stack-1');
    expect(store.truth.getParent(P)?.id).toBe(OUT);
  });

  it('keeps a move-locked pane in its cell without showing a hand preview', () => {
    const store = scene('grid', { cols: 2 });
    const host = hostOn(store);
    store.patchPlacement(A, { cell: { col: 0, row: 0 } });
    store.setLock(A, { move: true });
    const before = host.layout().placements.get(A);
    host.setPreview({ insertId: A, cursor, cell: { col: 1, row: 1 } });
    expect(host.layout().isPreview).toBe(false);
    expect(host.layout().placements.get(A)).toEqual(before);
    host.destroy();
  });

  it.each(['accept', 'dragOut'] as const)(
    'shows no cell move inside a grid with lock.%s',
    (permission) => {
      const store = scene('grid', { cols: 2 });
      const host = hostOn(store);
      store.patchPlacement(A, { cell: { col: 0, row: 0 } });
      store.setLock(Z, { [permission]: true });
      const before = host.layout().placements.get(A);
      host.setPreview({ insertId: A, cursor, cell: { col: 1, row: 1 } });
      expect(host.layout().isPreview).toBe(false);
      expect(host.layout().placements.get(A)).toEqual(before);
      host.destroy();
    },
  );

  it('shows no drop into a hidden container', () => {
    const store = scene();
    store.showNode(Z);
    const preview: HostPreview = { insertId: P, cursor, insertIndex: 0 };
    const trial = () => tryHandPreview(store, Z, preview, REGISTRY, new DropTrials(store));
    expect(trial()?.targetId).toBe(Z);
    store.hideNode(Z);
    expect(trial()).toBeUndefined();
  });

  it('runs its trial again after a store write, and not before', () => {
    const store = scene();
    const host = hostOn(store);
    host.setPreview({ insertId: P, insertIndex: 0, cursor });
    const moves = vi.spyOn(store, 'moveNode');
    const before = host.layout().placements;
    host.setViewport({ w: 500, h: 100 });
    host.layout();
    host.setViewport(VIEWPORT);
    expect(host.layout().placements).toEqual(before);
    expect(moves).toHaveBeenCalledTimes(1);
    // `p` is not yet a child here, so only the trial sees the write.
    store.setHints(P, { preferredSize: { w: 150, h: 50 } });
    const after = host.layout().placements;
    expect(moves).toHaveBeenCalledTimes(2);
    expect(after.get(P)?.w).not.toBe(before.get(P)?.w);
    host.destroy();
  });

  it('follows a new drop with the same source and cursor', () => {
    const store = scene();
    const host = hostOn(store);
    host.setPreview({ insertId: P, insertIndex: 0, cursor });
    const first = host.layout().placements.get(P)!;
    host.setPreview({ insertId: P, insertIndex: 3, cursor });
    expect(host.layout().placements.get(P)!.x).toBeGreaterThan(first.x);
    host.destroy();
  });

  it('follows a cell drop that gains a flow anchor at the same cell', () => {
    const store = scene('grid', { cols: 3 });
    const cell = { col: 1, row: 0 };
    const preview = { insertId: P, cursor, cell: { ...cell, flowBefore: A } };
    const host = hostOn(store);
    host.setPreview({ insertId: P, cursor, cell });
    const reserved = host.layout().placements.get(P);
    host.setPreview(preview);
    const shown = new Map(host.layout().placements);
    expect(shown.get(P)).not.toEqual(reserved);
    expect(shown).toEqual(committed(store, host, preview));
    host.destroy();
  });

  it('lays out the children as they are when the store refuses the drop', () => {
    const store = scene();
    store.setLock(P, { move: true });
    const host = hostOn(store);
    const plain = host.layout();
    host.setPreview({ insertId: P, insertIndex: 1, cursor });
    const shown = host.layout();
    expect(shown.isPreview).toBe(false);
    expect(shown.placements).toEqual(plain.placements);
    host.destroy();
  });

  it.each([100, 300])(
    'rechecks destination visibility after its ancestor resizes from %s',
    (width) => {
      const shelf = asNodeId('shelf');
      const store = scene('strip', { axis: 'x' }, shelf);
      store.setHints(Z, { preferredSize: { w: 200, h: 80 }, minSize: { w: 200, h: 0 } });
      const ancestor = hostOn(store, shelf);
      ancestor.setViewport({ w: width, h: 100 });
      const host = hostOn(store);
      host.setPreview({ insertId: P, insertIndex: 1, cursor });
      const refused = host.layout();
      expect(refused.isPreview).toBe(width === 300);
      expect(host.layout()).toBe(refused);
      ancestor.setViewport({ w: width === 100 ? 300 : 100, h: 100 });
      expect(host.layout().isPreview).toBe(width === 100);
      host.destroy();
      ancestor.destroy();
    },
  );

  it.each(['hidden', 'locked'])('refuses an insert redirected to a %s container', (mode) => {
    const store = scene();
    const parking = asNodeId('parking');
    store.registerNode(
      createNode({ id: parking, parentId: OUT, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(parking);
    if (mode === 'hidden') store.hideNode(parking);
    const strategy = {
      ...stripStrategy,
      land: ({ store: writer, state }: Parameters<NonNullable<typeof stripStrategy.land>>[0]) => {
        writer.reorderInParent(B, 0);
        writer.moveNode(P, parking);
        if (mode === 'locked') writer.setLock(parking, { accept: true });
        return state;
      },
    };
    const host = new ContainerHost(store, Z, new Map([['strip', strategy as never]]));
    host.setViewport(VIEWPORT);
    const original = host.layout().placements;
    host.setPreview({ insertId: P, insertIndex: 1, cursor });
    expect(host.layout().placements).toEqual(original);
    const engine = new DragEngine(store);
    engine.addDropTarget(Z, { bounds: () => ({ x: 0, y: 0, z: 0, ...VIEWPORT }) });
    engine.tryBegin(P);
    engine.updateHoverByPoint(cursor.x, cursor.y);
    engine.drop();
    expect(store.truth.getParent(P)?.id).toBe(OUT);
    expect(store.truth.getNode(Z)?.container?.childOrder).toEqual([A, B, C]);
    host.destroy();
  });

  it.each(['unlocked by landing', 'created by landing'])(
    'checks a redirected destination %s against its original lock',
    (mode) => {
      const store = scene();
      const parking = asNodeId('parking');
      const parkingSpec = { id: parking, container: { strategyId: 'strip', config: {} } };
      const existing = mode === 'unlocked by landing';
      if (existing) {
        store.registerNode(createNode(parkingSpec));
        store.showNode(parking);
        store.setLock(parking, { accept: true });
      }
      const strategy: typeof stripStrategy = {
        ...stripStrategy,
        land: ({ store: writer, state }) => {
          if (existing) writer.setLock(parking, { accept: false });
          else {
            writer.registerNode(createNode(parkingSpec));
            writer.showNode(parking);
          }
          writer.reorderInParent(B, 0);
          writer.moveNode(P, parking);
          return state;
        },
      };
      const host = new ContainerHost(store, Z, new Map([['strip', strategy as never]]));
      host.setViewport(VIEWPORT);
      const preview = { insertId: P, insertIndex: 1, cursor };
      host.setPreview(preview);
      const first = existing ? A : B;
      expect(host.layout().placements.get(first)?.x).toBe(0);
      const run = runStrategyForContainer(store, Z, VIEWPORT, strategy, undefined, preview);
      expect(run.placements.get(first)?.x).toBe(0);
      host.destroy();
    },
  );

  it('falls back alike on the host and through runStrategyForContainer', () => {
    const store = scene();
    store.setLock(A, { move: true });
    const preview = { insertId: A, insertIndex: 2, cursor: { x: 150, y: 10 } };
    const host = hostOn(store);
    const plain = host.layout().placements;
    host.setPreview(preview);
    const hosted = host.layout();
    const run = runStrategyForContainer(store, Z, VIEWPORT, stripStrategy, undefined, preview);
    expect(hosted.isPreview).toBe(false);
    expect(hosted.placements).toEqual(plain);
    expect(run.placements).toEqual(hosted.placements);
    expect(run.isPreview ?? false).toBe(false);
    host.destroy();
  });

  it('lays out through runStrategyForContainer as the commit does', () => {
    const store = scene();
    const preview = { insertId: P, insertIndex: 2, cursor };
    const run = (p?: HostPreview) =>
      runStrategyForContainer(store, Z, VIEWPORT, stripStrategy, undefined, p).placements;
    const plain = run();
    const shown = run(preview);
    expect(shown).not.toEqual(plain);
    expect(shown.has(P)).toBe(true);
    commitDrop(store, Z, preview, REGISTRY);
    expect(shown).toEqual(run());
  });
});

it('invalidates a cached landing when its host pointer moves', () => {
  const store = scene();
  const land = vi.fn<NonNullable<LayoutStrategy['land']>>(({ ids, store, pointer }) => {
    store.patchPlacement(ids[0]!, { x: pointer?.x });
  });
  const strategy: LayoutStrategy = {
    name: 'pointer landing',
    land,
    layout: ({ items }) => ({
      placements: new Map(
        items.map(({ id, placement }) => [
          id,
          { x: Number(placement?.x ?? 0), y: 0, z: 0, w: 10, h: 10 },
        ]),
      ),
      affordances: [],
    }),
  };
  const h = new ContainerHost(store, Z, new Map([['strip', strategy as never]]));
  h.setViewport(VIEWPORT);
  const show = (x: number) => {
    const point = { x, y: 10 };
    h.setPointer(point);
    h.setPreview({ insertId: P, insertIndex: 0, cursor: point });
    return h.layout().placements.get(P)?.x;
  };
  expect(show(10)).toBe(10);
  expect(show(10)).toBe(10);
  expect(land).toHaveBeenCalledOnce();
  expect(show(25)).toBe(25);
  store.moveNode(P, Z, 0);
  h.setPreview(null);
  expect(h.layout().placements.get(P)?.x).toBe(25);
  h.destroy();
});

it.each(['viewport', 'measurement'] as const)(
  'refreshes a snapped window’s departure position after its source %s changes',
  (input) => {
    const store = scene();
    const floater = asNodeId('floater');
    store.setHints(P, { sizing: { w: 'content' } });
    store.setStrategy(OUT, 'source');
    store.updateContainerConfig(OUT, { snapToPanes: true, inset: 0 });
    store.registerNode(
      createNode({
        id: floater,
        parentId: OUT,
        placement: { floating: true },
        hints: { preferredSize: { w: 50, h: 50 } },
      }),
    );
    store.showNode(floater);
    const inner: LayoutStrategy = {
      name: 'reflow',
      layout: ({ items, container }) => ({
        placements: new Map(
          items.map(({ id, natural }) => [
            id,
            {
              x: input === 'viewport' ? container.w / 2 : (natural?.w ?? 0),
              y: 0,
              z: 0,
              w: 100,
              h: 100,
            },
          ]),
        ),
        affordances: [],
      }),
    };
    const registry = new Map(REGISTRY);
    registry.set('source', floatingStrategy(inner) as never);
    store.setContainerState(OUT, {
      at: {
        [floater]: { x: 100, y: 0, anchor: 'top-left', anchorTo: P, anchoredAt: { x: 100, y: 0 } },
      },
      inner: undefined,
    });
    const source = new ContainerHost(store, OUT, registry);
    source.setViewport({ w: input === 'viewport' ? 200 : 400, h: 100 });
    source.setNaturalSize(P, { w: 100, h: 50 });
    const preview = { insertId: P, insertIndex: 0, cursor };
    const trials = new DropTrials(store);
    const drop = () => tryHandPreview(store, Z, preview, registry, trials);
    const first = drop();
    expect(first?.reader.getContainerState(OUT)).toMatchObject({ at: { [floater]: { x: 100 } } });
    expect(drop()?.reader).toBe(first?.reader);
    if (input === 'viewport') source.setViewport({ w: 400, h: 100 });
    else source.setNaturalSize(P, { w: 200, h: 50 });
    const predicted = drop()?.reader.getContainerState(OUT);
    expect(predicted).toMatchObject({ at: { [floater]: { x: 200 } } });
    store.moveNode(P, Z, 0);
    expect(store.truth.getContainerState(OUT)).toEqual(predicted);
    expect(source.layout().placements.get(floater)?.x).toBe(200);
    source.destroy();
  },
);

it.each([false, true])(
  'filters a preview wrapper by the slot it borrows (throttled: %s)',
  (throttled) => {
    const group = asNodeId('group');
    const store = new Store(
      throttled ? { clock: new FakeClock(), throttle: { notifyMs: 100 } } : {},
    );
    store.registerNode(
      createNode({ id: Z, container: { strategyId: 'strip', config: { axis: 'x' } } }),
    );
    store.registerNode(createNode({ id: OUT, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({
        id: group,
        parentId: Z,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    store.showNode(group);
    pane(store, A, group);
    pane(store, B, group);
    pane(store, P, OUT);
    store.flushNow();
    store.moveNode(B, OUT);
    expect(store.truth.getParent(A)?.id).toBe(Z);
    const mounted = throttled ? group : A;
    expect(store.published.getNode(group) !== undefined).toBe(throttled);
    const request = {
      insertId: P,
      cursor,
      split: { ontoId: A, edge: 'start', axis: 'y' },
    } as const;
    const outcome = tryHandPreview(store, Z, request, REGISTRY, new DropTrials(store));
    if (!outcome) throw new Error('expected the hand preview to produce an outcome');
    const host = new ContainerHost(store, Z, REGISTRY, {
      includeChild: ({ id }) => id === mounted,
    });
    host.setViewport(VIEWPORT);
    try {
      host.setPreview({ ...request, outcome });
      const layout = host.layout();
      expect(layout.isPreview).toBe(true);
      expect(layout.placements.has(P)).toBe(true);
    } finally {
      host.destroy();
    }
  },
);
