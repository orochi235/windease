import { describe, expect, it, vi } from 'vitest';
import type { CollapsePolicy } from '../collapse.js';
import { applyDrop } from '../drag-engine/commit/apply.js';
import type { DropPlan } from '../drag-engine/commit/plan.js';
import { DragEngine } from '../drag-engine/index.js';
import { focusHosts, watchHosts } from '../focus/strategy-visibility.js';
import { asNodeId, createNode, type Node, Store, stackStrategy, stripStrategy } from '../index.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import type { AnyLayoutStrategy, HostPreview, LayoutStrategy, Overflow } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { runTrial } from '../store/trial.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { ContainerHost } from './host.js';
import { createPreviewProjection, layoutOutcome, previewLayout } from './outcome-preview.js';

const viewport = { w: 400, h: 100 };
const registry = new Map<string, AnyLayoutStrategy>([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
  ['grid', gridStrategy as never],
]);
const world = (store: Store) => ({
  store,
  getStrategy: (id: string) => registry.get(id),
  newStackConfig: undefined,
  orderControlFor: () => undefined,
});
const admits = { admits: () => true };
const ids = <const T extends readonly string[]>(...names: T) =>
  names.map(asNodeId) as { [K in keyof T]: NodeId };
const inputs = { viewport, registry };

function container(store: Store, id: NodeId, parentId?: NodeId): void {
  store.registerNode(
    createNode({
      id,
      ...(parentId ? { parentId } : {}),
      container: { strategyId: 'strip', config: { fill: true } },
    }),
  );
  if (parentId) store.showNode(id);
}

function pane(store: Store, id: NodeId, parentId: NodeId): void {
  store.registerNode(createNode({ id, parentId }));
  store.showNode(id);
}

/** Lay out `parentId` over the trial of `plan`, then after committing it. */
async function previewAndCommit(store: Store, plan: DropPlan, parentId: NodeId) {
  const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
  const preview = layoutOutcome(trial.reader, parentId, inputs);
  expect(applyDrop(world(store), plan, admits)).toBe(true);
  await Promise.resolve();
  const after = layoutOutcome(store.published, parentId, inputs);
  return { trial, preview, after };
}

