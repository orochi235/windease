import { describe, expect, it, vi } from 'vitest';
import type { CollapsePolicy } from '../collapse.js';
import { applyDrop } from '../dnd/DragEngine/commit/apply.js';
import type { DropPlan } from '../dnd/DragEngine/commit/plan.js';
import { DragEngine } from '../dnd/DragEngine/index.js';
import { asNodeId, createNode, type Node, Store, stackStrategy, stripStrategy } from '../index.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import type { HostPreview, LayoutStrategy, Overflow } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { runTrial } from '../store/trial.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { ContainerHost } from './host.js';
import { layoutOutcome, previewLayout } from './outcome-preview.js';

const viewport = { w: 400, h: 100 };
const registry = new Map<string, LayoutStrategy<unknown, string, unknown>>([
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

  it('shows both halves in the filtered slot with its sticky inset and visual channels', () => {
    const { store, z, a, b, p } = sideBySide();
    store.setStrategy(z, 'outer');
    const outer: LayoutStrategy<unknown, string, unknown> = {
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
  function spied(strategy: LayoutStrategy<unknown, string, unknown>) {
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
    const fixed: LayoutStrategy<unknown, string, unknown> = {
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

  it('retries a held preview when landing hosts attach or detach', () => {
    const store = new Store();
    const [target, source, moving, resident] = ids('target', 'source', 'moving', 'resident');
    container(store, target);
    container(store, source);
    pane(store, moving, source);
    pane(store, resident, target);
    const strategy: LayoutStrategy = {
      name: 'place after residents',
      land: ({ ids, items, store, state }) => {
        store.patchPlacement(ids[0]!, { size: { w: items.length * 50 } });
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
    const strategies = new Map([['strip', strategy as never]]);
    const host = new ContainerHost(store, target, strategies, {
      includeChild: ({ id }) => id !== resident,
    });
    host.setViewport(viewport);
    const sample = (x: number) => {
      host.setPreview({ insertId: moving, cursor: { x, y: 10 } });
      return host.layout().placements.get(moving)?.w;
    };
    const base = sample(10);
    expect(base).toBeDefined();
    const second = new ContainerHost(store, target, strategies);
    expect(sample(11)).toBe(base! + 50);
    second.destroy();
    expect(sample(12)).toBe(base);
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
