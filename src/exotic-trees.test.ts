import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { dropSplit } from './dnd/structuralDrop.js';
import { CycleError, WindeaseError } from './errors.js';
import { floatingStrategy } from './layout/floating.js';
import { stripStrategy } from './layout/strip/index.js';
import { limitHints } from './layout-node-adapter.js';
import type { LayoutStrategy, Rect, Size, StrategyRegistryEntry } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { dropped, EPS, malformedRects } from './nuts/invariants.js';
import {
  type Preset,
  type PresetNode,
  presetScenario,
  presetToStore,
  presetTree,
  type RootPresetNode,
  withReorder,
} from './nuts/preset.js';
import {
  type ContainerPass,
  DOCKVIEW_LAYOUT,
  DOCKVIEW_PRESET,
  EMACS_PRESET,
  emacsFrame,
  fromDockview,
  fromGoldenLayout,
  fromI3Layout,
  GOLDEN_PRESET,
  GOLDEN_V1_PRESET,
  type GoldenItem,
  I3_PRESET,
  type I3Node,
  LAPTOP,
  layoutTree,
  PRESETS,
  TRADING_DESK_PRESET,
  TREE_STRATEGIES,
} from './nuts/tree-scenarios/index.js';
import { deserialize, serialize } from './snapshot/index.js';
import { setActiveChild } from './store/container.js';
import { coreOf } from './store/core.js';
import { Store } from './store/index.js';
import { mutate } from './store/transaction.js';
import { FakeClock } from './test-utils/fake-clock.js';
import * as tracing from './trace.js';

const id = (s: string) => asNodeId(s);

const TEST_PRESET = {
  id: 'import',
  source: 'Test',
  stress: 'Import regression',
  description: 'Test an imported tree.',
  viewport: { w: 600, h: 500 },
};
type Strategies = Record<string, StrategyRegistryEntry>;

/** Everything wrong with one laid-out tree, keyed so a failure names the container. */
function treeProblems(store: Store, passes: ContainerPass[]) {
  const problems: string[] = [];
  for (const { id: cid, box, result } of passes) {
    for (const bad of malformedRects(result.placements)) problems.push(`${cid}: malformed ${bad}`);
    const visible = store
      .getChildren(id(cid))
      .filter((n) => n.lifecycle.state !== 'hidden')
      .map((n) => ({ id: n.id as string }));
    for (const lost of dropped(visible, result)) problems.push(`${cid}: dropped ${lost}`);
    // A child outside its container is fine only when the strategy says so.
    const escaped = [...result.placements].filter(
      ([, r]) =>
        r.w > 0 &&
        r.h > 0 &&
        (r.x < -EPS || r.y < -EPS || r.x + r.w > box.w + EPS || r.y + r.h > box.h + EPS),
    );
    if (escaped.length > 0 && !result.overflow) {
      problems.push(`${cid}: ${escaped.map(([e]) => e).join(',')} escape with no overflow`);
    }
  }
  return problems;
}

function laidOut(preset: Preset, store = presetToStore(preset), viewport = preset.viewport) {
  const tree = layoutTree(store, preset.mechanics.id, viewport);
  return { store, ...tree, problems: treeProblems(store, tree.passes) };
}

/** Container depth of the deepest leaf. */
function depth(node: PresetNode): number {
  if (!node.children || node.children.length === 0) return 0;
  return 1 + Math.max(...node.children.map(depth));
}

function find(node: PresetNode, want: string): PresetNode | undefined {
  if (node.id === want) return node;
  for (const c of node.children ?? []) {
    const hit = find(c, want);
    if (hit) return hit;
  }
  return undefined;
}

/** The snapshot as it would come back from disk. */
function roundTrip(store: Store): Store {
  return deserialize(JSON.parse(JSON.stringify(serialize(store))));
}

const rectOf = (rects: Map<string, Rect>, nid: string) => {
  const r = rects.get(nid);
  if (!r) throw new Error(`${nid} was not placed`);
  return r;
};

/**
 * Drags the seam after `childId` in strip `rowId` by `d` through a
 * `ContainerHost`, as the React gutter does. `moved` is how far the seam went;
 * `total` is how much the row's extent changed, which should be nothing.
 */
function dragSeam(
  store: Store,
  rootId: string,
  rowId: string,
  childId: string,
  d: number,
  viewport: Size,
) {
  const before = layoutTree(store, rootId, viewport);
  const box = before.passes.find((p) => p.id === rowId)?.box ?? { w: 0, h: 0 };
  const config = store.getNode(id(rowId))?.container?.config as { axis?: 'x' | 'y' } | undefined;
  const axis = config?.axis ?? 'x';
  const end = (rects: Map<string, Rect>, n: string) =>
    axis === 'x'
      ? rectOf(rects, n).x + rectOf(rects, n).w
      : rectOf(rects, n).y + rectOf(rects, n).h;
  const extent = (rects: Map<string, Rect>) =>
    (store.getContainerView(id(rowId))?.childOrder ?? []).reduce((s, c) => {
      const r = rects.get(String(c));
      return s + (r ? (axis === 'x' ? r.w : r.h) : 0);
    }, 0);
  const host = new ContainerHost(store, id(rowId), new Map(Object.entries(TREE_STRATEGIES)));
  host.setViewport({ w: box.w, h: box.h });
  host.dispatchAffordance({
    affordanceId: `resize-${axis}-${childId}`,
    kind: 'drag',
    payload: axis === 'x' ? { dx: d, dy: 0 } : { dx: 0, dy: d },
  });
  const after = layoutTree(store, rootId, viewport);
  return {
    moved: end(after.rects, childId) - end(before.rects, childId),
    total: extent(after.rects) - extent(before.rects),
  };
}