describe('layoutOutcome', () => {
  it('places an insert among pins where the commit leaves it', async () => {
    const store = new Store();
    const [z, o, p] = ids('z', 'o', 'p');
    container(store, z);
    container(store, o);
    for (const id of ['a', 'b', 'c']) pane(store, asNodeId(id), z);
    store.setPinned(asNodeId('b'), 1);
    pane(store, p, o);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const { preview, after } = await previewAndCommit(store, plan, z);
    expect(after.placements.has(p)).toBe(true);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('places the survivor of an unsplit group where the commit leaves it', async () => {
    const store = new Store();
    const [z, o, g, p, s] = ids('z', 'o', 'g', 'p', 's');
    container(store, z);
    container(store, o);
    container(store, g, z);
    store.setAutoUnsplit(g, true);
    pane(store, p, g);
    pane(store, s, g);
    pane(store, asNodeId('t'), z);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: o,
      index: undefined,
      clearCell: false,
    } as const;
    const { preview, after } = await previewAndCommit(store, plan, z);
    expect(after.placements.has(s)).toBe(true);
    expect([...preview.placements]).toEqual([...after.placements]);
  });
});

describe('previewLayout', () => {
  function sideBySide() {
    const store = new Store();
    const [z, o, a, b, p] = ids('z', 'o', 'a', 'b', 'p');
    container(store, z);
    container(store, o);
    // `a` second, so the wrapper that replaces it is offset from `z`'s origin.
    pane(store, b, z);
    pane(store, a, z);
    pane(store, p, o);
    return { store, z, a, b, p };
  }

  /** Where the commit puts each of wrapper `w`'s placed children, in `z`'s coordinates. */
  function insideWrapper(store: Store, z: NodeId) {
    const w = asNodeId('w');
    const outer = layoutOutcome(store.published, z, inputs).placements.get(w)!;
    const inner = layoutOutcome(store.published, w, { viewport: outer, registry }).placements;
    return new Map(
      [...inner].map(([id, r]) => [id, { x: outer.x + r.x, y: outer.y + r.y, w: r.w, h: r.h }]),
    );
  }

  /** The untouched sibling `b` keeps the rect the commit gives it. */
  function expectSibling(store: Store, z: NodeId, b: NodeId, preview: Map<NodeId, unknown>) {
    const after = layoutOutcome(store.published, z, inputs).placements.get(b);
    expect(after).toBeDefined();
    expect(preview.get(b)).toEqual(after);
  }

  it('compares handles with the explicit state of the first headless draw', () => {
    const { store, z, a, b, p } = sideBySide();
    const strategy: LayoutStrategy<NodeId | undefined> = {
      ...(stripStrategy as unknown as LayoutStrategy<NodeId | undefined>),
      initialState: () => b,
      layout(input) {
        const result = stripStrategy.layout(
          input as unknown as Parameters<typeof stripStrategy.layout>[0],
        );
        return {
          ...result,
          affordances: [
            {
              id: 'stateful',
              kind: 'resize-x',
              childId: input.preview ? a : (input.state ?? b),
              rect: { x: 0, y: 0, w: 10, h: 10, z: 0 },
            },
          ],
        };
      },
    };
    const layout = runStrategyForContainer(store, z, viewport, strategy, a, {
      insertId: p,
      cursor: { x: 1, y: 1 },
    });
    expect(layout.isPreview).toBe(true);
    expect(layout.affordances.map(({ childId }) => childId)).toEqual([a]);
  });

  it('refreshes preview seam bounds when a locked placement control changes', () => {
    const { store, z, a, b, p } = sideBySide();
    const third = asNodeId('third');
    pane(store, third, z);
    store.updateContainerConfig(z, { axis: 'y', resizeMode: 'neighbor', fill: false });
    store.setLock(third, { resize: true });
    for (const id of [a, b, third, p])
      store.patchPlacement(id, { size: { h: 240 } }, { force: true });
    const host = new ContainerHost(store, z, registry);
    host.setViewport({ w: 200, h: 600 });
    host.setPreview({ insertId: p, insertIndex: 3, cursor: { x: 1, y: 590 } });
    const travel = () => {
      const layout = host.layout();
      expect(layout.isPreview).toBe(true);
      return layout.affordances.find(({ id }) => id === 'resize-y-b')?.bounds?.atMax;
    };
    expect(travel()).toBe(false);
    const release = host.registerPlacementControl(third, vi.fn());
    expect(travel()).toBe(true);
    release();
    expect(travel()).toBe(false);
    host.destroy();
  });

  it('hides a reveal handle whose direction changes in the trial', () => {
    const { store, z, a, p } = sideBySide();
    const strategy: AnyLayoutStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input as Parameters<typeof stripStrategy.layout>[0]);
        return {
          ...result,
          affordances: [
            {
              id: 'reveal',
              kind: 'resize-x',
              childId: a,
              rect: { x: 0, y: 0, w: 10, h: 10, z: 0 },
              reveal: {
                id: a,
                threshold: 24,
                direction: input.items.some(({ id }) => id === p) ? -1 : 1,
              },
            },
          ],
        };
      },
    };
    const host = new ContainerHost(store, z, new Map([['strip', strategy]]));
    host.setViewport(viewport);
    expect(host.layout().affordances[0]?.reveal?.direction).toBe(1);
    host.setPreview({ insertId: p, cursor: { x: 1, y: 1 } });
    expect(host.layout().isPreview).toBe(true);
    expect(host.layout().affordances).toEqual([]);
    host.destroy();
  });

  it('does not read preview affordance bounds until the renderer does', () => {
    const { store, z, a, p } = sideBySide();
    const bounds = vi.fn(() => ({
      orientation: 'horizontal' as const,
      valueMin: 0,
      valueMax: 10,
      valueNow: 5,
      atMin: false,
      atMax: false,
    }));
    const strategy: AnyLayoutStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input as Parameters<typeof stripStrategy.layout>[0]);
        return {
          ...result,
          affordances: [
            {
              id: 'handle',
              kind: 'resize-x',
              childId: a,
              rect: { x: 0, y: 0, w: 10, h: 10, z: 0 },
              get bounds() {
                return bounds();
              },
            },
          ],
        };
      },
    };
    const host = new ContainerHost(store, z, new Map([['strip', strategy]]));
    host.setViewport(viewport);
    host.setPreview({ insertId: p, cursor: { x: 1, y: 1 } });
    const layout = host.layout();
    expect(layout.isPreview).toBe(true);
    expect(bounds).not.toHaveBeenCalled();
    expect(layout.affordances[0]?.bounds?.valueNow).toBe(5);
    expect(bounds).toHaveBeenCalledOnce();
    host.destroy();
  });

  it('keeps the outer tab band at its full width through a horizontal split', () => {
    const { store, z, a, p } = sideBySide();
    store.setStrategy(z, 'stack');
    store.updateContainerConfig(z, { activeId: a, headerSize: 20 });
    const host = new ContainerHost(store, z, registry);
    host.setViewport(viewport);
    const band = host.layout().channels?.get(a);
    expect(band).toMatchObject({ bandW: viewport.w });
    host.setPreview({
      insertId: p,
      cursor: { x: 10, y: 50 },
      split: { ontoId: a, edge: 'start', axis: 'x' },
    });
    const layout = host.layout();
    expect(layout.isPreview).toBe(true);
    for (const id of [a, p]) expect(layout.channels?.get(id)).toMatchObject(band!);
    host.destroy();
  });

  it('keeps channel declarations for unplaced panes alongside wrapper channels', () => {
    const { store, z, a, b, p } = sideBySide();
    store.setStrategy(z, 'outer');
    const outerBand = { x: 'outerX', y: 'outerY', w: 'outerW', h: 'outerH' };
    const innerBand = { x: 'innerX', y: 'innerY', w: 'innerW', h: 'innerH' };
    const band = { outerX: 10, outerY: 20, outerW: 30, outerH: 40 };
    const outer: AnyLayoutStrategy = {
      name: 'outer',
      layout: ({ items }) => ({
        placements: new Map(
          items
            .filter(({ id }) => id !== b)
            .map(({ id }) => [id, { x: 0, y: 0, z: 0, ...viewport }]),
        ),
        unplaced: [b],
        affordances: [],
        channels: new Map([[b, band]]),
        channelRects: [outerBand],
      }),
    };
    const strip = {
      ...stripStrategy,
      layout(input: Parameters<typeof stripStrategy.layout>[0]) {
        const result = stripStrategy.layout(input);
        return {
          ...result,
          channels: new Map([[p, { innerX: 0, innerY: 0, innerW: 100, innerH: 100 }]]),
          channelRects: [innerBand],
        };
      },
    };
    const strategies = new Map([...registry, ['outer', outer], ['strip', strip as never]]);
    const host = new ContainerHost(store, z, strategies);
    host.setViewport(viewport);
    host.setPreview({
      insertId: p,
      cursor: { x: 10, y: 50 },
      split: { ontoId: a, edge: 'start', axis: 'x' },
    });
    const layout = host.layout();
    expect(layout.isPreview).toBe(true);
    expect(layout.channels?.get(b)).toEqual(band);
    expect(layout.channelRects).toEqual(expect.arrayContaining([outerBand, innerBand]));
    host.destroy();
  });

  it('preserves collection key identity and cycles in hand-set split options', () => {
    const { store, z, a, p } = sideBySide();
    const selected = { name: 'pane' };
    const sizes = new Map([[selected, 100]]);
    const graph: { self?: unknown } = {};
    graph.self = graph;
    const inspect = vi.fn();
    const strategy = {
      ...stripStrategy,
      layout(input: Parameters<typeof stripStrategy.layout>[0]) {
        if ('sizes' in input.options) inspect(input.options);
        return stripStrategy.layout(input);
      },
    };
    const host = new ContainerHost(store, z, new Map([...registry, ['strip', strategy as never]]));
    host.setViewport(viewport);
    host.setPreview({
      insertId: p,
      cursor: { x: 5, y: 5 },
      split: { ontoId: a, axis: 'x', edge: 'start', config: { sizes, selected, graph } },
    });
    expect(host.layout().isPreview).toBe(true);
    expect(inspect).toHaveBeenCalled();
    const options = inspect.mock.calls[0]![0];
    expect(options.sizes.get(options.selected)).toBe(100);
    expect(options.graph).not.toBe(graph);
    expect(options.graph.self).toBe(options.graph);
    host.destroy();
  });

  it('localizes a split pointer and cursor at the sticky slot’s shown position', () => {
    const { store, z, a, p } = sideBySide();
    store.setStrategy(z, 'outer');
    const outer: AnyLayoutStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input as Parameters<typeof stripStrategy.layout>[0]);
        const slot = input.items.at(-1)!;
        return { ...result, sticky: new Map([[slot.id, { x: 0 }]]) };
      },
    };
    const read = vi.fn();
    const inner: AnyLayoutStrategy = {
      ...stripStrategy,
      layout(input) {
        if (input.preview) read(input.pointer, input.preview.cursor);
        return stripStrategy.layout(input as Parameters<typeof stripStrategy.layout>[0]);
      },
    };
    const host = new ContainerHost(
      store,
      z,
      new Map([...registry, ['outer', outer], ['strip', inner]]),
    );
    host.setViewport(viewport);
    host.setPointer({ x: 260, y: 10 });
    host.setScroll({ x: 240, y: 0 }, { w: 160, h: 100 });
    host.setPreview({
      insertId: p,
      cursor: { x: 260, y: 10 },
      split: { ontoId: a, axis: 'x', edge: 'start' },
    });
    expect(host.layout().isPreview).toBe(true);
    expect(read).toHaveBeenLastCalledWith({ x: 20, y: 10 }, { x: 20, y: 10 });
    host.setScroll({ x: 250, y: 0 }, { w: 160, h: 100 });
    expect(host.layout().isPreview).toBe(true);
    expect(read).toHaveBeenLastCalledWith({ x: 10, y: 10 }, { x: 10, y: 10 });
    host.destroy();
  });

  it('gives a split the pointer only while it is inside the new wrapper', () => {
    const { store, z, a, b, p } = sideBySide();
    const strategy = {
      ...stripStrategy,
      layout(input: Parameters<typeof stripStrategy.layout>[0]) {
        const result = stripStrategy.layout(input);
        if (input.pointer) {
          for (const rect of result.placements.values()) rect.y += 10;
        }
        return result;
      },
    };
    const strategies = new Map([...registry, ['strip', strategy as never]]);
    const request = {
      insertId: p,
      cursor: { x: 300, y: 10 },
      split: { ontoId: a, axis: 'x', edge: 'start' },
    } as const;
    const host = new ContainerHost(store, z, strategies);
    host.setViewport(viewport);
    host.setPreview(request);
    const noPointer = host.layout();
    host.setPointer({ x: noPointer.placements.get(b)!.x + 1, y: 20 });
    const outside = host.layout();
    expect(outside.isPreview).toBe(true);
    // The outer strategy moves the slot by 10, but the new strip receives no pointer.
    expect(outside.placements.get(p)?.y).toBe(noPointer.placements.get(p)!.y + 10);
    host.setPointer({ x: outside.placements.get(p)!.x + 1, y: 20 });
    expect(host.layout().placements.get(p)?.y).toBe(noPointer.placements.get(p)!.y + 20);
    host.destroy();
  });

  it('borrows the dragged pane’s content measurement for a nested source wrapper', () => {
    const { store, z, a, p } = sideBySide();
    const from = store.truth.getParent(p)!.id;
    store.updateContainerConfig(z, { drop: { wrap: { strategyId: 'stack', config: {} } } });
    store.setHints(p, { sizing: { w: 'content' } });
    const source = new ContainerHost(store, from, registry);
    source.setNaturalSize(p, { w: 220, h: 40 });
    const plan = {
      kind: 'split',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('split'),
      sourceWrapperId: asNodeId('tabs'),
      axis: 'x',
      edge: 'start',
      config: { fill: true },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const sizingInputs = { ...inputs, viewport: { w: 600, h: 100 } };
    const preview = previewLayout(store, trial, { ...sizingInputs, sourceId: p, parentId: z })!;
    expect(preview.placements.get(p)?.w).toBe(220);
    expect(applyDrop(world(store), plan, admits)).toBe(true);
    const outer = layoutOutcome(store.truth, z, sizingInputs).placements.get(plan.wrapperId)!;
    const split = new ContainerHost(store, plan.wrapperId, registry);
    split.setViewport(outer);
    split.setNaturalSize(plan.sourceWrapperId, { w: 220, h: 40 });
    expect(preview.placements.get(p)?.w).toBe(
      split.layout().placements.get(plan.sourceWrapperId)?.w,
    );
    split.destroy();
    source.destroy();
  });

  it.each(['start', 'end'] as const)('sizes the %s split slot from the incumbent', (edge) => {
    const { store, z, a, b, p } = sideBySide();
    store.updateContainerConfig(z, { drop: { wrap: { strategyId: 'stack', config: {} } } });
    for (const id of [a, p]) store.setHints(id, { sizing: { w: 'content' } });
    const trial = runTrial(store, () =>
      applyDrop(
        world(store),
        {
          kind: 'split',
          draggingId: p,
          parentId: z,
          ontoId: a,
          wrapperId: asNodeId('split'),
          sourceWrapperId: asNodeId('tabs'),
          axis: 'y',
          edge,
          config: { fill: true },
        },
        admits,
      ),
    );
    const preview = previewLayout(store, trial, {
      ...inputs,
      sourceId: p,
      parentId: z,
      natural: new Map([
        [a, { w: 240, h: 30 }],
        [p, { w: 80, h: 30 }],
      ]),
    });
    expect(preview?.placements.get(b)?.w).toBe(160);
    expect(preview?.placements.get(a)?.w).toBe(240);
  });

  it.each([
    ['missing', 0],
    ['different', 1],
  ] as const)('withholds seams with %s live targets', (_reason, insertIndex) => {
    const { store, z, b, a, p } = sideBySide();
    store.updateContainerConfig(z, { resizeMode: 'neighbor' });
    const host = new ContainerHost(store, z, registry);
    host.setViewport(viewport);
    const live = host.layout().affordances;
    expect(live.some((handle) => handle.affects?.includes(a) && handle.affects.includes(b))).toBe(
      true,
    );
    host.setPreview({ insertId: p, insertIndex, cursor: { x: 1, y: 1 } });
    expect(host.layout().isPreview).toBe(true);
    expect(host.layout().affordances.some((handle) => handle.affects?.includes(p))).toBe(false);
    host.destroy();
  });

  it('places a split wrapper’s panes where the commit puts them', async () => {
    const { store, z, a, b, p } = sideBySide();
    const plan = {
      kind: 'split',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('w'),
      axis: 'y',
      edge: 'start',
      config: { fill: true },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, {
      ...inputs,
      sourceId: p,
      parentId: z,
    })!.placements;
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const inside = insideWrapper(store, z);
    expect([...inside.keys()].sort()).toEqual([a, p]);
    expect(preview.has(asNodeId('w'))).toBe(false);
    for (const [id, rect] of inside) expect(preview.get(id)).toMatchObject(rect);
    expectSibling(store, z, b, preview);
  });

  it('keeps live child positions after a strategy refuses its reorder preview', () => {
    const { store, z, a, b } = sideBySide();
    const strategy = {
      ...stripStrategy,
      layout: (input: Parameters<typeof stripStrategy.layout>[0]) => {
        const result = stripStrategy.layout(input);
        return input.preview ? { ...result, isPreview: false } : result;
      },
    };
    const host = new ContainerHost(store, z, new Map([['strip', strategy]]));
    host.setViewport(viewport);
    const before = host.layout().placements;
    expect([...before.keys()]).toEqual([b, a]);
    host.setPreview({ insertId: a, insertIndex: 0, cursor: { x: 1, y: 1 } });
    expect(host.layout().isPreview).toBe(false);
    expect(host.layout().placements).toEqual(before);
    host.destroy();
  });

  it('applies a split child’s sticky inset inside the wrapper at rest', () => {
    const { store, z, a, p } = sideBySide();
    store.setStrategy(z, 'outer');
    const inner: AnyLayoutStrategy = {
      ...stripStrategy,
      layout(input) {
        const result = stripStrategy.layout(input as Parameters<typeof stripStrategy.layout>[0]);
        return {
          ...result,
          sticky: new Map([[a, { y: 8, trailingY: true }]]),
        };
      },
    };
    const host = new ContainerHost(
      store,
      z,
      new Map([...registry, ['outer', stripStrategy as never], ['strip', inner]]),
    );
    host.setViewport(viewport);
    host.setPreview({
      insertId: p,
      cursor: { x: 5, y: 80 },
      split: { ontoId: a, edge: 'start', axis: 'y', config: { fill: true } },
    });
    const layout = host.layout();
    expect(layout.isPreview).toBe(true);
    expect(layout.placements.get(a)).toMatchObject({ y: 42, h: 50 });
    expect(layout.sticky?.has(a)).not.toBe(true);
    host.destroy();
  });

  it('shows both halves in the filtered slot with its sticky inset and visual channels', () => {
    const { store, z, a, b, p } = sideBySide();
    store.setStrategy(z, 'outer');
    const outer: AnyLayoutStrategy = {
      name: 'outer',
      layout: ({ items, preview }) => {
        const placements = new Map(
          items.map(({ id }) => [id, { x: 40, y: 60, w: 400, h: 100, z: 1 }] as const),
        );
        const channels = new Map(
          items.map(({ id }) => [id, { angle: 6, opacity: 0.5, L: 40, T: 60, W: 400, H: 100 }]),
        );
        const sticky = new Map(items.map(({ id }) => [id, { y: 8, trailingY: true }]));
        return {
          placements,
          channels,
          sticky,
          affordances: [],
          isPreview: Boolean(preview),
          channelRects: [{ x: 'L', y: 'T', w: 'W', h: 'H' }],
        };
      },
    };
    const host = new ContainerHost(store, z, new Map([...registry, ['outer', outer]]), {
      includeChild: ({ id }) => id === a,
    });
    host.setViewport(viewport);
    host.setPreview({
      insertId: p,
      cursor: { x: 45, y: 80 },
      split: { ontoId: a, edge: 'start', axis: 'y', config: { fill: true } },
    });
    const layout = host.layout();
    expect(layout.isPreview).toBe(true);
    expect([...layout.placements.keys()].sort()).toEqual([a, p].sort());
    expect(layout.placements.has(b)).toBe(false);
    for (const id of [a, p]) {
      const { x, y, w, h } = layout.placements.get(id)!;
      expect(layout.channels?.get(id)).toEqual({ angle: 6, opacity: 0.5, L: x, T: y, W: w, H: h });
      expect(layout.sticky?.get(id)).toEqual({ y: 168 - y - h, trailingY: true });
    }
    expect(layout.channels?.get(a)).not.toBe(layout.channels?.get(p));
    host.destroy();
  });

  it.each([
    ['start', false, false],
    ['end', false, false],
    ['start', true, true],
    ['end', true, true],
  ] as const)(
    'keeps trial paint order for an overlapping %s split (%s, %s)',
    (edge, siblings, wrapped) => {
      const { store, z, a, b, p } = sideBySide();
      const after = asNodeId('after');
      if (siblings) pane(store, after, z);
      store.setStrategy(z, 'outer');
      if (wrapped) store.updateContainerConfig(z, { drop: { wrap: { strategyId: 'stack' } } });
      const outer: AnyLayoutStrategy = {
        name: 'overlapping',
        layout: ({ items }) => ({
          placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, ...viewport }])),
          affordances: [],
        }),
      };
      const host = new ContainerHost(store, z, new Map([...registry, ['outer', outer]]), {
        includeChild: ({ id }) => siblings || id !== b,
      });
      for (const id of [a, p]) store.setHints(id, { preferredSize: { w: 300, h: 100 } });
      host.setViewport(viewport);
      host.setPreview({
        insertId: p,
        cursor: { x: 10, y: 10 },
        split: { ontoId: a, edge, axis: 'x', config: { overflowMode: 'overlap' } },
      });
      const { isPreview, placements } = host.layout();
      expect(isPreview).toBe(true);
      const first = placements.get(edge === 'start' ? p : a)!;
      const second = placements.get(edge === 'start' ? a : p)!;
      expect(second.x).toBeLessThan(first.x + first.w);
      expect(first.z).toBeLessThan(second.z);
      if (siblings) {
        expect(placements.get(b)!.z).toBeLessThan(first.z);
        expect(second.z).toBeLessThan(placements.get(after)!.z);
      }
      host.destroy();
    },
  );

  it('includes both flattened split panes in the current page', () => {
    const { store, z, a, p } = sideBySide();
    store.setStrategy(z, 'pages');
    store.updateContainerConfig(z, { mode: 'flowed', inner: { cell: { w: 100, h: 100 } } });
    const host = new ContainerHost(
      store,
      z,
      new Map([...registry, ['pages', pageStrategy(gridStrategy) as never]]),
    );
    host.setViewport(viewport);
    host.setPreview({
      insertId: p,
      cursor: { x: 150, y: 20 },
      split: { ontoId: a, edge: 'start', axis: 'x' },
    });
    const layout = host.layout();
    expect(layout.isPreview).toBe(true);
    expect(layout.pageMembers?.has(a)).toBe(true);
    expect(layout.pageMembers?.has(p)).toBe(true);
    host.destroy();
  });

  it('places a new stack’s active tab in its body, below the header', async () => {
    const { store, z, a, b, p } = sideBySide();
    const plan = {
      kind: 'stack',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('w'),
      config: { headerSize: 20 },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, {
      ...inputs,
      sourceId: p,
      parentId: z,
    })!.placements;
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const [placed, ...rest] = insideWrapper(store, z);
    expect(rest).toEqual([]);
    const [active, rect] = placed!;
    expect(rect.y).toBe(20);
    expect(preview.get(active)).toMatchObject(rect);
    expect(preview.has(asNodeId('w'))).toBe(false);
    expectSibling(store, z, b, preview);
  });

  it('projects both stacked tab bars from the new stack into host coordinates', async () => {
    const { store, z, a, p } = sideBySide();
    const plan = {
      kind: 'stack',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId: asNodeId('w'),
      config: { tabs: 'stacked', tabSize: 12 },
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z });
    expect(applyDrop(world(store), plan, admits)).toBe(true);
    await Promise.resolve();
    const slot = layoutOutcome(store.published, z, inputs).placements.get(plan.wrapperId)!;
    const committed = layoutOutcome(store.published, plan.wrapperId, { viewport: slot, registry });
    expect(committed.unplaced).toHaveLength(1);
    expect(preview?.unplaced).toEqual(committed.unplaced);
    expect(preview?.withheld).toEqual(committed.withheld);
    for (const id of [a, p]) {
      const bar = committed.channels?.get(id);
      expect(bar).toBeDefined();
      expect(preview?.channels?.get(id)).toEqual({
        ...bar,
        bandX: bar!.bandX! + slot.x,
        bandY: bar!.bandY! + slot.y,
        tabX: bar!.tabX! + slot.x,
        tabY: bar!.tabY! + slot.y,
      });
    }
  });

  it('drops metadata keyed only by an unplaced synthetic wrapper', () => {
    const { store, z, a, b, p } = sideBySide();
    store.setStrategy(z, 'outer');
    const wrapperId = asNodeId('w');
    const plan = {
      kind: 'stack',
      draggingId: p,
      parentId: z,
      ontoId: a,
      wrapperId,
      config: {},
    } as const;
    const outer: AnyLayoutStrategy = {
      name: 'outer',
      layout: () => ({
        placements: new Map([[b, { x: 0, y: 0, z: 0, ...viewport }]]),
        affordances: [],
        channels: new Map([[wrapperId, { x: 0, y: 0, w: 100, h: 20 }]]),
        channelRects: [{ x: 'x', y: 'y', w: 'w', h: 'h' }],
        sticky: new Map([[wrapperId, { x: 5 }]]),
      }),
    };
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, {
      ...inputs,
      sourceId: p,
      parentId: z,
      registry: new Map([...registry, ['outer', outer]]),
    });
    expect(preview?.placements.has(b)).toBe(true);
    expect(preview?.channels).toBeUndefined();
    expect(preview?.channelRects).toBeUndefined();
    expect(preview?.sticky).toBeUndefined();
  });

  function column() {
    const store = new Store();
    const [z, o, g, p, s, t] = ids('z', 'o', 'g', 'p', 's', 't');
    container(store, z);
    container(store, o);
    container(store, g, z);
    store.setAutoUnsplit(g, true);
    pane(store, p, g);
    pane(store, s, g);
    pane(store, t, z);
    return { store, z, o, g, p, s, t };
  }

  it('names the drawn group slot as the owner of a withheld tab band', () => {
    const { store, z, o, g, p, t } = column();
    store.setStrategy(z, 'stack');
    store.updateContainerConfig(z, { activeId: g, headerSize: 20 });
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: o,
      index: undefined,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z });
    expect(preview?.placements.has(g)).toBe(true);
    expect(preview?.channelRects).toContainEqual(
      expect.objectContaining({
        enclosing: { pane: true, owners: new Map([[t, g]]) },
      }),
    );
  });

  it('gives a dissolving group the rect its survivor takes', async () => {
    const { store, z, o, g, p, s, t } = column();
    // The survivor's own width replaces the group's share, so the drop moves `z`'s seam.
    store.setHints(s, { preferredSize: { w: 100, h: 100 } });
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: o,
      index: undefined,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, {
      ...inputs,
      sourceId: p,
      parentId: z,
    })!.placements;
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const after = layoutOutcome(store.published, z, inputs).placements;
    expect(after.get(s)?.w).toBe(100);
    expect([...preview]).toEqual([
      [g, after.get(s)],
      [t, after.get(t)],
    ]);
  });

  it('draws a survivor as the group still mounted while the store holds an earlier unsplit back', () => {
    const store = new Store({ throttle: { notifyMs: 32 }, clock: new FakeClock() });
    const [z, outer, inner] = ids('z', 'outer', 'inner');
    const [o, p, q, s, t] = ids('o', 'p', 'q', 's', 't');
    container(store, z);
    container(store, o);
    container(store, outer, z);
    container(store, inner, outer);
    pane(store, p, outer);
    pane(store, q, inner);
    pane(store, s, inner);
    pane(store, t, z);
    for (const group of [outer, inner]) store.setAutoUnsplit(group, true);
    store.flushNow();
    store.moveNode(q, o);
    expect(store.truth.getParent(s)?.id).toBe(outer);
    expect(store.published.getParent(s)?.id).toBe(inner);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 2,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, { ...inputs, sourceId: p, parentId: z });
    const after = layoutOutcome(trial.reader, z, inputs).placements;
    expect(after.has(s)).toBe(true);
    expect(preview?.placements.get(outer)).toEqual(after.get(s));
    expect(preview?.placements.has(inner)).toBe(false);
  });

  it('keeps the source under its own id when its group dissolves into the target', async () => {
    const { store, z, g, p, s, t } = column();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 2,
      clearCell: false,
    } as const;
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const preview = previewLayout(store, trial, {
      ...inputs,
      sourceId: p,
      parentId: z,
    })!.placements;
    applyDrop(world(store), plan, admits);
    await Promise.resolve();
    const after = layoutOutcome(store.published, z, inputs).placements;
    expect(after.has(p)).toBe(true);
    expect(new Map(preview)).toEqual(
      new Map([
        [g, after.get(s)],
        [t, after.get(t)],
        [p, after.get(p)],
      ]),
    );
  });
});

