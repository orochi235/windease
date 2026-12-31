import { describe, expect, it, vi } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  floatingStrategy,
  gridStrategy,
  type LayoutStrategy,
  type NodeId,
  onScreen,
  pageStrategy,
  type ScreenRectInput,
  Store,
  stackStrategy,
  stripStrategy,
} from '../index.js';
import { DragEngine, type DragEngineOptions, type DropTarget } from './DragEngine/index.js';
import { mergedTarget } from './DragEngine/targets.js';
import type { DropIntent } from './dropIntent.js';

const SQUARE: ScreenRectInput = { x: 0, y: 0, z: 0, w: 100, h: 100 };

/** strip zone `z` holding panels `a`, `b`, plus a loose panel `p` in `other`. */
function buildStore(s = new Store()): Store {
  for (const z of ['z', 'other']) {
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: asNodeId(z) }),
    );
  }
  for (const [id, parent] of [
    ['a', 'z'],
    ['b', 'z'],
    ['p', 'other'],
  ] as const) {
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId(id), parentId: asNodeId(parent) }),
    );
    s.showNode(asNodeId(id));
  }
  return s;
}

function target(intent: DropIntent | undefined, extra: Partial<DropTarget> = {}): DropTarget {
  return { bounds: () => SQUARE, getDropIntent: () => intent, ...extra };
}

const order = (s: Store, id: string) => s.getContainerView(asNodeId(id))?.childOrder ?? [];

function engineWith(s: Store, extra: Partial<DragEngineOptions> = {}): DragEngine {
  return new DragEngine(s, {
    makeStackId: () => asNodeId('s1'),
    makeSplitId: () => asNodeId('g1'),
    ...extra,
  });
}

it.each(['a', 'p'])('refuses a split that would clear the fill of a resize-locked %s', (locked) => {
  const store = buildStore();
  store.patchPlacement(asNodeId(locked), { fill: true });
  store.setLock(asNodeId(locked), { resize: true });
  const engine = engineWith(store);
  engine.addDropTarget(
    asNodeId('z'),
    target({ kind: 'split', ontoId: 'a', axis: 'x', edge: 'end' }),
  );
  engine.tryBegin(asNodeId('p'));
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(false);
  engine.drop();
  expect(store.getPlacement(asNodeId(locked)).fill).toBe(true);
});

it('uses built-in capacity limits in a headless engine', () => {
  const store = buildStore();
  const zone = asNodeId('z');
  store.updateContainerConfig(zone, { maxItems: 2 });
  const engine = new DragEngine(store);
  engine.addDropTarget(zone, target(undefined));
  engine.tryBegin(asNodeId('p'));
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(false);
});

it('joins a headless stack supplied under a built-in row strategy ID', () => {
  const store = buildStore();
  const zone = asNodeId('z');
  const source = asNodeId('p');
  const makeStackId = vi.fn(() => asNodeId('unexpected-wrapper'));
  const engine = engineWith(store, {
    getStrategy: (id) => (id === 'strip' ? (stackStrategy as never) : undefined),
    makeStackId,
  });
  engine.addDropTarget(zone, target({ kind: 'stack', ontoId: 'a' }));
  engine.tryBegin(source);
  engine.drop({ x: 50, y: 50 });
  expect(makeStackId).not.toHaveBeenCalled();
  expect(store.truth.getParent(source)?.id).toBe(zone);
  expect(order(store, 'z')).toEqual(['a', 'b', 'p']);
});

it('leaves store wrapping alone after a canceled hover, and joins on a committed drop', () => {
  const store = buildStore();
  const zone = asNodeId('z');
  const source = asNodeId('p');
  const other = asNodeId('q');
  store.setStrategy(zone, 'tabs');
  store.registerNode(createNode({ id: other, parentId: asNodeId('other') }));
  store.showNode(other);
  const engine = engineWith(store, {
    getStrategy: (id) => (id === 'tabs' ? (stackStrategy as never) : undefined),
  });
  engine.addDropTarget(zone, target({ kind: 'stack', ontoId: 'a' }));
  engine.tryBegin(source);
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(true);
  engine.cancel();

  store.stackNodes(other, asNodeId('b'), { id: asNodeId('wrapper') });
  expect(store.truth.getParent(other)?.id).toBe('wrapper');

  engine.tryBegin(source);
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(source)?.id).toBe(zone);
  expect(store.truth.getNode(zone)?.container?.config).toMatchObject({ activeId: source });
});

it.each([
  stripStrategy,
  {
    name: 'custom',
    layout: stripStrategy.layout,
    shownChildren: ({ items }: { items: { id: string }[] }) => items.map(({ id }) => id),
  },
])('wraps under a lookup that supplies $name for the built-in stack ID', (strategy) => {
  const store = buildStore();
  const zone = asNodeId('z');
  store.setStrategy(zone, 'stack');
  const engine = engineWith(store, { getStrategy: () => strategy as never });
  engine.addDropTarget(zone, target({ kind: 'stack', ontoId: 'a' }));
  engine.tryBegin(asNodeId('p'));
  engine.drop({ x: 50, y: 50 });
  expect(order(store, 'z')).toEqual(['s1', 'b']);
  expect(order(store, 's1')).toEqual(['a', 'p']);
});

it('creates a stack wrapper inside a flow parent whose strategy ID is stack', () => {
  const store = buildStore();
  const zone = asNodeId('z');
  const source = asNodeId('p');
  store.setStrategy(zone, 'stack');
  store.setHints(zone, { render: 'flow' });
  const engine = engineWith(store);
  engine.addDropTarget(zone, target({ kind: 'stack', ontoId: 'a' }));
  engine.tryBegin(source);
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(source)?.id).toBe('s1');
  expect(order(store, 'z')).toEqual(['s1', 'b']);
});