describe('i3 / sway trees', () => {
  it('starts the development workspace focused on nvim', () => {
    expect(presetToStore(I3_PRESET).focusedId).toBe('nvim');
  });

  it.each(['tabbed', 'stacked'] as const)(
    'returns to the most recently selected %s window',
    (layout) => {
      const preset = fromI3Layout(
        { layout, nodes: [{ name: 'first' }, { name: 'second' }, { name: 'third' }] },
        TEST_PRESET,
      );
      const store = presetToStore(preset);
      const core = coreOf(store);
      for (const tab of ['first', 'second', 'third']) {
        mutate(core, () => setActiveChild(core, id(preset.mechanics.id), id(tab)));
      }
      store.unregisterNode(id('third'));
      expect(laidOut(preset, store).rects.has('second')).toBe(true);
    },
  );

  it.each([
    [[{ title: '^Build log$' }], 'Build log'],
    [[{ title: '^Title$' }, { class: '^Later$' }], 'Later'],
    [[{ class: String.raw`^Tool\$Preview$` }], 'Tool$Preview'],
    [[{ class: '^$', instance: String.raw`^Tool\.Preview$` }], 'Tool.Preview'],
    [[{ class: String.raw`\^Tool\$` }], '^Tool$'],
    [[], '0.0'],
  ] as const)('labels a saved window using %j', (swallows, title) => {
    const preset = fromI3Layout({ swallows: [...swallows] }, TEST_PRESET);
    const pane = preset.mechanics.children?.[0];
    expect(preset.data?.nodes?.[pane!.id]?.meta?.title).toBe(title);
  });

  const DEVTOOLS_TAB = 'splitv-0-1-0-0-1';
  const withDevtools = () => {
    const store = presetToStore(I3_PRESET);
    store.updateContainerConfig(id('tabbed-0-1-0-0'), { activeId: DEVTOOLS_TAB });
    return store;
  };

  it('translates append_layout into six nested containers with percent as share', () => {
    expect(depth(presetTree(I3_PRESET))).toBeGreaterThanOrEqual(6);
    expect(find(presetTree(I3_PRESET), 'splitv-0-0')?.placement).toEqual({ share: { w: 0.25 } });
    expect(find(presetTree(I3_PRESET), 'nvim')?.placement).toEqual({ share: { w: 0.4 } });
    expect(find(presetTree(I3_PRESET), 'stacked-0-0-1')?.config).toEqual({
      tabs: 'stacked',
      tabSize: 20,
      show: 'dropped',
      fallback: 'recent',
      reorder: 'handle',
    });
  });

  it('keeps every split in proportion on a smaller output', () => {
    const { rects, problems } = laidOut(I3_PRESET, withDevtools(), { w: 1280, h: 720 });
    expect(problems).toEqual([]);
    expect(rectOf(rects, 'splitv-0-0').w).toBeCloseTo(320, 6);
    expect(rectOf(rects, 'nvim').w).toBeCloseTo(0.4 * 0.5 * 1280, 6);
    expect(rectOf(rects, 'htop').h).toBeCloseTo(0.4 * 720, 6);
  });

  it('lays the whole workspace out clean, down to the deepest split', () => {
    const { rects, problems } = laidOut(I3_PRESET, withDevtools());
    expect(problems).toEqual([]);
    const consoleRect = rectOf(rects, 'console');
    const network = rectOf(rects, 'network');
    expect(consoleRect.x + consoleRect.w).toBeCloseTo(network.x, 6);
    expect(consoleRect.w / (consoleRect.w + network.w)).toBeCloseTo(0.3, 1);
  });

  it('gives a pane that lands unshared among shares that fill the split the mean share', () => {
    // A tab carries no share, and htop and the stack already share all of the
    // column; like i3, the moved window gets an equal share.
    const store = presetToStore(I3_PRESET);
    store.moveNode(id('slack'), id('splitv-0-0'), 1);
    const { rects, problems } = laidOut(I3_PRESET, store);
    expect(problems).toEqual([]);
    expect(rectOf(rects, 'slack').w).toBeCloseTo(rectOf(rects, 'splitv-0-0').w, 6);
    expect(rectOf(rects, 'slack').h).toBeGreaterThan(0);
  });

  it('does not read a width share carried from a horizontal split as a height', () => {
    // nvim holds { w: 0.4 }, so the column sees no height share and gives it
    // the mean of the shares already there: 0.5 against htop's and the stack's 1.0.
    const store = presetToStore(I3_PRESET);
    store.moveNode(id('nvim'), id('splitv-0-0'), 1);
    const { rects, problems } = laidOut(I3_PRESET, store);
    expect(problems).toEqual([]);
    expect(rectOf(rects, 'nvim').h / rectOf(rects, 'splitv-0-0').h).toBeCloseTo(0.5 / 1.5, 2);
  });

  it('lets a stale share claim its old fraction of a much narrower split', () => {
    // i3 resets percent on a move; windease carries placement.share, so the
    // column's 0.25 of the workspace normalizes against console's 0.3 and
    // network's 0.7.
    const store = withDevtools();
    store.moveNode(id('splitv-0-0'), id('splith-0-1-0-0-1-1'), 1);
    const { rects, problems } = laidOut(I3_PRESET, store);
    expect(problems).toEqual([]);
    const row = rectOf(rects, 'splith-0-1-0-0-1-1');
    const moved = rectOf(rects, 'splitv-0-0');
    const parts = ['console', 'splitv-0-0', 'network'].map((n) => rectOf(rects, n).w);
    expect(parts.reduce((a, b) => a + b, 0)).toBeCloseTo(row.w, 6);
    expect(moved.w / row.w).toBeCloseTo(0.25 / (0.3 + 0.25 + 0.7), 6);
    // Its own children still fit inside the squeezed column.
    for (const leaf of ['htop', 'stacked-0-0-1']) {
      const r = rectOf(rects, leaf);
      expect(r.x).toBeGreaterThanOrEqual(moved.x - EPS);
      expect(r.x + r.w).toBeLessThanOrEqual(moved.x + moved.w + EPS);
    }
  });

  it('gives a stacked container one title bar per window, so a window moved in grows the band', () => {
    const bodyTop = (store: Store) => {
      const { rects, passes } = laidOut(I3_PRESET, store);
      const pass = passes.find((p) => p.id === 'stacked-0-0-1')!;
      const [shown] = [...pass.result.placements.keys()];
      return rectOf(rects, String(shown)).y - rectOf(rects, 'stacked-0-0-1').y;
    };
    const store = presetToStore(I3_PRESET);
    const n = store.getNode(id('stacked-0-0-1'))!.container!.childOrder.length;
    expect(bodyTop(store)).toBeCloseTo(20 * n, 6);
    store.moveNode(id('htop'), id('stacked-0-0-1'), 0);
    expect(bodyTop(store)).toBeCloseTo(20 * (n + 1), 6);
  });

  it('fills a tabbed body whatever size a pane arrives carrying', () => {
    const store = presetToStore(I3_PRESET);
    store.moveNode(id('htop'), id('tabbed-0-2'), 0);
    const { rects, problems } = laidOut(I3_PRESET, store);
    expect(problems).toEqual([]);
    const tabs = rectOf(rects, 'tabbed-0-2');
    expect(rectOf(rects, 'htop')).toEqual({
      x: tabs.x,
      y: tabs.y + 20,
      z: 0,
      w: tabs.w,
      h: tabs.h - 20,
    });
  });

  it('shows a pane moved into a tabbed container and reports the tabs behind it as unplaced', () => {
    const store = presetToStore(I3_PRESET);
    store.moveNode(id('shell'), id('tabbed-0-2'), 2);
    expect(store.getContainerView(id('tabbed-0-2'))?.config).toMatchObject({ activeId: 'shell' });
    const { passes, problems } = laidOut(I3_PRESET, store);
    expect(problems).toEqual([]);
    const tabbed = passes.find((p) => p.id === 'tabbed-0-2');
    expect(tabbed?.result.placements.has(id('shell'))).toBe(true);
    expect(tabbed?.result.unplaced).toEqual(['slack', 'spotify']);
  });

  it('clamps a span carried out of a wide grid into a narrow one', () => {
    const store = presetToStore(I3_PRESET);
    store.registerNode(
      createNode({
        id: id('scratchpad'),
        kind: 'group',
        parentId: id('splith-0'),
        placement: { size: { w: 320 } },
        container: { strategyId: 'grid', config: { cols: 2, gap: 4 } },
      }),
    );
    store.showNode(id('scratchpad'));
    store.patchPlacement(id('shell'), { span: { cols: 5, rows: 3 } });
    store.moveNode(id('shell'), id('scratchpad'));
    const { rects, problems } = laidOut(I3_PRESET, store);
    expect(problems).toEqual([]);
    expect(rectOf(rects, 'shell').w).toBeCloseTo(rectOf(rects, 'scratchpad').w, 6);
  });

  it('realigns a carried pin to the index the pane lands on', () => {
    const store = presetToStore(I3_PRESET);
    store.setPinned(id('shell'), 1);
    store.moveNode(id('shell'), id('tabbed-0-2'), 0);
    expect(store.getPinnedIndex(id('shell'))).toBe(0);
    expect(laidOut(I3_PRESET, store).problems).toEqual([]);
  });

  it('drops a carried pin in a tab container that opts out of pinning', () => {
    const store = presetToStore(I3_PRESET);
    store.setAllowsPinning(id('tabbed-0-2'), false);
    store.setPinned(id('shell'), 1);
    store.moveNode(id('shell'), id('tabbed-0-2'), 0);
    expect(store.getPinnedIndex(id('shell'))).toBeNull();
  });

  it('refuses to move a split into its own descendant and leaves the tree alone', () => {
    const store = withDevtools();
    const before = serialize(store);
    expect(() => store.moveNode(id('splitv-0-1'), id('splith-0-1-0-0-1-1'))).toThrow(CycleError);
    expect(serialize(store)).toEqual(before);
  });
});

