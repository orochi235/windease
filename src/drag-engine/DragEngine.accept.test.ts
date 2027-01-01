import { describe, expect, it, vi } from 'vitest';
import { collapse } from '../collapse.js';
import { ContainerHost } from '../container-host/index.js';
import { type DropIntent, WRAPPED_INSERT_EDGE } from '../dnd/dropIntent.js';
import { projectDeparture } from '../drop-departure.js';
import {
  asNodeId,
  configureTrace,
  createNode,
  desktopStrategy,
  type LayoutItem,
  type LayoutStrategy,
  type NodeId,
  type ScreenRectInput,
  Store,
} from '../index.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { applyMove } from '../move.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { FakeClock } from '../test-utils/fake-clock.js';

import { type AcceptContext, DragEngine, type DropTarget } from './index.js';

/** Refuses anything past 2 items — stands in for a strip at its maxItems cap. */
const exactlyTwoStrategy: LayoutStrategy<unknown, string, unknown> = {
  name: 'exactly-two',
  canAccept: (items) => items.length <= 2,
  layout: () => ({ placements: new Map(), affordances: [] }),
};

const SQUARE: ScreenRectInput = { x: 0, y: 0, z: 0, w: 100, h: 100 };

it('does not examine the source’s siblings when its parent cannot dissolve', () => {
  const s = fullStore();
  const parent = asNodeId('z1');
  const source = asNodeId('p');
  const read = s.truth.getNode.bind(s.truth);
  const original = read(parent)!;
  vi.spyOn(s.truth, 'getNode').mockImplementation((id) =>
    id === parent
      ? {
          ...original,
          container: {
            ...original.container!,
            get childOrder(): never {
              throw new Error('regular source order was read');
            },
          },
        }
      : read(id),
  );
  expect(projectDeparture(s.truth, source, asNodeId('z2')).removed).toEqual(new Set([source]));
});

const DEPARTURE_ROOT = asNodeId('workspace');
const DEPARTURE_GROUP = asNodeId('group');
const DEPARTURE_TARGET = asNodeId('destination');
const DEPARTURE_SOURCE = asNodeId('source');

function departureStore(
  mode: 'autoPrune' | 'autoUnsplit',
  siblings: string[],
  store = new Store(),
) {
  store.registerNode(
    createNode({
      id: DEPARTURE_ROOT,
      container: { strategyId: 'desktop', config: {}, allowsPinning: true },
    }),
  );
  store.registerNode(
    createNode({
      id: DEPARTURE_TARGET,
      container: { strategyId: 'strip', config: {} },
    }),
  );
  store.registerNode(
    createNode({
      id: DEPARTURE_GROUP,
      parentId: DEPARTURE_ROOT,
      placement: { x: 30, cell: { col: 1, row: 0 } },
      container: { strategyId: 'strip', config: {}, allowsPinning: true, [mode]: true },
    }),
  );
  for (const id of [DEPARTURE_SOURCE, ...siblings.map(asNodeId)]) {
    store.registerNode(
      createNode({
        id,
        parentId: DEPARTURE_GROUP,
        placement: { layer: 'top', page: 1, size: { w: 70 }, custom: 'inner placement' },
      }),
    );
    store.showNode(id);
  }
  store.showNode(DEPARTURE_GROUP);
  return store;
}

describe('departure projection', () => {
  it.each([
    ['autoPrune', 'group', 'destroy'],
    ['autoUnsplit', 'group', 'destroy'],
    ['autoUnsplit', 'group', 'dragOut'],
    ['autoUnsplit', 'parent', 'arrange'],
  ] as const)('honors the %s %s %s lock during suspension', (mode, where, lock) => {
    const store = departureStore(mode, mode === 'autoUnsplit' ? ['survivor'] : []);
    store.setLock(where === 'group' ? DEPARTURE_GROUP : DEPARTURE_ROOT, { [lock]: true });

    store.withLocksSuspended(() => {
      const projected = projectDeparture(store.truth, DEPARTURE_SOURCE, DEPARTURE_TARGET);
      expect(projected.removed).toEqual(new Set([DEPARTURE_SOURCE]));
      expect(projected.replacement).toBeUndefined();
      store.moveNode(DEPARTURE_SOURCE, DEPARTURE_TARGET);
    });

    expect(store.truth.getParent(DEPARTURE_SOURCE)?.id).toBe(DEPARTURE_TARGET);
    expect(store.truth.getParent(DEPARTURE_GROUP)?.id).toBe(DEPARTURE_ROOT);
  });

  it('stops reading source slots once two siblings will survive', () => {
    const store = departureStore('autoUnsplit', ['first', 'second', 'unrelated']);
    const realRead = store.truth.getNode.bind(store.truth);
    const group = realRead(DEPARTURE_GROUP)!;
    const container = group.container!;
    const childOrder = new Proxy(container.childOrder, {
      get(order, property, receiver) {
        if (property === '3') throw new Error('read beyond two surviving siblings');
        return Reflect.get(order, property, receiver);
      },
    });
    const read = vi
      .spyOn(store.truth, 'getNode')
      .mockImplementation((id) =>
        id === DEPARTURE_GROUP
          ? { ...group, container: { ...container, childOrder } }
          : realRead(id),
      );
    try {
      expect(projectDeparture(store.truth, DEPARTURE_SOURCE, DEPARTURE_TARGET)).toEqual({
        removed: new Set([DEPARTURE_SOURCE]),
        replacement: undefined,
      });
    } finally {
      read.mockRestore();
    }
  });

  it('uses the same outer placement and managed pin as the committed unsplit', () => {
    const store = departureStore('autoUnsplit', ['survivor']);
    const survivor = asNodeId('survivor');
    store.setPinned(DEPARTURE_GROUP, 0);
    store.setPinned(survivor, 1);

    const { replacement } = projectDeparture(store.truth, DEPARTURE_SOURCE, DEPARTURE_TARGET);
    expect(replacement?.survivor.membership?.parentId).toBe(DEPARTURE_ROOT);
    expect(replacement?.survivor.membership?.placement).toEqual({
      x: 30,
      cell: { col: 1, row: 0 },
      pinned: true,
    });
    store.moveNode(DEPARTURE_SOURCE, DEPARTURE_TARGET);

    expect(store.truth.getNode(DEPARTURE_GROUP)).toBeUndefined();
    expect(store.truth.getParent(survivor)?.id).toBe(DEPARTURE_ROOT);
    expect(store.getPlacement(survivor)).toEqual(replacement?.survivor.membership?.placement);
  });
});

function at(rect: ScreenRectInput, extra: Partial<DropTarget> = {}): DropTarget {
  return { bounds: () => rect, ...extra };
}

/** z2 already holds two panels, so the strategy refuses a third. */
function fullStore(): Store {
  const s = new Store();
  for (const z of ['z1', 'z2']) {
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'exactly-two', config: {} },
        id: asNodeId(z),
      }),
    );
  }
  for (const [p, parent] of [
    ['p', 'z1'],
    ['a', 'z2'],
    ['b', 'z2'],
  ] as const) {
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId(p), parentId: asNodeId(parent) }),
    );
    s.showNode(asNodeId(p));
  }
  return s;
}

/** z2 is empty, so the strategy accepts the drop on its own. */
function openStore(): Store {
  const s = new Store();
  for (const z of ['z1', 'z2']) {
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'exactly-two', config: {} },
        id: asNodeId(z),
      }),
    );
  }
  s.registerNode(
    createNode({ kind: 'panel', focus: true, id: asNodeId('p'), parentId: asNodeId('z1') }),
  );
  return s;
}

function engineWith(s: Store, target: Partial<DropTarget>): DragEngine {
  const e = new DragEngine(s, { getStrategy: () => exactlyTwoStrategy });
  e.addDropTarget(asNodeId('z2'), at(SQUARE, target));
  e.tryBegin(asNodeId('p'));
  e.updateHoverByPoint(50, 50);
  return e;
}

describe('DragEngine — two registrations for one target', () => {
  function twice(second: Partial<DropTarget>) {
    const e = new DragEngine(openStore(), { getStrategy: () => exactlyTwoStrategy });
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { getInsertionIndex: () => 0 }));
    const off = e.addDropTarget(asNodeId('z2'), at(SQUARE, second));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    return { e, off };
  }

  it('keeps what the first one answered that the second leaves out', () => {
    const { e } = twice({ acceptPolicy: () => true });
    expect(e.state()?.hover).toMatchObject({ accepted: true, insertIndex: 0 });
  });

  it('lets the second one answer what both do', () => {
    const { e } = twice({ getInsertionIndex: () => 1 });
    expect(e.state()?.hover?.insertIndex).toBe(1);
  });

  it('goes back to the first when the second is removed', () => {
    const { e, off } = twice({ acceptPolicy: () => false });
    expect(e.state()?.hover?.accepted).toBe(false);
    off();
    e.updateHoverByPoint(51, 50);
    expect(e.state()?.hover).toMatchObject({ accepted: true, insertIndex: 0 });
  });

  it('keeps the second when the first is removed', () => {
    const e = new DragEngine(openStore(), { getStrategy: () => exactlyTwoStrategy });
    const offFirst = e.addDropTarget(asNodeId('z2'), at(SQUARE, { getInsertionIndex: () => 0 }));
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { acceptPolicy: () => false }));
    offFirst();
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toMatchObject({ accepted: false });
    expect(e.state()?.hover?.insertIndex).toBeUndefined();
  });
});

