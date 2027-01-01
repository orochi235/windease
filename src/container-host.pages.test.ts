import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { HistoryController } from './history.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { type PageState, pageStrategy } from './layout/page.js';
import { shelfStrategy } from './layout/shelf.js';
import { stackStrategy } from './layout/stack.js';
import { warp } from './layout/warp.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { deserialize, serialize } from './snapshot/index.js';
import { Store } from './store/index.js';
import { floatNode } from './tear.js';
import { commitDrop, withDropOutcome } from './test-utils/drop-outcome.js';
import { FakeClock } from './test-utils/fake-clock.js';

const REGISTRY: StrategyRegistry = new Map([
  ['page', pageStrategy(gridStrategy) as never],
  ['grid', gridStrategy as never],
]);
const DESK = asNodeId('desk');
const OTHER = asNodeId('other');

function build(s = new Store()): Store {
  s.registerNode(createNode({ id: DESK, container: { strategyId: 'page', config: { pages: 3 } } }));
  s.registerNode(createNode({ id: OTHER, container: { strategyId: 'grid', config: {} } }));
  const child = (id: string, parentId: NodeId, placement?: Record<string, unknown>) => {
    s.registerNode(createNode({ id: asNodeId(id), parentId, focus: true, placement }));
    s.showNode(asNodeId(id));
  };
  child('a', DESK, { page: 0 });
  child('b', DESK, { page: 1 });
  child('stray', OTHER, { page: 2 });
  return s;
}

function host(store: Store): ContainerHost {
  const h = new ContainerHost(store, DESK, REGISTRY);
  h.setViewport({ w: 200, h: 200 });
  return h;
}

const page = (store: Store) =>
  (store.getContainerState(DESK) as PageState<unknown> | undefined)?.page;
const shown = (h: ContainerHost) => [...h.layout().placements.keys()];

it('lands a tab from another page in its existing stack and undoes it in one step', () => {
  const store = build();
  store.updateContainerConfig(DESK, { mode: 'assigned', inner: { activeId: asNodeId('a') } });
  const strategy = pageStrategy(stackStrategy);
  const land = vi.fn(strategy.land);
  const registry: StrategyRegistry = new Map([['page', { ...strategy, land } as never]]);
  const h = new ContainerHost(store, DESK, registry);
  h.setViewport({ w: 200, h: 200 });
  const history = new HistoryController<ReturnType<typeof serialize>>();
  const a = asNodeId('a');
  const b = asNodeId('b');
  try {
    h.layout();
    history.push(serialize(store));
    store.stackNodes(b, a, { id: asNodeId('wrapper') });
    expect(store.truth.getParent(b)?.id).toBe(DESK);
    expect(store.truth.getPlacement(b).page).toBe(0);
    expect(shown(h)).toContain(b);
    expect(land).toHaveBeenCalledOnce();
    history.push(serialize(store));
    const back = history.undo();
    expect(back).toBeDefined();
    deserialize(store, back!);
    expect(store.truth.getPlacement(b).page).toBe(1);
    store.patchPlacement(b, { page: 0 });
    store.stackNodes(b, a, { id: asNodeId('unused') });
    expect(land).toHaveBeenCalledOnce();
  } finally {
    h.destroy();
  }
});

it('uses measured flowed-page cards as focus successors', () => {
  const store = new Store();
  const outside = asNodeId('outside');
  store.registerNode(createNode({ id: outside, focus: true }));
  store.showNode(outside);
  store.registerNode(
    createNode({ id: DESK, container: { strategyId: 'page', config: { mode: 'flowed' } } }),
  );
  store.showNode(DESK);
  const cards = ['a', 'b'].map(asNodeId);
  for (const id of cards) {
    store.registerNode(
      createNode({
        id,
        parentId: DESK,
        focus: true,
        hints: { sizing: { w: 'content', h: 'content' } },
      }),
    );
    store.showNode(id);
  }
  const h = new ContainerHost(
    store,
    DESK,
    new Map([['page', pageStrategy(shelfStrategy) as never]]),
  );
  try {
    h.setViewport({ w: 100, h: 100 });
    for (const id of cards) h.setNaturalSize(id, { w: 60, h: 60 });
    h.command({ type: 'next' });
    expect(shown(h)).toEqual(['b']);
    store.focusNode(outside);
    store.hideNode(outside);
    expect(store.truth.focusedId).toBe(asNodeId('b'));
  } finally {
    h.destroy();
  }
});