describe('tree layout inputs', () => {
  it('normalizes non-record strategy config for headless state and layout', () => {
    const mechanics: RootPresetNode = { id: 'root', strategy: 'custom' };
    const initialState = vi.fn(() => 'state');
    const layout = vi.fn(() => ({ placements: new Map(), affordances: [] }));
    const store = presetToStore({ ...TEST_PRESET, mechanics });
    store.updateContainerConfig(id('root'), [100, 150]);
    layoutTree(store, 'root', TEST_PRESET.viewport, {
      custom: { name: 'custom', initialState, layout },
    });
    expect(initialState).toHaveBeenCalledWith([], {});
    expect(layout).toHaveBeenCalledWith(expect.objectContaining({ options: {}, state: 'state' }));
  });

  it.each([false, true])('uses the given child limits with a nested row (%s)', (nested) => {
    const floor: PresetNode = { id: 'floor', strategy: 'custom', children: [{ id: 'inside' }] };
    const mechanics: RootPresetNode = {
      id: 'root',
      strategy: 'strip',
      children: [
        {
          ...(nested
            ? { id: 'nested', strategy: 'strip', config: { fill: true }, children: [floor] }
            : floor),
          placement: { share: 1 },
        },
        { id: 'other', placement: { share: 1 } },
      ],
    };
    const store = presetToStore({ ...TEST_PRESET, mechanics });
    const custom = { ...TREE_STRATEGIES.strip!, limits: () => ({ min: { w: 450 } }) };
    const host = new ContainerHost(
      store,
      id('floor'),
      new Map([['custom', TREE_STRATEGIES.strip!]]),
    );
    try {
      const { rects } = layoutTree(store, 'root', TEST_PRESET.viewport, {
        ...TREE_STRATEGIES,
        custom,
      });
      expect(rectOf(rects, 'floor').w).toBeCloseTo(450);
    } finally {
      host.destroy();
    }
  });

  it('projects descendant resize locks from custom row strategies', () => {
    const mechanics: RootPresetNode = {
      id: 'root',
      strategy: 'custom',
      children: [
        { id: 'nested', strategy: 'custom', children: [{ id: 'locked', lock: { resize: true } }] },
        { id: 'other' },
      ],
    };
    const layout = vi.fn(stripStrategy.layout);
    const store = presetToStore({ ...TEST_PRESET, mechanics });
    layoutTree(store, 'root', TEST_PRESET.viewport, {
      custom: { ...stripStrategy, layout } as never,
    });
    expect(layout.mock.calls[0]?.[0].items[0]?.lock?.resize).toBe(true);
  });

  it('skips native flow containers and keeps their parent-supplied rects', () => {
    const mechanics: RootPresetNode = {
      id: 'root',
      strategy: 'strip',
      children: [
        {
          id: 'flow',
          strategy: 'must-not-run',
          hints: { render: 'flow' },
          children: [{ id: 'leaf' }],
        },
      ],
    };
    const store = presetToStore({ ...TEST_PRESET, mechanics });
    const tree = layoutTree(store, 'root', TEST_PRESET.viewport);
    expect(tree.passes.map(({ id }) => id)).toEqual(['root']);
    expect(tree.rects.has('flow')).toBe(true);
    expect(tree.rects.has('leaf')).toBe(false);
  });

  it('initializes the inner floating layout with the same fully projected tiled items as layout', () => {
    const mechanics: RootPresetNode = {
      id: 'root',
      strategy: 'wrapper',
      children: [
        {
          id: 'float',
          placement: { floating: true, x: 20, y: 20 },
          hints: { preferredSize: { w: 70, h: 30 } },
        },
        {
          id: 'tile',
          placement: { share: { w: 0.25 } },
          hints: { preferredSize: { w: 60, h: 40 } },
        },
      ],
    };
    const inner: LayoutStrategy<string[]> = {
      name: 'tiled',
      initialState: (items) => items.map(({ id }) => id),
      layout: ({ items, state }) => {
        expect(state).toEqual(['tile']);
        expect(items).toMatchObject([
          {
            id: 'tile',
            hints: { preferredSize: { w: 60, h: 40 } },
            placement: { share: { w: 0.25 } },
          },
        ]);
        return { placements: new Map(), affordances: [] };
      },
    };
    const store = presetToStore({ ...TEST_PRESET, mechanics });
    expect(
      layoutTree(store, 'root', TEST_PRESET.viewport, { wrapper: floatingStrategy(inner) as never })
        .passes,
    ).toHaveLength(1);
  });

  it('keeps a published strategy, state, and options together until a throttled change publishes', () => {
    const store = new Store({ clock: new FakeClock(), throttle: { notifyMs: 32 } });
    const root = id('root');
    store.registerNode(
      createNode({ id: root, container: { strategyId: 'strip', config: { axis: 'x' } } }),
    );
    store.showNode(root);
    store.setContainerState(root, 'old');
    store.flushNow();
    const calls: unknown[] = [];
    const strategies = Object.fromEntries(
      ['strip', 'grid'].map((name) => [
        name,
        {
          name,
          layout: ({ state, options }: { state: unknown; options: Record<string, unknown> }) => {
            calls.push({ name, state, options });
            return { placements: new Map(), affordances: [] };
          },
        },
      ]),
    );
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, { cols: 2 });
    store.setContainerState(root, 'new');
    expect(store.truth.getNode(root)?.container?.strategyId).toBe('grid');
    layoutTree(store, root, TEST_PRESET.viewport, strategies);
    store.flushNow();
    layoutTree(store, root, TEST_PRESET.viewport, strategies);
    expect(calls).toEqual([
      { name: 'strip', state: 'old', options: { axis: 'x' } },
      { name: 'grid', state: 'new', options: { axis: 'x', cols: 2 } },
    ]);
  });

  it('skips a hidden root together with all of its descendants', () => {
    const store = presetToStore(I3_PRESET);
    const root = I3_PRESET.mechanics.id;
    store.hideNode(id(root));
    expect(layoutTree(store, root, I3_PRESET.viewport)).toEqual({
      passes: [],
      rects: new Map(),
    });
  });

  it('rejects an unregistered strategy with a name from Object.prototype', () => {
    const root = { id: 'root', strategy: 'constructor' };
    const store = presetToStore({ ...TEST_PRESET, mechanics: root });
    expect(() => layoutTree(store, 'root', TEST_PRESET.viewport)).toThrow(
      'layoutTree: no strategy registered as constructor',
    );
  });

  it('initializes from visible children and executes a turned child at its drawing size', () => {
    const root = { id: 'root', strategy: 'parent' };
    const store = presetToStore({ ...TEST_PRESET, mechanics: root });
    store.registerNode(createNode({ id: id('mounted'), parentId: id(root.id) }));
    store.registerNode(
      createNode({
        id: id('drawn'),
        parentId: id(root.id),
        container: { strategyId: 'drawn', config: {} },
      }),
    );
    store.showNode(id('drawn'));
    const seeded: string[][] = [];
    const measured: Size[] = [];
    const strategies: Strategies = {
      parent: {
        name: 'parent',
        initialState: (items) => {
          seeded.push(items.map((child) => child.id));
        },
        layout: () => ({
          placements: new Map([
            ['drawn', { x: 0, y: 0, z: 0, w: 60, h: 120, turn: { deg: 90, w: 120, h: 60 } }],
          ]),
          affordances: [],
        }),
      },
      drawn: {
        name: 'drawn',
        layout: ({ container }: Parameters<LayoutStrategy['layout']>[0]) => {
          measured.push(container);
          return { placements: new Map(), affordances: [] };
        },
      },
    };
    layoutTree(store, root.id, TEST_PRESET.viewport, strategies);
    expect(seeded).toEqual([['drawn']]);
    expect(measured).toEqual([{ w: 120, h: 60 }]);
  });

  it('reports the panes of a turned container where its rotation draws them', () => {
    const row = (hints?: PresetNode['hints']): Preset => ({
      ...TEST_PRESET,
      mechanics: {
        id: 'root',
        strategy: 'strip',
        config: { axis: 'x', fill: true },
        children: [
          {
            id: 'turned',
            strategy: 'strip',
            config: { axis: 'x', fill: true },
            hints: { ...hints },
            children: [{ id: 'left' }, { id: 'right' }],
          },
        ],
      },
    });
    const { rects, passes } = laidOut(row({ turn: 90, aspect: 2 }));
    const [slot, left, right] = ['turned', 'left', 'right'].map((n) => rectOf(rects, n));
    const { box } = passes.find((pass) => pass.id === 'turned')!;
    expect(box.w).toBeCloseTo(slot!.h, 6);
    expect(box.x + box.w / 2).toBeCloseTo(slot!.x + slot!.w / 2, 6);
    // Turned clockwise, the row's left pane draws above its right one.
    for (const pane of [left!, right!]) {
      expect(pane.x).toBeCloseTo(slot!.x, 6);
      expect(pane.w).toBeCloseTo(slot!.w, 6);
      expect(pane.h).toBeCloseTo(slot!.h / 2, 6);
    }
    expect(left!.y).toBeCloseTo(slot!.y, 6);
    expect(right!.y).toBeCloseTo(slot!.y + slot!.h / 2, 6);
  });

  it('threads i3 defaults through share calculation and keeps similar titles unique', () => {
    const preset = fromI3Layout(
      {
        nodes: [
          { name: 'Terminal', percent: 0.25 },
          { name: 'Terminal', percent: 0.75 },
          { name: 'Terminal 2' },
        ],
      },
      TEST_PRESET,
    );
    expect(preset.mechanics.children?.map(({ id }) => id)).toEqual([
      'terminal',
      'terminal-2',
      'terminal-2-2',
    ]);
    expect(preset.mechanics.children?.slice(0, 2).map(({ placement }) => placement?.share)).toEqual(
      [{ w: 1 / 6 }, { w: 0.5 }],
    );
    expect(() => presetToStore(preset)).not.toThrow();
  });

  it('gives a window with no percent the mean of its siblings, as con_fix_percent does', () => {
    for (const percent of [0.25, 0.75]) {
      const preset = fromI3Layout({ nodes: [{ name: 'a', percent }, { name: 'b' }] }, TEST_PRESET);
      const { rects } = laidOut(preset);
      expect(rectOf(rects, 'a').w).toBeCloseTo(300, 6);
      expect(rectOf(rects, 'b').w).toBeCloseTo(300, 6);
    }
  });

  it('fills successive missing i3 percentages from the running total', () => {
    const preset = fromI3Layout(
      { nodes: [{ name: 'a', percent: 0.5 }, { name: 'b' }, { name: 'c' }] },
      TEST_PRESET,
    );
    expect(preset.mechanics.children?.map((node) => node.placement?.share)).toEqual([
      { w: 0.25 },
      { w: 0.25 },
      { w: 0.5 },
    ]);
  });

  it.each([
    { windows: [{ name: 'a', percent: 0.5 }, { name: 'b' }, { name: 'c' }], share: 0.5 },
    { windows: [{ name: 'a', percent: 0 }, { name: 'b' }, { name: 'c' }], share: 1 / 3 },
  ])(
    'carries the effective i3 fraction when a window moves into another split',
    ({ windows, share }) => {
      const preset = fromI3Layout(
        {
          layout: 'splitv',
          nodes: [
            { nodes: windows },
            {
              nodes: [
                { name: 'd', percent: 0.5 },
                { name: 'e', percent: 0.5 },
              ],
            },
          ],
        },
        TEST_PRESET,
      );
      const store = presetToStore(preset);
      expect(rectOf(laidOut(preset, store).rects, 'c').w).toBeCloseTo(preset.viewport.w * share);
      store.moveNode(id('c'), id('splith-0-1'));
      const { rects } = laidOut(preset, store);
      expect(rectOf(rects, 'c').w).toBeCloseTo((preset.viewport.w * share) / (1 + share));
      for (const name of ['d', 'e']) {
        expect(rectOf(rects, name).w).toBeCloseTo((preset.viewport.w * 0.5) / (1 + share));
      }
    },
  );

  it('prunes the i3 chat group when its last window closes', () => {
    const store = presetToStore(I3_PRESET);
    store.unregisterNode(id('slack'));
    expect(store.getNode(id('tabbed-0-2'))).toBeDefined();
    store.unregisterNode(id('spotify'));
    expect(store.getNode(id('tabbed-0-2'))).toBeUndefined();
  });

  it('prunes emptied i3 ancestors when their last window moves out', () => {
    const preset = fromI3Layout(
      {
        nodes: [
          { name: 'dest' },
          { layout: 'stacked', nodes: [{ layout: 'splitv', nodes: [{ name: 'moving' }] }] },
        ],
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    const root = id(preset.mechanics.id);
    store.moveNode(id('moving'), root);
    expect(store.getNode(id('splitv-0-1-0'))).toBeUndefined();
    expect(store.getChildren(root).map(({ id }) => id)).toEqual(['dest', 'moving']);
  });

  it('imports an empty i3 workspace as a usable split container', () => {
    const preset = fromI3Layout({ type: 'workspace', layout: 'splith', nodes: [] }, TEST_PRESET);
    expect(preset.mechanics).toMatchObject({
      kind: 'zone',
      strategy: 'strip',
      config: { axis: 'x' },
      children: [],
    });
    const store = presetToStore(preset);
    expect(layoutTree(store, preset.mechanics.id, preset.viewport).passes).toHaveLength(1);
  });

  it('rejects a floating i3 container instead of tiling its descendants', () => {
    expect(() =>
      fromI3Layout(
        {
          type: 'workspace',
          nodes: [
            { name: 'Editor' },
            { type: 'floating_con', name: 'Palette', nodes: [{ name: 'Colors' }] },
          ],
        },
        TEST_PRESET,
      ),
    ).toThrow('fromI3Layout: floating container Palette is unsupported');
  });

  it('rejects the floating windows get_tree lists beside the tiled ones', () => {
    const workspace: I3Node = {
      type: 'workspace',
      nodes: [{ name: 'Editor' }],
      floating_nodes: [{ type: 'floating_con', nodes: [{ name: 'Palette' }] }],
    };
    expect(() => fromI3Layout(workspace, TEST_PRESET)).toThrow(
      'fromI3Layout: floating container Palette is unsupported',
    );
  });

  it('lays out a window saved on its own', () => {
    const preset = fromI3Layout(
      { type: 'con', name: 'Terminal', swallows: [{ class: '^URxvt$' }] },
      TEST_PRESET,
    );
    expect(laidOut(preset).rects.get('terminal')).toMatchObject(TEST_PRESET.viewport);
  });

  it('keeps an empty container that names its layout, and reads a swallowing one as a window', () => {
    const { mechanics } = fromI3Layout(
      {
        type: 'workspace',
        nodes: [
          { type: 'con', layout: 'tabbed', nodes: [] },
          { type: 'con', layout: 'splith', swallows: [{ class: '^Emacs$' }], nodes: [] },
        ],
      },
      TEST_PRESET,
    );
    expect(mechanics.children?.map(({ id, strategy }) => [id, strategy])).toEqual([
      ['tabbed-0-0', 'stack'],
      ['emacs', undefined],
    ]);
  });
});

it('requires stateful tree strategies to provide a seed', () => {
  const store = new Store();
  const stateful = {
    name: 'custom',
    layout: ({ state }: Parameters<LayoutStrategy<{ columns: number[] }>['layout']>[0]) => ({
      placements: new Map(),
      affordances: [],
      contentSize: { w: state.columns.length, h: 0 },
    }),
  };
  // @ts-expect-error The layout reads state and lacks a guaranteed seed.
  const unseeded: NonNullable<Parameters<typeof layoutTree>[3]> = { custom: stateful };
  const seeded = { ...stateful, initialState: () => ({ columns: [] }) };
  const stateless = {
    name: 'stateless',
    layout: () => ({ placements: new Map(), affordances: [] }),
  };
  expect(layoutTree(store, 'missing', TEST_PRESET.viewport, { seeded, stateless }).passes).toEqual(
    [],
  );
  expect(unseeded.custom).toBe(stateful);
});

describe('Golden Layout configs', () => {
  it.each([
    ['top', { x: 0, y: 24, w: 600, h: 476 }, { w: 10, h: 34 }],
    ['bottom', { x: 0, y: 0, w: 600, h: 476 }, { w: 10, h: 34 }],
    ['left', { x: 24, y: 0, w: 576, h: 500 }, { w: 34, h: 10 }],
    ['right', { x: 0, y: 0, w: 576, h: 500 }, { w: 34, h: 10 }],
    [false, { x: 0, y: 0, w: 600, h: 500 }, { w: 10, h: 10 }],
  ] as const)('restores the %s header and its minimum', (show, body, minimum) => {
    const root = {
      type: 'stack',
      id: 'tools',
      header: { show },
      content: [{ type: 'component', id: 'log' }],
    } as const;
    const preset = fromGoldenLayout({ root, dimensions: { headerHeight: 24 } }, TEST_PRESET);
    expect(rectOf(laidOut(preset).rects, 'log')).toMatchObject(body);
    expect(find(preset.mechanics, 'tools')?.hints?.minSize).toEqual(minimum);
  });

  it('restores a nested maximised stack and preserves split shares and divider widths on restore', () => {
    const stack = {
      type: 'stack' as const,
      id: 'editor',
      maximised: true,
      content: [{ type: 'component' as const, id: 'file' }],
    };
    const preset = fromGoldenLayout(
      {
        dimensions: { borderWidth: 12 },
        root: {
          type: 'row',
          id: 'main',
          content: [
            { type: 'component', id: 'files' },
            { type: 'column', id: 'work', content: [stack, { type: 'component', id: 'terminal' }] },
          ],
        },
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    const zoomed = laidOut(preset, store).rects;
    expect(rectOf(zoomed, 'editor')).toMatchObject({ x: 0, y: 0, w: 600, h: 500 });
    expect(zoomed.has('files')).toBe(false);
    expect(zoomed.has('terminal')).toBe(false);
    store.updateContainerConfig(id('main'), { zoom: undefined });
    store.updateContainerConfig(id('work'), { zoom: undefined });
    const restored = laidOut(preset, store).rects;
    expect(rectOf(restored, 'work')).toMatchObject({ x: 306, w: 294 });
    expect(rectOf(restored, 'stack-terminal')).toMatchObject({ y: 256, h: 244 });
  });

  it('reserves the saved divider width on an ordinary split', () => {
    const config = {
      dimensions: { headerHeight: 24, borderWidth: 12 },
      root: {
        type: 'row' as const,
        content: [
          { type: 'component' as const, id: 'a' },
          { type: 'component' as const, id: 'b' },
        ],
      },
    };
    const rects = laidOut(fromGoldenLayout(config, TEST_PRESET)).rects;
    expect(rectOf(rects, 'stack-a')).toMatchObject({ x: 0, w: 294 });
    expect(rectOf(rects, 'stack-b')).toMatchObject({ x: 306, w: 294 });
  });

  it('inherits the layout header on a wrapped component', () => {
    const preset = fromGoldenLayout(
      {
        root: { type: 'component', id: 'log' },
        header: { show: 'right' },
      },
      TEST_PRESET,
    );
    expect(rectOf(laidOut(preset).rects, 'log')).toMatchObject({ x: 0, w: 580 });
  });

  it('rejects responsive rearrangement and conflicting maximisation', () => {
    expect(() =>
      fromGoldenLayout(
        {
          root: { type: 'component' },
          settings: { responsiveMode: 'always' },
        },
        TEST_PRESET,
      ),
    ).toThrow(/settings.responsiveMode.*always/);
    expect(() =>
      fromGoldenLayout(
        {
          root: {
            type: 'row',
            content: [
              { type: 'stack', id: 'first', maximised: true },
              { type: 'stack', id: 'second', maximised: true },
            ],
          },
        },
        TEST_PRESET,
      ),
    ).toThrow(/maximised stacks.*first.*second/);
  });

  it('rejects open popouts before importing the root', () => {
    const config = { root: { type: 'component' as const }, openPopouts: [{}, {}] };
    expect(() => fromGoldenLayout(config, TEST_PRESET)).toThrow(/openPopouts.*2/);
  });

  it.each([[100], [10, 20, 70], [10, 70, 20], [70, 20, 10], [57, 29, 14], [33.3, 33.3, 33.4]])(
    'budgets fifty points for flex at full commitment (%j)',
    (...args) => {
      const sizes = args as number[];
      for (const legacy of [false, true]) {
        const preset = fromGoldenLayout(
          {
            root: {
              type: 'row',
              content: [
                ...sizes.map((size) => ({
                  type: 'component' as const,
                  ...(legacy ? { width: size } : { size: `${size}%` }),
                })),
                { type: 'component', id: 'flex', size: '1fr' },
              ],
            },
          },
          TEST_PRESET,
        );
        expect(rectOf(laidOut(preset).rects, 'stack-flex').w).toBeCloseTo(200);
      }
    },
  );

  it('allows activeItemIndex only on stacks', () => {
    const stack: GoldenItem = { type: 'stack', activeItemIndex: 0 };
    // @ts-expect-error Only stacks select a tab.
    const component: GoldenItem = { type: 'component', activeItemIndex: 0 };
    // @ts-expect-error Only stacks select a tab.
    const row: GoldenItem = { type: 'row', activeItemIndex: 0 };
    // @ts-expect-error Only stacks select a tab.
    const column: GoldenItem = { type: 'column', activeItemIndex: 0 };
    expect([stack, component, row, column].map(({ type }) => type)).toEqual([
      'stack',
      'component',
      'row',
      'column',
    ]);
  });

  it('rejects a nested split in a stack received from saved JSON', () => {
    const invalid = JSON.parse(
      '{"root":{"type":"stack","id":"tools","content":[{"type":"row","content":[{"type":"component","title":"Log"}]}]}}',
    );
    expect(() => fromGoldenLayout(invalid, TEST_PRESET)).toThrow(
      'fromGoldenLayout: stack tools can only contain components',
    );
  });
  it.each([
    ['70%', '1fr', [420, 180]],
    ['1fr', '2fr', [200, 400]],
  ] as const)('sizes Golden Layout %s and %s together', (a, b, widths) => {
    const preset = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            { type: 'component', id: 'editor', size: a },
            { type: 'component', id: 'terminal', size: b },
          ],
        },
      },
      TEST_PRESET,
    );
    const { rects } = laidOut(preset);
    expect(rectOf(rects, 'stack-editor').w).toBeCloseTo(widths[0], 6);
    expect(rectOf(rects, 'stack-terminal').w).toBeCloseTo(widths[1], 6);
  });

  it.each([
    [{ size: '0%' }, { size: '100%' }, 10],
    [{ size: '0%' }, { size: '1fr' }, 10],
    [{ size: '0%' }, { size: '0%' }, 300],
    [{ width: 0 }, { width: 100 }, 10],
  ] as const)(
    'keeps a stated Golden Layout zero distinct from an omitted size (%j, %j)',
    (a, b, width) => {
      const preset = fromGoldenLayout(
        {
          root: {
            type: 'row',
            content: [
              { type: 'component', id: 'a', ...a },
              { type: 'component', id: 'b', ...b },
            ],
          },
        },
        TEST_PRESET,
      );
      expect(preset.mechanics.children?.[0]?.placement?.share).toEqual({ w: Number.EPSILON });
      expect(rectOf(laidOut(preset).rects, 'stack-a').w).toBeCloseTo(width);
    },
  );

  it('budgets fifty percentage points for Golden Layout flex when percentages oversubscribe', () => {
    const preset = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            { type: 'component', size: '60%' },
            { type: 'component', size: '60%' },
            { type: 'component', id: 'flex', size: '1fr' },
          ],
        },
      },
      TEST_PRESET,
    );
    expect(rectOf(laidOut(preset).rects, 'stack-flex').w).toBeCloseTo((600 * 0.5) / 1.7);
  });

  it('prefers both v2 minimum dimensions over legacy defaults, including zero', () => {
    const preset = fromGoldenLayout(
      {
        dimensions: {
          headerHeight: 24,
          minItemWidth: 80,
          minItemHeight: 60,
          ...{ defaultMinItemWidth: '200px', defaultMinItemHeight: '0px' },
        },
        root: { type: 'component', id: 'editor' },
      },
      TEST_PRESET,
    );
    const tree = presetTree(preset);
    expect(find(tree, 'editor')?.hints?.minSize).toEqual({ w: 200, h: 0 });
    expect(find(tree, 'stack-editor')?.hints?.minSize).toEqual({ w: 200, h: 24 });
  });

  it('sets the Golden Layout floor on the actual split slot, including the title band', () => {
    const preset = fromGoldenLayout(
      {
        dimensions: { minItemWidth: 80, minItemHeight: 60, headerHeight: 24 },
        root: {
          type: 'row',
          content: [
            { type: 'component', id: 'editor', minSize: '200px' },
            { type: 'column', id: 'column', content: [{ type: 'component', id: 'terminal' }] },
          ],
        },
      },
      TEST_PRESET,
    );
    const tree = presetTree(preset);
    expect(find(tree, 'stack-editor')?.hints?.minSize).toEqual({ w: 80, h: 84 });
    expect(find(tree, 'stack-editor')?.placement?.minMain).toBe(200);
    const store = presetToStore(preset);
    expect(limitHints(store.truth, store.truth.getNode(id('column'))!)?.minSize).toEqual({
      w: 80,
      h: 84,
    });
    expect(find(tree, 'stack-terminal')?.hints?.minSize).toEqual({ w: 80, h: 84 });
  });

  it('gives a nested row the room its own panels need', () => {
    const preset = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            {
              type: 'row',
              id: 'nested',
              size: '25%',
              content: [
                { type: 'component', id: 'wide', minSize: '200px' },
                { type: 'component', id: 'narrow', minSize: '40px' },
                { type: 'component', id: 'other', minSize: '40px' },
              ],
            },
            { type: 'component', id: 'side', size: '75%' },
          ],
        },
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    const { rects } = laidOut(preset, store);
    expect(rectOf(rects, 'nested').w).toBeCloseTo(280, 6);
    expect(rectOf(rects, 'stack-wide').w).toBeCloseTo(200, 6);
    expect(rectOf(rects, 'stack-side').w).toBeCloseTo(320, 6);
    store.unregisterNode(id('wide'));
    expect(rectOf(laidOut(preset, store).rects, 'nested').w).toBeCloseTo(150, 6);
  });

  it('imports a single component as a tab whose stack can be split', () => {
    const preset = fromGoldenLayout({ root: { type: 'component', title: 'Editor' } }, TEST_PRESET);
    expect(presetScenario(preset).items.map((item) => item.id)).toEqual(['stack-editor']);
    expect(preset.mechanics).toMatchObject({ kind: 'zone', config: { drop: { split: true } } });
    expect(laidOut(preset).rects.get('editor')?.w).toBe(600);
  });

  it('removes a one-stack column with its last tab, and gives its room away', () => {
    const preset = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            { type: 'stack', id: 'side', content: [{ type: 'component', id: 'files' }] },
            { type: 'column', id: 'column', content: [{ type: 'component', id: 'editor' }] },
          ],
        },
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    store.moveNode(id('editor'), id('side'));
    expect(store.getNode(id('column'))).toBeUndefined();
    expect(rectOf(laidOut(preset, store).rects, 'side').w).toBe(600);
  });

  it('wraps a bare component in a one-tab stack, as Golden Layout does on load', () => {
    const search = find(presetTree(GOLDEN_PRESET), 'stack-search');
    expect(search?.strategy).toBe('stack');
    expect(search?.children?.map((c) => c.id)).toEqual(['search']);
    expect(search?.placement).toEqual({ share: { h: 0.4 } });
  });

  it('removes a stack whose last tab is dragged out, and the column it leaves with one', () => {
    const store = presetToStore(GOLDEN_PRESET);
    const column = store.getNode(id('stack-search'))?.membership?.parentId;
    const files = store.getContainerView(column!)?.childOrder.find((c) => c !== 'stack-search');
    const row = store.getNode(column!)?.membership?.parentId;
    store.moveNode(id('search'), id('stack-chat'));
    expect(store.getNode(id('stack-search'))).toBeUndefined();
    expect(store.getNode(column!)).toBeUndefined();
    expect(store.getNode(files!)?.membership?.parentId).toBe(row);
  });

  it('shows a dropped tab, and the tab before a closed active one', () => {
    const store = presetToStore(GOLDEN_PRESET);
    store.moveNode(id('terminal'), id('stack-chat'), 1);
    expect(store.getContainerView(id('stack-chat'))?.config).toMatchObject({
      activeId: 'terminal',
    });
    store.unregisterNode(id('terminal'));
    expect(store.getContainerView(id('stack-chat'))?.config).toMatchObject({ activeId: 'chat' });
    store.setActiveChild(id('stack-main-ts'), id('main-ts-2'));
    store.unregisterNode(id('main-ts-2'));
    expect(store.getContainerView(id('stack-main-ts'))?.config).toMatchObject({
      activeId: 'store-ts',
    });
  });

  it.each([
    ['240px', undefined, 240],
    [undefined, '180px', 180],
  ] as const)('keeps the promoted Golden Layout slot floor (%s, %s)', (outer, inner, width) => {
    const preset = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            {
              type: 'column',
              id: 'column',
              size: '25%',
              ...(outer ? { minSize: outer } : {}),
              content: [
                { type: 'component', id: 'close' },
                { type: 'component', id: 'keep', ...(inner ? { minSize: inner } : {}) },
              ],
            },
            { type: 'component', id: 'side', size: '75%' },
          ],
        },
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    store.unregisterNode(id('close'));
    expect(store.getNode(id('column'))).toBeUndefined();
    expect(rectOf(laidOut(preset, store).rects, 'stack-keep').w).toBeCloseTo(width);
    expect(store.getNode(id('stack-keep'))?.hints?.minSize?.h).toBeLessThan(180);
  });

  it('collapses a column left with one child into its row, and takes no pins', () => {
    const preset = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            {
              type: 'column',
              id: 'col',
              content: [
                { type: 'component', id: 'top', title: 'Top' },
                { type: 'component', id: 'bottom', title: 'Bottom' },
              ],
            },
            { type: 'component', id: 'side', title: 'Side' },
          ],
        },
      },
      { id: 'g', source: 'test', stress: 'none', description: 'test', viewport: LAPTOP },
    );
    const store = presetToStore(preset);
    const root = presetTree(preset).id;
    expect(store.getNode(id('stack-side'))).toBeDefined();
    expect(() => store.setPinned(id('stack-side'), 0)).toThrow(/pin/i);
    store.unregisterNode(id('stack-top'));
    expect(store.getNode(id('col'))).toBeUndefined();
    expect(store.getParent(id('stack-bottom'))?.id).toBe(root);
  });

  it('carries its pinning rule and a full body floor into a split a drop makes', () => {
    const store = presetToStore(GOLDEN_PRESET);
    const target = id('stack-chat');
    dropSplit(store, {
      draggingId: id('files'),
      targetId: store.getParent(target)!.id,
      ontoId: target,
      axis: 'y',
      edge: 'end',
      id: id('split'),
      wrapperId: id('dropped'),
      splitConfig: undefined,
    });
    const floor = (node: NodeId) => limitHints(store.truth, store.truth.getNode(node)!)?.minSize;
    expect(floor(id('dropped'))).toEqual(floor(target));
    expect(floor(target)).toBeDefined();
    expect(() => store.setPinned(target, 0)).toThrow(/pin/i);
  });

  it('reads v1 width/height percentages the same as v2 size strings', () => {
    const v2 = fromGoldenLayout(
      {
        root: {
          type: 'row',
          content: [
            { type: 'component', componentType: 'tree', title: 'Tree', size: '30%' },
            {
              type: 'column',
              size: '70%',
              content: [
                { type: 'component', componentType: 'editor', title: 'Editor', size: '75%' },
                { type: 'component', componentType: 'console', title: 'Console', size: '25%' },
              ],
            },
          ],
        },
      },
      GOLDEN_V1_PRESET,
    );
    expect(withReorder(v2, 'handle').mechanics).toEqual(GOLDEN_V1_PRESET.mechanics);
    // The exported preset is dressed with product CSS and class names; the
    // translation itself is what both formats must agree on.
    const unstyled = (data: Preset['data']) => {
      const { css: _css, nodes, ...rest } = data ?? {};
      const bare = Object.fromEntries(
        Object.entries(nodes ?? {}).map(([k, { className: _c, ...v }]) => [k, v]),
      );
      return { ...rest, nodes: bare };
    };
    expect(unstyled(v2.data)).toEqual(unstyled(GOLDEN_V1_PRESET.data));
  });

  for (const preset of [GOLDEN_PRESET, GOLDEN_V1_PRESET]) {
    it(`${preset.id} lays out clean and survives a snapshot round trip`, () => {
      const before = laidOut(preset);
      expect(before.problems).toEqual([]);
      const restored = roundTrip(before.store);
      expect(serialize(restored)).toEqual(serialize(before.store));
      expect(layoutTree(restored, preset.mechanics.id, preset.viewport).rects).toEqual(
        before.rects,
      );
    });
  }

  it('drops a nested stack into the root row, where its 50% normalizes with the rest', () => {
    const store = presetToStore(GOLDEN_PRESET);
    store.moveNode(id('stack-problems'), id('row'), 3);
    const { rects, problems } = laidOut(GOLDEN_PRESET, store);
    expect(problems).toEqual([]);
    const widths = ['column', 'column-2', 'stack-chat', 'stack-problems'].map(
      (n) => rectOf(rects, n).w,
    );
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(1600, 6);
    expect(rectOf(rects, 'stack-problems').w).toBeCloseTo((0.5 / 1.5) * 1600, 6);
  });
});

