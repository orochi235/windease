import { describe, expect, it, vi } from 'vitest';
import type { CollapseDrag } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { orderIndexOfSeam } from './dnd/seamIndex.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { shelfStrategy } from './layout/shelf.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { HostPreview, LayoutItem, LayoutStrategy } from './layout-types.js';
import { asNodeId, type Node, type NodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';
import { floatNode } from './tear.js';
import { commitDrop, withDropOutcome } from './test-utils/drop-outcome.js';

const STRATEGIES = {
  strip: stripStrategy,
  stack: stackStrategy,
  grid: gridStrategy,
  desktop: desktopStrategy(),
  shelf: shelfStrategy,
};

/**
 * `parentId` laid out by a host previewing `request` with the outcome of a
 * trial of its drop, as a drag controller hands it one. A drop the store
 * refuses fails the test unless `refused` says the test expects it, and then
 * the host previews with no outcome.
 */
function previewIn<TState>(
  store: Store,
  parentId: NodeId,
  viewport: { w: number; h: number },
  strategy: LayoutStrategy<TState, string, unknown>,
  request: HostPreview | undefined,
  options: {
    /** Strategies by id, beside `strategy` for `parentId`'s own. */
    strategies?: Record<string, LayoutStrategy<void, string, unknown>>;
    natural?: ReadonlyMap<string, { w: number; h: number }>;
    pointer?: { x: number; y: number };
    drag?: CollapseDrag;
    includeChild?: (node: Node) => boolean;
    refused?: true;
  } = {},
) {
  const own = store.truth.getNode(parentId)?.container?.strategyId;
  const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>(
    Object.entries({ ...STRATEGIES, ...options.strategies }) as never,
  );
  if (own !== undefined) registry.set(own, strategy as never);
  // Mounted first, as during a drag, so the trial runs with the host taking part.
  const host = new ContainerHost(
    store,
    parentId,
    registry,
    options.includeChild ? { includeChild: options.includeChild } : {},
  );
  let preview = request ?? null;
  if (request && options.refused) {
    expect(() => withDropOutcome(store, parentId, request, registry)).toThrow();
  } else if (request) {
    preview = withDropOutcome(store, parentId, request, registry);
  }
  try {
    host.setViewport(viewport);
    for (const [id, size] of options.natural ?? []) host.setNaturalSize(id as NodeId, size);
    if (options.drag) host.setDrag(options.drag);
    if (options.pointer) host.setPointer(options.pointer);
    host.setPreview(preview);
    return host.layout();
  } finally {
    host.destroy();
  }
}

/** Pane `ghost`, waiting in container `o` to be dragged in. */
function addGhost(store: Store) {
  const o = asNodeId('o');
  store.registerNode(createNode({ id: o, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ kind: 'panel', id: asNodeId('ghost'), parentId: o }));
  store.showNode(asNodeId('ghost'));
}

describe('a drop preview laid out from its outcome', () => {
  const viewport = { w: 300, h: 100 };
  const cursor = { x: 20, y: 30 };

  function previewTree(store = new Store()) {
    const add = (
      name: string,
      parentId?: ReturnType<typeof asNodeId>,
      container?: NonNullable<Parameters<typeof createNode>[0]['container']>,
    ) => {
      const id = asNodeId(name);
      store.registerNode(
        createNode({
          id,
          ...(parentId !== undefined ? { parentId } : {}),
          ...(container ? { container } : {}),
        }),
      );
      store.showNode(id);
      return id;
    };
    const strip = {
      strategyId: 'strip',
      config: { fill: true, overshoot: 'hide', resizeMode: 'neighbor' },
    };
    return { store, add, strip };
  }

  it.each([
    ['an arrival from another container', false],
    ['a move within the container', true],
  ])('tells a strategy whether %s is a reorder', (_, local) => {
    const { store, add, strip } = previewTree();
    const from = add('from', undefined, strip);
    const to = add('to', undefined, strip);
    add('incumbent', to);
    const source = add('source', local ? to : from);
    const seen: unknown[] = [];
    // Shaped like a consumer strategy that restyles an arriving card.
    const strategy: LayoutStrategy<void> = {
      ...stripStrategy,
      layout(input) {
        if (input.preview) seen.push(input.preview.reorder);
        return stripStrategy.layout(input);
      },
    };
    const result = previewIn(store, to, viewport, strategy, {
      insertId: source,
      insertIndex: 0,
      cursor,
    });
    expect(result.isPreview).toBe(true);
    expect(seen).toEqual([local]);
  });

  it.each([
    ['grid', { strategyId: 'grid', config: { cols: 3 } }, {}],
    ['grid, to a cell', { strategyId: 'grid', config: { cols: 3 } }, { cell: { col: 2, row: 1 } }],
    ['strip', { strategyId: 'strip', config: { fill: true } }, {}],
    ['desktop', { strategyId: 'desktop', config: {} }, {}],
    ['floating grid', { strategyId: 'floating', config: { inner: { cols: 3 } } }, {}],
  ])('previews an arrival to a %s where the commit puts it', (_, container, extra) => {
    const registry = new Map<string, LayoutStrategy<never, string, unknown>>([
      ...(Object.entries(STRATEGIES) as [string, LayoutStrategy<never, string, unknown>][]),
      ['floating', floatingStrategy(gridStrategy) as never],
    ]);
    const { store, add, strip } = previewTree();
    const from = add('from', undefined, strip);
    const to = add('to', undefined, container);
    const source = add('source', from);
    for (const id of [add('first', to), add('second', to), source])
      store.setHints(id, { preferredSize: { w: 60, h: 40 } });
    const request = { insertId: source, insertIndex: 1, cursor, ...extra };
    const host = new ContainerHost(store, to, registry as never);
    host.setViewport(viewport);
    host.setPreview(withDropOutcome(store, to, request, registry as never));
    const preview = host.layout();
    commitDrop(store, to, request, registry as never);
    host.setPreview(null);
    const committed = host.layout();
    expect(preview.isPreview).toBe(true);
    expect(preview.placements.has(source)).toBe(true);
    expect([...preview.placements]).toEqual([...committed.placements]);
    host.destroy();
  });

  it('defaults a mutating headless filter to inclusion for a preview', () => {
    const { store, add, strip } = previewTree();
    const from = add('from', undefined, strip);
    const to = add('to', undefined, strip);
    const source = add('source', from);
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const result = previewIn(
        store,
        to,
        viewport,
        stripStrategy,
        { insertId: source, cursor },
        {
          includeChild: ({ id }) => {
            store.setMeta(id, { changed: true });
            return false;
          },
        },
      );
      expect(result.placements.has(source)).toBe(true);
      expect(store.truth.getNode(source)?.meta?.changed).toBeUndefined();
      expect(report).toHaveBeenCalled();
    } finally {
      report.mockRestore();
    }
  });

  it.each([true, false])('projects a custom layout cell for a local move %s', (local) => {
    const { store, add, strip } = previewTree();
    const to = add('to', undefined, strip);
    const from = local ? to : add('from', undefined, strip);
    const source = add('source', from);
    const original = { col: 0, row: 0 };
    const cell = { col: 1, row: 0 };
    store.patchPlacement(source, { cell: original });
    let offered: unknown;
    const strategy = {
      ...stripStrategy,
      layout(input: Parameters<typeof stripStrategy.layout>[0]) {
        if (input.preview) offered = input.items.find(({ id }) => id === source)?.placement?.cell;
        return stripStrategy.layout(input);
      },
    };
    previewIn(store, to, viewport, strategy, {
      insertId: source,
      cursor,
      cell,
    });
    expect(offered).toEqual(cell);
    expect(store.truth.getNode(source)?.membership?.placement.cell).toEqual(original);
  });

  it('does not preview a split onto the source itself', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('source', root);
    const normal = runStrategyForContainer(store, root, viewport, stripStrategy, undefined);
    const result = previewIn(
      store,
      root,
      viewport,
      stripStrategy,
      { insertId: source, cursor, split: { ontoId: source, axis: 'x', edge: 'start' } },
      { refused: true },
    );

    expect(result.isPreview).toBe(false);
    expect(result.placements).toEqual(normal.placements);
  });

  it('does not preview an arriving pane excluded by the layout filter', () => {
    const { store, add, strip } = previewTree();
    const from = add('from', undefined, strip);
    const to = add('to', undefined, strip);
    const source = add('source', from);
    const resident = add('resident', to);
    const result = previewIn(
      store,
      to,
      viewport,
      stripStrategy,
      { insertId: source, cursor },
      { includeChild: ({ id }) => id !== source },
    );

    expect(result.isPreview).toBe(false);
    expect([...result.placements.keys()]).toEqual([resident]);
  });

  it('gives a hidden pane its clamped pin when a split consumes a sibling', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('source', root);
    const target = add('target', root);
    const held = add('held', root);
    store.hideNode(held);
    store.setPinned(held, 2);
    let hidden: Parameters<typeof stripStrategy.layout>[0]['hidden'];
    const observer = {
      ...stripStrategy,
      layout: (args: Parameters<typeof stripStrategy.layout>[0]) => {
        // The new split wrapper is laid out too; only the root holds `held`.
        if (!args.items.some(({ id }) => id === source)) hidden = args.hidden;
        return stripStrategy.layout(args);
      },
    };
    previewIn(store, root, viewport, observer, {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'start' },
    });
    expect(hidden).toEqual([{ id: held, before: 1, placement: { pinned: true } }]);
  });

  it('sends hidden panes in the same order that moving across a pinned slot will commit', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const resident = add('resident', root);
    const hidden = add('hidden', root);
    const held = add('held', root);
    const source = add('source', root);
    store.hideNode(hidden);
    store.hideNode(held);
    store.setPinned(held, 2);
    let order: string[] = [];
    const observer = {
      ...stripStrategy,
      layout: (args: Parameters<typeof stripStrategy.layout>[0]) => {
        if (args.preview) order = args.hidden?.map(({ id }) => id) ?? [];
        return stripStrategy.layout(args);
      },
    };
    previewIn(store, root, viewport, observer, {
      insertId: source,
      cursor,
      insertIndex: 0,
    });

    expect(order).toEqual([held, hidden]);
    expect(store.getContainerView(root)?.childOrder).toEqual([resident, hidden, held, source]);
  });

  it.each(['aliased', 'stale active', 'filtered'] as const)(
    'uses the tree’s effective stack fallback in a %s preview',
    (mode) => {
      const { store, add, strip } = previewTree();
      const group = asNodeId('group');
      const root = add('root', undefined, {
        strategyId: mode === 'aliased' ? 'tabs' : 'stack',
        config: {
          fallback: 'next',
          ...(mode === 'stale active'
            ? { activeId: 'gone' }
            : mode === 'filtered'
              ? { activeId: group }
              : {}),
        },
      });
      const first = mode === 'filtered' ? add('first', root) : undefined;
      add(group, root, { ...strip, autoPrune: true });
      const next = add('next', root);
      const extra = add('extra', root);
      const source = add('source', group);
      if (!first) store.setPinned(next, 1);
      const result = previewIn(
        store,
        root,
        viewport,
        stackStrategy,
        { insertId: source, cursor, insertIndex: first ? 4 : 1 },
        mode === 'filtered' ? { includeChild: ({ id }) => id !== next } : {},
      );

      expect([...result.placements.keys()]).toEqual([mode === 'filtered' ? extra : next]);
    },
  );

  it('refuses to preview a split onto an inactive tab, and selects the next tab when the store makes it', () => {
    const { store, add } = previewTree();
    const source = asNodeId('source');
    const root = add('root', undefined, {
      strategyId: 'stack',
      config: { activeId: source, fallback: 'next' },
    });
    const target = add('target', root);
    add(source, root);
    const next = add('next', root);
    const result = previewIn(
      store,
      root,
      viewport,
      stackStrategy,
      { insertId: source, cursor, split: { ontoId: target, axis: 'x', edge: 'start' } },
      { refused: true },
    );

    expect(result.isPreview).toBe(false);
    expect([...result.placements.keys()]).toEqual([source]);
    store.splitInto(source, target, { id: asNodeId('split'), axis: 'x', edge: 'start' });
    expect(store.getContainerView(root)?.config).toMatchObject({ activeId: next });
  });

  it('infers a same-parent cell preview from moved geometry without a strategy flag', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('source', root);
    const strategy: LayoutStrategy<void> = {
      name: 'cell probe',
      layout: ({ preview }) => ({
        affordances: [],
        placements: new Map([
          [source, { x: (preview?.cell?.col ?? 0) * 50, y: 0, z: 0, w: 50, h: 50 }],
        ]),
      }),
    };
    const result = previewIn(store, root, viewport, strategy, {
      insertId: source,
      cursor,
      cell: { col: 1, row: 0 },
    });

    expect(result.isPreview).toBe(true);
    expect(result.placements.get(source)?.x).toBe(50);
  });

  it('keeps the floated slot size and recovers the source’s docked preferred size for a split', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, { strategyId: 'desktop', config: { clamp: false } });
    const origin = add('origin', undefined, strip);
    const source = add('source', origin);
    const target = add('target', origin);
    const desktop = desktopStrategy();
    store.setHints(source, { preferredSize: { w: 90, h: 80 } });
    store.setHints(target, { turn: 90 });
    for (const pane of [source, target]) {
      floatNode(store, desktop as never, pane, root, {
        at: { x: 5, y: 5 },
        size: { w: 240, h: 100 },
      });
    }
    let sourceWidth: number | undefined;
    const inner = {
      ...stripStrategy,
      layout: (args: Parameters<typeof stripStrategy.layout>[0]) => {
        sourceWidth = args.items.find(({ id }) => id === source)?.hints?.preferredSize?.w;
        return stripStrategy.layout(args);
      },
    };
    const result = previewIn(
      store,
      root,
      { w: 400, h: 300 },
      desktop,
      { insertId: source, cursor, split: { ontoId: target, axis: 'y', edge: 'start' } },
      { strategies: { strip: inner } },
    );

    expect(result.isPreview).toBe(true);
    expect(result.placements.get(target)?.w).toBe(240);
    expect(sourceWidth).toBe(90);
  });

  it('lets a collapse policy read an arrival’s cleared cell on preview and commit', () => {
    const observed: unknown[] = [];
    const { store, add, strip } = previewTree(
      new Store({
        collapsePolicy: ({ id, parentId, getNode }) => {
          if (id !== source || parentId !== target) return null;
          const cell = getNode(id)?.membership?.placement.cell;
          observed.push(cell);
          return { extent: cell ? 24 : 0 };
        },
      }),
    );
    const from = add('from', undefined, { strategyId: 'grid', config: {} });
    const target = add('target', undefined, strip);
    const source = add('source', from, strip);
    store.patchPlacement(source, { cell: { col: 0, row: 0 } });

    const layout = (preview?: HostPreview) =>
      previewIn(store, target, viewport, stripStrategy, preview);
    layout({ insertId: source, cursor });
    expect(new Set(observed)).toEqual(new Set([undefined]));

    observed.length = 0;
    store.moveNode(source, target);
    layout();
    expect(new Set(observed)).toEqual(new Set([undefined]));
  });

  it('shows an arrival to the collapse policy when its destination is promoted', () => {
    const observed: Array<boolean | undefined> = [];
    const { store, add, strip } = previewTree(
      new Store({
        collapsePolicy: ({ id, parentId, getNode }) => {
          if (id !== tray || parentId !== target) return null;
          const hasArrival = getNode(target)?.container?.childOrder.includes(source);
          observed.push(hasArrival);
          return { extent: hasArrival ? 24 : 0 };
        },
      }),
    );
    const root = add('root', undefined, strip);
    const wrapper = add('wrapper', root, { ...strip, autoUnsplit: true });
    const source = add('source', wrapper);
    const target = add('target', wrapper, strip);
    const tray = add('tray', target, strip);

    const layout = (preview?: HostPreview) =>
      previewIn(store, target, viewport, stripStrategy, preview);
    // Asked about the tree as it is too, which has no arrival.
    expect(layout({ insertId: source, cursor }).placements.get(tray)?.w).toBe(24);
    expect(observed).toContain(true);

    observed.length = 0;
    store.moveNode(source, target);
    expect(store.truth.getParent(target)?.id).toBe(root);
    expect(layout().placements.get(tray)?.w).toBe(24);
    expect(new Set(observed)).toEqual(new Set([true]));
  });

  it('describes the new split wrapper to the collapse policy of a pane in it', () => {
    const source = asNodeId('source');
    const target = asNodeId('target');
    const root = asNodeId('root');
    const checks: unknown[] = [];
    const { store, add, strip } = previewTree(
      new Store({
        collapsePolicy: ({ id, parentId, parent }) => {
          if (id === source) checks.push({ parentId, parent });
          return null;
        },
      }),
    );
    add(root, undefined, strip);
    const origin = add('origin', undefined, strip);
    add(source, origin, strip);
    add(target, root);
    const result = previewIn(store, root, viewport, stripStrategy, {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'start' },
    });
    expect(result.isPreview).toBe(true);
    expect(checks).toContainEqual({
      parentId: 'split-1',
      parent: { strategyId: 'strip', config: { axis: 'x', fill: true } },
    });
  });

  it.each(['hidden', 'removed'] as const)('drops a retained split with a %s source', (status) => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('incoming', root);
    const target = add('target', root);
    const preview: HostPreview = {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'start' },
    };
    const registry = new Map([['strip', stripStrategy]]);
    const host = new ContainerHost(store, root, registry);
    host.setViewport(viewport);
    host.setPreview(withDropOutcome(store, root, preview, registry as never));
    expect(host.layout().isPreview).toBe(true);
    if (status === 'hidden') store.hideNode(source);
    else store.unregisterNode(source);
    expect(host.layout().isPreview).toBeFalsy();
    expect(host.layout().placements.has(source)).toBe(false);
    host.destroy();
  });

  it('reads the source host measurement', () => {
    const { store, add, strip } = previewTree();
    const from = add('from', undefined, strip);
    const to = add('to', undefined, strip);
    const source = add('source', from);
    const target = add('target', to);
    store.setHints(source, { sizing: { w: 'content' } });
    const strategy = new Map([['strip', stripStrategy]]);
    const fromHost = new ContainerHost(store, from, strategy);
    const toHost = new ContainerHost(store, to, strategy);
    fromHost.setNaturalSize(source, { w: 84, h: 27 });
    toHost.setViewport(viewport);
    const request = {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'start' },
    } as const;
    toHost.setPreview(withDropOutcome(store, to, request, strategy as never));
    expect(toHost.layout().placements.get(source)?.w).toBe(84);
    fromHost.destroy();
    toHost.destroy();
  });

  it('supplies the clamped wrapper pin to the parent strategy in a split preview', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('source', root);
    const target = add('target', root);
    store.setPinned(target, 1);
    const pins: unknown[] = [];
    const strategy: LayoutStrategy<void> = {
      ...stripStrategy,
      layout(input) {
        const at = input.items.findIndex(({ id }) => id === 'split-1');
        if (at >= 0) pins.push(input.items[at]?.placement?.pinned ? at : null);
        return stripStrategy.layout(input);
      },
    };
    const result = previewIn(store, root, viewport, strategy, {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'end' },
    });
    expect(result.isPreview).toBe(true);
    expect(pins).toEqual([0]);
  });

  it('drops the outer title handle that would belong to a new desktop wrapper', () => {
    const { store, add } = previewTree();
    const root = add('root', undefined, { strategyId: 'desktop', config: { drag: true } });
    const source = add('source', root);
    const target = add('target', root);
    const unrelated = add('other', root);
    store.patchPlacement(target, { x: 5, y: 5, size: { w: 120, h: 70 } });
    store.patchPlacement(unrelated, { x: 160, y: 5, size: { w: 120, h: 70 } });
    const desktop = desktopStrategy();
    const state = desktop.initialState([], {});
    const baseline = runStrategyForContainer(store, root, viewport, desktop, state);
    expect(baseline.affordances.some(({ childId }) => childId === target)).toBe(true);
    const result = previewIn(store, root, viewport, desktop, {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'end' },
    });
    expect(result.isPreview).toBe(true);
    expect(result.affordances.some(({ childId }) => childId === target)).toBe(false);
    expect(result.affordances.some(({ childId }) => childId === unrelated)).toBe(true);
  });

  it.each([false, true])(
    'selects the pin-routed fallback with explicit active tab %s',
    (explicit) => {
      const { store, add, strip } = previewTree();
      const stack = add('root', undefined, {
        strategyId: 'stack',
        config: { fallback: 'next', ...(explicit ? { activeId: 'group' } : {}) },
      });
      const group = add('group', stack, { ...strip, autoPrune: true });
      const pin = add('pinned', stack);
      add('last', stack);
      const source = add('source', group);
      store.setPinned(pin, 1);
      const result = previewIn(store, stack, viewport, stackStrategy, {
        insertId: source,
        insertIndex: 1,
        cursor,
      });
      expect([...result.placements.keys()]).toEqual([pin]);
      store.moveNode(source, stack, 1);
      expect(store.getContainerView(stack)?.config).toMatchObject({ activeId: pin });
    },
  );

  it('keeps a filtered same-parent pane out of preview', () => {
    const { store, add } = previewTree();
    const root = add('root', undefined, { strategyId: 'grid', config: {} });
    const visible = add('visible', root);
    const source = add('source', root);
    const registry = new Map([['grid', gridStrategy]]);
    const host = new ContainerHost(store, root, registry, {
      includeChild: ({ id }) => id !== source,
    });
    const fullHost = new ContainerHost(store, root, registry);
    const preview = withDropOutcome(
      store,
      root,
      { insertId: source, insertIndex: 0, cursor },
      registry as never,
    );
    for (const renderer of [host, fullHost]) {
      renderer.setViewport(viewport);
      renderer.setPreview(preview);
    }

    expect(host.layout().isPreview).toBe(false);
    expect([...host.layout().placements.keys()]).toEqual([visible]);
    expect(fullHost.layout().placements.has(source)).toBe(true);
    host.destroy();
    fullHost.destroy();
  });

  it.each(['before target', 'at end'] as const)(
    'matches the committed split with a pin %s',
    (held) => {
      const { store, add, strip } = previewTree();
      const root = add('root', undefined, strip);
      const source = add('source', root);
      const following =
        held === 'before target' ? ['pin', 'target', 'other'] : ['other', 'target', 'pin'];
      for (const name of following) add(name, root);
      const target = asNodeId('target');
      const pin = asNodeId('pin');
      const wrapper = asNodeId('wrapper');
      store.setPinned(pin, held === 'before target' ? 1 : 3);
      const seen: { id: string; pin: unknown }[][] = [];
      const strategy: LayoutStrategy<void> = {
        ...stripStrategy,
        layout(input) {
          seen.push(input.items.map(({ id, placement }) => ({ id, pin: placement?.pinned })));
          return stripStrategy.layout(input);
        },
      };
      const split = { ontoId: target, axis: 'y', edge: 'start' } as const;
      const proposed = previewIn(store, root, viewport, strategy, {
        insertId: source,
        cursor,
        split: { ...split, wrapperId: wrapper },
      });
      store.splitInto(source, target, { ...split, id: wrapper });
      const committed = runStrategyForContainer(store, root, viewport, strategy, undefined);
      expect(proposed.isPreview).toBe(true);
      const slot = committed.placements.get(wrapper)!;
      expect(proposed.placements.get(target)).toMatchObject({ x: slot.x, w: slot.w });
      // The root's layouts holding the wrapper, previewed and committed. The wrapper's own layout
      // and the live root the preview checks its handles against come between.
      const roots = seen.filter((items) => items.some(({ id }) => id === wrapper));
      expect(roots).toHaveLength(2);
      const [previewed, landed] = roots;
      expect(previewed).toEqual(landed);
      const at = held === 'before target' ? 1 : 2;
      expect(previewed?.[at]).toEqual({ id: pin, pin: true });
    },
  );

  it('keeps the promoted pane’s measured size and the group’s placement', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, { ...strip, config: { axis: 'x', fill: true } });
    const group = add('group', root, { ...strip, autoUnsplit: true });
    const source = add('source', group);
    const survivor = add('survivor', group);
    add('neighbor', root);
    store.setHints(survivor, { sizing: { w: 'content' } });
    store.patchPlacement(survivor, { sticky: true, priority: 99 });
    const host = new ContainerHost(store, group, new Map([['strip', stripStrategy]]));
    const measured = { w: 102, h: 30 };
    host.setNaturalSize(survivor, measured);
    const promoted: LayoutItem[] = [];
    const strategy: LayoutStrategy<void> = {
      ...stripStrategy,
      layout(input) {
        // The live row, laid out to check the handles, still holds the group instead.
        promoted.push(...input.items.filter(({ id }) => id === survivor));
        return stripStrategy.layout(input);
      },
    };
    const result = previewIn(store, root, viewport, strategy, {
      insertId: source,
      cursor,
    });
    expect(result.isPreview).toBe(true);
    expect(promoted).toHaveLength(1);
    expect(promoted[0]?.natural).toEqual(measured);
    expect(promoted[0]?.placement).toBeUndefined();
    expect(result.placements.get(group)?.w).toBe(102);
    expect(result.sticky?.has(group)).toBeFalsy();
    host.destroy();
  });

  it('suppresses a promoted pane’s handle when its live dispatch identity differs', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, { ...strip, config: { axis: 'x', fill: true } });
    const group = add('group', root, { ...strip, autoUnsplit: true });
    const source = add('source', group);
    const survivor = add('survivor', group);
    const neighbor = add('neighbor', root);
    const other = add('other', root);
    const result = previewIn(store, root, viewport, stripStrategy, {
      insertId: source,
      insertIndex: 3,
      cursor,
    });
    expect(result.isPreview).toBe(true);
    // Only the seam the live row also has: neither the promoted pane's nor the arriving pane's.
    expect(result.affordances.map(({ affects }) => affects)).toEqual([[neighbor]]);
    expect(result.affordances.some(({ id }) => id.includes(String(survivor)))).toBe(false);
    expect([...result.placements.keys()].sort()).toEqual([group, neighbor, other, source].sort());
  });

  it('redraws a still preview when the promoted pane is measured again', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, { ...strip, config: { axis: 'x', fill: true } });
    const group = add('group', root, { ...strip, autoUnsplit: true });
    const source = add('source', group);
    const survivor = add('survivor', group);
    add('neighbor', root);
    store.setHints(survivor, { sizing: { w: 'content' } });
    const registry = new Map([['strip', stripStrategy as never]]);
    const groupHost = new ContainerHost(store, group, registry);
    groupHost.setNaturalSize(survivor, { w: 102, h: 30 });
    const host = new ContainerHost(store, root, registry);
    host.setViewport(viewport);
    host.setPreview(withDropOutcome(store, root, { insertId: source, cursor }, registry));
    expect(host.layout().placements.get(group)?.w).toBe(102);

    groupHost.setNaturalSize(survivor, { w: 120, h: 30 });
    expect(host.layout().placements.get(group)?.w).toBe(120);
    host.destroy();
    groupHost.destroy();
  });

  it.each([
    ['another container', false],
    ['the same container', true],
  ])(
    'keeps the measured target width on the outer slot of a cross-axis split from %s',
    (_, local) => {
      const { store, add, strip } = previewTree();
      const root = add('root', undefined, { ...strip, config: { axis: 'x', fill: true, gap: 0 } });
      const from = add('from', undefined, strip);
      const target = add('target', root);
      const neighbor = add('neighbor', root);
      const source = add('source', local ? root : from);
      store.setHints(target, { sizing: { w: 'content' } });
      const host = new ContainerHost(store, root, new Map([['strip', stripStrategy]]));
      host.setViewport(viewport);
      host.setNaturalSize(target, { w: 100, h: 30 });
      // Measured here too when local, and the wrapper takes the slot of the target, not of this.
      host.setNaturalSize(source, { w: 60, h: 30 });
      expect(host.layout().placements.get(target)?.w).toBe(100);
      const request = {
        insertId: source,
        cursor,
        split: { ontoId: target, edge: 'start', axis: 'y' },
      } as const;
      host.setPreview(withDropOutcome(store, root, request));

      expect(host.layout().isPreview).toBe(true);
      expect(host.layout().placements.get(source)?.w).toBe(100);
      expect(host.layout().placements.get(target)?.w).toBe(100);
      expect(host.layout().placements.get(neighbor)?.x).toBe(100);
      host.destroy();
    },
  );

  it('restores a floated target’s docked size inside the previewed split only', () => {
    const { store, add, strip } = previewTree();
    const desktop = desktopStrategy();
    const root = add('root', undefined, { strategyId: desktop.name, config: {} });
    const from = add('from', undefined, strip);
    const source = add('source', from);
    const target = add('target', from);
    const wrapper = asNodeId('wrapper');
    const prior = { w: 90, h: 70 };
    const floated = { w: 240, h: 100 };
    store.setHints(target, { preferredSize: prior });
    floatNode(store, desktop as never, target, root, { at: { x: 20, y: 10 }, size: floated });
    const split = { ontoId: target, axis: 'x', edge: 'end' } as const;
    const seen: unknown[] = [];
    const inner: LayoutStrategy<void> = {
      ...stripStrategy,
      layout(input) {
        seen.push(input.items.find(({ id }) => id === target)?.hints?.preferredSize);
        return stripStrategy.layout(input);
      },
    };
    const layout = previewIn(
      store,
      root,
      viewport,
      desktop,
      { insertId: source, cursor, split },
      { strategies: { strip: inner } },
    );
    expect(seen).toEqual([prior]);
    expect(layout.isPreview).toBe(true);
    expect(store.truth.getNode(target)?.hints?.preferredSize).toEqual(floated);
    store.splitInto(source, target, { ...split, id: wrapper });
    expect(store.truth.getNode(wrapper)?.hints?.preferredSize).toEqual(floated);
    expect(store.truth.getNode(target)?.hints?.preferredSize).toEqual(prior);
  });

  it('shows only the zoomed pane when a split names a pane the zoom withholds', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const from = add('from', undefined, strip);
    const source = add('source', from);
    const target = add('target', root);
    const zoom = add('zoomed', root);
    store.updateContainerConfig(root, { zoom });
    const preview = {
      insertId: source,
      cursor,
      split: { ontoId: target, axis: 'x', edge: 'start' },
    } as const;
    const result = previewIn(store, root, viewport, stripStrategy, preview, { refused: true });
    expect(result.isPreview).toBe(false);
    expect([...result.placements.keys()]).toEqual([zoom]);
  });

  it('marks a same-slot insert that releases the pane from its fixed grid cell', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('source', root);
    add('next', root);
    store.patchPlacement(source, { cell: { col: 2, row: 0 } });
    const strategy: LayoutStrategy<void> = {
      name: 'placed by cell or child order',
      layout({ items }) {
        return {
          affordances: [],
          placements: new Map(
            items.map((item, index) => [
              item.id,
              { x: (item.placement?.cell?.col ?? index) * 50, y: 0, w: 50, h: 50, z: 0 },
            ]),
          ),
        };
      },
    };
    const result = previewIn(store, root, viewport, strategy, {
      insertId: source,
      cursor,
      insertIndex: 0,
    });
    expect(result.isPreview).toBe(true);
    expect(result.placements.get(source)?.x).toBe(0);
  });

  it('marks a reorder whose only geometry change is its sticky insets', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const source = add('source', root);
    add('next', root);
    const strategy: LayoutStrategy<void> = {
      name: 'stacking sticky headers',
      layout({ items }) {
        return {
          affordances: [],
          placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, w: 50, h: 50, z: 0 }])),
          sticky: new Map(items.map(({ id }, index) => [id, { y: index * 50 }])),
        };
      },
    };
    const result = previewIn(store, root, viewport, strategy, {
      insertId: source,
      cursor,
      insertIndex: 1,
    });
    expect(result.isPreview).toBe(true);
    expect(result.sticky?.get(source)).toEqual({ y: 50 });
  });

  it.each(['start', 'end'] as const)(
    'keeps the current layout of a group a split at the %s edge dissolves',
    (edge) => {
      const { store, add, strip } = previewTree();
      const root = add('root', undefined, strip);
      const a = add('a', root);
      const b = add('b', root);
      const group = asNodeId('group');
      store.splitInto(a, b, { id: group, axis: 'x', edge: 'start', config: { padding: 15 } });
      const split = { ontoId: b, axis: 'y', edge } as const;
      const preview = previewIn(store, group, viewport, stripStrategy, {
        insertId: a,
        cursor,
        split,
      });
      expect(preview.isPreview).toBe(false);
      expect(preview.placements).toEqual(
        runStrategyForContainer(store, group, viewport, stripStrategy, undefined).placements,
      );
      const wrapper = asNodeId('wrapper');
      store.splitInto(a, b, { id: wrapper, ...split });
      expect(store.truth.getNode(group)).toBeUndefined();
      expect(store.truth.getParent(wrapper)?.id).toBe(root);
    },
  );

  it('clamps destination pins after the incoming pane lands and its old group prunes', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const group = add('group', root, { ...strip, autoPrune: true });
    const first = add('first', root);
    const pinned = add('pinned', root);
    const source = add('source', group);
    store.setPinned(pinned, 2);

    const proposed = previewIn(store, root, viewport, stripStrategy, {
      insertId: source,
      cursor,
    });
    store.moveNode(source, root);
    expect(store.getContainerView(root)?.childOrder).toEqual([first, source, pinned]);
    expect(proposed.placements).toEqual(
      runStrategyForContainer(store, root, viewport, stripStrategy, undefined).placements,
    );
    expect([...proposed.placements.keys()]).toEqual([first, source, pinned]);
  });

  it('previews a pinned arrival at its new slot when its source group prunes', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const group = add('group', root, { ...strip, autoPrune: true });
    const first = add('first', root);
    const second = add('second', root);
    const source = add('source', group);
    store.setPinned(source, 0);
    const proposed = previewIn(store, root, viewport, stripStrategy, {
      insertId: source,
      cursor,
    });
    expect([...proposed.placements.keys()]).toEqual([first, second, source]);
    store.moveNode(source, root);
    expect(store.getPinnedIndex(source)).toBe(2);
    expect(proposed.placements).toEqual(
      runStrategyForContainer(store, root, viewport, stripStrategy, undefined).placements,
    );
  });

  it.each(['projected hidden survivor', 'stale order missing a hidden child'] as const)(
    'places the correct reveal gap for a %s',
    (mode) => {
      const { store, add, strip } = previewTree();
      const root = add('root', undefined, strip);
      const projected = mode === 'projected hidden survivor';
      const group = projected ? add('group', root, { ...strip, autoUnsplit: true }) : root;
      const source = add('a', group);
      const hidden = add('hidden', group);
      const b = add('b', root);
      store.hideNode(hidden);
      const rows: Parameters<LayoutStrategy<void>['layout']>[0][] = [];
      const strategy: LayoutStrategy<void> = {
        ...stripStrategy,
        layout(input) {
          rows.push(input);
          return stripStrategy.layout(input);
        },
      };
      const proposed = previewIn(store, root, viewport, strategy, {
        insertId: source,
        insertIndex: projected ? 0 : 1,
        cursor,
      });
      store.moveNode(source, root, projected ? 0 : 2);
      expect(store.getContainerView(root)?.childOrder).toEqual(
        projected ? [source, hidden, b] : [hidden, b, source],
      );
      const committed = runStrategyForContainer(store, root, viewport, strategy, undefined);
      // The rows in the dropped order, previewed and committed; the live row comes between.
      const landed = rows.filter(({ items }) => items[0]?.id === (projected ? source : b));
      expect(landed).toHaveLength(2);
      for (const row of landed) {
        expect(row.hidden).toEqual([
          expect.objectContaining({ id: hidden, before: projected ? 1 : 0 }),
        ]);
      }
      const reveals = committed.affordances.filter(({ reveal }) => reveal?.id === hidden);
      expect(reveals).toHaveLength(1);
      // While the pane is still hidden inside the group, the live root has no handle to reveal it.
      expect(proposed.affordances).toEqual(projected ? [] : reveals);
    },
  );

  it('drops a source unregistered mid-hover', () => {
    const { store, add, strip } = previewTree();
    const sourceParent = add('source-parent', undefined, strip);
    const root = add('root', undefined, { strategyId: 'grid', config: {} });
    const incumbent = add('incumbent', root);
    const source = add('source', sourceParent);
    const registry = new Map([['grid', gridStrategy as never]]);
    const host = new ContainerHost(store, root, registry);
    host.setViewport(viewport);
    host.setPreview(withDropOutcome(store, root, { insertId: source, cursor }, registry));
    expect(host.layout().placements.has(source)).toBe(true);
    store.unregisterNode(source);
    expect([...host.layout().placements.keys()]).toEqual([incumbent]);
    expect(host.layout().isPreview).toBe(false);
    host.destroy();
  });

  it.each([false, true])(
    'projects the incoming pane’s destination pin policy (allows pinning: %s)',
    (allowsPinning) => {
      const { store, add, strip } = previewTree();
      const sourceParent = add('source-parent', undefined, strip);
      for (const id of ['first', 'second']) add(id, sourceParent);
      const source = add('source', sourceParent);
      store.setPinned(source, 2);
      const root = add('root', undefined, { ...strip, allowsPinning });
      const incumbent = add('incumbent', root);
      const seen: unknown[] = [];
      const strategy: LayoutStrategy<void> = {
        ...stripStrategy,
        layout(input) {
          const item = input.items.find((child) => child.id === source);
          // The live row, laid out to check the handles, does not hold the source yet.
          if (item) seen.push(item.placement?.pinned);
          return stripStrategy.layout(input);
        },
      };
      const proposed = previewIn(store, root, viewport, strategy, {
        insertId: source,
        cursor,
      });
      expect(seen).toHaveLength(1);
      store.moveNode(source, root);
      const actual = runStrategyForContainer(store, root, viewport, strategy, undefined);
      expect(new Set(seen)).toEqual(new Set([allowsPinning ? true : undefined]));
      expect(proposed.placements).toEqual(actual.placements);
      expect([...proposed.placements.keys()]).toEqual([incumbent, source]);
    },
  );

  it('infers a preview when only the numeric channels change', () => {
    const { store, add, strip } = previewTree();
    const root = add('root', undefined, strip);
    const a = add('a', root);
    const b = add('b', root);
    const strategy: LayoutStrategy<void> = {
      name: 'opacity',
      layout({ items }) {
        return {
          placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }])),
          affordances: [],
          channels: new Map(items.map(({ id }, index) => [id, { opacity: index / 2 }])),
        };
      },
    };
    const ordinary = runStrategyForContainer(store, root, viewport, strategy, undefined);
    const proposed = previewIn(store, root, viewport, strategy, {
      insertId: b,
      insertIndex: 0,
      cursor,
    });
    expect(proposed.placements).toEqual(ordinary.placements);
    expect(proposed.channels?.get(a)).toEqual({ opacity: 0.5 });
    expect(proposed.isPreview).toBe(true);
  });

  it('keeps the current layout in a host whose container the drop dissolves', () => {
    {
      const store = new Store();
      const root = asNodeId('root');
      const target = asNodeId('target');
      const group = asNodeId('group');
      const pane = asNodeId('pane');
      const container = { strategyId: 'strip', config: { fill: true } };
      store.registerNode(createNode({ id: root, container }));
      store.registerNode(
        createNode({ id: target, parentId: root, container: { ...container, autoUnsplit: true } }),
      );
      store.registerNode(
        createNode({ id: group, parentId: target, container: { ...container, autoPrune: true } }),
      );
      store.registerNode(createNode({ id: pane, parentId: group }));
      for (const node of [root, target, group, pane]) store.showNode(node);
      const registry = new Map([['strip', stripStrategy as never]]);
      const host = new ContainerHost(store, target, registry);
      host.setViewport({ w: 300, h: 100 });
      const request = { insertId: pane, insertIndex: 0, cursor: { x: 30, y: 30 } };
      host.setPreview(withDropOutcome(store, target, request, registry));

      expect(host.layout().isPreview).toBe(false);
      expect(host.layout().placements.has(pane)).toBe(false);
      expect(host.layout().placements.has(group)).toBe(true);

      // A locked root keeps `target` from unsplitting, so the drop lands in it.
      store.setLock(root, { arrange: true });
      host.setPreview(withDropOutcome(store, target, request, registry));
      expect(host.layout().isPreview).toBe(true);
      store.setLock(root, {});
      host.setPreview(withDropOutcome(store, target, request, registry));
      expect(host.layout().isPreview).toBe(false);

      store.moveNode(pane, target, 0);
      expect(store.truth.getNode(target)).toBeUndefined();
      expect(store.truth.getParent(pane)?.id).toBe(root);
      host.destroy();
    }
  });

  it('uses the actual available cells when a fast grid preview would keep a pruned group', () => {
    const store = new Store();
    const grid = asNodeId('grid');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const resident = asNodeId('resident');
    store.registerNode(
      createNode({
        id: grid,
        container: { strategyId: 'grid', config: { cols: 2, maxItems: 2 } },
      }),
    );
    store.registerNode(createNode({ id: resident, parentId: grid }));
    store.registerNode(
      createNode({
        id: group,
        parentId: grid,
        container: { strategyId: 'stack', config: {}, autoPrune: true },
      }),
    );
    store.registerNode(createNode({ id: source, parentId: group }));
    for (const id of [grid, resident, group, source]) store.showNode(id);
    const registry = new Map([['grid', gridStrategy as never]]);
    const host = new ContainerHost(store, grid, registry);
    host.setViewport({ w: 200, h: 100 });
    const request = { insertId: source, cursor: { x: 160, y: 50 }, cell: { col: 1, row: 0 } };
    host.setPreview(withDropOutcome(store, grid, request, registry));

    const preview = host.layout();
    expect(preview.isPreview).toBe(true);
    expect([...preview.placements.keys()]).toEqual([resident, source]);
    store.moveNode(source, grid, undefined, { arrivalPlacement: { cell: { col: 1, row: 0 } } });
    host.setPreview(null);
    expect(host.layout().placements).toEqual(preview.placements);
    host.destroy();
  });

  it('previews the surviving pane on the page its old group occupied', () => {
    const store = new Store();
    const parent = asNodeId('paged');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const survivor = asNodeId('survivor');
    const config = { bar: 0, inner: { fill: true } };
    const strategy = pageStrategy(stripStrategy);
    const innerConfig = { strategyId: 'strip', config: { fill: true } };
    store.registerNode(createNode({ id: parent, container: { strategyId: 'page', config } }));
    store.registerNode(
      createNode({
        id: group,
        parentId: parent,
        container: { ...innerConfig, autoUnsplit: true },
      }),
    );
    store.registerNode(createNode({ id: source, parentId: group }));
    store.registerNode(createNode({ id: survivor, parentId: group, placement: { page: 1 } }));
    for (const node of [parent, group, source, survivor]) store.showNode(node);
    const registry = new Map([['page', strategy as never]]);
    const host = new ContainerHost(store, parent, registry);
    host.setViewport({ w: 300, h: 100 });
    const request = { insertId: source, insertIndex: 1, cursor: { x: 200, y: 25 } };
    host.setPreview(withDropOutcome(store, parent, request, registry));

    const preview = host.layout();

    store.moveNode(source, parent, 1);
    host.setPreview(null);
    const committed = host.layout();
    expect(preview.placements.get(group)).toBeDefined();
    expect(preview.placements.get(group)).toEqual(committed.placements.get(survivor));
    expect(store.getPlacement(survivor)?.page).toBeUndefined();
    host.destroy();
  });

  it('clears a same-parent insertion preview’s old cell for a custom layout', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const a = asNodeId('a');
    const b = asNodeId('b');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'custom', config: {} } }));
    store.registerNode(
      createNode({ id: a, parentId: parent, placement: { cell: { col: 0, row: 0 } } }),
    );
    store.registerNode(createNode({ id: b, parentId: parent }));
    for (const node of [parent, a, b]) store.showNode(node);
    const strategy: LayoutStrategy<void> = {
      name: 'custom',
      layout({ items }) {
        return {
          placements: new Map(
            items.map(({ id, placement }, index) => {
              const cell = placement?.cell as { col: number; row: number } | undefined;
              return [id, { x: (cell?.col ?? index) * 50, y: 0, z: 0, w: 50, h: 100 }];
            }),
          ),
          affordances: [],
        };
      },
    };
    const viewport = { w: 100, h: 100 };
    const preview = previewIn(store, parent, viewport, strategy, {
      insertId: a,
      insertIndex: 1,
      cursor: { x: 75, y: 50 },
    });

    store.moveNode(a, parent, 1, { clearCell: true });

    expect(preview.isPreview).toBe(true);
    expect(preview.placements.get(a)?.x).toBe(50);
    expect(preview.placements).toEqual(
      runStrategyForContainer(store, parent, viewport, strategy, undefined).placements,
    );
  });

  it.each(['next', 'prev', 'first'] as const)(
    'previews the %s fallback when the active tab will prune',
    (fallback) => {
      const store = new Store();
      const parent = asNodeId('stack');
      const a = asNodeId('a');
      const group = asNodeId('group');
      const b = asNodeId('b');
      const source = asNodeId('source');
      store.registerNode(
        createNode({
          id: parent,
          container: { strategyId: 'stack', config: { activeId: group, fallback } },
        }),
      );
      store.registerNode(createNode({ id: a, parentId: parent }));
      store.registerNode(
        createNode({
          id: group,
          parentId: parent,
          container: { strategyId: 'strip', config: {}, autoPrune: true },
        }),
      );
      store.registerNode(createNode({ id: b, parentId: parent }));
      store.registerNode(createNode({ id: source, parentId: group }));
      for (const id of [a, group, b, source]) store.showNode(id);
      const viewport = { w: 300, h: 100 };
      const preview = { insertId: source, insertIndex: 3, cursor: { x: 0, y: 0 } };
      const tentative = previewIn(store, parent, viewport, stackStrategy, preview);

      store.moveNode(source, parent, orderIndexOfSeam(store, parent, source, 3));

      const committed = runStrategyForContainer(store, parent, viewport, stackStrategy, undefined);
      expect(store.truth.getNode(group)).toBeUndefined();
      expect([...tentative.placements.keys()]).toEqual([fallback === 'next' ? b : a]);
      expect(tentative.placements).toEqual(committed.placements);
    },
  );

  it('activates an arriving pane while previewing an aliased stack', () => {
    const store = new Store();
    const parent = asNodeId('tabs');
    const sourceParent = asNodeId('source-parent');
    const source = asNodeId('source');
    const a = asNodeId('a');
    store.registerNode(
      createNode({
        id: parent,
        container: { strategyId: 'tabs', config: { show: 'dropped', activeId: a } },
      }),
    );
    store.registerNode(
      createNode({ id: sourceParent, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: a, parentId: parent }));
    store.registerNode(createNode({ id: source, parentId: sourceParent }));
    store.showNode(a);
    store.showNode(source);
    const viewport = { w: 300, h: 100 };
    // A mounted host is what tells the store `tabs` is a stack.
    const host = new ContainerHost(store, parent, new Map([['tabs', stackStrategy as never]]));
    host.setViewport(viewport);
    const tentative = previewIn(store, parent, viewport, stackStrategy, {
      insertId: source,
      cursor: { x: 0, y: 0 },
    });

    store.moveNode(source, parent);

    expect(tentative.isPreview).toBe(true);
    expect([...tentative.placements.keys()]).toEqual([source]);
    expect(tentative.placements).toEqual(host.layout().placements);
    host.destroy();
  });

  it('marks a depth-only desktop reorder as a preview', () => {
    const store = new Store();
    const parent = asNodeId('desktop');
    const a = asNodeId('a');
    const b = asNodeId('b');
    store.registerNode(
      createNode({ id: parent, container: { strategyId: 'desktop', config: {} } }),
    );
    for (const id of [a, b]) {
      store.registerNode(
        createNode({ id, parentId: parent, placement: { x: 20, y: 10, size: { w: 120, h: 70 } } }),
      );
      store.showNode(id);
    }
    const registry = new Map([['desktop', desktopStrategy() as never]]);
    const host = new ContainerHost(store, parent, registry);
    host.setViewport({ w: 200, h: 100 });
    const before = host.layout().placements.get(a)!;

    const request = { insertId: a, insertIndex: 1, cursor: { x: 100, y: 10 } };
    host.setPreview(withDropOutcome(store, parent, request, registry));

    const { placements, isPreview } = host.layout();
    const { z, ...rect } = placements.get(a)!;
    expect({ ...rect, z: before.z }).toEqual(before);
    expect(z).toBeGreaterThan(before.z);
    expect(isPreview).toBe(true);
    host.destroy();
  });
  it('preserves the insertion anchor after the source group prunes', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const b = asNodeId('b');
    const c = asNodeId('c');
    const config = { axis: 'x', fill: true };
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config } }));
    store.registerNode(
      createNode({
        id: group,
        parentId: parent,
        container: { strategyId: 'strip', config, autoPrune: true },
      }),
    );
    store.showNode(group);
    for (const [id, parentId] of [
      [source, group],
      [b, parent],
      [c, parent],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }

    const viewport = { w: 300, h: 100 };
    const preview = { insertId: source, insertIndex: 1, cursor: { x: 100, y: 10 } };
    const projected = previewIn(store, parent, viewport, stripStrategy, preview);
    store.moveNode(source, parent, orderIndexOfSeam(store, parent, source, 1));
    const landed = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);

    expect([...projected.placements.keys()]).toEqual([source, b, c]);
    expect(projected.placements).toEqual(landed.placements);
  });

  it('leaves a trailing hidden pane after an insertion at the last visible seam', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const sourceParent = asNodeId('source-parent');
    const source = asNodeId('source');
    const a = asNodeId('a');
    const hidden = asNodeId('hidden');
    const config = { axis: 'x', fill: true, resizeMode: 'neighbor', overshoot: 'hide' };
    for (const id of [parent, sourceParent]) {
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config } }));
    }
    for (const [id, parentId] of [
      [a, parent],
      [hidden, parent],
      [source, sourceParent],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }
    store.hideNode(hidden);
    const viewport = { w: 300, h: 100 };
    const preview = { insertId: source, insertIndex: 1, cursor: { x: 290, y: 10 } };
    const projected = previewIn(store, parent, viewport, stripStrategy, preview);
    store.moveNode(source, parent, orderIndexOfSeam(store, parent, source, 1));
    const landed = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);

    const handle = projected.affordances.find((affordance) => affordance.reveal?.id === hidden);
    expect(handle?.reveal?.direction).toBe(-1);
    expect(handle).toEqual(
      landed.affordances.find((affordance) => affordance.reveal?.id === hidden),
    );
  });

  it('marks a same-parent shelf reorder as an active host preview', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const a = asNodeId('a');
    const b = asNodeId('b');
    store.registerNode(createNode({ id: parent, container: { strategyId: 'shelf', config: {} } }));
    for (const id of [a, b]) {
      store.registerNode(
        createNode({ id, parentId: parent, hints: { preferredSize: { w: 50, h: 50 } } }),
      );
      store.showNode(id);
    }
    const registry = new Map([['shelf', shelfStrategy as never]]);
    const host = new ContainerHost(store, parent, registry);
    host.setViewport({ w: 300, h: 100 });

    const request = { insertId: b, insertIndex: 0, cursor: { x: 0, y: 10 } };
    host.setPreview(withDropOutcome(store, parent, request, registry));

    expect(host.layout().placements.get(b)?.x).toBe(0);
    expect(host.layout().placements.get(a)?.x).toBeGreaterThan(0);
    expect(host.layout().isPreview).toBe(true);
    host.destroy();
  });

  it('uses the current group ID for the slot of a projected unsplit survivor', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const group = asNodeId('group');
    const source = asNodeId('source');
    const survivor = asNodeId('survivor');
    const target = asNodeId('target');
    const config = { axis: 'x', fill: true };
    store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config } }));
    store.registerNode(
      createNode({
        id: group,
        parentId: parent,
        container: { strategyId: 'strip', config, autoUnsplit: true },
      }),
    );
    store.showNode(group);
    for (const [id, parentId] of [
      [source, group],
      [survivor, group],
      [target, parent],
    ] as const) {
      store.registerNode(createNode({ id, parentId }));
      store.showNode(id);
    }
    const layout = previewIn(store, parent, { w: 300, h: 100 }, stripStrategy, {
      insertId: source,
      cursor: { x: 0, y: 0 },
      split: { ontoId: target, axis: 'y', edge: 'start' },
    });
    expect(layout.isPreview).toBe(true);
    expect(layout.placements.get(group)?.w).toBeGreaterThan(0);
    expect(layout.placements.has(survivor)).toBe(false);
  });
  it.each(['pinned target', 'pruning source parent'] as const)(
    'keeps the split preview in the committed slot with a %s',
    (scenario) => {
      const store = new Store();
      const parent = asNodeId('parent');
      const group = asNodeId('group');
      const source = asNodeId('source');
      const target = asNodeId('target');
      const wrapper = asNodeId('wrapper');
      const config = { axis: 'x', fill: true, gap: 0 };
      const pruning = scenario === 'pruning source parent';
      store.registerNode(createNode({ id: parent, container: { strategyId: 'strip', config } }));
      if (pruning) {
        store.registerNode(
          createNode({ id: group, parentId: parent, container: { strategyId: 'strip', config } }),
        );
        store.showNode(group);
        store.setAutoPrune(group, true);
      }
      for (const id of [source, target, asNodeId('extra-a'), asNodeId('extra-b')]) {
        store.registerNode(createNode({ id, parentId: pruning && id === source ? group : parent }));
        store.showNode(id);
      }
      if (!pruning) store.setPinned(target, 1);
      const split = { ontoId: target, axis: 'y', edge: 'start' } as const;
      const viewport = { w: 300, h: 100 };
      const proposed = previewIn(store, parent, viewport, stripStrategy, {
        insertId: source,
        cursor: { x: 0, y: 0 },
        split,
      });
      store.splitInto(source, target, { ...split, id: wrapper });
      const committed = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);
      const slot = committed.placements.get(wrapper);
      expect(proposed.isPreview).toBe(true);
      expect(proposed.placements.has(group)).toBe(false);
      expect(proposed.placements.get(target)).toMatchObject({ x: slot?.x, w: slot?.w });
    },
  );
  it('splices the insertId at insertIndex when previewing', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    addGhost(store);
    const result = previewIn(store, asNodeId('z'), { w: 100, h: 300 }, stripStrategy, {
      insertId: 'ghost',
      insertIndex: 1,
      cursor: { x: 50, y: 100 },
    });
    // 3 placements: a, ghost, b (in that order)
    expect(Array.from(result.placements.keys())).toEqual(['a', 'ghost', 'b']);
  });

  it('appends the insertId when insertIndex is undefined', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('a'));
    addGhost(store);
    const result = previewIn(store, asNodeId('z'), { w: 100, h: 200 }, stripStrategy, {
      insertId: 'ghost',
      cursor: { x: 50, y: 50 },
    });
    expect(Array.from(result.placements.keys())).toEqual(['a', 'ghost']);
  });

  it('carries a pane’s preferred size into a different container’s preview', () => {
    const store = new Store();
    const origin = asNodeId('origin');
    const target = asNodeId('target');
    const pane = asNodeId('pane');
    store.registerNode(createNode({ id: origin, container: { strategyId: 'grid', config: {} } }));
    store.registerNode(createNode({ id: target, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(
      createNode({
        id: pane,
        parentId: origin,
        hints: { preferredSize: { w: 70, h: 20 } },
        placement: { cell: { col: 4, row: 4 } },
      }),
    );
    store.showNode(pane);
    const result = previewIn(store, target, { w: 200, h: 100 }, stripStrategy, {
      insertId: pane,
      cursor: { x: 20, y: 20 },
    });
    expect(result.placements.get(pane)?.w).toBe(70);
    expect(store.getPlacement(pane)?.cell).toEqual({ col: 4, row: 4 });
  });

  it('reorders existing source for same-parent preview', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: { axis: 'y', fill: true } },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('b'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('c'),
        parentId: asNodeId('z'),
      }),
    );
    store.showNode(asNodeId('a'));
    store.showNode(asNodeId('b'));
    store.showNode(asNodeId('c'));
    const result = previewIn(store, asNodeId('z'), { w: 100, h: 300 }, stripStrategy, {
      insertId: 'a',
      insertIndex: 2,
      cursor: { x: 50, y: 200 },
    });
    expect(Array.from(result.placements.keys())).toEqual(['b', 'c', 'a']);
  });

  it('gives a previewed split the committed wrapper width and reflows the next sibling', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const origin = asNodeId('origin');
    const source = asNodeId('source');
    const target = asNodeId('target');
    const sibling = asNodeId('sibling');
    const wrapper = asNodeId('wrapper');
    const config = { axis: 'x', fill: false, defaultItemSize: 100 };
    for (const id of [parent, origin]) {
      store.registerNode(createNode({ id, container: { strategyId: 'strip', config } }));
    }
    store.registerNode(
      createNode({ id: target, parentId: parent, hints: { preferredSize: { w: 200, h: 30 } } }),
    );
    store.registerNode(createNode({ id: sibling, parentId: parent }));
    store.registerNode(createNode({ id: source, parentId: origin }));
    for (const id of [target, sibling, source]) store.showNode(id);
    const viewport = { w: 400, h: 100 };
    const split = { ontoId: target, axis: 'y', edge: 'start' } as const;
    const ordinary = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);
    expect(ordinary.placements.get(sibling)?.x).toBe(200);

    const preview = previewIn(store, parent, viewport, stripStrategy, {
      insertId: source,
      cursor: { x: 0, y: 0 },
      split,
    });
    store.splitInto(source, target, { ...split, id: wrapper });
    const committed = runStrategyForContainer(store, parent, viewport, stripStrategy, undefined);
    expect(committed.placements.get(wrapper)?.w).toBe(200);
    expect(preview.placements.get(target)?.w).toBe(200);
    expect(preview.placements.get(sibling)).toEqual(committed.placements.get(sibling));
  });
});
