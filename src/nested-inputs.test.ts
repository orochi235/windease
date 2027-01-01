import { describe, expect, it } from 'vitest';
import { type CollapseDrag, type CollapsePolicy, collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { pageStrategy } from './layout/page.js';
import { stripStrategy } from './layout/strip/index.js';
import { childToLayoutItem } from './layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId, type NodeHints, type NodeId } from './node.js';
import { layoutTree } from './nuts/tree-scenarios/layout-tree.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';

type AnyStrategy = LayoutStrategy<unknown, string, unknown>;
const strip = stripStrategy as unknown as AnyStrategy;
const registry = (...ids: string[]): StrategyRegistry => new Map(ids.map((id) => [id, strip]));
const [ROOT, GROUP, INNER, SIDE, A, B] = ['root', 'group', 'inner', 'side', 'a', 'b'].map(
  asNodeId,
) as [NodeId, NodeId, NodeId, NodeId, NodeId, NodeId];
const BOX = { w: 600, h: 300 };
const min = (w: number): NodeHints => ({ minSize: { w, h: 0 } });
const DRAG = { ids: [SIDE], accepts: () => true } as unknown as CollapseDrag;

interface Row {
  id: NodeId;
  in?: NodeId;
  as?: string;
  config?: Record<string, unknown>;
  hints?: NodeHints;
  locked?: boolean;
}
function tree(rows: Row[], options: ConstructorParameters<typeof Store>[0] = {}) {
  const store = new Store(options);
  for (const { id, in: parentId, as, config = {}, hints, locked } of rows) {
    store.registerNode(
      createNode({
        id,
        ...(parentId ? { parentId } : {}),
        ...(hints ? { hints } : {}),
        ...(as ? { container: { strategyId: as, config } } : {}),
      }),
    );
    store.showNode(id);
    if (locked) store.setLock(id, { resize: true });
  }
  return store;
}
const root: Row = { id: ROOT, as: 'strip', config: { axis: 'x', fill: true } };
const side: Row = { id: SIDE, in: ROOT };

function mount(
  store: Store,
  id: NodeId,
  strategies: StrategyRegistry,
  viewport: { w: number; h: number } | null = BOX,
  includeChild?: (node: { id: NodeId }) => boolean,
) {
  const host = new ContainerHost(store, id, strategies, includeChild ? { includeChild } : {});
  host.setViewport(viewport);
  return host;
}
/** How far the seam after `group` can take it, or null for a seam that is held. */
function reach(host: ContainerHost) {
  const bounds = host.layout().affordances.find(({ affects }) => affects?.includes(GROUP))?.bounds;
  return bounds && bounds.valueMin !== bounds.valueMax ? bounds : null;
}

describe('what a nested container is asked with', () => {
  const nested = (strategyId: string, a: Partial<Row> = {}): Row[] => [
    root,
    { id: GROUP, in: ROOT, as: 'strip' },
    side,
    { id: INNER, in: GROUP, as: strategyId },
    { id: A, in: INNER, ...a },
    { id: B, in: INNER },
  ];

  it('finds a strategy only the caller of a headless layout names', () => {
    const store = tree(nested('mine', { hints: min(450) }));
    const layout = (strategies?: StrategyRegistry) =>
      runStrategyForContainer(
        store,
        ROOT,
        BOX,
        strip,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        strategies,
      ).placements.get(GROUP)?.w;
    expect(layout()).toBe(300);
    expect(layout(registry('mine'))).toBe(450);
  });

  it('takes the strategies below a mounted container from its host', () => {
    const store = tree(nested('mine', { hints: min(450) }));
    const outer = mount(store, ROOT, registry('strip'));
    expect(outer.layout().placements.get(GROUP)?.w).toBe(300);
    mount(store, GROUP, registry('strip', 'mine'));
    expect(outer.layout().placements.get(GROUP)?.w).toBe(450);
    // A change that deep reaches the outer layout by the same strategies.
    store.setHints(A, min(500));
    expect(outer.layout().placements.get(GROUP)?.w).toBe(500);
  });

  it('holds a seam for a lock in a strip only a nearer host names', () => {
    const store = tree(nested('mine', { locked: true }));
    const outer = mount(store, ROOT, registry('strip'));
    expect(reach(outer)).not.toBeNull();
    mount(store, GROUP, registry('strip', 'mine'));
    expect(reach(outer)).toBeNull();
  });

  it('propagates a leaf minimum through several nested strips', () => {
    const store = tree([
      root,
      { id: GROUP, in: ROOT, as: 'strip' },
      { id: INNER, in: GROUP, as: 'strip' },
      { id: A, in: INNER, as: 'strip' },
      { id: B, in: A, hints: { minSize: { w: 120, h: 10 } } },
    ]);
    expect(childToLayoutItem(store.truth, store.truth.getNode(GROUP)!).hints?.minSize?.w).toBe(120);
  });

  it('hands `limits` the sizes measured for the panes it asks about', () => {
    const measuring: AnyStrategy = {
      ...strip,
      limits: ({ items }: { items: LayoutItem[] }) => ({
        min: { w: items.reduce((sum, item) => sum + (item.natural?.w ?? 0), 0), h: 0 },
      }),
    };
    const store = tree([
      root,
      { id: GROUP, in: ROOT, as: 'measuring' },
      side,
      { id: A, in: GROUP, hints: { sizing: { w: 'content' } } as NodeHints },
    ]);
    const strategies = new Map([
      ...registry('strip'),
      ['measuring', measuring],
    ]) as StrategyRegistry;
    const outer = mount(store, ROOT, strategies);
    const inner = mount(store, GROUP, strategies);
    expect(outer.layout().placements.get(GROUP)?.w).toBe(300);
    inner.setNaturalSize(A, { w: 420, h: 20 });
    expect(outer.layout().placements.get(GROUP)?.w).toBe(420);
    expect(childToLayoutItem(store.published, store.published.getNode(A)!).natural?.w).toBe(420);
  });

  const openForDrag: CollapsePolicy = ({ drag }) => (drag ? null : { extent: 0 });

  it('asks about a zoomed pane under the drag its own layout was drawn with', () => {
    const store = tree(
      [
        root,
        { id: GROUP, in: ROOT, as: 'strip', config: { zoom: B } },
        side,
        { id: A, in: GROUP, locked: true },
        { id: B, in: GROUP, as: 'strip' },
      ],
      { collapsePolicy: openForDrag },
    );
    const draw = (id: NodeId, drag?: CollapseDrag) =>
      runStrategyForContainer(
        store,
        id,
        BOX,
        strip,
        undefined,
        undefined,
        undefined,
        undefined,
        drag,
      );
    const seams = () =>
      draw(ROOT, DRAG).affordances.filter(({ bounds }) => bounds?.valueMin !== bounds?.valueMax);
    // Nothing has drawn the group, so it opens under the drag around it.
    expect(seams()).toHaveLength(1);
    draw(GROUP);
    expect(seams()).toHaveLength(0);
  });

  it.each([
    ['outer', [ROOT, GROUP]],
    ['inner', [GROUP, ROOT]],
  ])('makes room for a pane a drag opens, told the %s host first', (_name, order) => {
    const store = tree(
      [
        root,
        { id: GROUP, in: ROOT, as: 'strip' },
        side,
        { id: A, in: GROUP, hints: min(250) },
        { id: B, in: GROUP, as: 'strip', hints: min(200) },
      ],
      { collapsePolicy: openForDrag },
    );
    const hosts = new Map([ROOT, GROUP].map((id) => [id, mount(store, id, registry('strip'))]));
    const width = () => hosts.get(ROOT)!.layout().placements.get(GROUP)?.w;
    expect(width()).toBe(300);
    for (const id of order) hosts.get(id)!.setDrag(DRAG);
    expect(width()).toBe(450);
    for (const id of order) hosts.get(id)!.setDrag(null);
    expect(width()).toBe(300);
  });
});

describe('a host attached below a layout already drawn', () => {
  const rows = (a: Partial<Row>): Row[] => [
    root,
    { id: GROUP, in: ROOT, as: 'strip' },
    side,
    { id: INNER, in: GROUP, as: 'strip' },
    { id: A, in: INNER, ...a },
    { id: B, in: INNER },
  ];

  it('drops the floor of a pane its filter leaves out, two levels down', () => {
    const store = tree(rows({ hints: min(450) }));
    const outer = mount(store, ROOT, registry('strip'));
    expect(outer.layout().placements.get(GROUP)?.w).toBe(450);
    let told = 0;
    outer.subscribe(() => told++);
    mount(store, INNER, registry('strip'), BOX, ({ id }) => id !== A);
    expect(told).toBe(1);
    expect(outer.layout().placements.get(GROUP)?.w).toBe(300);
  });

  it('frees the seam of a locked pane its filter leaves out', () => {
    const store = tree(rows({ locked: true }));
    const outer = mount(store, ROOT, registry('strip'));
    expect(reach(outer)).toBeNull();
    mount(store, INNER, registry('strip'), BOX, ({ id }) => id !== A);
    expect(reach(outer)).not.toBeNull();
  });

  it('leaves a layout it does not change alone', () => {
    const store = tree(rows({ hints: min(450), locked: true }));
    const outer = mount(store, ROOT, registry('strip'));
    const before = outer.layout();
    mount(store, INNER, registry('strip'));
    expect(outer.layout()).toBe(before);
  });
});

describe('a locked pane a nested strip has no room for', () => {
  const store = (axis: 'x' | 'y', hints: NodeHints = {}) =>
    tree([
      root,
      { id: GROUP, in: ROOT, as: 'strip', config: { axis, overflowMode: 'unplaced' }, hints },
      side,
      { id: A, in: GROUP, hints: { preferredSize: { w: 150, h: 150 } } },
      { id: B, in: GROUP, hints: { preferredSize: { w: 150, h: 150 } }, locked: true },
    ]);
  const SMALL = { w: 200, h: 200 };

  it('leaves a seam across that strip free, and holds it once there is room', () => {
    const s = store('y');
    const outer = mount(s, ROOT, registry('strip'));
    const inner = mount(s, GROUP, registry('strip'), SMALL);
    expect(inner.layout().unplaced).toEqual([B]);
    expect(reach(outer)).not.toBeNull();
    inner.setViewport({ w: 200, h: 400 });
    expect(inner.layout().unplaced).toEqual([]);
    expect(reach(outer)).toBeNull();
  });

  it.each<[string, 'x' | 'y', NodeHints, boolean]>([
    ['runs along it, and could bring the pane in', 'x', {}, true],
    ['has never been measured', 'y', {}, false],
    ['is turned', 'y', { turn: 90 }, true],
  ])('holds the seam where the strip %s', (_name, axis, hints, measured) => {
    const s = store(axis, hints);
    const outer = mount(s, ROOT, registry('strip'));
    if (measured) mount(s, GROUP, registry('strip'), SMALL);
    expect(reach(outer)).toBeNull();
  });
});

describe('a resize lock while locks are suspended', () => {
  it('lets a seam write the size, and refuses it before and after', () => {
    const store = tree([root, { id: A, in: ROOT, locked: true }, side]);
    const host = mount(store, ROOT, registry('strip'));
    const width = () => host.layout().placements.get(A)?.w;
    const seam = store.withLocksSuspended(() => host.layout().affordances[0]!.id);
    const drag = (dx: number) =>
      host.dispatchAffordance({ affordanceId: seam, kind: 'drag', payload: { dx } });
    drag(40);
    expect(width()).toBe(300);
    store.withLocksSuspended(() => drag(40));
    expect(width()).toBe(340);
    drag(40);
    expect(width()).toBe(340);
  });
});

describe('consistent projections for nested strip locks and collapse', () => {
  it.each([false, true])('uses the requested assigned page under throttling=%s', (throttled) => {
    const paged = pageStrategy(stripStrategy);
    const group: Row = { id: GROUP, in: ROOT, as: 'strip' };
    const store = tree(
      [
        { ...root, as: 'paged', config: { mode: 'assigned' } },
        group,
        side,
        { id: A, in: GROUP, locked: true },
        { id: B, in: ROOT },
      ],
      throttled ? { throttle: { notifyMs: 120 } } : undefined,
    );
    store.patchPlacement(GROUP, { page: 1 });
    store.patchPlacement(SIDE, { page: 1 });
    store.flushNow();
    const strategies = new Map(registry('strip'));
    strategies.set('paged', paged as AnyStrategy);
    const host = mount(store, ROOT, strategies);
    expect(host.layout().placements.has(B)).toBe(true);
    const second = runStrategyForContainer(store, ROOT, BOX, paged, { page: 1, inner: undefined });
    expect(second.placements.has(GROUP)).toBe(true);
    const bounds = second.affordances.find(({ affects }) => affects?.includes(GROUP))?.bounds;
    expect(bounds).toBeDefined();
    expect(bounds?.valueMin).toBe(bounds?.valueMax);
    host.destroy();
  });

  it.each([false, true])(
    'holds an outer seam for a locked fill float (throttled=%s)',
    (throttled) => {
      const store = tree(
        [
          root,
          { id: GROUP, in: ROOT, as: 'float', config: { snap: 'fill' } },
          side,
          { id: A, in: GROUP },
          { id: INNER, in: GROUP },
          { id: B, in: GROUP, locked: true, hints: { preferredSize: { w: 60, h: 60 } } },
        ],
        throttled ? { clock: new FakeClock(), throttle: { notifyMs: 120 } } : undefined,
      );
      store.patchPlacement(B, { floating: true });
      store.flushNow();
      const strategies = new Map(registry('strip'));
      strategies.set('float', floatingStrategy(stripStrategy) as AnyStrategy);
      const outer = mount(store, ROOT, strategies);
      const inner = mount(store, GROUP, strategies);
      const set = (placement: Record<string, unknown>) =>
        store.setContainerState(GROUP, { at: { [B]: { x: 0, y: 0, anchor: null, ...placement } } });

      expect(reach(outer)).not.toBeNull();
      set({ anchorTo: A, anchor: 'top-left' });
      expect(reach(outer)).not.toBeNull();
      set({ fill: 'absent' });
      expect(reach(outer)).not.toBeNull();
      set({ fill: A });
      store.updateContainerConfig(GROUP, { zoom: INNER });
      expect(reach(outer)).not.toBeNull();
      store.updateContainerConfig(GROUP, { zoom: undefined });
      const seam = outer.layout().affordances.find(({ affects }) => affects?.includes(GROUP))!;
      expect(reach(outer)).toBeNull();
      expect(
        outer.dispatchAffordance({
          affordanceId: seam.id,
          kind: 'drag',
          payload: { dx: 20, dy: 0 },
        }),
      ).toBe(false);
      set({});
      expect(reach(outer)).not.toBeNull();
      inner.destroy();
      outer.destroy();
    },
  );

  it('inherits the same resize lock for a projected arrival and a moved strip', () => {
    const strategies = new Map(registry('strip'));
    strategies.set('float', floatingStrategy(stripStrategy) as AnyStrategy);
    const store = tree([
      root,
      { id: GROUP, in: ROOT, as: 'strip' },
      { id: A, in: GROUP, locked: true },
      { id: INNER, as: 'float' },
    ]);
    const host = mount(store, INNER, strategies);
    const projected = () =>
      childToLayoutItem(
        store.truth,
        store.truth.getNode(GROUP)!,
        undefined,
        undefined,
        undefined,
        INNER,
      );
    expect(projected().lock?.resize).toBe(true);
    store.moveNode(GROUP, INNER);
    expect(projected().lock?.resize).toBe(true);
    host.destroy();
  });

  it.each([{ turn: 90 }, { aspect: 2 }])(
    'uses truth axis coupling for the drawn seam and dispatch before a flush (%o)',
    (hints) => {
      const store = tree(
        [
          { ...root, config: { ...root.config, crossAlign: 'center' } },
          { id: GROUP, in: ROOT, as: 'strip', config: { axis: 'y', overflowMode: 'unplaced' } },
          side,
          { id: A, in: GROUP, hints: { preferredSize: { w: 150, h: 150 } } },
          { id: B, in: GROUP, hints: { preferredSize: { w: 150, h: 150 } }, locked: true },
        ],
        { clock: new FakeClock(), throttle: { notifyMs: 120 } },
      );
      store.flushNow();
      const outer = mount(store, ROOT, registry('strip'));
      const inner = mount(store, GROUP, registry('strip'), { w: 200, h: 200 });
      const seam = outer.layout().affordances.find(({ affects }) => affects?.includes(GROUP))!;
      expect(reach(outer)).not.toBeNull();
      store.setHints(GROUP, hints);
      expect(store.published.getNode(GROUP)?.hints).toBeUndefined();
      expect(reach(outer)).toBeNull();
      expect(
        outer.dispatchAffordance({
          affordanceId: seam.id,
          kind: 'drag',
          payload: { dx: 25, dy: 0 },
        }),
      ).toBe(false);
      inner.destroy();
      outer.destroy();
    },
  );

  it.each([60, 150])('uses the icon extent for wrapped overflow at height %s', (height) => {
    const strategies = new Map(registry('strip'));
    strategies.set('desktop', desktopStrategy(stripStrategy) as AnyStrategy);
    const store = tree([
      root,
      {
        id: GROUP,
        in: ROOT,
        as: 'desktop',
        config: {
          minimize: 'icon',
          iconHeight: 48,
          inner: { axis: 'y', overflowMode: 'unplaced' },
        },
      },
      side,
      { id: A, in: GROUP },
      { id: B, in: GROUP },
    ]);
    store.patchPlacement(A, { icon: true, size: { h: 50 } });
    store.patchPlacement(B, { minimized: true, size: { w: 120, h: 500 } });
    store.setLock(B, { resize: true });
    const outer = mount(store, ROOT, strategies);
    const inner = mount(store, GROUP, strategies, { w: 200, h: height });
    expect(inner.layout().placements.get(B)?.h).toBe(height === 150 ? 48 : 28);
    expect(reach(outer) === null).toBe(height === 150);
    inner.destroy();
    outer.destroy();
  });

  it('uses the headless registry for collapse even when a host excludes the child', () => {
    const store = tree(
      [root, { id: GROUP, in: ROOT, as: 'strip' }, side, { id: A, in: GROUP, hints: min(100) }],
      { collapsePolicy: collapse() },
    );
    const outer = mount(store, ROOT, registry('strip'));
    const inner = mount(store, GROUP, registry('strip'), BOX, () => false);
    expect(outer.layout().placements.get(GROUP)?.w ?? 0).toBe(0);
    const headless = layoutTree(store, ROOT, BOX, { strip: stripStrategy });
    expect(headless.rects.get(GROUP)?.w).toBeGreaterThan(0);
    expect(headless.rects.has(A)).toBe(true);
    inner.destroy();
    outer.destroy();
  });
});