it.each(['flat floating', 'wrapped floating'] as const)(
  'keeps an arrival on its assigned outer page through %s',
  (wrapper) => {
    const store = build();
    const floating = floatingStrategy(pageStrategy(gridStrategy));
    const flat = wrapper === 'flat floating';
    const strategy = pageStrategy(flat ? floating : warp(floating, []));
    const inner = flat ? { mode: 'assigned' } : { inner: { mode: 'assigned' } };
    store.updateContainerConfig(DESK, { inner });
    const h = new ContainerHost(store, DESK, new Map([['page', strategy as never]]));
    try {
      h.setViewport({ w: 200, h: 200 });
      h.command({ type: 'next' });
      const arrival = asNodeId('stray');
      store.moveNode(arrival, DESK);
      expect(store.truth.getNode(arrival)?.membership?.placement.page).toBe(1);
      expect(shown(h)).toContain(arrival);
    } finally {
      h.destroy();
    }
  },
);

it('does not move focus to a withheld flowed page after hiding a focused tile', () => {
  const store = new Store();
  store.registerNode(
    createNode({
      id: DESK,
      container: {
        strategyId: 'page',
        config: { mode: 'flowed', inner: { cols: 2, maxItems: 2 } },
      },
    }),
  );
  for (const name of ['a', 'b', 'c', 'd']) {
    const id = asNodeId(name);
    store.registerNode(createNode({ id, parentId: DESK, focus: name !== 'd' }));
    store.showNode(id);
  }
  const h = host(store);
  try {
    h.command({ type: 'next' });
    expect(shown(h)).toEqual(['c', 'd']);
    store.focusNode(asNodeId('c'));
    expect(store.focusedId).toBe('c');
    store.hideNode(asNodeId('c'));
    expect(shown(h)).toEqual(['d']);
    expect(store.focusedId).toBeNull();
  } finally {
    h.destroy();
  }
});

describe('ContainerHost.command', () => {
  it('counts pages from live children before their placement publishes', () => {
    const clock = new FakeClock();
    const store = build(new Store({ throttle: { notifyMs: 100 }, clock }));
    const next = asNodeId('b');
    store.updateContainerConfig(DESK, { pages: undefined });
    store.patchPlacement(next, { page: 0 });
    store.flushNow();
    const h = host(store);
    expect(shown(h)).toEqual(['a', 'b']);

    store.patchPlacement(next, { page: 1 });
    expect(store.getNode(next)?.membership?.placement.page).toBe(0);
    h.command({ type: 'next' });

    expect(store.truth.getNode(DESK)?.container?.state).toMatchObject({ page: 1 });
    clock.advance(100);
    expect(shown(h)).toEqual(['b']);
    h.destroy();
  });

  it('switches the page a strategy shows and stores it', () => {
    const store = build();
    const h = host(store);
    expect(shown(h)).toEqual(['a']);
    h.command({ type: 'next' });
    expect(page(store)).toBe(1);
    expect(shown(h)).toEqual(['b']);
    h.destroy();
  });

  it('ignores commands and arrivals while CSS flow owns the arrangement', () => {
    const store = build();
    const h = host(store);
    h.command({ type: 'next' });
    store.setHints(DESK, { render: 'flow' });

    h.command({ type: 'next' });
    store.moveNode(asNodeId('stray'), DESK);

    expect(page(store)).toBe(1);
    expect(store.getPlacement(asNodeId('stray')).page).toBe(2);
    h.destroy();
  });

  it('is refused under lock.arrange', () => {
    const store = build();
    store.setLock(DESK, { arrange: true });
    const h = host(store);
    h.command({ type: 'next' });
    expect(page(store)).toBeUndefined();
    h.destroy();
  });

  it('does nothing on a strategy with no command', () => {
    const store = build();
    const h = new ContainerHost(store, OTHER, REGISTRY);
    h.setViewport({ w: 200, h: 200 });
    h.command({ type: 'next' });
    expect(store.getContainerState(OTHER)).toBeUndefined();
    h.destroy();
  });

  it('checks occupied cells against the currently published page', () => {
    const clock = new FakeClock();
    const store = build(new Store({ throttle: { notifyMs: 100 }, clock }));
    store.unregisterNode(asNodeId('b'));
    store.flushNow();
    const h = host(store);
    const point = { x: 10, y: 10 };
    expect(shown(h)).toEqual(['a']);
    expect(h.cellAt(point)).toBeUndefined();

    store.setContainerState(DESK, { page: 1 });
    expect(shown(h)).toEqual(['a']);
    expect(h.cellAt(point)).toBeUndefined();
    clock.advance(100);

    expect(shown(h)).toEqual([]);
    expect(h.cellAt(point)).toEqual({ col: 0, row: 0 });
    h.destroy();
  });

  it('undoes as one step, like any container state write', () => {
    const store = build();
    const history = new HistoryController<ReturnType<typeof serialize>>();
    history.push(serialize(store));
    const h = host(store);
    h.command({ type: 'page', to: 2 });
    history.push(serialize(store));
    const back = history.undo();
    if (back) deserialize(store, back);
    expect(page(store)).toBeUndefined();
    h.destroy();
  });
});