describe('drop targets inside stack branches', () => {
  const tabA = asNodeId('tab-a');
  const tabB = asNodeId('tab-b');
  const parent = asNodeId('tab-owner');
  const source = asNodeId('p');

  function tabStore(store: Store, strategyId: string, config: Record<string, unknown>) {
    buildStore(store);
    store.registerNode(createNode({ id: parent, container: { strategyId, config } }));
    for (const id of [tabA, tabB]) {
      store.registerNode(
        createNode({ id, parentId: parent, container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(id);
    }
    store.showNode(parent);
    return store;
  }

  function hit(store: Store) {
    const engine = new DragEngine(store);
    engine.addDropTarget(tabA, target(undefined, { depth: () => 2 }));
    engine.addDropTarget(tabB, target(undefined, { depth: () => 1 }));
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    return engine.state()?.hover;
  }

  it.each(['assigned', 'flowed'] as const)(
    'offers only the tab on the displayed %s page',
    (mode) => {
      const store = tabStore(new Store(), 'page', { mode, pages: 2 });
      if (mode === 'assigned') store.patchPlacement(tabB, { page: 1 });
      const pager = pageStrategy(stackStrategy);
      const host = new ContainerHost(store, parent, new Map([['page', pager as never]]));
      try {
        host.setViewport({ w: 400, h: 300 });
        store.setContainerState(parent, { page: 1, inner: undefined });
        expect(hit(store)).toMatchObject({ targetId: tabB, accepted: true });
      } finally {
        host.destroy();
      }
    },
  );

  it('previews and commits a tab drop after turning to another assigned page', () => {
    const store = tabStore(new Store(), 'page', { mode: 'assigned', pages: 2 });
    store.patchPlacement(tabB, { page: 1 });
    const pager = pageStrategy(stackStrategy);
    const host = new ContainerHost(store, parent, new Map([['page', pager as never]]));
    host.setViewport({ w: 400, h: 300 });
    const engine = engineWith(store, {
      getStrategy: (name) => (name === 'page' ? (pager as never) : undefined),
    });
    engine.addDropTarget(parent, target({ kind: 'stack', ontoId: tabB }));
    try {
      host.layout();
      engine.tryBegin(tabA);
      host.command({ type: 'page', to: 1 });
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      expect(engine.previewOutcome?.reader.getPlacement(tabA).page).toBe(1);
      expect(store.truth.getPlacement(tabA).page).toBeUndefined();
      engine.drop();
      expect(store.truth.getPlacement(tabA).page).toBe(1);
      expect(store.truth.getParent(tabA)?.id).toBe(parent);
    } finally {
      host.destroy();
    }
  });

  it('offers the active tab when an empty zoom target is collapsed', () => {
    const store = tabStore(
      new Store({ collapsePolicy: ({ id }) => (id === tabA ? { extent: 0 } : undefined) }),
      'stack',
      { activeId: tabB, zoom: tabA },
    );
    expect(hit(store)).toMatchObject({ targetId: tabB, accepted: true });
  });

  it('skips a deeper tab excluded by the mounted child filter', () => {
    const store = tabStore(new Store(), 'stack', { activeId: tabA });
    const host = new ContainerHost(store, parent, new Map([['stack', stackStrategy as never]]), {
      includeChild: ({ id }) => id !== tabA,
    });
    try {
      expect(hit(store)).toMatchObject({ targetId: tabB, accepted: true });
    } finally {
      host.destroy();
    }
  });

  it('reads assigned-page membership once per row', () => {
    const store = tabStore(new Store(), 'page', { pages: 2 });
    const count = 60;
    for (let index = 0; index < count; index++) {
      const id = asNodeId(`more-${index}`);
      store.registerNode(createNode({ id, parentId: parent }));
      store.showNode(id);
    }
    const includeChild = vi.fn(() => true);
    const pager = pageStrategy(stackStrategy);
    const host = new ContainerHost(store, parent, new Map([['page', pager as never]]), {
      includeChild,
    });
    try {
      expect(hit(store)).toMatchObject({ targetId: tabA, accepted: true });
      expect(includeChild.mock.calls.length).toBeLessThan(count * 12);
    } finally {
      host.destroy();
    }
  });

  it('offers a floating branch alongside the selected tiled tab', () => {
    const store = tabStore(new Store(), 'floating-stack', { inner: { activeId: tabB } });
    store.patchPlacement(tabA, { floating: true });
    store.setHints(tabA, { preferredSize: { w: 100, h: 100 } });
    const host = new ContainerHost(
      store,
      parent,
      new Map([['floating-stack', floatingStrategy(stackStrategy) as never]]),
    );
    try {
      expect(hit(store)).toMatchObject({ targetId: tabA, accepted: true });
    } finally {
      host.destroy();
    }
  });

  it('stops scroll continuation in a tab that is no longer shown', () => {
    const store = tabStore(new Store(), 'stack', { activeId: tabA });
    const frames: (() => void)[] = [];
    const engine = new DragEngine(store, {
      schedule: { request: (frame) => frames.push(frame), cancel: () => {} },
    });
    const scroll = vi.fn(() => true);
    const bounds = () => SQUARE;
    engine.addDropTarget(tabA, { bounds, scroll: { bounds, by: scroll } });
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 95);
    frames.shift()?.();
    expect(scroll).toHaveBeenCalledOnce();
    store.updateContainerConfig(parent, { activeId: tabB });

    frames.shift()?.();
    expect(scroll).toHaveBeenCalledOnce();
    expect(engine.state()?.hover).toBeNull();
  });
});

describe('drop targets inside branches a layout withholds', () => {
  const inner = asNodeId('inner');
  const sibling = asNodeId('sibling');
  const root = asNodeId('root');
  const STRIP = new Map([['strip', stripStrategy as never]]);

  /** `root` holding `inner` and `sibling`, whose stale bounds overlap with `inner` on top. */
  function scene(strategyId: string, config: Record<string, unknown>, store = new Store()) {
    buildStore(store);
    store.registerNode(createNode({ id: root, container: { strategyId, config } }));
    for (const id of [inner, sibling]) {
      store.registerNode(
        createNode({ id, parentId: root, container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(id);
    }
    const engine = engineWith(store);
    engine.addDropTarget(inner, target(undefined, { depth: () => 2 }));
    engine.addDropTarget(sibling, target(undefined, { depth: () => 1 }));
    return { store, engine };
  }

  function droppedInto({ store, engine }: ReturnType<typeof scene>): NodeId | undefined {
    const source = asNodeId('p');
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    engine.drop();
    return store.truth.getParent(source)?.id;
  }

  it.each([
    ['grid', gridStrategy],
    ['strip', stripStrategy],
  ])('follows the pager around a %s to its current page', (_name, strategy) => {
    const s = scene('pager', { pages: 2 });
    s.store.patchPlacement(sibling, { page: 1 });
    const pager = pageStrategy(strategy as LayoutStrategy<unknown, string, unknown>);
    const host = new ContainerHost(s.store, root, new Map([['pager', pager as never]]));
    host.setViewport({ w: 400, h: 300 });
    s.store.setContainerState(root, { page: 1, inner: undefined });
    expect(droppedInto(s)).toBe(sibling);
    host.destroy();
  });

  it('skips a pane the host filters out of a strip', () => {
    const s = scene('strip', {});
    const host = new ContainerHost(s.store, root, STRIP, {
      includeChild: ({ id }) => id !== inner,
    });
    expect(droppedInto(s)).toBe(sibling);
    host.destroy();
  });

  it.each([undefined, { w: 400, h: 300 }])('skips a pane a strip zooms past, in %o', (viewport) => {
    const s = scene('strip', { zoom: sibling });
    const host = viewport && new ContainerHost(s.store, root, STRIP);
    host?.setViewport(viewport!);
    expect(droppedInto(s)).toBe(sibling);
    host?.destroy();
  });

  it.each([undefined, { w: 400, h: 300 }])(
    'still drops into a collapsed pane that keeps an edge on screen, in %o',
    (viewport) => {
      const store = new Store({
        collapsePolicy: ({ id }) => (id === inner ? { extent: 12 } : undefined),
      });
      const s = scene('strip', {}, store);
      const host = viewport && new ContainerHost(store, root, STRIP);
      host?.setViewport(viewport!);
      expect(droppedInto(s)).toBe(inner);
      host?.destroy();
    },
  );
});

describe('DragEngine — drop intent', () => {
  it.each([false, true])(
    'projects a split wrapper and its adjusted pins with a trailing sibling=%s',
    (trailing) => {
      const store = buildStore();
      const z = asNodeId('z');
      const onto = asNodeId('b');
      const pin = asNodeId('c');
      for (const id of trailing ? ['c', 'd'] : ['c']) {
        const child = asNodeId(id);
        store.registerNode(createNode({ id: child, parentId: z }));
        store.showNode(child);
      }
      store.setAllowsPinning(z, true);
      store.setPinned(pin, 2);
      const hints = { preferredSize: { w: 95, h: 85 }, sizing: { w: 'content' } } as const;
      store.setHints(onto, hints);
      store.setLock(onto, { hide: true });
      store.patchPlacement(onto, { cell: { col: 2, row: 1 } });
      const acceptPolicy = vi.fn(() => true);
      const engine = engineWith(store, { naturalSizeOf: () => ({ w: 10, h: 20 }) });
      engine.addDropTarget(
        z,
        target({ kind: 'split', ontoId: onto, axis: 'x', edge: 'start' }, { acceptPolicy }),
      );
      engine.tryBegin(asNodeId('a'));
      engine.updateHoverByPoint(50, 50);
      expect(acceptPolicy).toHaveBeenCalledWith(
        expect.objectContaining({
          items: [
            {
              id: 'g1',
              kind: 'group',
              hints,
              natural: { w: 10, h: 20 },
              placement: { cell: { col: 2, row: 1 } },
            },
            ...(trailing ? [expect.objectContaining({ id: 'd' })] : []),
            expect.objectContaining({ id: pin, placement: { pinned: true } }),
          ],
        }),
      );
      engine.drop();
      expect(order(store, 'z')).toEqual(trailing ? ['g1', 'd', 'c'] : ['g1', 'c']);
      expect(store.truth.getNode(asNodeId('g1'))?.hints).toMatchObject(hints);
    },
  );

  it.each(['split', 'stack'] as const)(
    'refuses to %s onto a pane hidden before the drag is released',
    (kind) => {
      const store = buildStore();
      const z = asNodeId('z');
      const ontoId = asNodeId('b');
      const engine = engineWith(store);
      const intent: DropIntent =
        kind === 'stack' ? { kind, ontoId } : { kind, ontoId, axis: 'y', edge: 'end' };
      engine.addDropTarget(z, target(intent));
      engine.tryBegin(asNodeId('p'));
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      store.hideNode(ontoId);
      engine.drop();
      expect(order(store, 'z')).toEqual(['a', 'b']);
    },
  );

  it.each(['stack', 'split'] as const)(
    'offers the %s wrapper’s floating slot and its state to admission',
    (kind) => {
      const store = buildStore();
      const zone = asNodeId('z');
      const source = asNodeId('p');
      const onto = asNodeId('a');
      const wrapper = asNodeId('floating-wrapper');
      const makeId = vi.fn(() => wrapper);
      const expectedAt = { x: 130, y: 40 };
      const strategy: LayoutStrategy<Record<string, { x: number; y: number }>> = {
        name: 'indexed',
        initialState: () => ({}),
        layout: ({ items, state }) => ({
          placements: new Map(
            items.flatMap(({ id, placement }) => {
              const at = state[String(placement?.slot)];
              return at ? [[id, { ...at, w: 120, h: 80, z: 0 }]] : [];
            }),
          ),
          affordances: [],
        }),
        // The wrapper in its own slot, with that slot's state entry beside it.
        canAccept: (items, _options, context) =>
          items.find(({ id }) => id === wrapper)?.placement?.slot === wrapper &&
          context?.state?.[wrapper]?.x === expectedAt.x,
        float: {
          keys: ['slot'],
          place({ id, at: { x, y }, state, items }) {
            const slot = items?.some((item) => item.id === onto) ? 'occupied' : id;
            return { placement: { slot }, state: { ...state, [slot]: { x, y } } };
          },
          release({ id, state }) {
            const { [id]: _departing, ...next } = state;
            return next;
          },
        },
      };
      store.setStrategy(zone, 'indexed');
      store.patchPlacement(onto, { slot: onto });
      store.setContainerState(zone, { [onto]: expectedAt });
      const host = new ContainerHost(store, zone, new Map([['indexed', strategy as never]]));
      host.setViewport({ w: 600, h: 400 });
      const engine = engineWith(store, {
        makeStackId: makeId,
        makeSplitId: makeId,
        getStrategy: (name) => (name === 'indexed' ? (strategy as never) : undefined),
      });
      engine.addDropTarget(
        zone,
        target(
          kind === 'stack'
            ? { kind, ontoId: onto }
            : { kind, ontoId: onto, edge: 'end', axis: 'x' },
        ),
      );

      engine.tryBegin(source);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      engine.drop();

      expect(makeId).toHaveBeenCalledOnce();
      expect(store.truth.getParent(source)?.id).toBe(wrapper);
      expect(store.getPlacement(wrapper).slot).toBe(wrapper);
      expect(store.getContainerState(zone)).toEqual({ [wrapper]: expectedAt });
      host.destroy();
    },
  );

  it('offers the measured size of a wrapper whose custom strategy floats every child', () => {
    const store = buildStore();
    const zone = asNodeId('z');
    const source = asNodeId('p');
    const onto = asNodeId('a');
    const measured = { w: 250, h: 150 };
    const strategy: LayoutStrategy<Record<string, boolean>> = {
      name: 'all-float',
      initialState: () => ({}),
      layout: () => ({ placements: new Map(), affordances: [] }),
      canAccept: (items) => items.find(({ id }) => id === 's1')?.hints?.preferredSize?.w === 250,
      float: {
        keys: [],
        place: () => ({ placement: {} }),
      },
      renameChild: ({ to, state }) => ({ state: { ...state, [to]: true } }),
    };
    store.setStrategy(zone, 'all-float');
    store.setHints(onto, { sizing: { w: 'content', h: 'content' } });
    const host = new ContainerHost(store, zone, new Map([['all-float', strategy as never]]));
    host.setNaturalSize(onto, measured);
    const engine = engineWith(store, {
      getStrategy: (name) => (name === 'all-float' ? (strategy as never) : undefined),
    });
    engine.addDropTarget(zone, target({ kind: 'stack', ontoId: onto }));

    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(store.truth.getNode(asNodeId('s1'))?.hints?.preferredSize).toEqual(measured);
    host.destroy();
  });

  it('only calls the ID factory when the drop creates a stack', () => {
    const store = buildStore();
    const existing = asNodeId('existing');
    const created = asNodeId('created');
    store.stackNodes(asNodeId('a'), asNodeId('b'), { id: existing });
    const makeStackId = vi.fn(() => created);
    const engine = engineWith(store, { makeStackId });
    engine.addDropTarget(existing, target({ kind: 'stack', ontoId: 'b' }));

    engine.tryBegin(asNodeId('p'));
    engine.drop({ x: 50, y: 50 });

    expect(makeStackId).not.toHaveBeenCalled();
    expect(order(store, existing)).toContain('p');

    const other = asNodeId('other');
    const loose = asNodeId('loose');
    store.registerNode(createNode({ id: loose, parentId: other }));
    store.showNode(loose);
    engine.addDropTarget(other, target({ kind: 'stack', ontoId: loose }, { depth: () => 2 }));
    engine.tryBegin(asNodeId('p'));
    engine.drop({ x: 50, y: 50 });
    expect(makeStackId).toHaveBeenCalledTimes(1);
    expect(order(store, other)).toEqual([created]);
  });

  it('keeps a copied cell when a stack wrapper is placed back in the first slot', () => {
    const store = buildStore();
    const z = asNodeId('z');
    const ontoId = asNodeId('a');
    const cell = { col: 2, row: 1 };
    store.patchPlacement(ontoId, { cell });
    const engine = engineWith(store);
    const acceptPolicy = vi.fn(() => true);
    engine.addDropTarget(z, target({ kind: 'stack', ontoId }, { acceptPolicy }));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    expect(acceptPolicy).toHaveBeenCalledWith(
      expect.objectContaining({
        items: expect.arrayContaining([expect.objectContaining({ id: 's1', placement: { cell } })]),
      }),
    );
    engine.drop();
    expect(store.getPlacement(asNodeId('s1')).cell).toEqual(cell);
    expect(order(store, 'z')).toEqual(['s1', 'b']);
  });
  it('appends when a registered intent resolver leaves the point unclaimed', () => {
    const store = buildStore();
    const engine = engineWith(store);
    const legacy = vi.fn(() => 0);
    engine.addDropTarget(asNodeId('z'), target(undefined, { getInsertionIndex: legacy }));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    engine.drop();
    expect(legacy).not.toHaveBeenCalled();
    expect(order(store, 'z')).toEqual(['a', 'b', 'p']);
  });

  it('omits a departing group from the controlled destination order', () => {
    const store = buildStore();
    const parent = asNodeId('z');
    const group = asNodeId('prunable');
    const source = asNodeId('p');
    store.registerNode(
      createNode({
        id: group,
        parentId: parent,
        container: { strategyId: 'strip', config: {}, autoPrune: true },
      }),
    );
    store.showNode(group);
    store.moveNode(source, group);
    const commit = vi.fn();
    const engine = engineWith(store);
    engine.addDropTarget(parent, target({ kind: 'insert', index: 1 }));
    engine.registerOrderControl(parent, commit);
    engine.tryBegin(source);
    engine.updateHoverByPoint(50, 50);
    engine.drop();

    expect(commit).toHaveBeenCalledWith(
      ['a', 'p', 'b'],
      expect.objectContaining({ movedId: source }),
    );
    store.moveNode(source, parent, 1);
    expect(order(store, 'z')).toEqual(commit.mock.calls[0]?.[0]);
  });
  it('accepts a floating panel whose only size comes from its source host', () => {
    const store = buildStore();
    const source = asNodeId('p');
    const origin = asNodeId('other');
    const destination = asNodeId('z');
    const strategy = floatingStrategy(gridStrategy);
    store.setStrategy(destination, strategy.name);
    store.patchPlacement(source, { floating: true });
    store.setHints(source, { sizing: { w: 'content', h: 'content' } });
    const e = engineWith(store, {
      getStrategy: (id) => (id === strategy.name ? strategy : undefined),
      naturalSizeOf: (parentId, id) =>
        parentId === origin && id === source ? { w: 42, h: 31 } : undefined,
    });
    e.addDropTarget(destination, target({ kind: 'insert', index: 1 }));
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(store.truth.getNode(source)?.membership?.parentId).toBe(destination);
    expect(store.truth.getNode(source)?.hints?.preferredSize).toBeUndefined();
  });

  it('does not republish a fresh intent for the same cell at the same point', () => {
    const store = buildStore();
    const engine = engineWith(store);
    engine.addDropTarget(asNodeId('z'), {
      bounds: () => SQUARE,
      getDropIntent: () => ({ kind: 'cell', cell: { col: 0, row: 0 } }),
    });
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    const listener = vi.fn();
    engine.subscribe(listener);
    engine.updateHoverByPoint(50, 50);
    expect(listener).not.toHaveBeenCalled();
  });

  it('publishes changed values from a resolver that reuses its cell object', () => {
    const engine = engineWith(buildStore());
    const cell = { col: 0, row: 0 };
    const reused: DropIntent = { kind: 'cell', cell };
    engine.addDropTarget(asNodeId('z'), target(reused));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    const before = engine.state();
    const listener = vi.fn();
    engine.subscribe(listener);

    cell.col = 1;
    engine.updateHoverByPoint(50, 50);
    expect(before?.hover?.intent).toEqual({ kind: 'cell', cell: { col: 0, row: 0 } });
    expect(engine.state()?.hover?.intent).toEqual({ kind: 'cell', cell: { col: 1, row: 0 } });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('carries the resolved intent on hover', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'stack', ontoId: 'b' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.intent).toEqual({ kind: 'stack', ontoId: 'b' });
  });

  it('takes insertIndex from an insert intent', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'insert', index: 1 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.insertIndex).toBe(1);
  });

  it('still honours a target that only registers getInsertionIndex', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), { bounds: () => SQUARE, getInsertionIndex: () => 1 });
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.insertIndex).toBe(1);
    expect(e.state()?.hover?.intent).toBeUndefined();
    e.drop();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('p'), asNodeId('b')]);
  });

  it('reports the full order after pin routing while a child awaits publication', () => {
    const s = buildStore(new Store({ throttle: { notifyMs: 1000 } }));
    const zone = asNodeId('z');
    const source = asNodeId('p');
    const pending = asNodeId('pending');
    s.setPinned(asNodeId('b'), 1);
    s.flushNow();
    s.registerNode(createNode({ id: pending, parentId: zone }));
    s.showNode(pending);
    const e = engineWith(s);
    e.addDropTarget(zone, target({ kind: 'insert', index: 0 }));
    e.tryBegin(source);
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toMatchObject({
      insertIndex: 0,
      insertOrder: ['p', 'b', 'a', pending],
    });
    e.drop();
    expect(s.truth.getNode(zone)?.container?.childOrder).toEqual(['p', 'b', 'a', pending]);
  });

  it('uses the drawn seam anchor when the destination order has not published', () => {
    const s = buildStore(new Store({ throttle: { notifyMs: 1000 } }));
    const z = asNodeId('z');
    const a = asNodeId('a');
    const b = asNodeId('b');
    s.flushNow();
    const e = engineWith(s);
    e.addDropTarget(z, target({ kind: 'insert', index: 1 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    s.setChildOrder(z, [b, a]);
    expect(s.getNode(z)?.container?.childOrder).toEqual([a, b]);
    expect(s.truth.getNode(z)?.container?.childOrder).toEqual([b, a]);
    e.updateHoverByPoint(51, 50);
    expect(e.state()?.hover).toMatchObject({
      insertIndex: 0,
      insertOrder: ['p', 'b', 'a'],
    });
    e.drop();
    expect(s.truth.getNode(z)?.container?.childOrder).toEqual(['p', 'b', 'a']);
  });

  it.each(['pending', 'redirect'] as const)(
    'projects a %s arrival from the landing hook',
    (mode) => {
      const s = buildStore(new Store({ throttle: { notifyMs: 1000 } }));
      const zone = asNodeId('z');
      const source = asNodeId('p');
      const pending = asNodeId('q');
      const receiver = asNodeId('other');
      const strategy = {
        ...stripStrategy,
        land: ({ state, store }: Parameters<NonNullable<typeof stripStrategy.land>>[0]) => {
          if (mode === 'redirect') store.moveNode(source, receiver);
          else store.reorderInParent(source, 1);
          return state;
        },
      };
      const host = new ContainerHost(s, zone, new Map([['strip', strategy as never]]));
      try {
        s.flushNow();
        if (mode === 'pending') {
          s.registerNode(createNode({ id: pending, parentId: zone }));
          s.showNode(pending);
          s.reorderInParent(pending, 0);
        }
        const e = engineWith(s);
        e.addDropTarget(zone, target({ kind: 'insert', index: 2 }));
        e.tryBegin(source);
        e.updateHoverByPoint(50, 50);
        expect(e.state()?.hover?.accepted).toBe(true);
        if (mode === 'redirect') {
          expect(e.state()?.hover?.insertIndex).toBeUndefined();
          expect(e.state()?.hover?.intent).toBeUndefined();
        } else {
          expect(e.state()?.hover?.insertIndex).toBe(0);
        }
        e.drop();
        if (mode === 'redirect') expect(s.truth.getParent(source)?.id).toBe(receiver);
        else
          expect(s.truth.getNode(zone)?.container?.childOrder).toEqual([pending, source, 'a', 'b']);
      } finally {
        host.destroy();
      }
    },
  );

  it('wraps the pair into a stack on a stack intent', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'stack', ontoId: 'b' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('s1')]);
    expect(order(s, 's1')).toEqual([asNodeId('b'), asNodeId('p')]);
  });

  it.each([false, true])(
    'reserves distinct custom wrapper IDs (honors taken: %s)',
    (honorsTaken) => {
      const s = buildStore();
      const zone = asNodeId('z');
      const first = asNodeId('custom-1');
      const other = asNodeId('custom-2');
      const make = (taken?: NodeId) => (honorsTaken && taken === first ? other : first);
      s.updateContainerConfig(zone, { drop: { wrap: { strategyId: 'stack' } } });
      const e = new DragEngine(s, { makeStackId: make, makeSplitId: make });
      e.addDropTarget(zone, target({ kind: 'split', ontoId: 'b', axis: 'x', edge: 'end' }));
      const source = asNodeId('p');
      e.tryBegin(source);
      e.updateHoverByPoint(50, 50);
      const preview = e.previewOutcome?.reader;
      const wrapper = preview?.getParent(source);
      const split = wrapper && preview?.getParent(wrapper.id);
      expect(wrapper?.id).toBe(honorsTaken ? other : first);
      expect(split?.id).toBe(honorsTaken ? first : asNodeId('split-1'));
      e.drop();
      expect(s.truth.getParent(source)?.id).toBe(wrapper?.id);
      expect(s.truth.getParent(wrapper!.id)?.id).toBe(split?.id);
    },
  );

  it.each(['stack', 'split'] as const)(
    'skips a custom sibling wrapper ID when generating the %s ID',
    (generated) => {
      const s = buildStore();
      const zone = asNodeId('z');
      const collision = asNodeId(`${generated}-1`);
      s.updateContainerConfig(zone, { drop: { wrap: { strategyId: 'stack' } } });
      const e = new DragEngine(
        s,
        generated === 'stack' ? { makeSplitId: () => collision } : { makeStackId: () => collision },
      );
      e.addDropTarget(zone, target({ kind: 'split', ontoId: 'b', axis: 'x', edge: 'end' }));
      e.tryBegin(asNodeId('p'));
      e.updateHoverByPoint(50, 50);
      expect(e.state()?.hover?.accepted).toBe(true);
      e.drop();
      const wrapper = asNodeId(generated === 'stack' ? 'stack-2' : 'split-1');
      const split = asNodeId(generated === 'stack' ? 'stack-1' : 'split-2');
      expect(order(s, split)).toEqual(['b', wrapper]);
      expect(order(s, wrapper)).toEqual(['p']);
    },
  );

  it.each(['strip', 'grid'])(
    'lets a split of siblings reduce a %s already over capacity',
    (strategyId) => {
      const s = buildStore();
      const zone = asNodeId('z');
      for (const name of ['c', 'd']) {
        const id = asNodeId(name);
        s.registerNode(createNode({ id, parentId: zone }));
        s.showNode(id);
      }
      s.setStrategy(zone, strategyId);
      s.updateContainerConfig(zone, { maxItems: 2, accepts: { max: 2 } });
      const e = engineWith(s);
      e.addDropTarget(zone, target({ kind: 'split', ontoId: 'b', axis: 'x', edge: 'end' }));
      e.tryBegin(asNodeId('a'));
      e.updateHoverByPoint(50, 50);
      expect(e.state()?.hover?.accepted).toBe(true);
      e.drop();
      expect(order(s, 'z')).toEqual(['g1', 'c', 'd']);
    },
  );

  it('skips a generated group ID held by an unpublished registration', () => {
    const s = buildStore(new Store({ throttle: { notifyMs: 1000 } }));
    s.flushNow();
    s.registerNode(createNode({ id: asNodeId('stack-1') }));
    expect(s.getNode(asNodeId('stack-1'))).toBeUndefined();
    const e = new DragEngine(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'stack', ontoId: 'b' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(s.truth.getNode(asNodeId('p'))?.membership?.parentId).toBe('stack-2');
  });

  it.each(['stack', 'split'] as const)(
    'refuses a %s whose source ancestor would coalesce',
    (kind) => {
      const s = buildStore();
      const parent = asNodeId('prunable');
      s.registerNode(
        createNode({
          id: parent,
          parentId: asNodeId('z'),
          container: { strategyId: 'stack', config: {}, autoPrune: true },
        }),
      );
      s.showNode(parent);
      s.moveNode(asNodeId('a'), parent);
      const intent: DropIntent =
        kind === 'stack'
          ? { kind, ontoId: parent }
          : { kind, ontoId: parent, axis: 'x', edge: 'end' };
      const e = engineWith(s);
      e.addDropTarget(asNodeId('z'), target(intent));
      e.tryBegin(asNodeId('a'));
      e.updateHoverByPoint(50, 50);
      expect(e.state()?.hover?.accepted).toBe(false);
    },
  );

  it.each(['stack', 'split'] as const)('allows a %s when only an inner group dissolves', (kind) => {
    const s = buildStore();
    const targetId = asNodeId('onto');
    const row = asNodeId('row');
    s.registerNode(
      createNode({
        id: targetId,
        parentId: asNodeId('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.registerNode(
      createNode({
        id: row,
        parentId: targetId,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.showNode(targetId);
    s.showNode(row);
    s.moveNode(asNodeId('a'), row);
    s.moveNode(asNodeId('b'), row);
    s.setAutoUnsplit(row, true);
    const intent: DropIntent =
      kind === 'stack'
        ? { kind, ontoId: targetId }
        : { kind, ontoId: targetId, axis: 'x', edge: 'start' };
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target(intent));
    e.tryBegin(asNodeId('a'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    e.drop();
    expect(s.truth.getNode(row)).toBeUndefined();
    expect(s.getParent(asNodeId('b'))?.id).toBe(targetId);
    expect(s.getParent(targetId)?.id).toBe(kind === 'stack' ? 's1' : 'g1');
  });

  it('refuses a wrap when pruning an inner group would unsplit the target itself', () => {
    const s = buildStore();
    const targetId = asNodeId('onto');
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({
        id: targetId,
        parentId: asNodeId('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.registerNode(
      createNode({
        id: inner,
        parentId: targetId,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.moveNode(asNodeId('a'), inner);
    s.moveNode(asNodeId('b'), targetId);
    s.setAutoPrune(inner, true);
    s.setAutoUnsplit(targetId, true);
    const e = engineWith(s);
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: targetId, axis: 'x', edge: 'start' }),
    );
    e.tryBegin(asNodeId('a'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    expect(() =>
      s.splitInto(asNodeId('a'), targetId, { id: asNodeId('g1'), axis: 'x', edge: 'start' }),
    ).toThrow('would dissolve');
    expect(s.truth.getNode(asNodeId('g1'))).toBeUndefined();
  });

  it('refuses to stack a node onto itself', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'stack', ontoId: 'p' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(s.getNode(asNodeId('s1'))).toBeUndefined();
    expect(order(s, 'other')).toEqual([asNodeId('p')]);
  });

  it('refuses to stack onto a move-locked child', () => {
    const s = buildStore();
    s.setLock(asNodeId('b'), { move: true });
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'stack', ontoId: 'b' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('b')]);
  });

  it.each<DropIntent>([
    { kind: 'stack', ontoId: 'b' },
    { kind: 'split', ontoId: 'b', edge: 'end', axis: 'y' },
  ])('refuses a $kind onto a child of an arrange-locked parent', (intent) => {
    const s = buildStore();
    s.setLock(asNodeId('z'), { arrange: true });
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target(intent));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('b')]);
    expect(order(s, 'other')).toEqual([asNodeId('p')]);
  });

  it('refuses a stack into an arrange-locked stack', () => {
    const s = buildStore();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('tabs'),
        parentId: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({ kind: 'panel', focus: true, id: asNodeId('t'), parentId: asNodeId('tabs') }),
    );
    s.setLock(asNodeId('tabs'), { arrange: true });
    const e = engineWith(s);
    e.addDropTarget(asNodeId('tabs'), target({ kind: 'stack', ontoId: 't' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('refuses to stack onto a descendant of the dragged node', () => {
    const s = buildStore();
    // p › mid › deep, so the target is neither the source nor its own child —
    // only the onto-child is inside the dragged subtree.
    s.ensureContainer(asNodeId('p'), 'strip', {});
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: asNodeId('mid'),
        parentId: asNodeId('p'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: asNodeId('deep'), parentId: asNodeId('mid') }));
    s.showNode(asNodeId('deep'));
    const e = engineWith(s);
    e.addDropTarget(asNodeId('mid'), target({ kind: 'stack', ontoId: 'deep' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(s.getNode(asNodeId('s1'))).toBeUndefined();
  });

  it('accepts a split intent', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'b', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);
    expect(e.state()?.hover?.intent).toEqual({
      kind: 'split',
      ontoId: 'b',
      edge: 'start',
      axis: 'y',
    });
  });

  it('commits a split at the drop', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'b', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('g1')]);
    expect(order(s, 'g1')).toEqual([asNodeId('p'), asNodeId('b')]);
    expect(s.getNode(asNodeId('g1'))?.container?.config).toMatchObject({ axis: 'y' });
  });

  it('puts the source in the far half for an end-edge drop', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(asNodeId('z'), target({ kind: 'split', ontoId: 'b', edge: 'end', axis: 'y' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(order(s, 'g1')).toEqual([asNodeId('b'), asNodeId('p')]);
  });

  it('merges splitConfig into the group it creates', () => {
    const s = buildStore();
    const e = engineWith(s, { splitConfig: { gap: 6 } });
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'b', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(s.getNode(asNodeId('g1'))?.container?.config).toMatchObject({ gap: 6 });
  });

  // A flow container reads its axis off measured rects, so the axis of the
  // same pane's split can change mid-drag as siblings reflow. Deduping the
  // hover on ontoId and edge alone would keep the stale one.
  it('treats a split whose axis changed as a new hover', () => {
    const s = buildStore();
    const e = engineWith(s);
    let axis: 'x' | 'y' = 'y';
    e.addDropTarget(asNodeId('z'), {
      bounds: () => SQUARE,
      getDropIntent: () => ({ kind: 'split', ontoId: 'b', edge: 'start', axis }),
    });
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    const seen: (DropIntent | undefined)[] = [];
    e.subscribe((st) => seen.push(st?.hover?.intent));
    // Same point: a moved cursor re-emits on its own, which would hide whether
    // the intent comparison noticed the axis.
    axis = 'x';
    e.updateHoverByPoint(50, 50);
    expect(seen.at(-1)).toMatchObject({ kind: 'split', axis: 'x' });
  });

  it('refuses to split a node onto itself', () => {
    const s = buildStore();
    const e = engineWith(s);
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'p', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('refuses to split onto a move-locked child', () => {
    const s = buildStore();
    s.setLock(asNodeId('b'), { move: true });
    const e = engineWith(s);
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'b', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('refuses to split onto a descendant of the dragged node', () => {
    const s = buildStore();
    // p › mid › deep, so the target is neither the source nor its own child —
    // only the onto-child is inside the dragged subtree.
    s.ensureContainer(asNodeId('p'), 'strip', {});
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: asNodeId('mid'),
        parentId: asNodeId('p'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: asNodeId('deep'), parentId: asNodeId('mid') }));
    s.showNode(asNodeId('deep'));
    const e = engineWith(s);
    e.addDropTarget(
      asNodeId('mid'),
      target({ kind: 'split', ontoId: 'deep', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
  });

  it('refuses a split intent on a parent whose order the host controls', () => {
    const s = buildStore();
    const e = engineWith(s);
    const commit = vi.fn();
    e.registerOrderControl(asNodeId('z'), commit);
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'b', edge: 'start', axis: 'y' }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(commit).not.toHaveBeenCalled();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('b')]);
  });

  it('refuses a stack intent on a parent whose order the host controls', () => {
    const s = buildStore();
    const e = engineWith(s);
    const commit = vi.fn();
    e.registerOrderControl(asNodeId('z'), commit);
    e.addDropTarget(asNodeId('z'), target({ kind: 'stack', ontoId: 'b' }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(false);
    e.drop();
    expect(commit).not.toHaveBeenCalled();
    expect(s.getNode(asNodeId('s1'))).toBeUndefined();
    expect(order(s, 'z')).toEqual([asNodeId('a'), asNodeId('b')]);
  });

  it('finishes a transfer before a transaction listener makes its target absent', () => {
    const store = buildStore();
    const source = asNodeId('p');
    const destination = asNodeId('z');
    let present = true;
    const engine = engineWith(store);
    engine.addDropTarget(
      destination,
      target({ kind: 'insert', index: 0 }, { present: () => present }),
    );
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'moveNode') present = false;
    });

    engine.tryBegin(source);
    engine.updateHoverByPoint(55, 55);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();

    expect(present).toBe(false);
    expect(store.truth.getParent(source)?.id).toBe(destination);
    expect(engine.state()).toBeNull();
  });

  it('resamples a stationary split when order control is installed or removed', () => {
    const s = buildStore();
    const e = new DragEngine(s);
    const target = asNodeId('z');
    e.addDropTarget(target, {
      bounds: () => SQUARE,
      getDropIntent: () => ({ kind: 'split', ontoId: 'a', axis: 'x', edge: 'start' }),
    });
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.accepted).toBe(true);

    const off = e.registerOrderControl(target, vi.fn());
    expect(e.state()?.hover?.accepted).toBe(false);
    off();
    expect(e.state()?.hover?.accepted).toBe(true);
    e.cancel();
  });

  it('lets an outer controlled surface target a nested uncontrolled stack', () => {
    const store = buildStore();
    const nested = asNodeId('nested');
    const outer = asNodeId('z');
    store.registerNode(
      createNode({ id: nested, parentId: outer, container: { strategyId: 'stack', config: {} } }),
    );
    store.showNode(nested);
    store.moveNode(asNodeId('b'), nested);
    const engine = engineWith(store);
    const commit = vi.fn();
    engine.registerOrderControl(outer, commit);
    engine.addDropTarget(outer, target({ kind: 'stack', ontoId: 'b' }));
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(commit).not.toHaveBeenCalled();
    expect(order(store, outer)).toEqual(['a', nested]);
    expect(order(store, nested)).toEqual(['b', 'p']);
  });

  it('still commits an insert on a controlled parent', () => {
    const s = buildStore();
    const e = engineWith(s);
    const commit = vi.fn();
    e.registerOrderControl(asNodeId('z'), commit);
    e.addDropTarget(asNodeId('z'), target({ kind: 'insert', index: 1 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(commit).toHaveBeenCalledTimes(1);
  });
});

it.each([false, true])(
  'revalidates a layered intent disappearing during release, same=%s',
  (same) => {
    const store = buildStore();
    const engine = engineWith(store);
    const destination = asNodeId('z');
    const source = asNodeId('p');
    const stack = { kind: 'stack', ontoId: asNodeId('a') } as const;
    let topPresent = true;
    engine.addDropTarget(destination, target(same ? stack : { kind: 'insert', index: 0 }));
    engine.addDropTarget(destination, target(stack, { present: () => topPresent }));
    engine.subscribe((state) => {
      if (state?.cursor?.x === 60 && state.hover?.intent?.kind === 'stack') topPresent = false;
    });

    engine.tryBegin(source);
    engine.updateHoverByPoint(40, 50);
    expect(engine.state()?.hover).toMatchObject({ intent: stack, accepted: true });
    engine.drop({ x: 60, y: 50 });

    expect(topPresent).toBe(false);
    expect(store.truth.getParent(source)?.id).toBe(same ? 's1' : 'other');
  },
);

it('inherits geometry and resolver fields only from the layers present for the pointer', () => {
  let portal = false;
  const localIntent = { kind: 'insert', index: 1 } as const;
  const laterIntent = { kind: 'insert', index: 2 } as const;
  const merged = mergedTarget([
    {
      bounds: () => SQUARE,
      contentPoint: () => ({ x: 5, y: 6 }),
      getDropIntent: () => localIntent,
    },
    { bounds: () => SQUARE, present: () => portal, getDropIntent: () => laterIntent },
  ]);
  const point = onScreen({ x: 20, y: 20 });
  expect(merged?.getDropIntent?.(point)).toBe(localIntent);
  portal = true;
  expect(merged?.getDropIntent?.(point)).toBe(laterIntent);
  expect(merged?.contentPoint).toBeUndefined();
  portal = false;
  expect(merged?.contentPoint?.(point)).toEqual({ x: 5, y: 6 });
});

it('takes coordinate conversion from the registration that owns the bounds', () => {
  const merged = mergedTarget([
    {
      bounds: () => SQUARE,
      contentPoint: () => ({ x: 420, y: 50 }),
      layoutExtent: () => ({ w: 25, h: 25 }),
      scale: () => ({ x: 4, y: 4 }),
    },
    { bounds: () => ({ ...SQUARE, x: 400 }) },
  ]);
  expect(merged?.bounds()?.x).toBe(400);
  expect(merged?.contentPoint).toBeUndefined();
  expect(merged?.layoutExtent).toBeUndefined();
  expect(merged?.scale).toBeUndefined();
});

describe('DragEngine — an inner target ceding to an enclosing split', () => {
  const SPLIT: DropIntent = { kind: 'split', ontoId: 'b', edge: 'end', axis: 'y' };
  const setup = (inner: Partial<DropTarget>, outer: Partial<DropTarget> = {}, enclosed = true) => {
    const s = buildStore();
    const e = engineWith(s);
    const targetId = enclosed ? asNodeId('inner') : asNodeId('other');
    if (enclosed) {
      s.registerNode(
        createNode({
          id: targetId,
          parentId: asNodeId('z'),
          container: { strategyId: 'strip', config: {} },
        }),
      );
      s.showNode(targetId);
    }
    e.addDropTarget(asNodeId('z'), target(SPLIT, { splits: true, ...outer }));
    e.addDropTarget(targetId, target({ kind: 'insert', index: 0 }, { depth: () => 1, ...inner }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    return e.state()?.hover;
  };

  it('keeps explicit rejection on the inner target when its normal handoff would cede', () => {
    const resolve = vi.fn(() => ({ kind: 'reject' }) as const);
    const hover = setup({ cedes: () => true, getDropIntent: resolve });
    expect(hover).toMatchObject({ targetId: 'inner', accepted: false });
    expect(resolve).toHaveBeenCalledOnce();
  });

  it('keeps the first resolved insertion when no ancestor takes the handoff', () => {
    const resolve = vi.fn(() => ({ kind: 'insert', index: 0 }) as const);
    const hover = setup({ cedes: () => true, getDropIntent: resolve }, { splits: false });
    expect(hover).toMatchObject({ targetId: 'inner', accepted: true });
    expect(resolve).toHaveBeenCalledOnce();
  });

  it('owns the inner intent before an enclosing resolver reuses it', () => {
    const intent = { kind: 'insert' as const, index: 0 };
    const hover = setup(
      { cedes: () => true, getDropIntent: () => intent },
      { getDropIntent: () => Object.assign(intent, { index: 2 }) },
    );
    expect(hover).toMatchObject({ targetId: 'inner', insertIndex: 0 });
  });

  it('hands the hover to the enclosing split where the inner target cedes', () => {
    const hover = setup({ cedes: () => true });
    expect(hover?.targetId).toBe('z');
    expect(hover?.intent).toEqual(SPLIT);
  });

  it('resamples a ceded hover when its inner registration is removed', () => {
    const s = buildStore();
    const e = engineWith(s);
    const outer = asNodeId('z');
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({ id: inner, parentId: outer, container: { strategyId: 'strip', config: {} } }),
    );
    let ceding = true;
    e.addDropTarget(
      outer,
      target(undefined, {
        splits: true,
        getDropIntent: () => (ceding ? SPLIT : { kind: 'insert', index: 0 }),
      }),
    );
    const remove = e.addDropTarget(inner, target(undefined, { cedes: () => true, depth: () => 2 }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover?.intent).toEqual(SPLIT);
    ceding = false;
    remove();
    expect(e.state()?.hover?.intent).toEqual({ kind: 'insert', index: 0 });
  });

  it('inherits a headless stack handoff when a newer layer changes its seam resolver', () => {
    const s = buildStore();
    const e = engineWith(s);
    const outer = asNodeId('z');
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({ id: inner, parentId: outer, container: { strategyId: 'stack', config: {} } }),
    );
    e.addDropTarget(inner, target({ kind: 'insert', index: 0 }, { cedes: () => true }));
    e.addDropTarget(inner, { bounds: () => SQUARE, getInsertionIndex: () => 1 });
    e.addDropTarget(outer, target(SPLIT, { splits: true }));
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toMatchObject({ targetId: outer, intent: SPLIT });
  });

  it('drops a resolver-coupled handoff while another target layer overrides its resolver', () => {
    const s = buildStore();
    const e = engineWith(s);
    const outer = asNodeId('z');
    const inner = asNodeId('inner');
    s.registerNode(
      createNode({
        id: inner,
        parentId: outer,
        container: { strategyId: 'stack', config: {} },
      }),
    );
    e.addDropTarget(outer, target(SPLIT, { splits: true }));
    e.addDropTarget(
      inner,
      target(
        { kind: 'insert', index: 0 },
        {
          cedes: () => true,
          cedesWithResolver: true,
          depth: () => 2,
        },
      ),
    );
    const remove = e.addDropTarget(
      inner,
      target({ kind: 'cell', cell: { col: 0, row: 0 } }, { depth: () => 2 }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toMatchObject({ targetId: inner, intent: { kind: 'cell' } });
    remove();
    e.updateHoverByPoint(50, 50);
    expect(e.state()?.hover).toMatchObject({ targetId: outer, intent: SPLIT });
  });

  it('keeps the hover where the inner target does not cede', () => {
    expect(setup({ cedes: () => false })?.targetId).toBe('inner');
    expect(setup({})?.targetId).toBe('inner');
  });

  it('hands off from a split-capable inner target where it cedes', () => {
    expect(setup({ cedes: () => true, splits: true })?.targetId).toBe('z');
  });

  it('keeps the hover where the inner target resolves its own split', () => {
    const intent: DropIntent = { ...SPLIT, axis: 'x' };
    const hover = setup({ cedes: () => false, splits: true, getDropIntent: () => intent });
    expect(hover?.targetId).toBe('inner');
    expect(hover?.intent).toEqual(intent);
  });

  it('keeps an effective inner split even when the target offers a handoff', () => {
    const intent: DropIntent = { ...SPLIT, axis: 'x' };
    const hover = setup({ cedes: () => true, getDropIntent: () => intent });
    expect(hover?.targetId).toBe('inner');
    expect(hover?.intent).toEqual(intent);
  });

  it('leaves the hover inside when the enclosing target asks for no split there', () => {
    const hover = setup(
      { cedes: () => true },
      { getDropIntent: () => ({ kind: 'insert', index: 1 }) },
    );
    expect(hover?.targetId).toBe('inner');
  });

  it('keeps a ceded drop away from unrelated overlapping targets', () => {
    expect(setup({ cedes: () => true }, {}, false)?.targetId).toBe('other');
  });
});

describe('DragEngine — the group a split drop creates', () => {
  it('takes reorder and drop from the container it splits, under splitConfig', () => {
    const s = buildStore();
    s.updateContainerConfig(asNodeId('z'), {
      reorder: 'handle',
      drop: { split: true },
      gap: 4,
    });
    const e = engineWith(s, { splitConfig: { padding: 2 } });
    e.addDropTarget(
      asNodeId('z'),
      target({ kind: 'split', ontoId: 'b', edge: 'end', axis: 'y' }, { splits: true }),
    );
    e.tryBegin(asNodeId('p'));
    e.updateHoverByPoint(50, 50);
    e.drop();
    expect(s.getContainerView(asNodeId('g1'))?.config).toEqual({
      axis: 'y',
      fill: true,
      reorder: 'handle',
      drop: { split: true },
      padding: 2,
    });
  });
});

it('publishes stationary registration geometry changes without echoing policy updates', () => {
  const store = buildStore();
  const engine = new DragEngine(store);
  const zone = asNodeId('z');
  let x = 10;
  const geometry = { contentPoint: () => ({ x, y: 20 }) };
  const registration = engine.addDropTarget(zone, target(undefined, geometry));
  engine.tryBegin(asNodeId('p'));
  engine.updateHoverByPoint(50, 50);
  const published = vi.fn();
  engine.subscribe(published);
  registration.update(target(undefined, { ...geometry, acceptPolicy: () => undefined }));
  expect(published).not.toHaveBeenCalled();
  registration.update(target(undefined, { contentPoint: () => ({ x: 40, y: 20 }) }));
  expect(published).toHaveBeenCalledOnce();
  registration.update(target(undefined, geometry));
  published.mockClear();
  x = 25;
  registration.update(target(undefined, geometry));
  expect(published).toHaveBeenCalledOnce();
});

it.each(['split', 'stack'] as const)('refuses a %s onto a pane withheld before release', (kind) => {
  const store = buildStore();
  const zone = asNodeId('z');
  const onto = asNodeId('a');
  let shown = true;
  const host = new ContainerHost(store, zone, new Map([['strip', stripStrategy as never]]), {
    includeChild: (child) => shown || child.id !== onto,
  });
  const engine = engineWith(store);
  engine.addDropTarget(
    zone,
    target(
      kind === 'split' ? { kind, ontoId: onto, axis: 'x', edge: 'end' } : { kind, ontoId: onto },
    ),
  );
  engine.tryBegin(asNodeId('p'));
  engine.updateHoverByPoint(50, 50);
  expect(engine.state()?.hover?.accepted).toBe(true);
  shown = false;
  host.setViewport({ w: 300, h: 200 });
  engine.drop();
  expect(store.truth.getParent(asNodeId('p'))?.id).toBe('other');
  host.destroy();
});

it('keeps the floating slot of a headless split incumbent', () => {
  const store = buildStore();
  const zone = asNodeId('z');
  const onto = asNodeId('a');
  const strategy = floatingStrategy(stripStrategy);
  store.setStrategy(zone, 'alias');
  store.patchPlacement(onto, { floating: true });
  store.setContainerState(zone, { at: { [onto]: { x: 32, y: 48, anchor: null } } });
  store.setHints(onto, { preferredSize: { w: 120, h: 80 } });
  const engine = engineWith(store, {
    getStrategy: (id) => (id === 'alias' ? (strategy as never) : undefined),
  });
  engine.addDropTarget(zone, target({ kind: 'split', ontoId: onto, axis: 'x', edge: 'end' }));
  engine.tryBegin(asNodeId('p'));
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(asNodeId('p'))?.id).toBe('g1');
  expect(store.getContainerState(zone)).toMatchObject({ at: { g1: { x: 32, y: 48 } } });
});

it.each(['split', 'stack'] as const)(
  'refuses a %s onto a pane on another page at release',
  (kind) => {
    const store = buildStore();
    const zone = asNodeId('z');
    const onto = asNodeId('a');
    store.setStrategy(zone, 'paged-strip');
    store.updateContainerConfig(zone, { mode: 'assigned', pages: 2 });
    store.patchPlacement(asNodeId('b'), { page: 1 });
    const host = new ContainerHost(
      store,
      zone,
      new Map([['paged-strip', pageStrategy(stripStrategy) as never]]),
    );
    host.setViewport({ w: 300, h: 200 });
    store.setContainerState(zone, { page: 0 });
    const engine = engineWith(store);
    engine.addDropTarget(
      zone,
      target(
        kind === 'split' ? { kind, ontoId: onto, axis: 'x', edge: 'end' } : { kind, ontoId: onto },
      ),
    );
    engine.tryBegin(asNodeId('p'));
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    store.setContainerState(zone, { page: 1 });
    engine.drop();
    expect(store.truth.getParent(asNodeId('p'))?.id).toBe('other');
    host.destroy();
  },
);

it('uses an inactive tab to name an existing stack', () => {
  const store = buildStore();
  const zone = asNodeId('z');
  store.setStrategy(zone, 'stack');
  store.updateContainerConfig(zone, { activeId: asNodeId('b') });
  const engine = engineWith(store);
  engine.addDropTarget(zone, target({ kind: 'stack', ontoId: 'a' }));
  engine.tryBegin(asNodeId('p'));
  engine.drop({ x: 50, y: 50 });
  expect(store.truth.getParent(asNodeId('p'))?.id).toBe(zone);
});