describe('Dockview layouts', () => {
  it.each([
    [800, 0, 800, 0, 800],
    [1000, 1000, undefined, 1000, 0],
    [800, 0, 0, 400, 400],
  ])('restores a %ipx split with saved sizes %s and %s', (width, first, second, a, b) => {
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width,
          height: 600,
          root: {
            type: 'branch',
            data: [
              {
                type: 'leaf',
                ...(first === undefined ? {} : { size: first }),
                data: { id: 'a', views: ['a'] },
              },
              {
                type: 'leaf',
                ...(second === undefined ? {} : { size: second }),
                data: { id: 'b', views: ['b'] },
              },
            ],
          },
        },
        panels: {},
      },
      TEST_PRESET,
    );
    const { rects } = laidOut(preset);
    expect(rectOf(rects, 'group-a').w).toBeCloseTo(a);
    expect(rectOf(rects, 'group-b').w).toBeCloseTo(b);
  });

  it('keeps descendants of a zero-width branch at zero width', () => {
    const leaf = (name: string, size?: number) => ({
      type: 'leaf' as const,
      data: { id: name, views: [name] },
      ...(size === undefined ? {} : { size }),
    });
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width: 800,
          height: 600,
          root: {
            type: 'branch',
            data: [
              {
                type: 'branch',
                size: 0,
                data: [{ type: 'branch', size: 600, data: [leaf('a', 1), leaf('b')] }],
              },
              leaf('editor', 800),
            ],
          },
        },
        panels: {},
      },
      TEST_PRESET,
    );
    const { rects } = laidOut(preset);
    expect(rectOf(rects, 'group-a').w).toBeCloseTo(0);
    expect(rectOf(rects, 'group-b').w).toBeCloseTo(0);
    expect(rectOf(rects, 'group-editor').w).toBeCloseTo(800);
    expect(find(presetTree(preset), 'group-b')?.placement?.share).toEqual({ w: Number.EPSILON });
  });

  it('keeps hidden Dockview tabs out of the split and initial focus', () => {
    const hiddenGroup = {
      type: 'leaf' as const,
      visible: false,
      size: 300,
      data: { id: 'tools', views: ['tools'], activeView: 'tools' },
    };
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width: 800,
          height: 600,
          root: {
            type: 'branch',
            data: [
              { type: 'leaf', size: 400, data: { id: 'editor', views: ['editor'] } },
              hiddenGroup,
              { type: 'leaf', data: { id: 'logs', views: ['logs'] } },
            ],
          },
        },
        panels: {},
        activeGroup: 'tools',
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    const { rects } = laidOut(preset, store);
    expect(store.getNode(id('group-tools'))?.lifecycle.state).toBe('hidden');
    expect(store.getParent(id('tools'))?.id).toBe('group-tools');
    expect(preset.data?.initialFocus).toBeUndefined();
    expect(rects.has(id('group-tools'))).toBe(false);
    expect(rects.has(id('tools'))).toBe(false);
    expect(rectOf(rects, 'group-editor').w).toBeCloseTo(400);
    expect(rectOf(rects, 'group-logs').w).toBeCloseTo(400);
  });

  it('uses the parent extent to apportion omitted sizes, including in nested branches', () => {
    const leaf = (name: string, size?: number) => ({
      type: 'leaf' as const,
      data: { id: name, views: [name] },
      ...(size === undefined ? {} : { size }),
    });
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width: 1000,
          height: 600,
          root: {
            type: 'branch',
            data: [
              leaf('tools', 200),
              leaf('outline', 300),
              { type: 'branch', data: [leaf('editor', 100), leaf('terminal', 200), leaf('logs')] },
            ],
          },
        },
        panels: {},
      },
      TEST_PRESET,
    );
    const { rects } = laidOut(preset);
    expect(rectOf(rects, 'group-tools').w).toBeCloseTo(200);
    expect(rectOf(rects, 'group-outline').w).toBeCloseTo(300);
    expect(rectOf(rects, 'branch-0.2').w).toBeCloseTo(500);
    for (const [id, height] of [
      ['editor', 100],
      ['terminal', 200],
      ['logs', 300],
    ] as const) {
      expect(rectOf(rects, `group-${id}`).h).toBeCloseTo(height);
    }
  });

  const drop = {
    split: true,
    wrap: {
      strategyId: 'stack',
      config: { headerSize: 35, show: 'dropped', fallback: 'recent', reorder: 'handle' },
      autoPrune: true,
    },
  };

  it('alternates branch orientation and turns pixel sizes into shares of the parent axis', () => {
    expect(DOCKVIEW_PRESET.mechanics.config).toEqual({
      axis: 'x',
      fill: true,
      drop,
      reorder: 'handle',
    });
    expect(find(presetTree(DOCKVIEW_PRESET), 'branch-0.1')?.config).toEqual({
      axis: 'y',
      fill: true,
      drop,
      reorder: 'handle',
    });
    expect(find(presetTree(DOCKVIEW_PRESET), 'branch-0.1.1')?.placement).toEqual({
      share: { h: 0.3 },
    });
  });

  it('preserves metadata and the active view across independent panel and group namespaces', () => {
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width: 600,
          height: 400,
          root: {
            type: 'leaf',
            data: { id: '1', views: ['__proto__', 'group-1'], activeView: 'group-1' },
          },
        },
        panels: Object.fromEntries([
          [
            '__proto__',
            { id: '__proto__', contentComponent: 'tool', title: 'Prototype inspector' },
          ],
          ['group-1', { id: 'group-1', contentComponent: 'tool', title: 'Panel one' }],
        ]),
        activeGroup: '1',
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    expect(preset.mechanics.children?.map((group) => group.id)).toEqual(['group-1-2']);
    expect(store.getNode(id('__proto__'))?.meta?.title).toBe('Prototype inspector');
    expect(store.getContainerView(id('group-1-2'))?.config).toMatchObject({ activeId: 'group-1' });
    expect(store.truth.focusedId).toBe(id('group-1'));
  });

  it('retains saved Dockview component keys and leaves missing records without one', () => {
    const bundled = presetToStore(DOCKVIEW_PRESET);
    expect(bundled.getNode(id('main.tsx'))?.meta?.contentComponent).toBe('editor');
    expect(bundled.getNode(id('terminal'))?.meta?.contentComponent).toBe('terminal');
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width: 600,
          height: 400,
          root: { type: 'leaf', data: { id: 'group', views: ['missing'] } },
        },
        panels: {},
      },
      TEST_PRESET,
    );
    expect(presetToStore(preset).getNode(id('missing'))?.meta).toEqual({ title: 'missing' });
  });

  it('splits a tab of a saved single group onto its bottom edge', () => {
    const preset = fromDockview(
      {
        grid: {
          orientation: 'HORIZONTAL',
          width: 600,
          height: 400,
          root: { type: 'leaf', data: { id: '1', views: ['editor', 'terminal'] } },
        },
        panels: {},
      },
      TEST_PRESET,
    );
    const store = presetToStore(preset);
    const root = id(preset.mechanics.id);
    dropSplit(store, {
      draggingId: id('terminal'),
      targetId: root,
      ontoId: id('group-1'),
      axis: 'y',
      edge: 'end',
      id: id('split'),
      wrapperId: id('second'),
      splitConfig: undefined,
    });
    const { rects } = laidOut(preset, store);
    expect(rectOf(rects, 'group-1')).toMatchObject({ y: 0, w: 600 });
    expect(rectOf(rects, 'second').y).toBeGreaterThan(0);
    expect(store.getParent(id('terminal'))?.id).toBe('second');
  });

  it('refuses a save with floating or popout groups, naming which', () => {
    const { grid, panels } = DOCKVIEW_LAYOUT;
    expect(() => fromDockview({ grid, panels, floatingGroups: [{}] }, TEST_PRESET)).toThrow(
      'floatingGroups',
    );
    expect(() => fromDockview({ grid, panels, popoutGroups: [{}] }, TEST_PRESET)).toThrow(
      'popoutGroups',
    );
    expect(() =>
      fromDockview({ grid, panels, floatingGroups: [], popoutGroups: [] }, TEST_PRESET),
    ).not.toThrow();
  });

  it('releases the slot when the last panel leaves a Dockview group', () => {
    const store = presetToStore(DOCKVIEW_PRESET);
    store.moveNode(id('explorer'), id('group-2'));
    expect(store.getNode(id('group-1'))).toBeUndefined();
    expect(store.getContainerView(id('branch-0'))?.childOrder).not.toContain('group-1');
  });

  it('shows the tab used before a closed one', () => {
    const store = presetToStore(DOCKVIEW_PRESET);
    const group = store.getParent(id('outline'))!.id;
    store.moveNode(id('explorer'), group);
    store.setActiveChild(group, id('timeline'));
    store.setActiveChild(group, id('explorer'));
    store.unregisterNode(id('explorer'));
    expect(store.getContainerView(group)?.config).toMatchObject({ activeId: 'timeline' });
  });

  it('focuses the selected tab of the saved active group', () => {
    const store = presetToStore(DOCKVIEW_PRESET);
    expect(store.truth.focusedId).toBe(id('util.ts'));
  });

  it('lays out at the saved grid size and restores identically', () => {
    const before = laidOut(DOCKVIEW_PRESET);
    expect(before.problems).toEqual([]);
    expect(rectOf(before.rects, 'group-1').w).toBeCloseTo(280, 6);
    const restored = roundTrip(before.store);
    expect(layoutTree(restored, 'branch-0', DOCKVIEW_PRESET.viewport).rects).toEqual(before.rects);
  });

  it('scales every saved pixel size in proportion into a smaller window', () => {
    const { rects, problems } = laidOut(DOCKVIEW_PRESET, undefined, { w: 800, h: 500 });
    expect(problems).toEqual([]);
    expect(rectOf(rects, 'group-1').w).toBeCloseTo(140, 6);
    expect(rectOf(rects, 'branch-0.1.1').h).toBeCloseTo(150, 6);
    expect(rectOf(rects, 'group-4').w).toBeCloseTo(200, 6);
  });

  it('shows a tab dropped into another group', () => {
    const store = presetToStore(DOCKVIEW_PRESET);
    store.moveNode(id('terminal'), id('group-5'), 0);
    expect(store.getContainerView(id('group-5'))?.config).toMatchObject({ activeId: 'terminal' });
  });

  for (const [seam, row] of [
    ['group-1', 'branch-0'],
    ['group-2', 'branch-0.1'],
    ['group-3', 'branch-0.1.1'],
  ] as const) {
    it(`moves the ${seam} seam by exactly the drag, in the saved window and a smaller one`, () => {
      for (const viewport of [DOCKVIEW_PRESET.viewport, { w: 960, h: 540 }]) {
        const { moved, total } = dragSeam(
          presetToStore(DOCKVIEW_PRESET),
          'branch-0',
          row,
          seam,
          40,
          viewport,
        );
        expect(moved).toBeCloseTo(40, 6);
        expect(total).toBeCloseTo(0, 6);
      }
    });
  }
});

