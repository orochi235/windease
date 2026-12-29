import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { NoSpaceError } from './errors.js';
import { HistoryController } from './history.js';
import { gridStrategy } from './layout/grid/index.js';
import { withDerivedLimits } from './layout/limits.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import { tilt, warp } from './layout/warp.js';
import { layoutContextOf, layoutItem } from './layout-node-adapter.js';
import type { StrategyRegistry } from './layout-types.js';
import { asNodeId, type NodeHints } from './node.js';
import { deserialize, type SerializedStore, serialize } from './snapshot/index.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { arrangeWorkspace } from './workspace.js';

const REGISTRY: StrategyRegistry = new Map([
  ['strip', stripStrategy as never],
  ['stack', stackStrategy as never],
  ['grid', gridStrategy as never],
  ['tilted', warp(stripStrategy, [tilt()]) as never],
]);
const id = asNodeId;
const [root, group, inner, side, a, b, c] = ['root', 'group', 'inner', 'side', 'a', 'b', 'c'].map(
  id,
) as [ReturnType<typeof id>, ...ReturnType<typeof id>[]] as ReturnType<typeof id>[];

const min = (w: number, h = 0): NodeHints => ({ minSize: { w, h } });
const max = (w: number, h = 0): NodeHints => ({ maxSize: { w, h } });

function add(
  store: Store,
  node: ReturnType<typeof id>,
  parentId: ReturnType<typeof id> | undefined,
  hints: NodeHints = {},
  container?: { strategyId: string; config?: Record<string, unknown> },
) {
  store.registerNode(
    createNode({
      id: node,
      ...(parentId ? { parentId } : {}),
      hints,
      ...(container ? { container: { config: {}, ...container } } : {}),
    }),
  );
  store.showNode(node);
}

/** A row of `group` and `side`, with `a` and `b` inside the group. */
function build(
  strategyId = 'strip',
  config: Record<string, unknown> = { axis: 'x', fill: true },
  hints: { group?: NodeHints; a?: NodeHints; b?: NodeHints } = { a: min(100), b: min(150) },
  store = new Store(),
) {
  add(
    store,
    root!,
    undefined,
    {},
    {
      strategyId: 'strip',
      config: { axis: 'x', fill: true, resizeMode: 'neighbor' },
    },
  );
  add(store, group!, root, hints.group, { strategyId, config });
  add(store, side!, root);
  add(store, a!, group, hints.a);
  add(store, b!, group, hints.b);
  return store;
}

const hintsOf = (store: Store, node = group!) => {
  const child = store.truth.getNode(node)!;
  const parent = store.truth.getParent(node)!;
  return layoutItem(store.truth, child, layoutContextOf(store, parent)).hints;
};

describe('a container takes its size limits from its children', () => {
  it('adds floors up along a strip, with gaps and padding', () => {
    const store = build('strip', { axis: 'x', fill: true, gap: 4, padding: 10 });
    expect(hintsOf(store)?.minSize).toEqual({ w: 274, h: 0 });
  });

  it('takes the largest floor across a strip', () => {
    const store = build('strip', { axis: 'y', fill: true, padding: 5 });
    expect(hintsOf(store)?.minSize).toEqual({ w: 160, h: 0 });
  });

  it('adds caps up only when every pane has one', () => {
    const row = { axis: 'x', fill: true, gap: 4 };
    expect(hintsOf(build('strip', row, { a: max(100), b: max(50) }))?.maxSize?.w).toBe(154);
    expect(hintsOf(build('strip', row, { a: max(100) }))?.maxSize).toBeUndefined();
  });

  it('reads a zero cap across the axis as a hint for the other axis', () => {
    const store = build('strip', { axis: 'y', fill: true }, { a: max(0, 40), b: max(90, 40) });
    expect(hintsOf(store)?.maxSize).toEqual({ w: 90, h: 80 });
  });

  it.each(['scroll', 'unplaced', 'overlap'])(
    'derives nothing along a strip that can %s',
    (mode) => {
      const store = build(
        'strip',
        { axis: 'x', fill: true, overflowMode: mode },
        { a: min(100, 60), b: min(150) },
      );
      expect(hintsOf(store)?.minSize).toEqual({ w: 0, h: 60 });
    },
  );

  it('counts every tab of a stack, and its band', () => {
    const store = build(
      'stack',
      { headerSize: 20, activeId: 'a' },
      { a: min(80, 40), b: min(50, 90) },
    );
    expect(hintsOf(store)?.minSize).toEqual({ w: 80, h: 110 });
  });

  it('derives nothing through a grid', () => {
    expect(hintsOf(build('grid', { cols: 2 }))).toBeUndefined();
  });

  it('carries limits through a wrapping strategy', () => {
    const store = build('tilted');
    const host = new ContainerHost(store, root!, REGISTRY);
    expect(hintsOf(store)?.minSize?.w).toBe(250);
    host.destroy();
  });

  it('keeps a limit the app set on the group, and lets the floor win', () => {
    const own = build('strip', undefined, { group: min(400), a: min(100), b: min(150) });
    expect(hintsOf(own)?.minSize?.w).toBe(400);
    const crossed = build('strip', undefined, { group: max(120), a: min(100), b: min(150) });
    expect(hintsOf(crossed)).toMatchObject({ minSize: { w: 250 }, maxSize: { w: 250 } });
  });

  it('carries limits up through nested groups', () => {
    const store = build();
    add(store, inner!, group, {}, { strategyId: 'strip', config: { axis: 'y', fill: true } });
    add(store, c!, inner, min(70));
    expect(hintsOf(store)?.minSize?.w).toBe(320);
  });

  it('swaps the axes of a container drawn on its side', () => {
    const store = build('strip', undefined, { group: { turn: 90 }, a: min(100), b: min(150) });
    expect(hintsOf(store)?.minSize).toEqual({ w: 0, h: 250 });
  });

  it('never writes the node', () => {
    const store = build();
    hintsOf(store);
    expect(store.truth.getNode(group!)?.hints?.minSize).toBeUndefined();
  });
});