describe('DragEngine — acceptPolicy', () => {
  it('true overrides a strategy rejection', () => {
    const e = engineWith(fullStore(), { acceptPolicy: () => true });
    expect(e.state()?.hover?.accepted).toBe(true);
  });

  it('undefined defers to the strategy, which refuses', () => {
    let calls = 0;
    const e = engineWith(fullStore(), {
      acceptPolicy: () => {
        calls += 1;
        return undefined;
      },
    });
    expect(calls).toBe(1);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('undefined defers to the strategy, which accepts', () => {
    const e = engineWith(openStore(), { acceptPolicy: () => undefined });
    expect(e.state()?.hover?.accepted).toBe(true);
  });

  it('false rejects even where the strategy would accept', () => {
    const e = engineWith(openStore(), { acceptPolicy: () => false });
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('sees the prospective post-drop child list and the container config', () => {
    const seen: AcceptContext[] = [];
    engineWith(fullStore(), {
      acceptPolicy: (ctx) => {
        seen.push(ctx);
        return true;
      },
    });
    expect(seen).toHaveLength(1);
    expect(seen[0]?.items.map((i) => i.id)).toEqual(['a', 'b', 'p']);
    expect(seen[0]?.sourceId).toBe('p');
    expect(seen[0]?.options).toEqual({});
  });

  it('hands the policy each child as layout sees it, placement included', () => {
    const s = fullStore();
    s.patchPlacement(asNodeId('a'), { size: { w: 40 } });
    let widths: (number | undefined)[] = [];
    engineWith(s, {
      acceptPolicy: (ctx) => {
        widths = ctx.items.map((i) => i.placement?.size?.w);
        return true;
      },
    });
    expect(widths).toEqual([40, undefined, undefined]);
  });

  it('lock.accept still refuses, whatever the policy says', () => {
    const s = fullStore();
    s.setLock(asNodeId('z2'), { accept: true });
    const e = engineWith(s, { acceptPolicy: () => true });
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('accepts a drop the policy allows', () => {
    const e = engineWith(openStore(), { acceptPolicy: () => true });
    expect(e.state()?.hover?.accepted).toBe(true);
  });

  it('a policy that throws defers to the strategy, which refuses', () => {
    const e = engineWith(fullStore(), {
      acceptPolicy: () => {
        throw new Error('boom');
      },
    });
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('a policy that throws defers to the strategy, which accepts', () => {
    const e = engineWith(openStore(), {
      acceptPolicy: () => {
        throw new Error('boom');
      },
    });
    expect(e.state()?.hover?.accepted).toBe(true);
  });

  it.each([0, null])('traces an unusable acceptance answer (%s) and defers', (answer) => {
    const capture = captureTrace('dnd');
    const e = engineWith(fullStore(), { acceptPolicy: () => answer as never });
    expect(e.state()?.hover?.accepted).toBe(false);
    expect(capture.matching(/z2: acceptPolicy returned unusable/)).toHaveLength(1);
  });

  it('builds no prospective child list when nothing will read it', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z1'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z2'),
      }),
    );
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId('p'), parentId: asNodeId('z1') }),
    );
    const existing = asNodeId('existing');
    s.registerNode(createNode({ id: existing, parentId: asNodeId('z2') }));
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    const spy = vi.spyOn(s.truth, 'getNode');
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    expect(spy).not.toHaveBeenCalledWith(existing);
  });
});