describe('a host previewing a drop from its trial outcome', () => {
  /**
   * The host's layout of `request` with `plan`'s trial attached, and its layout
   * once `plan` commits.
   */
  async function hostPreviewAndCommit(
    store: Store,
    plan: DropPlan,
    request: Omit<HostPreview, 'outcome'>,
    parentId: NodeId,
    host = new ContainerHost(store, parentId, registry),
  ) {
    host.setViewport(viewport);
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    const targetId = plan.kind === 'stack' || plan.kind === 'split' ? plan.parentId : plan.targetId;
    host.setPreview({
      ...request,
      outcome: { ...trial, targetId, hoveredId: targetId },
    });
    const preview = host.layout();
    expect(applyDrop(world(store), plan, admits)).toBe(true);
    host.setPreview(null);
    await Promise.resolve();
    const after = host.layout();
    host.destroy();
    return { preview, after };
  }

  it('holds collapse extents at the child order after the drop (container-host_1 D103)', async () => {
    const [z, o, u, p] = ids('z', 'o', 'u', 'p');
    // An empty utility pane stays open first in its parent and shrinks anywhere else.
    const policy: CollapsePolicy = ({ id, parentId, getNode }) => {
      if (id !== u || parentId === undefined) return undefined;
      return getNode(parentId)?.container?.childOrder[0] === u ? null : { extent: 24 };
    };
    const store = new Store({ collapsePolicy: policy });
    store.registerNode(
      createNode({ id: z, container: { strategyId: 'grid', config: { cols: 1 } } }),
    );
    container(store, o);
    store.registerNode(
      createNode({ id: u, parentId: z, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(u);
    pane(store, p, o);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 0,
      clearCell: false,
    } as const;
    const request = { insertId: p, insertIndex: 0, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z);
    expect(after.placements.get(u)?.h).toBe(24);
    expect(preview.isPreview).toBe(true);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('shows the arriving tab of a show-dropped stack (container-host_1 D112)', async () => {
    const [z, o, a, p] = ids('z', 'o', 'a', 'p');
    const store = new Store();
    store.registerNode(
      createNode({
        id: z,
        container: { strategyId: 'stack', config: { show: 'dropped', activeId: a } },
      }),
    );
    container(store, o);
    pane(store, a, z);
    pane(store, p, o);
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const request = { insertId: p, insertIndex: 1, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z);
    expect([...after.placements.keys()]).toEqual([p]);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('sizes an arriving empty group from the order after the drop (container-host_1 D113)', async () => {
    const [z, o, g, b] = ids('z', 'o', 'g', 'b');
    const policy: CollapsePolicy = ({ id, parentId, getNode }) =>
      id === g && parentId !== undefined && getNode(parentId)?.container?.childOrder.includes(g)
        ? { extent: 24 }
        : undefined;
    const store = new Store({ collapsePolicy: policy });
    container(store, z);
    container(store, o);
    container(store, g, o);
    pane(store, b, z);
    const plan = {
      kind: 'insert',
      draggingId: g,
      targetId: z,
      index: 0,
      clearCell: false,
    } as const;
    const request = { insertId: g, insertIndex: 0, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z);
    expect(after.placements.get(g)?.w).toBe(24);
    expect([...preview.placements]).toEqual([...after.placements]);
  });

  it('filters the dragged child on the cell the drop writes (container-host_1 D115)', async () => {
    const [z, a, p] = ids('z', 'a', 'p');
    const store = new Store();
    store.registerNode(
      createNode({ id: z, container: { strategyId: 'grid', config: { cols: 2, rows: 2 } } }),
    );
    pane(store, a, z);
    pane(store, p, z);
    const uncelled = (node: Node) => node.membership?.placement?.cell === undefined;
    const host = new ContainerHost(store, z, registry, { includeChild: uncelled });
    const cell = { col: 1, row: 1 };
    const plan = { kind: 'cell', draggingId: p, targetId: z, cell } as const;
    const request = { insertId: p, cell, cursor: { x: 0, y: 0 } };
    const { preview, after } = await hostPreviewAndCommit(store, plan, request, z, host);
    expect(after.placements.has(p)).toBe(false);
    expect([...preview.placements]).toEqual([...after.placements]);
  });
});

describe('which hosts lay out a trial outcome', () => {
  /** Strip `z` holding `a`, and `o` holding the dragged `p`. */
  function scene() {
    const store = new Store();
    const [z, o, a, p] = ids('z', 'o', 'a', 'p');
    container(store, z);
    container(store, o);
    pane(store, a, z);
    pane(store, p, o);
    return { store, z, o, a, p };
  }

  /** A copy of `strategy` that records what each layout is handed. */
  function spied(strategy: AnyLayoutStrategy) {
    const layout = vi.fn(strategy.layout);
    return { strategy: { ...strategy, layout }, layout };
  }

  function outcomeOf(store: Store, plan: DropPlan, targetId: NodeId) {
    const trial = runTrial(store, () => applyDrop(world(store), plan, admits));
    return { ...trial, targetId, hoveredId: targetId };
  }

  const cursor = { x: 0, y: 0 };

  it('lays out plainly once a write leaves the outcome behind the store', () => {
    const { store, z, a, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const host = new ContainerHost(store, z, registry);
    host.setViewport(viewport);
    host.setPreview({ insertId: p, insertIndex: 1, cursor, outcome: outcomeOf(store, plan, z) });
    expect([...host.layout().placements.keys()]).toEqual([a, p]);
    const n = asNodeId('n');
    pane(store, n, z);
    expect([...host.layout().placements.keys()]).toEqual([a, n]);
    host.destroy();
  });

  it('leaves a host off the destination side as it was', () => {
    const { store, z, o, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const request = { insertId: p, insertIndex: 1, cursor };
    const host = new ContainerHost(store, o, registry);
    host.setViewport(viewport);
    const without = host.layout();
    host.setPreview({ ...request, outcome: outcomeOf(store, plan, z) });
    expect(host.layout()).toEqual(without);
    host.destroy();
  });

  it('withholds the marker when the host filters the dragged child out', () => {
    const { store, z, a, p } = scene();
    const plan = {
      kind: 'insert',
      draggingId: p,
      targetId: z,
      index: 1,
      clearCell: false,
    } as const;
    const { strategy, layout } = spied(stripStrategy as never);
    store.setStrategy(z, 'spy');
    const host = new ContainerHost(store, z, new Map([['spy', strategy]]), {
      includeChild: (node) => node.id !== p,
    });
    host.setViewport(viewport);
    host.setPreview({ insertId: p, insertIndex: 1, cursor, outcome: outcomeOf(store, plan, z) });
    expect([...host.layout().placements.keys()]).toEqual([a]);
    expect(layout.mock.lastCall?.[0].preview).toBeUndefined();
    host.destroy();
  });
});

describe('the overflow of a split preview', () => {
  /** What `z` reports while `p` splits onto `a`, whose slot runs from `x` for 200px. */
  function overflowOf(
    { x, w, outer }: { x: number; w: number; outer?: Overflow },
    floor: number,
    config: Record<string, unknown> = {},
  ) {
    const store = new Store();
    const [z, o, a, p] = ids('z', 'o', 'a', 'p');
    container(store, z);
    container(store, o);
    store.setStrategy(z, 'fixed');
    pane(store, a, z);
    pane(store, p, o);
    for (const id of [a, p]) store.setHints(id, { minSize: { w: floor, h: 0 } });
    const fixed: AnyLayoutStrategy = {
      name: 'fixed',
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x, y: 0, w: 200, h: 100, z: 0 }])),
        affordances: [],
        ...(outer ? { overflow: outer } : {}),
      }),
    };
    const host = new ContainerHost(store, z, new Map([...registry, ['fixed', fixed]]));
    host.setViewport({ w, h: 100 });
    host.setPreview({
      insertId: p,
      cursor: { x: x + 1, y: 1 },
      split: { ontoId: a, edge: 'end', axis: 'x', config: { fill: true, ...config } },
    });
    const { isPreview, overflow } = host.layout();
    expect(isPreview).toBe(true);
    host.destroy();
    return overflow;
  }

  it('counts only what the panes reach past the container', () => {
    expect(overflowOf({ x: 400, w: 600 }, 120)).toEqual({ w: 40, h: 0 });
    expect(overflowOf({ x: 400, w: 600 }, 50)).toBeUndefined();
  });

  it('keeps the container’s own overflow when the panes reach no further', () => {
    const outer = { w: 50, h: 0 };
    expect(overflowOf({ x: 400, w: 600, outer }, 50)).toEqual(outer);
    expect(overflowOf({ x: 400, w: 600, outer }, 120)).toEqual(outer);
  });

  it('counts the trailing padding of the new group’s own overflow', () => {
    expect(overflowOf({ x: 300, w: 500 }, 110, { padding: 10 })).toEqual({ w: 40, h: 0 });
  });
});

describe('hand-set drop previews', () => {
  it('appends an insert with no index even when the cursor is at the first edge', () => {
    const store = new Store();
    const [target, source, a, b, moving] = ids('target', 'source', 'a', 'b', 'moving');
    container(store, target);
    container(store, source);
    pane(store, a, target);
    pane(store, b, target);
    pane(store, moving, source);
    const host = new ContainerHost(store, target, registry);
    host.setViewport(viewport);
    host.setPreview({ insertId: moving, cursor: { x: 0, y: 0 } });

    const result = host.layout();
    expect(result.isPreview).toBe(true);
    expect(result.placements.get(moving)?.x).toBeGreaterThan(result.placements.get(b)?.x ?? 0);
    expect(store.truth.getParent(moving)?.id).toBe(source);
    host.destroy();
  });

  it('previews a drop the pager sends to another page', () => {
    const store = new Store();
    const [z, o, p] = ids('z', 'o', 'p');
    const config = { mode: 'flowed', inner: { cell: { w: 50, h: 50 } } };
    store.registerNode(createNode({ id: z, container: { strategyId: 'pages', config } }));
    container(store, o);
    for (const id of ['t0', 't1', 't2', 't3']) pane(store, asNodeId(id), z);
    pane(store, p, o);
    const pages = new Map([['pages', pageStrategy(gridStrategy) as never]]);
    const host = new ContainerHost(store, z, pages);
    host.setViewport({ w: 100, h: 100 });
    host.setPreview({ insertId: p, insertIndex: 4, cursor: { x: 1, y: 1 } });
    const { isPreview, placements, channels } = host.layout();
    expect(placements.has(p)).toBe(false);
    expect(channels?.get(p)).toEqual({ page: 1 });
    expect(isPreview).toBe(true);
    host.destroy();
  });

  it('stops previewing a split when its onto-child leaves the host branch', () => {
    const store = new Store();
    const [target, other, onto, moving] = ids('target', 'other', 'onto', 'moving');
    container(store, target);
    container(store, other);
    pane(store, onto, target);
    pane(store, moving, target);
    const host = new ContainerHost(store, target, registry);
    host.setViewport(viewport);
    host.setPreview({
      insertId: moving,
      cursor: { x: 0, y: 0 },
      split: { ontoId: onto, edge: 'start', axis: 'x' },
    });

    expect(host.layout().isPreview).toBe(true);
    store.moveNode(onto, other);
    const result = host.layout();
    expect(result.isPreview).toBeFalsy();
    expect(result.placements.has(moving)).toBe(true);
    expect(store.truth.getParent(moving)?.id).toBe(target);
    host.destroy();
  });

  it('publishes a replacement measurement only when the detached host attaches', async () => {
    const [root, nested] = ids('root', 'nested');
    const store = new Store();
    container(store, root);
    container(store, nested, root);
    store.updateContainerConfig(nested, { overflowMode: 'unplaced' });
    const host = new ContainerHost(store, nested, registry, { detached: true });
    const notify = vi.fn();
    const unwatch = watchHosts(store, notify);
    host.setViewport(viewport);
    expect(host.layout().viewport).toEqual(viewport);
    await Promise.resolve();
    expect(notify).not.toHaveBeenCalled();
    host.attach();
    await Promise.resolve();
    expect(notify).toHaveBeenCalledTimes(1);
    unwatch();
    host.destroy();
  });

  it.each([false, true])('releases interrupted host registrations (reattach: %s)', (reattach) => {
    const [root, nested, child] = ids('root', 'nested', 'child');
    const store = new Store({ collapsePolicy: () => ({ extent: 24 }) });
    container(store, root);
    container(store, nested, root);
    pane(store, child, nested);
    const parent = new ContainerHost(store, root, registry);
    const host = new ContainerHost(store, nested, registry, {
      detached: true,
      includeChild: () => false,
    });
    parent.setViewport(viewport);
    expect(parent.layout().placements.get(nested)?.w).toBe(viewport.w);
    const off = parent.subscribe(() => {
      expect(parent.layout().placements.get(nested)?.w).toBe(24);
      off();
      host.destroy();
      if (reattach) host.attach();
    });

    host.attach();
    expect(focusHosts(store, nested)).toHaveLength(reattach ? 1 : 0);
    host.destroy();
    parent.destroy();
  });

  it('reports a landed grid preview only when the arriving pane is placed', () => {
    const [target, source, resident, moving] = ids('target', 'source', 'resident', 'moving');
    const store = new Store();
    store.registerNode(
      createNode({ id: target, container: { strategyId: 'grid', config: { maxItems: 1 } } }),
    );
    container(store, source);
    pane(store, resident, target);
    pane(store, moving, source);
    const host = new ContainerHost(store, target, registry);
    host.setViewport(viewport);
    const cursor = { x: 0, y: 0 };

    host.setPreview({ insertId: moving, insertIndex: 1, cursor });
    expect(host.layout().placements.has(moving)).toBe(false);
    expect(host.layout().isPreview).toBe(false);

    host.setPreview({ insertId: moving, insertIndex: 0, cursor });
    expect(host.layout().placements.has(moving)).toBe(true);
    expect(host.layout().isPreview).toBe(true);
    host.destroy();
  });

  it('retries a held preview when landing hosts attach or detach', () => {
    const store = new Store();
    const [target, source, moving, resident] = ids('target', 'source', 'moving', 'resident');
    container(store, target);
    container(store, source);
    pane(store, moving, source);
    pane(store, resident, target);
    const strategy: LayoutStrategy = {
      name: 'place after residents',
      land: ({ ids, items, store }) => {
        store.patchPlacement(ids[0]!, { size: { w: items.length * 50 } });
      },
      layout: ({ items }) => ({
        placements: new Map(
          items.map((item) => [
            item.id,
            { x: 0, y: 0, z: 0, w: item.placement?.size?.w ?? 0, h: 50 },
          ]),
        ),
        affordances: [],
      }),
    };
    const strategies = new Map([['strip', strategy as never]]);
    const host = new ContainerHost(store, target, strategies, {
      includeChild: ({ id }) => id !== resident,
    });
    host.setViewport(viewport);
    const width = () => host.layout().placements.get(moving)?.w;
    host.setPreview({ insertId: moving, cursor: { x: 10, y: 10 } });
    const initial = host.layout();
    const base = width();
    expect(base).toBeDefined();
    expect(host.layout()).toBe(initial);
    const noticed: Array<number | undefined> = [];
    host.subscribe(() => noticed.push(width()));
    const second = new ContainerHost(store, target, strategies);
    expect(width()).toBe(base! + 50);
    expect(noticed).toEqual([base! + 50]);
    second.destroy();
    expect(width()).toBe(base);
    expect(noticed).toEqual([base! + 50, base]);
    host.destroy();
  });

  it.each(['hand', 'drag'] as const)(
    'retries a %s preview when the landing hook’s measurements change',
    (mode) => {
      const store = new Store();
      const [target, source, moving, resident] = ids('target', 'source', 'moving', 'resident');
      container(store, target);
      container(store, source);
      pane(store, moving, source);
      pane(store, resident, target);
      store.setHints(resident, { sizing: { w: 'content' } });
      const widths: number[] = [];
      const strategy: LayoutStrategy<undefined> = {
        name: 'measured',
        land: ({ ids, items, store, container, state }) => {
          const width =
            ((container?.w ?? 0) < 400 ? 45 : 95) +
            (items.find(({ id }) => id === resident)?.natural?.w ?? 0);
          const child = ids[0];
          if (child !== undefined) store.patchPlacement(child, { size: { w: width } });
          widths.push(width);
          return state;
        },
        layout: ({ items }) => ({
          placements: new Map(
            items.map((item) => [
              item.id,
              { x: 0, y: 0, z: 0, w: item.placement?.size?.w ?? 0, h: 50 },
            ]),
          ),
          affordances: [],
        }),
      };
      const host = new ContainerHost(store, target, new Map([['strip', strategy as never]]));
      const engine = new DragEngine(store, { getStrategy: () => strategy });
      engine.addDropTarget(target, { bounds: () => ({ x: 0, y: 0, w: 500, h: 100, z: 0 }) });
      if (mode === 'drag') engine.tryBegin(moving);
      const sample = (x: number) => {
        const cursor = { x, y: 10 };
        if (mode === 'drag') {
          engine.updateHoverByPoint(cursor.x, cursor.y);
          const outcome = engine.previewOutcome;
          expect(outcome).toBeDefined();
          host.setPreview({ insertId: moving, cursor, outcome: outcome! });
        } else host.setPreview({ insertId: moving, cursor });
        return host.layout().placements.get(moving)?.w;
      };
      host.setViewport({ w: 350, h: 100 });
      expect(sample(10)).toBe(45);
      expect(sample(11)).toBe(45);
      host.setViewport({ w: 450, h: 100 });
      expect(host.layout().placements.get(moving)?.w).toBe(95);
      host.setNaturalSize(resident, { w: 17, h: 50 });
      expect(host.layout().placements.get(moving)?.w).toBe(112);
      expect(widths).toEqual([45, 95, 112]);
      expect(store.truth.getParent(moving)?.id).toBe(source);
      engine.cancel();
      host.destroy();
    },
  );
});

it.each(['stack', 'split'] as const)('measures a new %s wrapper in the slot it takes', (kind) => {
  const store = new Store();
  const [source, target, moving, resident, wrapper] = ids(
    'source',
    'target',
    'moving',
    'resident',
    'wrapper',
  );
  container(store, source);
  container(store, target);
  pane(store, moving, source);
  pane(store, resident, target);
  store.setHints(resident, { sizing: { w: 'content' }, turn: 90 });
  const natural = { w: 80, h: 40 };
  const admitted = vi.fn((_natural: unknown) => true);
  const laidOut = vi.fn();
  const targetStrategy = {
    ...stripStrategy,
    layout: (args: Parameters<typeof stripStrategy.layout>[0]) => {
      const replacement = args.items.find(({ id }) => id === wrapper);
      if (replacement) laidOut(replacement.natural);
      return stripStrategy.layout(args);
    },
  };
  const host = new ContainerHost(
    store,
    target,
    new Map(registry).set('strip', targetStrategy as never),
  );
  const engine = new DragEngine(store, { makeStackId: () => wrapper, makeSplitId: () => wrapper });
  const cursor = { x: 50, y: 50 };
  try {
    host.setViewport(viewport);
    host.setNaturalSize(resident, natural);
    engine.addDropTarget(target, {
      bounds: () => ({ x: 0, y: 0, ...viewport, z: 0 }),
      getDropIntent: () =>
        kind === 'stack'
          ? { kind, ontoId: resident }
          : { kind, ontoId: resident, axis: 'y', edge: 'end' },
      acceptPolicy: ({ items }) => admitted(items.find(({ id }) => id === wrapper)?.natural),
    });
    expect(engine.tryBegin(moving)).toBe(true);
    engine.updateHoverByPoint(cursor.x, cursor.y);
    const outcome = engine.previewOutcome;
    expect(outcome).toBeDefined();
    host.setPreview({ insertId: moving, cursor, outcome: outcome! });
    host.layout();
    expect(laidOut).toHaveBeenCalledWith({ w: 40, h: 80 });
    expect(admitted).toHaveBeenCalledWith({ w: 40, h: 80 });
  } finally {
    engine.cancel();
    host.destroy();
  }
});

it.each(['companion', 'new wrapper', 'promoted wrapper'] as const)(
  'filters a created %s by the record occupying its outer slot',
  (kind) => {
    const store = new Store();
    const [z, source, p] = ids('z', 'source', 'p');
    container(store, z);
    container(store, source);
    pane(store, p, source);
    const [old, resident, created] = ids('old', 'resident', 'created');
    if (kind === 'promoted wrapper') {
      store.registerNode(
        createNode({
          id: old,
          parentId: z,
          container: { strategyId: 'strip', config: {}, autoUnsplit: true },
        }),
      );
      store.showNode(old);
      pane(store, resident, old);
      store.moveNode(p, old);
    }
    const trial = runTrial(store, () => {
      if (kind === 'companion') pane(store, created, z);
      else {
        container(store, created, z);
        store.moveNode(p, created);
        if (kind === 'promoted wrapper') store.moveNode(resident, created);
      }
    });
    expect(trial.ok).toBe(true);
    const projection = createPreviewProjection(store, trial, {
      sourceId: p,
      parentId: z,
      includeChild: ({ id }) => id === (kind === 'promoted wrapper' ? old : created),
    });
    expect(projection.includeChild?.(trial.reader.getNode(created)!)).toBe(true);
  },
);

it('refreshes an incoming group’s size when a descendant reports a measurement', () => {
  const store = new Store();
  const [target, source, group, measured, unrelated] = ids(
    'target',
    'source',
    'group',
    'measured',
    'unrelated',
  );
  container(store, target);
  container(store, source);
  container(store, group, source);
  pane(store, measured, group);
  pane(store, unrelated, source);
  store.setStrategy(group, 'measured');
  store.setHints(measured, { sizing: { w: 'content' } });
  const strategies = new Map(registry).set('measured', {
    ...stripStrategy,
    limits: ({ items }: Parameters<NonNullable<LayoutStrategy['limits']>>[0]) => ({
      min: { w: items[0]?.natural?.w ?? 0 },
    }),
  } as never);
  const destination = new ContainerHost(store, target, strategies);
  const incoming = new ContainerHost(store, group, strategies);
  const origin = new ContainerHost(store, source, strategies);
  destination.setViewport(viewport);
  incoming.setNaturalSize(measured, { w: 70, h: 25 });
  try {
    const trial = runTrial(store, () => store.moveNode(group, target));
    expect(trial.ok).toBe(true);
    if (!trial.ok) return;
    destination.setPreview({
      insertId: group,
      cursor: { x: 0, y: 0 },
      outcome: { ...trial, targetId: target, hoveredId: target },
    });
    const first = destination.layout();
    expect(first.isPreview).toBe(true);
    origin.setNaturalSize(unrelated, { w: 80, h: 25 });
    expect(destination.layout()).toBe(first);
    incoming.setNaturalSize(measured, { w: 500, h: 25 });
    expect(destination.layout().placements.get(group)?.w).toBe(500);
  } finally {
    origin.destroy();
    incoming.destroy();
    destination.destroy();
  }
});