describe('the seam outside follows the panes inside', () => {
  const floorOfSeam = (host: ContainerHost) => host.layout().affordances[0]!.bounds?.valueMin;
  const mounted = (store: Store) => {
    const host = new ContainerHost(store, root!, REGISTRY);
    host.setViewport({ w: 800, h: 400 });
    return host;
  };

  it('when a minimum is lowered, a pane leaves, or a pane hides', () => {
    const store = build();
    const host = mounted(store);
    expect(floorOfSeam(host)).toBe(250);
    store.setHints(a!, { minSize: { w: 40, h: 0 } });
    expect(floorOfSeam(host)).toBe(190);
    store.hideNode(a!);
    expect(floorOfSeam(host)).toBe(150);
    store.showNode(a!);
    store.moveNode(b!, root!);
    expect(floorOfSeam(host)).toBe(40);
    host.destroy();
  });

  it('when the limit changes two containers down', () => {
    const store = build();
    add(store, inner!, group, {}, { strategyId: 'strip', config: { axis: 'x', fill: true } });
    add(store, c!, inner, min(70));
    const host = mounted(store);
    expect(floorOfSeam(host)).toBe(320);
    store.setHints(c!, { minSize: { w: 10, h: 0 } });
    expect(floorOfSeam(host)).toBe(260);
    host.destroy();
  });

  it('when a change is undone', () => {
    const store = build();
    const history = new HistoryController<SerializedStore>();
    history.push(serialize(store));
    const host = mounted(store);
    store.setHints(a!, { minSize: { w: 40, h: 0 } });
    history.push(serialize(store));
    expect(floorOfSeam(host)).toBe(190);
    history.undo((snapshot) => {
      deserialize(store, snapshot);
    });
    store.flushNow();
    expect(floorOfSeam(host)).toBe(250);
    host.destroy();
  });

  it('only once a throttled store publishes the change', () => {
    const clock = new FakeClock();
    const store = build(
      undefined,
      undefined,
      undefined,
      new Store({ clock, throttle: { notifyMs: 100 } }),
    );
    store.flushNow();
    const host = mounted(store);
    expect(floorOfSeam(host)).toBe(250);
    store.setHints(a!, { minSize: { w: 40, h: 0 } });
    expect(floorOfSeam(host)).toBe(250);
    clock.advance(100);
    expect(floorOfSeam(host)).toBe(190);
    host.destroy();
  });

  it('at the edge of a root in a workspace', () => {
    const store = build();
    const main = id('main');
    add(store, main, undefined, {}, { strategyId: 'strip' });
    const at = (x: number, w: number) => ({ x, y: 0, z: 0, w, h: 300 });
    const { affordances } = arrangeWorkspace({
      store,
      roots: [root!, main],
      seams: [{ before: root!, after: main, axis: 'x' }],
      rects: new Map([
        [root!, at(0, 400)],
        [main, at(400, 400)],
      ]),
    });
    expect(affordances[0]!.bounds?.valueMin).toBe(250);
  });
});

it('a strict split beside a group counts the panes inside it', () => {
  const split = (w: number) => {
    const store = build();
    store.split(root!, {
      direction: 'x',
      newIds: [id('fresh')],
      strict: { size: { w, h: 200 }, minSize: { w: 50, h: 0 } },
    });
    return store.truth.getNode(root!)?.container?.childOrder;
  };
  // 250 for the group and 50 for the new pane, as in a flat row.
  expect(() => split(299)).toThrow(NoSpaceError);
  expect(split(300)).toHaveLength(3);
});

it.each([
  [undefined, 'w', { max: { w: 100 } }],
  [undefined, 'h', { max: { h: 100 } }],
  [90, 'w', { max: { h: 100 } }],
] as const)(
  'keeps a container floor over a child-derived cap (turn %s, axis %s)',
  (turn, axis, derived) => {
    const hints = { minSize: { w: 150, h: 150 } };
    expect(withDerivedLimits(hints, derived, turn)?.maxSize?.[axis]).toBe(150);
  },
);