describe('ContainerHost land', () => {
  it('keeps an arrival on the page assigned by the outermost assigned pager', () => {
    const store = build();
    const strategy = pageStrategy(pageStrategy(gridStrategy));
    store.updateContainerConfig(DESK, {
      inner: { mode: 'assigned', inner: { cols: 2, maxItems: 2 } },
    });
    store.setContainerState(DESK, { page: 1, inner: { page: 0 } });
    const h = new ContainerHost(store, DESK, new Map([['page', strategy as never]]));
    h.setViewport({ w: 200, h: 200 });
    try {
      store.moveNode(asNodeId('stray'), DESK);
      expect(store.getPlacement(asNodeId('stray'))?.page).toBe(1);
      expect(shown(h)).toEqual(['b', 'stray']);
    } finally {
      h.destroy();
    }
  });

  it('forwards a flowed arrival before the host measures its viewport', () => {
    const store = build();
    store.updateContainerConfig(DESK, { mode: 'flowed' });
    const calls: unknown[] = [];
    const inner: LayoutStrategy = {
      name: 'requires-viewport',
      layout({ container }) {
        if (!(container.w > 0 && container.h > 0)) throw new Error('viewport required');
        return { placements: new Map(), affordances: [] };
      },
      land({ ids, container, items }) {
        calls.push({ ids, container, items: items.map(({ id }) => id) });
      },
    };
    const h = new ContainerHost(store, DESK, new Map([['page', pageStrategy(inner) as never]]));
    try {
      store.moveNode(asNodeId('stray'), DESK);
      expect(calls).toEqual([
        { ids: ['stray'], container: null, items: expect.arrayContaining(['a', 'b']) },
      ]);
    } finally {
      h.destroy();
    }
  });

  it('assigns an arrival to the current page before the host measures', () => {
    const store = build();
    const inner: LayoutStrategy = {
      name: 'requires-viewport',
      layout({ container }) {
        if (!(container.w > 0 && container.h > 0)) throw new Error('viewport required');
        return { placements: new Map(), affordances: [] };
      },
    };
    const h = new ContainerHost(store, DESK, new Map([['page', pageStrategy(inner) as never]]));
    try {
      store.setContainerState(DESK, { page: 1 });
      store.moveNode(asNodeId('stray'), DESK);
      expect(store.truth.getNode(asNodeId('stray'))?.membership?.placement.page).toBe(1);
    } finally {
      h.destroy();
    }
  });

  it('repositions the only floating window on the currently shown page', () => {
    const store = build();
    const strategy = pageStrategy(desktopStrategy());
    store.updateContainerConfig(DESK, { pages: undefined });
    store.setContainerState(DESK, { ...strategy.initialState([]), page: 1 });
    floatNode(store, strategy as never, asNodeId('b'), DESK, { at: { x: 34, y: 45 } });
    expect(store.getPlacement(asNodeId('b'))).toMatchObject({ page: 1, x: 34, y: 45 });
  });

  it('puts a child moved in from another parent on the page shown', () => {
    const store = build();
    const h = host(store);
    h.command({ type: 'page', to: 1 });
    store.moveNode(asNodeId('stray'), DESK);
    expect(store.getNode(asNodeId('stray'))?.membership?.placement.page).toBe(1);
    expect(shown(h)).toEqual(['b', 'stray']);
    h.destroy();
  });

  it('still settles other hosts when a landing hook throws', () => {
    const store = build();
    const moving = asNodeId('stray');
    const broken: LayoutStrategy = {
      name: 'broken',
      layout: () => ({ placements: new Map(), affordances: [] }),
      land() {
        throw new Error('bad landing');
      },
    };
    const first = new ContainerHost(store, DESK, new Map([['page', broken as never]]));
    const second = host(store);
    second.command({ type: 'page', to: 1 });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      store.moveNode(moving, DESK);
      expect(error).toHaveBeenCalled();
      expect(store.getPlacement(moving).page).toBe(1);
    } finally {
      error.mockRestore();
      second.destroy();
      first.destroy();
    }
  });

  it.each(['single', 'batch'] as const)(
    'lands a %s move after an observer settles its transit machine early',
    (mode) => {
      const store = build();
      const moving = asNodeId('stray');
      const h = host(store);
      h.command({ type: 'page', to: 1 });
      const transit = store.truth.getNode(moving)?.membership?.transit;
      transit?.subscribe((state) => {
        if (state === 'claiming') transit.send('settle');
      });

      if (mode === 'single') store.moveNode(moving, DESK);
      else store.moveNodes([moving], DESK);

      expect(store.getPlacement(moving).page).toBe(1);
      expect(shown(h)).toEqual(['b', moving]);
      h.destroy();
    },
  );

  it('assigns arrivals to the page clamped against the residents this host shows', () => {
    const store = build();
    const excluded = asNodeId('b');
    const arrival = asNodeId('stray');
    store.updateContainerConfig(DESK, { pages: undefined });
    store.patchPlacement(excluded, { page: 3 });
    store.setContainerState(DESK, { page: 3 });
    const h = new ContainerHost(store, DESK, REGISTRY, {
      includeChild: (child) => child.id !== excluded,
    });
    h.setViewport({ w: 200, h: 200 });
    expect(shown(h)).toEqual(['a']);

    store.moveNode(arrival, DESK);

    expect(store.getPlacement(arrival).page).toBe(0);
    expect(shown(h)).toEqual(['a', arrival]);
    h.destroy();
  });

  it.each([true, false])(
    'lands on the page shown by either host (filtered first: %s)',
    (filteredFirst) => {
      const store = build();
      const excluded = asNodeId('b');
      const arrival = asNodeId('stray');
      store.updateContainerConfig(DESK, { pages: undefined });
      store.patchPlacement(excluded, { page: 3 });
      store.setContainerState(DESK, { page: 3 });
      const makeHost = (filtered: boolean) => {
        const host = new ContainerHost(store, DESK, REGISTRY, {
          ...(filtered ? { includeChild: ({ id }: { id: string }) => id !== excluded } : {}),
        });
        host.setViewport({ w: 200, h: 200 });
        return host;
      };
      const first = makeHost(filteredFirst);
      const second = makeHost(!filteredFirst);

      store.moveNode(arrival, DESK);

      expect(store.getPlacement(arrival).page).toBe(3);
      expect(shown(first)).toContain(arrival);
      expect(shown(second)).toContain(arrival);
      first.destroy();
      second.destroy();
    },
  );

  it('clamps an arrival page after its former group auto-prunes', () => {
    const store = build();
    const group = asNodeId('pruned');
    const arrival = asNodeId('stray');
    store.updateContainerConfig(DESK, { pages: undefined });
    store.unregisterNode(asNodeId('b'));
    store.registerNode(
      createNode({
        id: group,
        parentId: DESK,
        placement: { page: 2 },
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    store.showNode(group);
    store.moveNode(arrival, group);
    const h = host(store);
    h.command({ type: 'page', to: 2 });

    store.moveNode(arrival, DESK);

    expect(store.truth.getNode(group)).toBeUndefined();
    expect(store.getPlacement(arrival).page).toBe(0);
    h.destroy();
  });

  it('lands a throttled desktop icon on the page shown by the inner strategy', () => {
    const clock = new FakeClock();
    const store = build(new Store({ throttle: { notifyMs: 100 }, clock }));
    store.setStrategy(DESK, 'desktop');
    store.updateContainerConfig(DESK, { pages: 3, mode: 'assigned' });
    for (const id of ['a', 'b', 'stray']) store.patchPlacement(asNodeId(id), { icon: true });
    store.flushNow();
    const strategy = desktopStrategy(pageStrategy(gridStrategy));
    const h = new ContainerHost(store, DESK, new Map([['desktop', strategy as never]]));
    h.setViewport({ w: 200, h: 200 });
    h.command({ type: 'page', to: 1 });

    store.moveNode(asNodeId('stray'), DESK);

    expect(store.truth.getNode(asNodeId('stray'))?.membership?.placement.page).toBe(1);
    h.destroy();
  });

  it('leaves the page of a child registered with one', () => {
    const store = build();
    const h = host(store);
    store.registerNode(
      createNode({ id: asNodeId('late'), parentId: DESK, focus: true, placement: { page: 2 } }),
    );
    expect(store.getNode(asNodeId('late'))?.membership?.placement.page).toBe(2);
    h.destroy();
  });

  it('leaves a reorder within the container alone', () => {
    const store = build();
    const h = host(store);
    h.command({ type: 'page', to: 1 });
    store.reorderInParent(asNodeId('a'), 1);
    expect(store.getNode(asNodeId('a'))?.membership?.placement.page).toBe(0);
    h.destroy();
  });

  it('lands each of a multi-node move', () => {
    const store = build();
    store.registerNode(createNode({ id: asNodeId('s2'), parentId: OTHER, focus: true }));
    const h = host(store);
    h.command({ type: 'page', to: 2 });
    store.moveNodes([asNodeId('stray'), asNodeId('s2')], DESK);
    expect(store.getNode(asNodeId('stray'))?.membership?.placement.page).toBe(2);
    expect(store.getNode(asNodeId('s2'))?.membership?.placement.page).toBe(2);
    h.destroy();
  });

  it('runs the current strategy for an arrival before a pending publish', () => {
    const clock = new FakeClock();
    const store = build(new Store({ throttle: { notifyMs: 100 }, clock }));
    clock.advance(100);
    store.setStrategy(DESK, 'grid', {});
    clock.advance(100);
    const h = host(store);
    store.setStrategy(DESK, 'page');
    store.moveNode(asNodeId('stray'), DESK);
    expect(store.truth.getNode(asNodeId('stray'))?.membership?.placement.page).toBe(0);
    h.destroy();
  });

  it('lands a batch on the clamped page even when everyone arrives from a higher page', () => {
    const store = build();
    const h = host(store);
    store.updateContainerConfig(DESK, { pages: 2 });
    const arrivals = [asNodeId('stray'), asNodeId('s2')];
    store.patchPlacement(arrivals[0]!, { page: 5 });
    store.registerNode(createNode({ id: arrivals[1]!, parentId: OTHER, placement: { page: 5 } }));
    store.showNode(arrivals[1]!);
    store.setContainerState(DESK, { page: 5 });
    expect(shown(h)).toEqual(['b']);
    store.moveNodes(arrivals, DESK);
    expect(shown(h)).toEqual(['b', ...arrivals]);
    h.destroy();
  });

  it('records the move and its land as one undo step', async () => {
    const store = build();
    const history = new HistoryController<ReturnType<typeof serialize>>();
    const h = host(store);
    h.command({ type: 'page', to: 1 });
    history.push(serialize(store));
    const off = store.subscribe(() => history.push(serialize(store)));
    store.moveNode(asNodeId('stray'), DESK);
    await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
    off();
    const back = history.undo();
    if (back) deserialize(store, back);
    const stray = store.getNode(asNodeId('stray'));
    expect(stray?.membership?.parentId).toBe(OTHER);
    expect(stray?.membership?.placement.page).toBe(2);
    h.destroy();
  });

  it('does nothing once the host is destroyed', () => {
    const store = build();
    const h = host(store);
    h.command({ type: 'page', to: 1 });
    h.destroy();
    store.moveNode(asNodeId('stray'), DESK);
    expect(store.getNode(asNodeId('stray'))?.membership?.placement.page).toBe(2);
  });
});

describe('a drop previewed into a paged container', () => {
  it('previews an arrival on the page shown', () => {
    const store = build();
    const registry: StrategyRegistry = new Map([['page', pageStrategy(gridStrategy) as never]]);
    const h = new ContainerHost(store, DESK, registry);
    h.setViewport({ w: 200, h: 200 });
    h.command({ type: 'page', to: 1 });
    const preview = { insertId: 'stray', insertIndex: 0, cursor: { x: 10, y: 10 } };
    h.setPreview(withDropOutcome(store, DESK, preview, registry));
    const layout = h.layout();
    expect([...layout.placements.keys()]).toEqual(['stray', 'b']);
    expect(layout.isPreview).toBe(true);
    h.destroy();
  });
});

it.each(['stray', 'b'])(
  'previews and commits %s by order in a flowed grid with strict cell drops',
  (insertId) => {
    const store = build();
    store.updateContainerConfig(DESK, {
      mode: 'flowed',
      drop: { cell: true, fit: 'refuse' },
      inner: { cell: { w: 100, h: 100 } },
    });
    const h = host(store);
    try {
      const expected = insertId === 'stray' ? ['stray', 'a', 'b'] : ['b', 'a'];
      const cursor = { x: 10, y: 10 };
      expect(h.cellAt(cursor, asNodeId(insertId))).toBeNull();
      const request = { insertId, insertIndex: 0, cursor };
      h.setPreview(withDropOutcome(store, DESK, request, REGISTRY));
      expect(shown(h)).toEqual(expected);
      h.setPreview(null);
      commitDrop(store, DESK, request, REGISTRY);
      expect(shown(h)).toEqual(expected);
    } finally {
      h.destroy();
    }
  },
);

it.each([false, true])('pools assigned page residents only from drawing hosts (%s)', (draws) => {
  const store = build();
  store.updateContainerConfig(DESK, { mode: 'assigned', pages: undefined });
  const h = new ContainerHost(store, DESK, REGISTRY, {
    includeChild: ({ id }) => id !== asNodeId('b'),
  });
  const other = new ContainerHost(store, DESK, draws ? REGISTRY : new Map());
  h.setViewport({ w: 200, h: 200 });
  store.setContainerState(DESK, { page: 1 });
  const arrival = asNodeId('stray');
  store.patchPlacement(arrival, { page: undefined });
  h.setPreview(
    withDropOutcome(
      store,
      DESK,
      { insertId: arrival, insertIndex: 0, cursor: { x: 0, y: 0 } },
      REGISTRY,
    ),
  );
  expect(shown(h)).toContain(arrival);
  store.moveNode(arrival, DESK);
  expect(store.truth.getNode(arrival)?.membership?.placement.page).toBe(draws ? 1 : 0);
  other.destroy();
  h.destroy();
});

it.each(['single', 'batch'] as const)(
  'lands an assigned arrival under an arrange lock (%s)',
  (mode) => {
    const store = build();
    store.updateContainerConfig(DESK, { mode: 'assigned' });
    const h = host(store);
    h.command({ type: 'next' });
    store.setLock(DESK, { arrange: true });
    const arrival = asNodeId('stray');
    store.patchPlacement(arrival, { page: undefined });
    if (mode === 'single') store.moveNode(arrival, DESK);
    else store.moveNodes([arrival], DESK);
    expect(store.truth.getNode(arrival)?.membership?.placement.page).toBe(1);
    expect(shown(h)).toContain(arrival);
    h.destroy();
  },
);

it('keeps a landing hook’s placement and drops its state under an arrange lock', () => {
  const store = build();
  const arrival = asNodeId('stray');
  const strategy: LayoutStrategy<{ landed: boolean } | undefined> = {
    name: 'locked landing',
    layout: ({ items }) => ({
      placements: new Map(
        items.map(({ id, placement }) => [
          id,
          { x: Number(placement?.x ?? 0), y: 0, z: 0, w: 10, h: 10 },
        ]),
      ),
      affordances: [],
    }),
    land: ({ store, ids }) => {
      store.patchPlacement(ids[0]!, { x: 40 });
      return { landed: true };
    },
  };
  const registry = new Map([
    ['page', strategy as never],
    ['grid', gridStrategy as never],
  ]);
  const h = new ContainerHost(store, DESK, registry);
  h.setViewport({ w: 200, h: 200 });
  store.setContainerState(DESK, { landed: false });
  store.setLock(DESK, { arrange: true });
  h.setPreview(
    withDropOutcome(
      store,
      DESK,
      { insertId: arrival, insertIndex: 0, cursor: { x: 0, y: 0 } },
      registry,
    ),
  );
  expect(h.layout().placements.get(arrival)?.x).toBe(40);
  store.moveNode(arrival, DESK);
  h.setPreview(null);
  expect(h.layout().placements.get(arrival)?.x).toBe(40);
  expect(store.truth.getContainerState(DESK)).toEqual({ landed: false });
  h.destroy();
});