describe('Emacs side windows', () => {
  const order = (store: Store, parent: string) =>
    store.getContainerView(id(parent))?.childOrder.map(String);
  const pins = (store: Store, ids: string[]) => ids.map((n) => store.getPinnedIndex(id(n)));

  it('reuses a side slot when a later buffer is displayed there', () => {
    const preset = emacsFrame({
      id: 'emacs-side-reuse',
      viewport: TEST_PRESET.viewport,
      left: [
        { buffer: 'first', slot: 0, fraction: 0.4 },
        { buffer: 'later', slot: 0 },
        { buffer: 'neighbor', slot: 1 },
      ],
      right: [{ buffer: 'on-right', slot: 0 }],
      main: { id: 'editor' },
    });
    const store = presetToStore(preset);
    expect(order(store, 'side-left')).toEqual(['later', 'neighbor']);
    expect(order(store, 'side-right')).toEqual(['on-right']);
    expect(pins(store, ['later', 'neighbor'])).toEqual([0, 1]);
    expect(store.getNode(id('first'))).toBeUndefined();
    expect(rectOf(laidOut(preset, store).rects, 'side-left').w).toBeCloseTo(240);
  });

  it('reserves distinct ids for repeated buffers and generated containers', () => {
    const preset = emacsFrame({
      id: 'emacs-collisions',
      viewport: TEST_PRESET.viewport,
      main: { id: 'frame-middle' },
      left: [
        { buffer: '*Help*', slot: 0 },
        { buffer: 'Help', slot: 1 },
      ],
      right: [{ buffer: '*Help*', slot: 0 }],
    });
    const store = presetToStore(preset);
    expect(store.getNode(id('frame-middle'))?.container).toBeUndefined();
    expect(
      ['help', 'help-2', 'help-3'].map((name) => store.getNode(id(name))?.meta?.title),
    ).toEqual(['*Help*', 'Help', '*Help*']);
  });

  it('traces conflicting fractions on a shared Emacs side', () => {
    const seen = vi.spyOn(tracing, 'trace');
    try {
      const preset = emacsFrame({
        id: 'emacs-conflict',
        viewport: TEST_PRESET.viewport,
        main: { id: 'editor' },
        left: [
          { buffer: 'later', slot: 0, fraction: 0.35 },
          { buffer: 'earliest', slot: -1, fraction: 0.2 },
        ],
      });
      expect(rectOf(laidOut(preset).rects, 'side-left').w).toBeCloseTo(120);
      expect(seen).toHaveBeenCalledWith('layout', expect.stringMatching(/left.*0.2.*0.35/));
    } finally {
      seen.mockRestore();
    }
  });

  it('rejects resolved side fractions that leave no main area on either axis', () => {
    const omitted = [{ buffer: 'default', slot: 0 }];
    const side = (fraction: number) => [{ buffer: 'explicit', slot: 0, fraction }];
    const frame = { id: 'emacs-budget', viewport: TEST_PRESET.viewport, main: { id: 'editor' } };
    expect(() => emacsFrame({ ...frame, left: omitted, right: side(0.8) })).toThrow(
      /emacsFrame.*left.*0.2.*right.*0.8/,
    );
    expect(() => emacsFrame({ ...frame, top: side(1.1) })).toThrow(/emacsFrame.*top.*1.1.*bottom/);
    expect(() => emacsFrame({ ...frame, top: side(0.7), bottom: side(0.29) })).not.toThrow();
  });

  it('preserves the drawing size of a turned Emacs main pane', () => {
    const preset = emacsFrame({
      id: 'emacs-turned',
      viewport: TEST_PRESET.viewport,
      main: { id: 'editor', hints: { turn: 90, preferredSize: { w: 320, h: 180 } } },
      left: [{ buffer: 'left', slot: 0, fraction: 0.2 }],
    });
    const { rects } = laidOut(preset);
    expect(rectOf(rects, 'editor').w).toBeCloseTo(180);
    expect(rectOf(rects, 'editor').h).toBeCloseTo(320);
  });

  it.each(['side-left', 'editor'])('resizes the Emacs side at the seam after %s', (seam) => {
    const preset = emacsFrame({
      id: 'emacs-fill-seams',
      viewport: TEST_PRESET.viewport,
      main: { id: 'editor', placement: { fill: true } },
      left: [{ buffer: 'left', slot: 0, fraction: 0.4 }],
      right: [{ buffer: 'right', slot: 0, fraction: 0.4 }],
    });
    const store = presetToStore(preset);
    expect(rectOf(laidOut(preset, store).rects, 'editor').w).toBeCloseTo(120);
    expect(dragSeam(store, 'frame', 'frame-middle', seam, 16, preset.viewport).moved).toBeCloseTo(
      16,
    );
    expect(store.getPlacement(id('editor'))).toEqual({ fill: true });
  });

  it('preserves two side fractions and honors one specified on a later slot', () => {
    const preset = emacsFrame({
      id: 'emacs-fractions',
      viewport: { w: 500, h: 400 },
      main: { id: 'middle' },
      left: [
        { buffer: 'previous', slot: -1 },
        { buffer: 'left', slot: 0, fraction: 0.4 },
      ],
      right: [{ buffer: 'right', slot: 0, fraction: 0.4 }],
      top: [{ buffer: 'top', slot: 0, fraction: 0.3 }],
      bottom: [{ buffer: 'bottom', slot: 0, fraction: 0.2 }],
    });
    const { rects } = laidOut(preset);
    expect(rectOf(rects, 'side-left').w).toBeCloseTo(200, 6);
    expect(rectOf(rects, 'side-right').w).toBeCloseTo(200, 6);
    expect(rectOf(rects, 'middle')).toMatchObject({ h: 200 });
    expect(rectOf(rects, 'middle').w).toBeCloseTo(100, 6);
  });

  it('gives the main frame the released room when its final side window closes', () => {
    const preset = emacsFrame({
      id: 'emacs-prune',
      viewport: TEST_PRESET.viewport,
      main: { id: 'editor' },
      left: [{ buffer: 'tools', slot: 0 }],
    });
    const store = presetToStore(preset);
    store.unregisterNode(id('tools'));
    expect(store.getNode(id('side-left'))).toBeUndefined();
    expect(laidOut(preset, store).rects.get('editor')?.w).toBe(600);
  });

  it('leaves a side at its fraction when the side across from it closes', () => {
    const preset = emacsFrame({
      id: 'emacs-two-sides',
      viewport: { w: 1000, h: 800 },
      main: { id: 'editor' },
      left: [{ buffer: 'left', slot: 0, fraction: 0.4 }],
      right: [{ buffer: 'right', slot: 0, fraction: 0.4 }],
      top: [{ buffer: 'top', slot: 0, fraction: 0.2 }],
      bottom: [{ buffer: 'bottom', slot: 0, fraction: 0.25 }],
    });
    const store = presetToStore(preset);
    store.unregisterNode(id('left'));
    store.unregisterNode(id('top'));
    const { rects } = laidOut(preset, store);
    expect(rectOf(rects, 'side-right').w).toBeCloseTo(400, 6);
    expect(rectOf(rects, 'side-bottom').h).toBeCloseTo(200, 6);
    expect(rectOf(rects, 'editor').w).toBeCloseTo(600, 6);
    expect(rectOf(rects, 'editor').h).toBeCloseTo(600, 6);
  });

  it('keeps the sides in place around a main window saved with a pin and a width', () => {
    const preset = emacsFrame({
      id: 'emacs-saved-main',
      viewport: { w: 1000, h: 800 },
      main: {
        id: 'editor',
        placement: { pinned: 0, size: { w: 800 }, share: { w: 0.9 } },
        hints: { preferredSize: { w: 300, h: 200 } },
      },
      left: [{ buffer: 'left', slot: 0, fraction: 0.4 }],
    });
    const store = presetToStore(preset);
    const { rects } = laidOut(preset, store);
    expect(rectOf(rects, 'side-left')).toMatchObject({ x: 0, w: 400 });
    expect(rectOf(rects, 'editor')).toMatchObject({ x: 400, w: 600 });
    store.unregisterNode(id('left'));
    expect(rectOf(laidOut(preset, store).rects, 'editor').w).toBe(1000);
  });

  it('fills the main area when its saved placement has a cleared share', () => {
    const store = presetToStore(EMACS_PRESET);
    store.patchPlacement(id('main-area'), { share: null });
    const preset = emacsFrame({
      id: 'emacs-cleared-share',
      viewport: TEST_PRESET.viewport,
      left: [{ buffer: 'tools', slot: 0 }],
      main: { id: 'editor', placement: store.getPlacement(id('main-area')) },
    });
    expect(rectOf(laidOut(preset).rects, 'editor')).toMatchObject({ x: 120, w: 480 });
  });

  it('pins each side window at its slot', () => {
    const store = presetToStore(EMACS_PRESET);
    expect(pins(store, ['dired', 'treemacs', 'imenu-list'])).toEqual([0, 1, 2]);
    expect(laidOut(EMACS_PRESET, store).problems).toEqual([]);
  });

  it('keeps each side at its frame fraction when the frame resizes', () => {
    for (const frame of [EMACS_PRESET.viewport, LAPTOP]) {
      const { rects } = laidOut(EMACS_PRESET, undefined, frame);
      expect(rectOf(rects, 'side-left').w).toBeCloseTo(0.2 * frame.w, 6);
      expect(rectOf(rects, 'side-bottom').h).toBeCloseTo(0.25 * frame.h, 6);
    }
  });

  it('shifts the later slots down when a side window is deleted', () => {
    const store = presetToStore(EMACS_PRESET);
    store.unregisterNode(id('dired'));
    expect(order(store, 'side-left')).toEqual(['treemacs', 'imenu-list']);
    expect(pins(store, ['treemacs', 'imenu-list'])).toEqual([0, 1]);
    const { rects, problems } = laidOut(EMACS_PRESET, store);
    expect(problems).toEqual([]);
    const side = rectOf(rects, 'side-left');
    expect(rectOf(rects, 'treemacs').h + rectOf(rects, 'imenu-list').h).toBeCloseTo(side.h, 6);
  });

  it('routes a buffer displayed at slot 0 past the pinned slots', () => {
    const store = presetToStore(EMACS_PRESET);
    store.registerNode(
      createNode({ id: id('occur'), kind: 'panel', parentId: id('side-left'), focus: true }),
    );
    store.showNode(id('occur'));
    store.reorderInParent(id('occur'), 0);
    expect(order(store, 'side-left')).toEqual(['dired', 'treemacs', 'imenu-list', 'occur']);
  });

  it('carries a side slot pin into the main area, where it holds index 0', () => {
    // The parent-relative pin arrives meaning "slot 0 of the main area" — the
    // documented hazard, not a defect; later splits route around it.
    const store = presetToStore(EMACS_PRESET);
    store.moveNode(id('compilation'), id('main-area'), 0);
    expect(store.getPinnedIndex(id('compilation'))).toBe(0);
    store.moveNode(id('help'), id('main-area'), 0);
    // main-right, left holding only *Messages*, unsplits into its slot.
    expect(order(store, 'main-area')).toEqual(['compilation', 'help', 'init-el', 'messages']);
    expect(laidOut(EMACS_PRESET, store).problems).toEqual([]);
  });
});