describe('DragEngine — the items canAccept sees', () => {
  /** z2 holds `a` (2×1) and `b`; `p` (1×2) waits in z1. */
  function spannedStore(s = new Store()): Store {
    for (const z of ['z1', 'z2']) {
      s.registerNode(
        createNode({
          kind: 'zone',
          container: { strategyId: 'probe', config: {} },
          id: asNodeId(z),
        }),
      );
    }
    for (const [id, parent, span] of [
      ['p', 'z1', { cols: 1, rows: 2 }],
      ['a', 'z2', { cols: 2, rows: 1 }],
      ['b', 'z2', undefined],
    ] as const) {
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: asNodeId(id),
          parentId: asNodeId(parent),
          ...(span ? { placement: { span } } : {}),
        }),
      );
      s.showNode(asNodeId(id));
    }
    return s;
  }

  function probe(s: Store, sourceId: string): LayoutItem[][] {
    const seen: LayoutItem[][] = [];
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 'probe',
      canAccept: (items) => {
        seen.push(items);
        return true;
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const e = new DragEngine(s, { getStrategy: () => strategy });
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId(sourceId));
    e.updateHoverByPoint(50, 50);
    return seen;
  }

  it('carries each child span and the source span, as layout reads them', () => {
    const [items] = probe(spannedStore(), 'p');
    expect(items?.map((i) => [i.id, i.placement?.span])).toEqual([
      ['a', { cols: 2, rows: 1 }],
      ['b', undefined],
      ['p', { cols: 1, rows: 2 }],
    ]);
  });

  it('lets a parent already over capacity reorder its own children', () => {
    const s = fullStore();
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId('c'), parentId: asNodeId('z2') }),
    );
    const e = new DragEngine(s, { getStrategy: () => exactlyTwoStrategy });
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('a'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
  });

  it('still lets acceptPolicy refuse a reorder', () => {
    const s = fullStore();
    const e = new DragEngine(s, { getStrategy: () => exactlyTwoStrategy });
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { acceptPolicy: () => false }));
    e.tryBegin(asNodeId('a'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('shows a same-parent insert at the requested seam without its old cell', () => {
    const s = spannedStore();
    const source = asNodeId('b');
    s.patchPlacement(source, { cell: { col: 1, row: 1 } });
    const acceptPolicy = vi.fn(
      ({ items }: AcceptContext) =>
        items[0]?.id === source && items[0].placement?.cell === undefined,
    );
    const e = new DragEngine(s);
    e.addDropTarget(
      asNodeId('z2'),
      at(SQUARE, { getDropIntent: () => ({ kind: 'insert', index: 0 }), acceptPolicy }),
    );
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toEqual(['b', 'a']);
    expect(s.getPlacement(source)).not.toHaveProperty('cell');
  });

  it('offers live placement to a policy while lifecycle publication lags', () => {
    const s = spannedStore(new Store({ throttle: { dwell: { lifecycle: 1000 }, notifyMs: 1000 } }));
    const source = asNodeId('p');
    s.flushNow();
    s.hideNode(source);
    s.showNode(source);
    s.patchPlacement(source, { span: { cols: 4, rows: 2 } });
    expect(s.getNode(source)?.membership?.placement.span).toEqual({ cols: 1, rows: 2 });

    const [items] = probe(s, source);
    expect(items?.find((item) => item.id === source)?.placement?.span).toEqual({
      cols: 4,
      rows: 2,
    });
  });

  it('rechecks visible occupancy before committing through deferred publication', () => {
    const s = spannedStore(new Store({ throttle: { dwell: { lifecycle: 1000 }, notifyMs: 1000 } }));
    const z2 = asNodeId('z2');
    const source = asNodeId('p');
    const hidden = asNodeId('b');
    s.unregisterNode(asNodeId('a'));
    s.hideNode(hidden);
    s.updateContainerConfig(z2, { accepts: { max: 1 } });
    s.flushNow();
    const e = new DragEngine(s);
    e.addDropTarget(z2, at(SQUARE));
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    s.showNode(hidden);
    expect(s.getNode(hidden)?.lifecycle.state).toBe('hidden');
    e.drop();
    expect(s.truth.getNode(source)?.membership?.parentId).toBe('z1');
    expect(s.truth.getNode(z2)?.container?.childOrder).toEqual([hidden]);
  });

  it('refuses a source hidden after arming an accepted drop', () => {
    const s = openStore();
    const source = asNodeId('p');
    s.showNode(source);
    const e = engineWith(s, {});
    expect(e.state()?.hover?.accepted).toBe(true);
    s.hideNode(source);
    e.drop();
    expect(s.getParent(source)?.id).toBe('z1');
    expect(s.getNode(source)?.lifecycle.state).toBe('hidden');
  });

  it.each(['prune', 'unsplit'] as const)(
    'refuses moves whose %s would rewrite a controlled ancestor',
    (operation) => {
      const s = fullStore();
      const source = asNodeId('p');
      const outer = asNodeId('z1');
      const destination = asNodeId('z2');
      const group = asNodeId('group');
      s.registerNode(
        createNode({
          id: group,
          parentId: outer,
          container: {
            strategyId: 'strip',
            config: {},
            ...(operation === 'prune' ? { autoPrune: true } : { autoUnsplit: true }),
          },
        }),
      );
      s.showNode(group);
      // Form the branch before enabling its automatic teardown.
      if (operation === 'unsplit') {
        const survivor = asNodeId('survivor');
        s.registerNode(createNode({ id: survivor, parentId: group }));
        s.showNode(survivor);
      }
      s.moveNode(source, group);

      const owner = vi.fn();
      const e = new DragEngine(s);
      e.registerOrderControl(outer, owner);
      e.addDropTarget(destination, at(SQUARE));
      e.tryBegin(source);
      e.updateHoverByPoint(50, 50);
      expect(e.state()?.hover?.accepted).toBe(false);
      e.drop();
      expect(s.truth.getParent(source)?.id).toBe(group);

      applyMove(
        s,
        { kind: 'reparent', id: source, fromParentId: group, parentId: destination, at: 0 },
        {
          orderControlFor: (id) => (id === outer ? owner : undefined),
        },
      );
      expect(s.truth.getParent(source)?.id).toBe(group);
      expect(s.getContainerView(outer)?.childOrder).toEqual([group]);
      expect(owner).not.toHaveBeenCalled();
    },
  );

  it('refuses an arrival that would dissolve its destination into a controlled root', () => {
    const store = new Store();
    const root = asNodeId('root');
    const destination = asNodeId('destination');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const container = { strategyId: 'strip', config: {} };
    store.registerNode(createNode({ id: root, container }));
    store.registerNode(
      createNode({
        id: destination,
        parentId: root,
        container: { ...container, autoUnsplit: true },
      }),
    );
    store.registerNode(
      createNode({
        id: group,
        parentId: destination,
        container: { ...container, autoPrune: true },
      }),
    );
    store.registerNode(createNode({ id: source, parentId: group }));
    for (const id of [root, destination, group, source]) store.showNode(id);
    const engine = new DragEngine(store);
    const owner = vi.fn();
    engine.registerOrderControl(root, owner);
    engine.addDropTarget(destination, at(SQUARE));
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop();

    expect(store.truth.getParent(source)?.id).toBe(group);
    expect(store.getContainerView(root)?.childOrder).toEqual([destination]);
    expect(owner).not.toHaveBeenCalled();
  });

  it('admits a drop when promoting a hidden pane collapses the containing drawer', () => {
    const store = new Store({ collapsePolicy: collapse() });
    const outer = asNodeId('outer');
    const drawer = asNodeId('drawer');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const survivor = asNodeId('survivor');
    const container = { strategyId: 'strip', config: {} };
    store.registerNode(createNode({ id: outer, container }));
    store.registerNode(createNode({ id: drawer, parentId: outer, container }));
    store.registerNode(
      createNode({
        id: group,
        parentId: drawer,
        container: { ...container, autoUnsplit: true },
      }),
    );
    store.registerNode(createNode({ id: source, parentId: group }));
    store.registerNode(createNode({ id: survivor, parentId: group }));
    for (const id of [outer, drawer, group, source, survivor]) store.showNode(id);
    store.hideNode(survivor);
    const canAccept = vi.fn(
      (items: LayoutItem[]) =>
        items.reduce((total, { collapse }) => total + (collapse?.extent ?? 200), 0) <= 300,
    );
    const engine = new DragEngine(store, {
      getStrategy: () => ({ ...exactlyTwoStrategy, canAccept }),
    });
    engine.addDropTarget(outer, at(SQUARE));
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);

    expect(canAccept.mock.lastCall?.[0]).toContainEqual({ id: drawer, collapse: { extent: 0 } });
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(source)?.id).toBe(outer);
    expect(store.getContainerView(drawer)?.childOrder).toEqual([survivor]);
  });

  it('reuses admission for copied strategies until a method changes', () => {
    const store = openStore();
    const source = asNodeId('p');
    const accepting = vi.fn(() => true);
    const refusing = vi.fn(() => false);
    let canAccept = accepting;
    const engine = new DragEngine(store, {
      getStrategy: () => ({ ...exactlyTwoStrategy, canAccept }),
    });
    engine.addDropTarget(asNodeId('z2'), at(SQUARE));
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    engine.sampleFrame();
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(true);
    expect(accepting).toHaveBeenCalledTimes(1);
    canAccept = refusing;
    engine.sampleFrame();
    expect(engine.state()?.hover?.accepted).toBe(false);
    expect(refusing).toHaveBeenCalledTimes(1);
  });

  it('projects a collapsed incumbent into the admission calculation', () => {
    const s = new Store({ collapsePolicy: collapse() });
    const origin = asNodeId('origin');
    const destination = asNodeId('destination');
    const rail = asNodeId('rail');
    const source = asNodeId('source');
    const container = { strategyId: 'with-collapse', config: {} };
    s.registerNode(createNode({ id: origin, container }));
    s.registerNode(createNode({ id: destination, container }));
    s.registerNode(createNode({ id: rail, parentId: destination, container }));
    s.registerNode(createNode({ id: source, parentId: origin }));
    for (const id of [origin, destination, rail, source]) s.showNode(id);
    const canAccept = vi.fn(
      (items: LayoutItem[]) =>
        items.reduce((sum, item) => sum + (item.collapse?.extent ?? 50), 0) <= 50,
    );
    const strategy = { ...exactlyTwoStrategy, canAccept };
    const e = new DragEngine(s, { getStrategy: () => strategy });
    e.addDropTarget(destination, at(SQUARE));
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(canAccept.mock.calls[0]?.[0][0]?.collapse).toEqual({ extent: 0 });
    expect(e.state()?.hover?.accepted).toBe(true);
  });

  it('admits a same-parent cell move on the pager’s only child on the last page', () => {
    const s = fullStore();
    const destination = asNodeId('z2');
    const source = asNodeId('p');
    s.setStrategy(destination, 'pager');
    s.updateContainerConfig(destination, { inner: { cols: 2, rows: 1, maxItems: 2 } });
    s.moveNode(source, destination);
    s.patchPlacement(source, { page: 1, cell: { col: 0, row: 0 } });
    for (let i = 0; i < 2; i++) {
      const id = asNodeId(`first-page-${i}`);
      s.registerNode(createNode({ id, parentId: destination, placement: { page: 0 } }));
      s.showNode(id);
    }
    const pager = pageStrategy(gridStrategy) as LayoutStrategy<unknown, string, unknown>;
    const state = pager.initialState?.([], {});
    s.setContainerState(destination, { ...(state as object), page: 1 });
    const e = new DragEngine(s, { getStrategy: () => pager });
    e.addDropTarget(
      destination,
      at(SQUARE, {
        getDropIntent: () => ({ kind: 'cell', cell: { col: 1, row: 0 } }),
      }),
    );

    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();

    expect(s.getPlacement(source)).toEqual({ page: 1, cell: { col: 1, row: 0 } });
  });

  it('projects the assigned pager’s shown page for an incoming pane', () => {
    const s = fullStore();
    const destination = asNodeId('z2');
    const source = asNodeId('p');
    s.setStrategy(destination, 'pager');
    s.updateContainerConfig(destination, { pages: 2 });
    s.patchPlacement(source, { page: 7 });
    const pager = pageStrategy(stripStrategy) as LayoutStrategy<unknown, string, unknown>;
    const host = new ContainerHost(s, destination, new Map([['pager', pager]]));
    host.setViewport({ w: 300, h: 100 });
    host.command({ type: 'page', to: 1 });
    const policy = vi.fn(
      ({ items }: AcceptContext) => items.find((item) => item.id === source)?.placement?.page === 1,
    );
    const e = new DragEngine(s, { getStrategy: () => pager });
    e.addDropTarget(destination, at(SQUARE, { acceptPolicy: policy }));
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getPlacement(source)?.page).toBe(1);
    host.destroy();
  });

  it('keeps the carried page when the destination has no pager host', () => {
    const store = fullStore();
    const destination = asNodeId('z2');
    const source = asNodeId('p');
    store.setStrategy(destination, 'pager');
    store.updateContainerConfig(destination, { pages: 3 });
    store.patchPlacement(source, { page: 2 });
    const pager = pageStrategy(stripStrategy) as LayoutStrategy<unknown, string, unknown>;
    const engine = new DragEngine(store, { getStrategy: () => pager });
    engine.addDropTarget(
      destination,
      at(SQUARE, {
        acceptPolicy: ({ items }) => items.find(({ id }) => id === source)?.placement?.page === 2,
      }),
    );
    engine.tryBegin(source);
    engine.drop({ x: 50, y: 50 });

    expect(store.truth.getParent(source)?.id).toBe(destination);
    expect(store.getPlacement(source).page).toBe(2);
  });

  it.each([
    { icon: true, page: 1 },
    { icon: false, page: 2 },
  ])('projects the hosted pager through desktop for icon=$icon', ({ icon, page }) => {
    const store = fullStore();
    const destination = asNodeId('z2');
    const source = asNodeId('p');
    store.setStrategy(destination, 'desktop-pager');
    store.updateContainerConfig(destination, { inner: { pages: 2 } });
    store.patchPlacement(source, { page: 2, icon });
    const desktop = desktopStrategy(pageStrategy(stripStrategy)) as LayoutStrategy<
      unknown,
      string,
      unknown
    >;
    const host = new ContainerHost(store, destination, new Map([['desktop-pager', desktop]]));
    host.setViewport({ w: 300, h: 100 });
    host.command({ type: 'page', to: 1 });
    const engine = new DragEngine(store, { getStrategy: () => desktop });
    engine.addDropTarget(
      destination,
      at(SQUARE, {
        acceptPolicy: ({ items }) =>
          items.find(({ id }) => id === source)?.placement?.page === page,
      }),
    );
    engine.tryBegin(source);
    engine.drop({ x: 50, y: 50 });

    expect(store.truth.getParent(source)?.id).toBe(destination);
    expect(store.getPlacement(source).page).toBe(page);
    host.destroy();
  });

  it('retains an incoming pane’s page when the destination does not assign pages', () => {
    const store = fullStore();
    const source = asNodeId('p');
    const destination = asNodeId('z2');
    store.setStrategy(destination, 'strip');
    store.patchPlacement(source, { page: 2 });
    const engine = new DragEngine(store);
    engine.addDropTarget(
      destination,
      at(SQUARE, {
        acceptPolicy: ({ items }) => items.find(({ id }) => id === source)?.placement?.page === 2,
      }),
    );
    engine.tryBegin(source);
    engine.drop({ x: 50, y: 50 });

    expect(store.truth.getParent(source)?.id).toBe(destination);
    expect(store.getPlacement(source).page).toBe(2);
  });

  it('preserves nested placement data identity for a read-only policy', () => {
    const store = fullStore();
    const source = asNodeId('p');
    const destination = asNodeId('z2');
    const payload = { entries: [1, 2, 3] };
    store.patchPlacement(source, { payload });
    const stored = store.getPlacement(source).payload;
    const policy = vi.fn((context: AcceptContext) => {
      const item = context.items.find(({ id }) => id === source)!;
      const typecheck = () => {
        // @ts-expect-error The projected child list is read-only.
        context.items.pop();
        // @ts-expect-error Placement is read-only.
        item.placement!.payload = [];
        // @ts-expect-error Nested size hints are read-only.
        item.hints!.preferredSize!.w = 100;
        // @ts-expect-error Configuration is read-only.
        context.options.accepts = false;
      };
      expect(typecheck).toBeTypeOf('function');
      return false;
    });
    const engine = new DragEngine(store);
    engine.addDropTarget(destination, at(SQUARE, { acceptPolicy: policy }));
    engine.tryBegin(source);
    engine.drop({ x: 50, y: 50 });
    expect(policy).toHaveBeenCalled();
    const policyPayload = policy.mock.lastCall?.[0].items.find(({ id }) => id === source)?.placement
      ?.payload;
    expect(policyPayload).toBe(stored);
    expect(engine.state()).toBeNull();
    expect(store.truth.getParent(source)?.id).not.toBe(destination);
  });

  it('counts only surviving groups when a source branch auto-prunes', () => {
    const s = fullStore();
    const source = asNodeId('p');
    const destination = asNodeId('z2');
    const wrapper = asNodeId('wrapper');
    const inner = asNodeId('inner');
    s.unregisterNode(asNodeId('b'));
    for (const [id, parentId] of [
      [wrapper, destination],
      [inner, wrapper],
    ] as const) {
      s.registerNode(
        createNode({
          id,
          parentId,
          container: { strategyId: 'exactly-two', config: {}, autoPrune: true },
        }),
      );
      s.showNode(id);
    }
    s.moveNode(source, inner);
    s.updateContainerConfig(destination, { accepts: { max: 2 } });
    const e = engineWith(s, {});
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.truth.getNode(destination)?.container?.childOrder).toEqual(['a', source]);
    expect(s.truth.getNode(wrapper)).toBeUndefined();
  });

  it.each([false, true])('projects an auto-unsplit survivor with hidden=%s', (hidden) => {
    const s = fullStore();
    const source = asNodeId('p');
    const survivor = asNodeId('a');
    const destination = asNodeId('z2');
    const group = asNodeId('wrapper');
    s.unregisterNode(asNodeId('b'));
    s.stackNodes(source, survivor, { id: group });
    s.setAutoUnsplit(group, true);
    s.patchPlacement(group, { size: { w: 260 }, cell: { col: 2, row: 0 } });
    s.setHints(survivor, { preferredSize: { w: 90, h: 70 } });
    if (hidden) s.hideNode(survivor);
    s.updateContainerConfig(destination, { accepts: { max: hidden ? 1 : 2 } });
    const seen: AcceptContext['items'][] = [];
    const e = engineWith(s, {
      acceptPolicy: ({ items }) => {
        seen.push(items);
        return !items.some(({ id }) => id === group);
      },
    });
    expect(e.state()?.hover?.accepted).toBe(true);
    expect(seen.at(-1)?.some(({ id }) => id === survivor)).toBe(!hidden);
    if (!hidden) {
      expect(seen.at(-1)?.find(({ id }) => id === survivor)).toMatchObject({
        hints: { preferredSize: { w: 90, h: 70 } },
        placement: { size: { w: 260 }, cell: { col: 2, row: 0 } },
      });
    }
    e.drop();
    expect(s.truth.getNode(survivor)?.membership?.parentId).toBe(destination);
    expect(s.truth.getNode(group)).toBeUndefined();
  });

  it('settles destination pins in the projected order after auto-prune', () => {
    const store = fullStore();
    const source = asNodeId('p');
    const destination = asNodeId('z2');
    const group = asNodeId('wrapper');
    store.registerNode(
      createNode({
        id: group,
        parentId: destination,
        container: { strategyId: 'exactly-two', config: {}, autoPrune: true },
      }),
    );
    store.showNode(group);
    store.moveNode(source, group);
    store.reorderInParent(group, 0);
    store.setPinned(asNodeId('b'), 2);
    const expected = [source, asNodeId('a'), asNodeId('b')];
    const seen: string[][] = [];
    const engine = engineWith(store, {
      getInsertionIndex: () => 0,
      acceptPolicy: ({ items }) => {
        seen.push(items.map(({ id }) => id));
        return seen.at(-1)?.every((id, index) => id === expected[index]);
      },
    });
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(seen.at(-1)).toEqual(expected);
    expect(store.getContainerView(destination)?.childOrder).toEqual(expected);
  });

  it.each([false, true])('projects post-prune pins with a pinned arrival=%s', (pinArrival) => {
    const store = fullStore();
    const destination = asNodeId('z2');
    const source = asNodeId('p');
    const group = asNodeId('wrapper');
    const siblings = ['a', 'b'].map(asNodeId);
    store.registerNode(
      createNode({
        id: group,
        parentId: destination,
        container: { strategyId: 'strip', autoPrune: true, allowsPinning: true, config: {} },
      }),
    );
    store.showNode(group);
    store.moveNode(source, group);
    if (pinArrival) store.setPinned(source, 0);
    store.reorderInParent(group, 0);
    store.setPinned(siblings[0]!, 1);
    store.setPinned(siblings[1]!, 2);
    const expected = pinArrival ? [0, 1, 2] : [undefined, 1, 2];
    const observed: unknown[][] = [];
    const engine = engineWith(store, {
      acceptPolicy: ({ items }) => {
        const pins = items.map(({ placement }, index) => (placement?.pinned ? index : undefined));
        observed.push(pins);
        return (
          pins.length === expected.length && pins.every((pin, index) => pin === expected[index])
        );
      },
    });

    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(observed.at(-1)).toEqual(expected);
    const landed = store.truth.getNode(destination)?.container?.childOrder;
    expect(landed?.map((id) => store.getPinnedIndex(id) ?? undefined)).toEqual(expected);
  });

  it('checks the arriving pane at the size measured in its surviving source', () => {
    const s = openStore();
    const source = asNodeId('p');
    const parent = asNodeId('z1');
    const destination = asNodeId('z2');
    const size = { w: 120, h: 60 };
    s.showNode(source);
    s.setHints(source, { sizing: { w: 'content', h: 'content' } });
    const e = new DragEngine(s, {
      naturalSizeOf: (container, child) =>
        child === source && s.truth.getParent(child)?.id === container ? size : undefined,
    });
    const acceptPolicy = vi.fn(({ items }: AcceptContext) =>
      items.every(({ natural }) => !natural || natural.w <= 100),
    );
    e.addDropTarget(destination, at(SQUARE, { acceptPolicy }));
    e.tryBegin(source);

    e.updateHoverByPoint(50, 50);

    expect(acceptPolicy.mock.lastCall?.[0].items[0]?.natural).toEqual(size);
    expect(e.state()?.hover?.accepted).toBe(false);
    expect(s.truth.getParent(source)?.id).toBe(parent);
  });

  it('includes measured destination children in the placement policy', () => {
    const s = fullStore();
    const destination = asNodeId('z2');
    s.setHints(asNodeId('a'), { sizing: { w: 'content' } });
    const e = new DragEngine(s, {
      naturalSizeOf: (parent, child) =>
        parent === destination && child === 'a' ? { w: 120, h: 60 } : undefined,
    });
    e.addDropTarget(
      destination,
      at(SQUARE, {
        acceptPolicy: ({ items }) => items.every(({ natural }) => !natural || natural.w <= 100),
      }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('leaves out hidden children, as layout does', () => {
    const s = spannedStore();
    s.hideNode(asNodeId('b'));
    const [items] = probe(s, 'p');
    expect(items?.map((i) => i.id)).toEqual(['a', 'p']);
  });
});

describe('DragEngine — wrap drops', () => {
  const seenBy = (intent: DropIntent, s: Store, sourceId = 'p') => {
    let seen: string[] | undefined;
    const e = new DragEngine(s, { getStrategy: () => exactlyTwoStrategy });
    e.addDropTarget(
      asNodeId('z2'),
      at(SQUARE, {
        getDropIntent: () => intent,
        acceptPolicy: (ctx) => {
          seen = ctx.items.map((i) => i.id);
          return undefined;
        },
      }),
    );
    e.tryBegin(asNodeId(sourceId));
    e.updateHoverByPoint(50, 50);
    return { seen, accepted: e.state()?.hover?.accepted };
  };

  it('a stack onto a child of a full container is accepted', () => {
    const { seen, accepted } = seenBy({ kind: 'stack', ontoId: 'a' }, fullStore());
    expect(seen).toEqual(['stack-1', 'b']);
    expect(accepted).toBe(true);
  });

  it('a split onto a child of a full container is accepted', () => {
    const { seen, accepted } = seenBy(
      { kind: 'split', ontoId: 'b', edge: 'start', axis: 'y' },
      fullStore(),
    );
    expect(seen).toEqual(['a', 'split-1']);
    expect(accepted).toBe(true);
  });

  it.each<DropIntent>([
    { kind: 'stack', ontoId: 'a' },
    { kind: 'split', ontoId: 'a', edge: 'start', axis: 'y' },
  ])('checks the inherited minimum size of a $kind wrapper', (intent) => {
    const s = fullStore();
    const minSize = { w: 240, h: 60 };
    s.setHints(asNodeId('a'), { minSize });
    const acceptPolicy = vi.fn(({ items }: AcceptContext) =>
      items.every((item) => (item.hints?.minSize?.w ?? 0) <= 200),
    );
    const e = engineWith(s, { getDropIntent: () => intent, acceptPolicy });

    expect(acceptPolicy.mock.lastCall?.[0].items).toContainEqual({
      id: `${intent.kind}-1`,
      kind: 'group',
      hints: { minSize },
    });
    expect(e.state()?.hover?.accepted).toBe(false);

    e.drop();

    expect(s.truth.getParent(asNodeId('p'))?.id).toBe('z1');
  });

  it('an insert into a full container is still refused', () => {
    const { seen, accepted } = seenBy({ kind: 'insert', index: 1 }, fullStore());
    expect(seen).toEqual(['a', 'p', 'b']);
    expect(accepted).toBe(false);
  });

  it('a wrap of two siblings takes the source out of the list', () => {
    const { seen } = seenBy({ kind: 'stack', ontoId: 'b' }, fullStore(), 'a');
    expect(seen).toEqual(['stack-1']);
  });

  it('a stack intent on a container that is itself a stack adds a child', () => {
    const s = fullStore();
    s.setStrategy(asNodeId('z2'), 'stack');
    const { seen, accepted } = seenBy({ kind: 'stack', ontoId: 'a' }, s);
    expect(seen).toEqual(['a', 'b', 'p']);
    expect(accepted).toBe(false);
  });

  it.each([undefined, true])(
    'asks the hovered ancestor’s strategy unless its policy overrides (%s)',
    (verdict) => {
      const store = fullStore();
      const outer = asNodeId('z2');
      const inner = asNodeId('inner');
      store.registerNode(
        createNode({ id: inner, parentId: outer, container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(inner);
      store.moveNode(asNodeId('a'), inner);
      const canAccept = vi.fn<NonNullable<LayoutStrategy<unknown>['canAccept']>>(() => false);
      const engine = new DragEngine(store, {
        getStrategy: (id) =>
          id === 'exactly-two' ? { ...exactlyTwoStrategy, canAccept } : undefined,
      });
      engine.addDropTarget(
        outer,
        at(SQUARE, {
          getDropIntent: () => ({ kind: 'split', ontoId: 'a', axis: 'y', edge: 'start' }),
          acceptPolicy: () => verdict,
        }),
      );
      engine.tryBegin(asNodeId('p'));
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(verdict === true);
      if (verdict === true) expect(canAccept).not.toHaveBeenCalled();
      else {
        expect(canAccept.mock.lastCall).toEqual([
          expect.any(Array),
          expect.anything(),
          expect.objectContaining({ reorder: true, sourceId: 'p' }),
        ]);
        expect(canAccept.mock.lastCall?.[0].map(({ id }) => id)).not.toContain('p');
      }
    },
  );

  it('lets the hovered policy refuse a structural drop into a nested container', () => {
    const s = fullStore();
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({
        id: inner,
        parentId: asNodeId('z2'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.showNode(inner);
    s.moveNode(asNodeId('a'), inner);
    const outerPolicy = vi.fn(() => false);
    const e = engineWith(s, {
      getDropIntent: () => ({ kind: 'stack', ontoId: 'a' }),
      acceptPolicy: outerPolicy,
    });
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(s.getParent(asNodeId('p'))?.id).toBe('z1');
    expect(outerPolicy).toHaveBeenCalledWith({
      items: [expect.objectContaining({ id: 'b' }), expect.objectContaining({ id: inner })],
      options: {},
      sourceId: 'p',
    });
  });

  it.each([
    { accepts: false, verdict: true, accepted: false, consulted: false },
    { accepts: undefined, verdict: true, accepted: false, consulted: true },
    { accepts: undefined, verdict: undefined, accepted: false, consulted: true },
  ])(
    'checks nested hard rules before the hovered policy and still runs the nested strategy (%j)',
    ({ accepts, verdict, accepted, consulted }) => {
      const s = fullStore();
      const outer = asNodeId('z2');
      const inner = asNodeId('inner');
      s.registerNode(
        createNode({
          id: inner,
          parentId: outer,
          container: { strategyId: 'reject', config: { accepts } },
        }),
      );
      s.showNode(inner);
      s.moveNode(asNodeId('a'), inner);
      const policy = vi.fn(() => verdict);
      const e = new DragEngine(s, {
        getStrategy: () => ({ ...exactlyTwoStrategy, canAccept: () => false }),
      });
      e.addDropTarget(
        outer,
        at(SQUARE, {
          getDropIntent: () => ({ kind: 'split', ontoId: 'a', axis: 'y', edge: 'start' }),
          acceptPolicy: policy,
        }),
      );
      e.tryBegin(asNodeId('p'));
      e.updateHoverByPoint(50, 50);
      expect(e.state()?.hover?.accepted).toBe(accepted);
      expect(policy.mock.calls.length > 0).toBe(consulted);
    },
  );

  it.each([false, true])(
    'keeps the old cell on a same-stack join only if the slot is unchanged (%s)',
    (atEnd) => {
      const store = fullStore();
      const destination = asNodeId('z2');
      const source = asNodeId('b');
      const cell = { col: 2, row: 0 };
      store.setStrategy(destination, 'stack');
      if (!atEnd) store.reorderInParent(source, 0);
      store.patchPlacement(source, { cell });
      const proposed: unknown[] = [];
      const engine = engineWith(store, {
        getDropIntent: () => ({ kind: 'stack', ontoId: 'a' }),
        acceptPolicy: ({ items }) => {
          proposed.push(items.find(({ id }) => id === source)?.placement?.cell);
          return true;
        },
      });
      engine.cancel();
      engine.tryBegin(source);
      engine.drop({ x: 50, y: 50 });

      expect(proposed.at(-1)).toEqual(atEnd ? cell : undefined);
      expect(store.getPlacement(source).cell).toEqual(atEnd ? cell : undefined);
      expect(store.getContainerView(destination)?.childOrder).toEqual(['a', 'b']);
    },
  );

  it.each([
    { accepts: false, lock: false },
    { accepts: { kinds: ['group'] }, lock: false },
    { accepts: undefined, lock: true },
  ])('enforces the hovered hard rules on redirected drops (%j)', ({ accepts, lock }) => {
    const store = fullStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({ id: inner, parentId: outer, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(inner);
    store.moveNode(asNodeId('a'), inner);
    if (accepts !== undefined) store.updateContainerConfig(outer, { accepts });
    if (lock) store.setLock(outer, { accept: true });
    const policy = vi.fn(() => true);
    const engine = engineWith(store, {
      getDropIntent: () => ({ kind: 'split', ontoId: 'a', axis: 'y', edge: 'start' }),
      acceptPolicy: policy,
    });

    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop();
    expect(policy).not.toHaveBeenCalled();
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('z1');
  });

  it('honors a nested split destination’s strategy after the hover policy allows the drop', () => {
    const store = fullStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    store.registerNode(
      createNode({
        id: inner,
        parentId: outer,
        container: { strategyId: 'destination', config: {} },
      }),
    );
    store.showNode(inner);
    store.moveNode(asNodeId('a'), inner);
    const canAccept = vi.fn(() => false);
    const engine = new DragEngine(store, {
      getStrategy: (strategy) =>
        strategy === 'destination'
          ? {
              name: 'destination',
              layout: () => ({ placements: new Map(), affordances: [] }),
              canAccept,
            }
          : undefined,
    });
    engine.addDropTarget(outer, {
      bounds: () => SQUARE,
      getDropIntent: () => ({ kind: 'split', ontoId: 'a', axis: 'y', edge: 'start' }),
      acceptPolicy: () => true,
    });
    engine.tryBegin(asNodeId('p'));
    engine.drop({ x: 50, y: 50 });

    expect(canAccept).toHaveBeenCalled();
    expect(store.truth.getParent(asNodeId('p'))?.id).not.toBe(inner);
    expect(store.truth.getParent(asNodeId('a'))?.id).toBe(inner);
  });

  it('shows the hovered policy the wrapper that replaced an unsplit target', () => {
    const store = fullStore();
    const outer = asNodeId('z2');
    const inner = asNodeId('inner');
    const source = asNodeId('p');
    store.registerNode(
      createNode({
        id: inner,
        parentId: outer,
        container: { strategyId: 'strip', autoUnsplit: true, config: {} },
      }),
    );
    store.showNode(inner);
    store.moveNode(asNodeId('a'), inner);
    store.moveNode(source, inner);
    store.setHints(asNodeId('a'), { sizing: { w: 'content' } });
    const rows: LayoutItem[][] = [];
    const engine = new DragEngine(store, {
      naturalSizeOf: (parent, child) =>
        parent === inner && child === 'a' ? { w: 120, h: 80 } : undefined,
    });
    engine.addDropTarget(
      outer,
      at(SQUARE, {
        getDropIntent: () => ({ kind: 'split', ontoId: 'a', axis: 'y', edge: 'start' }),
        acceptPolicy: ({ items }) => {
          rows.push([...items]);
          return items.some(({ id }) => id === 'split-1');
        },
      }),
    );
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);

    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    // `inner` unsplits around the new wrapper, which takes its slot.
    expect(rows.at(-1)?.map(({ id }) => id)).toEqual(['b', 'split-1']);
    expect(rows.at(-1)?.at(-1)?.natural).toEqual({ w: 120, h: 80 });
    const wrapper = store.truth.getParent(source)?.id;
    expect(wrapper).toBeDefined();
    expect(store.truth.getParent(asNodeId('a'))?.id).toBe(wrapper);
    expect(store.getContainerView(outer)?.childOrder).toEqual(['b', wrapper]);
  });

  it('shows the policy the wrapper in its slot around a pinned sibling and colliding ids', () => {
    const store = fullStore();
    const destination = asNodeId('z2');
    const source = asNodeId('p');
    const pinned = asNodeId('a');
    store.moveNode(source, destination, 0);
    store.setPinned(pinned, 1);
    for (const name of ['other', 'b:wrap', 'b:wrap:', 'b:wrap::']) {
      store.registerNode(createNode({ id: asNodeId(name), parentId: destination }));
      store.showNode(asNodeId(name));
    }
    const expected = ['b', 'a', 'other', 'b:wrap', 'b:wrap:', 'b:wrap::'];
    const proposals: string[][] = [];
    const engine = engineWith(store, {
      getDropIntent: () => ({ kind: 'split', ontoId: 'b', axis: 'y', edge: 'start' }),
      acceptPolicy: ({ items }) => {
        proposals.push(items.map(({ id }) => id));
        return true;
      },
    });

    engine.drop();

    const wrapper = store.truth.getParent(asNodeId('b'))?.id;
    expect(wrapper).toBe('split-1');
    expect(proposals.at(-1)?.map((id) => (id === wrapper ? 'b' : id))).toEqual(expected);
    expect(
      store.getContainerView(destination)?.childOrder.map((id) => (id === wrapper ? 'b' : id)),
    ).toEqual(expected);
  });

  it.each(['intent', 'seam'] as const)(
    'checks order-sensitive strategy policy for same-parent %s',
    (kind) => {
      const store = fullStore();
      const destination = asNodeId('z2');
      const source = asNodeId('p');
      store.moveNode(source, destination, 0);
      const canAccept = vi.fn((items: LayoutItem[]) => items[0]?.id === source);
      const engine = new DragEngine(store, {
        getStrategy: () => ({ ...exactlyTwoStrategy, canAccept }),
      });
      engine.addDropTarget(
        destination,
        at(
          SQUARE,
          kind === 'intent'
            ? { getDropIntent: () => ({ kind: 'insert', index: 1 }) }
            : { getInsertionIndex: () => 1 },
        ),
      );
      engine.tryBegin(source);
      engine.updateHoverByPoint(50, 50);

      expect(canAccept.mock.calls[0]?.[0].map(({ id }) => id)).toEqual(['a', 'p', 'b']);
      expect(engine.state()?.hover?.accepted).toBe(false);
      engine.drop();
      expect(store.getContainerView(destination)?.childOrder).toEqual(['p', 'a', 'b']);
    },
  );

  it('asks the destination strategy about a same-parent wrapper', () => {
    const s = fullStore();
    const target = asNodeId('z2');
    const canAccept = vi.fn((items: LayoutItem[]) => items.length >= 2);
    const e = new DragEngine(s, { getStrategy: () => ({ ...exactlyTwoStrategy, canAccept }) });
    e.addDropTarget(
      target,
      at(SQUARE, {
        getDropIntent: () => ({ kind: 'split', ontoId: 'b', axis: 'y', edge: 'start' }),
      }),
    );
    e.tryBegin(asNodeId('a'));
    e.updateHoverByPoint(50, 50);
    expect(canAccept.mock.calls[0]?.[0].map(({ id }) => id)).toEqual(['split-1']);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('keeps strategy input order after a deferring policy sorts its own list', () => {
    const s = fullStore();
    const canAccept = vi.fn((items: LayoutItem[]) => items.map(({ id }) => id).join('') === 'abp');
    const e = new DragEngine(s, { getStrategy: () => ({ ...exactlyTwoStrategy, canAccept }) });
    e.addDropTarget(
      asNodeId('z2'),
      at(SQUARE, {
        acceptPolicy({ items }) {
          const ranked = [...items].sort((a, b) => b.id.localeCompare(a.id));
          expect(ranked[0]?.id).toBe('p');
          return undefined;
        },
      }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    expect(canAccept.mock.calls[0]?.[0].map(({ id }) => id)).toEqual(['a', 'b', 'p']);
  });

  it('accepts.max counts a wrap drop as no new child', () => {
    const s = fullStore();
    s.updateContainerConfig(asNodeId('z2'), { accepts: { max: 2 } });
    const e = new DragEngine(s);
    e.addDropTarget(
      asNodeId('z2'),
      at(SQUARE, { getDropIntent: () => ({ kind: 'stack', ontoId: 'a' }) }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
  });
});

describe('DragEngine — config.accepts', () => {
  /** z1 holds `p` (kind panel) and `t` (kind tool); z2 holds `a` and `b` and
   *  carries `accepts`. No strategy is registered, so nothing else refuses. */
  function acceptsStore(accepts: unknown, s = new Store()): Store {
    for (const [z, config] of [
      ['z1', {}],
      ['z2', { accepts }],
    ] as const) {
      s.registerNode(
        createNode({ kind: 'zone', container: { strategyId: 'none', config }, id: asNodeId(z) }),
      );
    }
    for (const [id, kind, parent] of [
      ['p', 'panel', 'z1'],
      ['t', 'tool', 'z1'],
      ['a', 'panel', 'z2'],
      ['b', 'panel', 'z2'],
    ] as const) {
      s.registerNode(
        createNode({ kind, focus: true, id: asNodeId(id), parentId: asNodeId(parent) }),
      );
      s.showNode(asNodeId(id));
    }
    return s;
  }

  function hover(s: Store, sourceId: string, target: Partial<DropTarget> = {}): boolean {
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE, target));
    e.tryBegin(asNodeId(sourceId));
    e.updateHoverByPoint(50, 50);
    return e.state()?.hover?.accepted ?? false;
  }

  it('false refuses a drop from another parent', () => {
    expect(hover(acceptsStore(false), 'p')).toBe(false);
  });

  it('false refuses a reorder within the container too', () => {
    expect(hover(acceptsStore(false), 'a')).toBe(false);
  });

  it('an empty rule refuses nothing', () => {
    expect(hover(acceptsStore({}), 'p')).toBe(true);
  });

  it('kinds admits a listed kind', () => {
    expect(hover(acceptsStore({ kinds: ['panel'] }), 'p')).toBe(true);
  });

  it('rereads a reused kinds array after its contents change', () => {
    const kinds = ['panel'];
    const s = acceptsStore({ kinds });
    expect(hover(s, 'p')).toBe(true);
    kinds[0] = 'tool';
    s.updateContainerConfig(asNodeId('z2'), { accepts: { kinds } });
    expect(hover(s, 'p')).toBe(false);
    expect(hover(s, 't')).toBe(true);
  });

  it('kinds refuses an unlisted kind', () => {
    expect(hover(acceptsStore({ kinds: ['panel'] }), 't')).toBe(false);
  });

  it.each([
    ['p', 'panel', 'tool', 'z1'],
    ['t', 'tool', 'panel', 'z2'],
  ])('rechecks %s against the unpublished kind on release', (sourceId, before, after, parent) => {
    const s = acceptsStore({ kinds: ['panel'] }, new Store({ throttle: { notifyMs: 1000 } }));
    s.flushNow();
    const source = asNodeId(sourceId);
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    expect(e.tryBegin(source)).toBe(true);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(before === 'panel');
    s.setKind(source, after);
    expect(s.getNode(source)?.kind).toBe(before);
    e.drop();
    expect(s.truth.getNode(source)?.membership?.parentId).toBe(parent);
  });

  it.each([
    ['p', 'tool', true],
    ['t', 'panel', false],
  ])('kinds asks what %s was before a landing hook made it a %s', (sourceId, landed, accepted) => {
    const s = acceptsStore({ kinds: ['panel'] });
    const retag: LayoutStrategy<unknown> = {
      name: 'retag',
      land: ({ ids, store, state }) => {
        for (const id of ids) store.setKind(id, landed);
        return state;
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const z2 = asNodeId('z2');
    const host = new ContainerHost(s, z2, new Map([['none', retag as never]]));
    const e = new DragEngine(s);
    e.addDropTarget(z2, at(SQUARE));
    e.tryBegin(asNodeId(sourceId));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(accepted);
    e.drop();
    expect(s.truth.getNode(asNodeId(sourceId))).toMatchObject({
      kind: 'tool',
      membership: { parentId: accepted ? 'z2' : 'z1' },
    });
    host.destroy();
  });

  it.each(['open', 'replace'] as const)(
    'keeps pre-drop admission when a landing hook would %s the destination',
    (change) => {
      const s = acceptsStore(change === 'open' ? false : { kinds: ['tool'] });
      const source = asNodeId('p');
      const target = asNodeId('z2');
      const overflow = asNodeId('overflow');
      s.registerNode(createNode({ id: overflow, container: { strategyId: 'none', config: {} } }));
      const strategy: LayoutStrategy<unknown> = {
        name: 'rewrite-destination',
        land: ({ store, state }) => {
          if (change === 'open') s.updateContainerConfig(target, { accepts: null });
          else {
            store.moveNode(source, overflow);
            store.unregisterNode(target);
            store.registerNode(
              createNode({ id: target, container: { strategyId: 'none', config: {} } }),
            );
            s.showNode(target);
          }
          return state;
        },
        layout: () => ({ placements: new Map(), affordances: [] }),
      };
      const host = new ContainerHost(s, target, new Map([['none', strategy as never]]));
      const engine = new DragEngine(s);
      engine.addDropTarget(target, at(SQUARE));
      expect(engine.tryBegin(source)).toBe(true);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(false);
      engine.drop({ x: 50, y: 50 });
      expect(s.truth.getParent(source)?.id).toBe('z1');
      host.destroy();
    },
  );

  it.each([false, true])(
    'refuses a landing hook that removes its source (replace=%s)',
    (replace) => {
      const s = acceptsStore({ kinds: ['panel'] });
      const source = asNodeId('p');
      const target = asNodeId('z2');
      const strategy: LayoutStrategy<unknown> = {
        name: 'remove-arrival',
        land: ({ store, state }) => {
          store.unregisterNode(source);
          if (replace)
            store.registerNode(createNode({ id: source, parentId: target, kind: 'panel' }));
          return state;
        },
        layout: () => ({ placements: new Map(), affordances: [] }),
      };
      const host = new ContainerHost(s, target, new Map([['none', strategy as never]]));
      const engine = new DragEngine(s);
      engine.addDropTarget(target, at(SQUARE));
      const original = s.truth.getNode(source);
      expect(engine.tryBegin(source)).toBe(true);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(false);
      expect(engine.previewOutcome).toBeUndefined();
      engine.drop();
      expect(s.truth.getNode(source)).toBe(original);
      host.destroy();
    },
  );

  it.each(['close', 'open', 'replace'] as const)(
    'checks the receiving container’s own admission when landing hooks %s intake',
    (change) => {
      const store = acceptsStore(undefined);
      const source = asNodeId('p');
      const inbox = asNodeId('z2');
      const alternate = asNodeId('alternate');
      store.registerNode(
        createNode({
          id: alternate,
          container: {
            strategyId: 'alternate',
            config: change === 'open' ? { accepts: false } : {},
          },
        }),
      );
      store.showNode(alternate);
      const layout = () => ({ placements: new Map(), affordances: [] });
      const receiver = new ContainerHost(
        store,
        alternate,
        new Map([
          [
            'alternate',
            {
              name: 'receiver',
              layout,
              land: ({ state }: { state: unknown }) => {
                if (change !== 'replace')
                  store.updateContainerConfig(alternate, {
                    accepts: change === 'close' ? false : null,
                  });
                return state;
              },
            } as never,
          ],
        ]),
      );
      const originalInbox = store.truth.getNode(inbox)?.lifecycle;
      const routing = new ContainerHost(
        store,
        inbox,
        new Map([
          [
            'none',
            {
              name: 'routing',
              layout,
              land: ({ state }: { state: unknown }) => {
                if (store.truth.getNode(inbox)?.lifecycle !== originalInbox) return state;
                store.moveNode(source, alternate);
                if (change === 'replace') {
                  store.unregisterNode(inbox);
                  store.registerNode(
                    createNode({
                      id: inbox,
                      container: { strategyId: 'none', config: { accepts: false } },
                    }),
                  );
                  store.showNode(inbox);
                  store.moveNode(source, inbox);
                }
                return state;
              },
            } as never,
          ],
        ]),
      );
      const engine = new DragEngine(store);
      engine.addDropTarget(inbox, at(SQUARE));
      expect(engine.tryBegin(source)).toBe(true);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(change === 'close');
      engine.drop();
      expect(store.truth.getParent(source)?.id).toBe(change === 'close' ? alternate : 'z1');
      receiver.destroy();
      routing.destroy();
    },
  );

  it('invalidates a reused trial when a redirected container changes strategy', () => {
    const s = acceptsStore(undefined);
    const source = asNodeId('p');
    const target = asNodeId('z2');
    const alternate = asNodeId('alternate');
    s.registerNode(
      createNode({ id: alternate, container: { strategyId: 'alternate', config: {} } }),
    );
    const layout = () => ({ placements: new Map(), affordances: [] });
    const routing: LayoutStrategy<unknown> = {
      name: 'routing',
      layout,
      land: ({ store, state }) => {
        store.moveNode(source, alternate);
        return state;
      },
    };
    const host = new ContainerHost(s, target, new Map([['none', routing as never]]));
    const accepting = { name: 'accepting', layout, canAccept: () => true };
    const refusing = { name: 'refusing', layout, canAccept: () => false };
    let alternateStrategy = accepting;
    const engine = new DragEngine(s, {
      getStrategy: (id) => (id === 'alternate' ? alternateStrategy : undefined),
    });
    engine.addDropTarget(target, at(SQUARE));
    expect(engine.tryBegin(source)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    alternateStrategy = refusing;
    engine.updateHoverByPoint(51, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    host.destroy();
  });

  it('kinds refuses a source with no kind', () => {
    const s = acceptsStore({ kinds: ['panel'] });
    s.registerNode(createNode({ focus: true, id: asNodeId('bare'), parentId: asNodeId('z1') }));
    expect(hover(s, 'bare')).toBe(false);
  });

  it.each(['panel', 'tool'])('applies the receiving filter to a new %s sibling', (kind) => {
    const store = acceptsStore({ max: 1 });
    const destination = asNodeId('z2');
    store.unregisterNode(asNodeId('a'));
    store.unregisterNode(asNodeId('b'));
    const companion = asNodeId('companion');
    const strategy: LayoutStrategy<unknown> = {
      name: 'companion',
      layout: () => ({ placements: new Map(), affordances: [] }),
      land: ({ store, state }) => {
        store.registerNode(createNode({ id: companion, kind, parentId: destination }));
        store.showNode(companion);
        return state;
      },
    };
    const host = new ContainerHost(store, destination, new Map([['none', strategy]]), {
      includeChild: (child) => child.kind === 'panel',
    });
    try {
      host.setViewport({ w: 100, h: 100 });
      expect(hover(store, 'p')).toBe(kind === 'tool');
    } finally {
      host.destroy();
    }
  });

  it('max admits a drop that reaches it', () => {
    expect(hover(acceptsStore({ max: 3 }), 'p')).toBe(true);
  });

  it('max refuses a drop that would pass it', () => {
    expect(hover(acceptsStore({ max: 2 }), 'p')).toBe(false);
  });

  it('max counts only visible children', () => {
    const s = acceptsStore({ max: 2 });
    s.hideNode(asNodeId('b'));
    expect(hover(s, 'p')).toBe(true);
  });

  it('leaves capacity for a drop when another child has never been shown', () => {
    const s = acceptsStore({ max: 3 });
    s.registerNode(createNode({ id: asNodeId('mounted'), parentId: asNodeId('z2') }));
    expect(hover(s, 'p')).toBe(true);
  });

  it('max lets a container already over it reorder its own children', () => {
    expect(hover(acceptsStore({ max: 1 }), 'a')).toBe(true);
  });

  it.each([
    { kind: 'stack', ontoId: 'a' },
    { kind: 'split', ontoId: 'a', axis: 'y', edge: 'end' },
  ] as const)('max lets a container already over it take a $kind from elsewhere', (intent) => {
    const s = acceptsStore({ max: 1 });
    expect(hover(s, 'p', { getDropIntent: () => ({ kind: 'insert', index: 0 }) })).toBe(false);
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE, { getDropIntent: () => intent }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.getContainerView(asNodeId('z2'))?.childOrder).toHaveLength(2);
    expect(s.truth.getAncestors(asNodeId('p')).map(({ id }) => id)).toContain('z2');
  });

  it('max of a hovered container over it lets a wrap inside its descendant through', () => {
    const s = acceptsStore({ max: 1 });
    s.registerNode(
      createNode({
        id: asNodeId('inner'),
        parentId: asNodeId('z2'),
        container: { strategyId: 'none', config: {} },
      }),
    );
    s.showNode(asNodeId('inner'));
    s.moveNode(asNodeId('a'), asNodeId('inner'));
    expect(hover(s, 'p', { getDropIntent: () => ({ kind: 'stack', ontoId: 'a' }) })).toBe(true);
  });

  it('max still counts a tab a stack join adds', () => {
    const s = acceptsStore({ max: 2 });
    s.setStrategy(asNodeId('z2'), 'stack');
    expect(hover(s, 'p', { getDropIntent: () => ({ kind: 'stack', ontoId: 'a' }) })).toBe(false);
  });

  it('kinds and max both have to pass', () => {
    expect(hover(acceptsStore({ kinds: ['tool'], max: 2 }), 't')).toBe(false);
    expect(hover(acceptsStore({ kinds: ['tool'], max: 3 }), 't')).toBe(true);
  });

  it('refuses before acceptPolicy, which cannot override it', () => {
    let calls = 0;
    const accepted = hover(acceptsStore(false), 'p', {
      acceptPolicy: () => {
        calls += 1;
        return true;
      },
    });
    expect(accepted).toBe(false);
    expect(calls).toBe(0);
  });

  it('leaves acceptPolicy free to refuse what accepts admits', () => {
    const accepted = hover(acceptsStore({ kinds: ['panel'] }), 'p', { acceptPolicy: () => false });
    expect(accepted).toBe(false);
  });

  it('lock.accept refuses first', () => {
    const s = acceptsStore({ kinds: ['panel'] });
    s.setLock(asNodeId('z2'), { accept: true });
    expect(hover(s, 'p')).toBe(false);
  });

  it('passes equivalent child lists to the policy and strategy without sharing the policy copy', () => {
    const s = acceptsStore({ max: 5 });
    const seen: (readonly { id: string }[])[] = [];
    const strategy: LayoutStrategy<unknown, string, unknown> = {
      name: 'probe',
      canAccept: (items) => {
        seen.push(items);
        return true;
      },
      layout: () => ({ placements: new Map(), affordances: [] }),
    };
    const e = new DragEngine(s, { getStrategy: () => strategy });
    e.addDropTarget(
      asNodeId('z2'),
      at(SQUARE, {
        acceptPolicy: (ctx) => {
          seen.push(ctx.items);
          return undefined;
        },
      }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    expect(seen.map((items) => items.length)).toEqual([3, 3]);
    const [policyItems, strategyItems] = seen;
    expect(policyItems).toEqual(strategyItems);
    expect(policyItems).not.toBe(strategyItems);
  });

  it('builds no child list for false or kinds alone', () => {
    for (const accepts of [false, { kinds: ['panel'] }]) {
      const s = acceptsStore(accepts);
      const e = new DragEngine(s);
      e.addDropTarget(asNodeId('z2'), at(SQUARE));
      e.tryBegin(asNodeId('p'));
      const spy = vi.spyOn(s.truth, 'getNode');
      e.updateHoverByPoint(50, 50);
      expect(spy).not.toHaveBeenCalledWith(asNodeId('a'));
      expect(spy).not.toHaveBeenCalledWith(asNodeId('b'));
    }
  });

  it('traces which rule refused', () => {
    configureTrace('dnd');
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      hover(acceptsStore({ kinds: ['panel'] }), 't');
      hover(acceptsStore({ max: 2 }), 'p');
      const lines = log.mock.calls.map((c) => c.join(' '));
      expect(lines.some((l) => l.includes('accepts.kinds') && l.includes("'tool'"))).toBe(true);
      expect(lines.some((l) => l.includes('accepts.max') && l.includes('3 > 2'))).toBe(true);
    } finally {
      log.mockRestore();
      configureTrace(null);
    }
  });
});

describe('DragEngine — lock.arrange', () => {
  // concepts.md: `arrange` never gates a drag reorder; `lock.move` on the children does.
  it('still lets a reorder within an arrange-locked parent through', () => {
    const s = openStore();
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId('q'), parentId: asNodeId('z1') }),
    );
    s.showNode(asNodeId('p'));
    s.showNode(asNodeId('q'));
    s.setLock(asNodeId('z1'), { arrange: true });
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z1'), at(SQUARE, { getInsertionIndex: () => 1 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.truth.getNode(asNodeId('z1'))?.container?.childOrder).toEqual(['q', 'p']);
  });

  it('still lets the source leave an arrange-locked parent', () => {
    const s = openStore();
    s.setLock(asNodeId('z1'), { arrange: true });
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z2'), at(SQUARE));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
  });
});

describe('DragEngine — refusal traces', () => {
  it('logs each refusal once per drag, however many samples repeat it', () => {
    const capture = captureTrace('dnd');
    const e = engineWith(fullStore(), {});
    for (let i = 0; i < 5; i++) e.updateHoverByPoint(50 + i, 50);
    expect(capture.matching(/REJECT/)).toHaveLength(1);
    e.cancel();
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(capture.matching(/REJECT/)).toHaveLength(2);
  });
});

it('reports a drop that committed as one when its listeners loop', () => {
  const store = new Store();
  const [from, to, pane] = ['from', 'to', 'pane'].map(asNodeId) as [NodeId, NodeId, NodeId];
  for (const id of [from, to])
    store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: pane, parentId: from }));
  for (const id of [from, to, pane]) store.showNode(id);
  let n = 0;
  store.events.on('node.moved', () => store.patchPlacement(pane, { n: ++n }));
  store.events.on('node.placementChanged', () => store.patchPlacement(pane, { n: ++n }));
  const engine = new DragEngine(store);
  engine.addDropTarget(to, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
  engine.tryBegin(pane);
  configureTrace('dnd');
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  try {
    engine.drop({ x: 50, y: 50 });
    const lines = log.mock.calls.map((call) => call.join(' '));
    expect(lines.some((line) => line.includes('event-loop') || line.includes('listeners'))).toBe(
      true,
    );
    expect(lines.filter((line) => line.includes('cancel ('))).toEqual([]);
  } finally {
    log.mockRestore();
    configureTrace(null);
  }
  expect(n).toBeGreaterThan(1);
  expect(store.truth.getParent(pane)?.id).toBe(to);
  expect(engine.state()).toBeNull();
});

it.each([false, true])('admits the survivor from its mounted slot (throttled: %s)', (throttled) => {
  const clock = new FakeClock();
  const store = departureStore(
    'autoUnsplit',
    ['survivor'],
    throttled ? new Store({ clock, throttle: { notifyMs: 100 } }) : new Store(),
  );
  store.flushNow();
  const host = new ContainerHost(store, DEPARTURE_ROOT, new Map([['desktop', desktopStrategy()]]), {
    includeChild: ({ id }) => id === DEPARTURE_GROUP,
  });
  host.setViewport({ w: 400, h: 300 });
  const engine = new DragEngine(store);
  engine.addDropTarget(
    DEPARTURE_ROOT,
    at(SQUARE, {
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
      acceptPolicy: ({ items }) => items.length === 2,
    }),
  );
  try {
    expect(engine.tryBegin(DEPARTURE_SOURCE)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(store.truth.getParent(DEPARTURE_SOURCE)?.id).toBe(DEPARTURE_ROOT);
  } finally {
    host.destroy();
  }
});

it.each([
  { optIn: false, edge: true, reorder: false, wraps: false },
  { optIn: true, edge: false, reorder: false, wraps: false },
  { optIn: true, edge: true, reorder: true, wraps: false },
  { optIn: true, edge: true, reorder: false, wraps: true },
])('previews the same insertion wrapper that commits (%j)', ({ optIn, edge, reorder, wraps }) => {
  const store = fullStore();
  const target = asNodeId('z2');
  const source = asNodeId('p');
  store.updateContainerConfig(target, {
    drop: { wrapInsert: optIn, wrap: { strategyId: 'stack', autoPrune: true } },
  });
  if (reorder) store.moveNode(source, target);
  const engine = new DragEngine(store);
  engine.addDropTarget(
    target,
    at(SQUARE, {
      getDropIntent: () => ({
        kind: 'insert',
        index: 0,
        ...(edge ? { [WRAPPED_INSERT_EDGE]: true } : {}),
      }),
    }),
  );
  expect(engine.tryBegin(source)).toBe(true);
  engine.updateHoverByPoint(50, 50);
  const projected = engine.previewOutcome?.reader.getParent(source);
  expect(projected).toBeDefined();
  expect(projected?.id === target).toBe(!wraps);
  if (wraps) expect(projected?.container).toMatchObject({ strategyId: 'stack', autoPrune: true });
  engine.drop();
  expect(store.truth.getParent(source)?.id).toBe(projected?.id);
});

it('counts the natural size borrowed by a wrapped insertion', () => {
  const store = fullStore();
  const target = asNodeId('z2');
  const source = asNodeId('p');
  const sourceParent = store.truth.getParent(source)!.id;
  const natural = { w: 120, h: 80 };
  store.setHints(source, { sizing: { w: 'content' } });
  store.updateContainerConfig(target, {
    drop: { wrapInsert: true, wrap: { strategyId: 'stack', autoPrune: true } },
  });
  const policy = vi.fn(({ items }: { items: readonly LayoutItem[] }) =>
    items.some((item) => item.natural?.w === natural.w),
  );
  const engine = new DragEngine(store, {
    naturalSizeOf: (parent, child) =>
      parent === sourceParent && child === source ? natural : undefined,
  });
  engine.addDropTarget(
    target,
    at(SQUARE, {
      getDropIntent: () => ({ kind: 'insert', index: 0, [WRAPPED_INSERT_EDGE]: true }),
      acceptPolicy: policy,
    }),
  );
  expect(engine.tryBegin(source)).toBe(true);
  engine.updateHoverByPoint(50, 50);
  expect(policy).toHaveBeenCalled();
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();
  expect(store.truth.getParent(source)?.id).not.toBe(sourceParent);
});

it('selects the configured fallback on a plain insert out of a headless stack', () => {
  const store = fullStore();
  const parent = asNodeId('z1');
  const target = asNodeId('z2');
  const source = asNodeId('p');
  const successor = asNodeId('next');
  store.setStrategy(parent, 'custom-tabs');
  store.updateContainerConfig(parent, { fallback: 'next', activeId: source });
  for (const id of [asNodeId('first'), successor]) {
    store.registerNode(createNode({ id, parentId: parent }));
    store.showNode(id);
  }
  store.setChildOrder(parent, [asNodeId('first'), source, successor]);
  const engine = new DragEngine(store, {
    getStrategy: (id) => (id === 'custom-tabs' ? stackStrategy : undefined),
  });
  engine.addDropTarget(target, at(SQUARE, { getInsertionIndex: () => 0 }));

  expect(engine.tryBegin(source)).toBe(true);
  engine.updateHoverByPoint(50, 50);
  expect(engine.previewOutcome?.reader.getNode(parent)?.container?.config).toMatchObject({
    activeId: successor,
  });
  engine.drop();
  expect(store.truth.getNode(parent)?.container?.config).toMatchObject({ activeId: successor });
});

it('measures and releases a pinned pane entering a new insert wrapper', () => {
  const store = fullStore();
  const parent = asNodeId('z1');
  const target = asNodeId('z2');
  const source = asNodeId('p');
  store.setStrategy(parent, 'strip');
  store.setPinned(source, 0);
  store.setHints(source, { sizing: { w: 'content' } });
  store.updateContainerConfig(target, {
    drop: { wrapInsert: true, wrap: { strategyId: 'stack' } },
  });
  const natural = { w: 120, h: 80 };
  const engine = new DragEngine(store, {
    naturalSizeOf: (slot, child) => (slot === parent && child === source ? natural : undefined),
  });
  engine.addDropTarget(
    target,
    at(SQUARE, {
      getDropIntent: () => ({ kind: 'insert', index: 0, [WRAPPED_INSERT_EDGE]: true }),
      acceptPolicy: ({ items }) => items[0]?.natural?.w === natural.w,
    }),
  );
  expect(engine.tryBegin(source)).toBe(true);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.drop();
  expect(store.truth.getParent(source)?.container?.strategyId).toBe('stack');
  expect(store.getPlacement(source).pinned).toBeFalsy();
});