describe('trading desk saved at 3840x2160, restored at 1366x768', () => {
  const restored = () => roundTrip(presetToStore(TRADING_DESK_PRESET));

  it('restores docked extents at the original resolution', () => {
    const { rects } = laidOut(TRADING_DESK_PRESET, restored());
    expect(rectOf(rects, 'time-sales').h).toBeCloseTo(1200, 6);
    expect(rectOf(rects, 'charts').h).toBeCloseTo(1440, 6);
    expect(rectOf(rects, 'ladder-es').w).toBeCloseTo(420, 6);
    expect(rectOf(rects, 'order-book').w).toBeCloseTo(192, 6);
  });

  it('restores with no malformed rect and no silent crush', () => {
    expect(laidOut(TRADING_DESK_PRESET, restored(), LAPTOP).problems).toEqual([]);
  });

  it('keeps the MD Trader floors by holding their column to what the row needs', () => {
    const { rects, passes } = laidOut(TRADING_DESK_PRESET, restored(), LAPTOP);
    for (const sym of ['es', 'nq', 'cl']) {
      expect(rectOf(rects, `ladder-${sym}`).w).toBeGreaterThanOrEqual(180 - EPS);
    }
    // Three 180 px ladders, the 192 px order book, and three 4 px gaps.
    expect(rectOf(rects, 'center-col').w).toBeCloseTo(744, 6);
    expect(passes.find((p) => p.id === 'ladders')?.result.overflow).toBeUndefined();
  });

  it('reports order tickets left off the narrower canvas as overflow', () => {
    const { passes } = laidOut(TRADING_DESK_PRESET, restored(), LAPTOP);
    const overflow = passes.find((p) => p.id === 'tickets')?.result.overflow;
    expect(overflow?.w).toBeGreaterThan(0);
    expect(overflow?.h).toBeGreaterThan(0);
  });

  it('scales the columns beside the ladders in proportion to the room they leave', () => {
    const { rects } = laidOut(TRADING_DESK_PRESET, restored(), LAPTOP);
    const row = LAPTOP.w - 2 * 4 - 2 * 4;
    const left = row - rectOf(rects, 'center-col').w;
    expect(rectOf(rects, 'quotes-col').w).toBeCloseTo((960 / 2360) * left, 6);
    expect(rectOf(rects, 'tickets').w).toBeCloseTo((1400 / 2360) * left, 6);
  });

  it('gives every docked pane a nonzero box on the laptop', () => {
    const { rects, passes } = laidOut(TRADING_DESK_PRESET, restored(), LAPTOP);
    const docked = passes
      .filter((p) => p.id !== 'tickets')
      .flatMap((p) => [...p.result.placements.keys()].map(String));
    expect(docked.length).toBeGreaterThanOrEqual(12);
    const empty = docked.filter((n) => rectOf(rects, n).w <= 0 || rectOf(rects, n).h <= 0);
    expect(empty).toEqual([]);
  });

  it('moves a column seam by exactly the drag on the laptop', () => {
    const { moved, total } = dragSeam(restored(), 'desk', 'desk', 'quotes-col', -30, LAPTOP);
    expect(moved).toBeCloseTo(-30, 6);
    expect(total).toBeCloseTo(0, 6);
  });

  it('keeps a floored fill column open and overflows the desk instead', () => {
    const store = restored();
    store.setHints(id('center-col'), { minSize: { w: 400, h: 0 } });
    const { rects, passes, problems } = laidOut(TRADING_DESK_PRESET, store, LAPTOP);
    expect(problems).toEqual([]);
    expect(rectOf(rects, 'center-col').w).toBeGreaterThanOrEqual(400 - EPS);
    expect(passes.find((p) => p.id === 'desk')?.result.overflow).toBeUndefined();
  });

  for (const viewport of [
    { w: 0, h: 0 },
    { w: 1, h: 1 },
  ]) {
    it(`survives a ${viewport.w}x${viewport.h} viewport`, () => {
      const { passes } = laidOut(TRADING_DESK_PRESET, restored(), viewport);
      for (const pass of passes) expect(malformedRects(pass.result.placements)).toEqual([]);
    });
  }
});

describe('this file’s presets', () => {
  for (const preset of PRESETS) {
    it(`${preset.id} names only registered strategies`, () => {
      const walk = (n: PresetNode): string[] => [
        ...(n.strategy ? [n.strategy] : []),
        ...(n.children ?? []).flatMap(walk),
      ];
      for (const s of walk(presetTree(preset))) expect(TREE_STRATEGIES[s], s).toBeDefined();
    });
  }
});

const FIXTURE_FILES = [
  'strip-scenarios/index',
  'grid-scenarios/index',
  'pack-scenarios/index',
  'overlap-scenarios/index',
  'tree-scenarios/index',
];

/** Every exported `PRESETS` across the exotic fixture files, plus any strategy registry they export. */
async function allPresets(): Promise<{ file: string; preset: Preset; strategies: Strategies }[]> {
  const out: { file: string; preset: Preset; strategies: Strategies }[] = [];
  for (const file of FIXTURE_FILES) {
    const path = `./nuts/${file}.js`;
    const mod = (await import(/* @vite-ignore */ path)) as Record<string, unknown>;
    const registries = Object.entries(mod)
      .filter(([name, v]) => name.endsWith('_STRATEGIES') && v && typeof v === 'object')
      .map(([, v]) => v as Strategies);
    const strategies = Object.assign({}, TREE_STRATEGIES, ...registries) as Strategies;
    for (const preset of (mod.PRESETS as Preset[] | undefined) ?? []) {
      out.push({ file, preset, strategies });
    }
  }
  return out;
}

describe('every exotic preset', async () => {
  const all = await allPresets();

  it('finds presets in every fixture file', () => {
    expect(new Set(all.map((p) => p.file))).toEqual(new Set(FIXTURE_FILES));
  });

  for (const { file, preset, strategies } of all) {
    it(`${file}: ${preset.id} builds, lays out every container, and round-trips`, () => {
      const store = presetToStore(preset);
      const { passes } = layoutTree(store, preset.mechanics.id, preset.viewport, strategies);
      const problems: string[] = [];
      for (const { id: cid, result } of passes) {
        for (const bad of malformedRects(result.placements)) problems.push(`${cid}: ${bad}`);
        const visible = store
          .getChildren(id(cid))
          .filter((n) => n.lifecycle.state !== 'hidden')
          .map((n) => ({ id: n.id as string }));
        for (const lost of dropped(visible, result)) problems.push(`${cid}: dropped ${lost}`);
      }
      expect(problems).toEqual([]);

      const restored = roundTrip(store);
      expect(serialize(restored)).toEqual(serialize(store));
      const again = layoutTree(restored, preset.mechanics.id, preset.viewport, strategies);
      expect(again.rects).toEqual(
        layoutTree(store, preset.mechanics.id, preset.viewport, strategies).rects,
      );
    });
  }
});

describe('moving across kinds never throws anything but a WindeaseError', () => {
  it('every leaf of the i3 tree into every container, one move at a time', () => {
    const base = presetToStore(I3_PRESET);
    const containers = [...base.nodes.values()].filter((n) => n.container).map((n) => n.id);
    const leaves = [...base.nodes.values()].filter((n) => !n.container).map((n) => n.id);
    const failures: string[] = [];
    for (const leaf of leaves) {
      for (const target of containers) {
        const store = presetToStore(I3_PRESET);
        try {
          store.moveNode(leaf as NodeId, target as NodeId, 0);
        } catch (e) {
          if (!(e instanceof WindeaseError)) failures.push(`${leaf}→${target}: ${String(e)}`);
          continue;
        }
        const problems = laidOut(I3_PRESET, store).problems;
        if (problems.length > 0) failures.push(`${leaf}→${target}: ${problems.join('; ')}`);
      }
    }
    expect(failures).toEqual([]);
  });
});
