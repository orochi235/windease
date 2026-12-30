import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { navigableLeaves } from './focus/navigable.js';
import { containerStrategy } from './focus/strategy-visibility.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import type { HostPreview, LayoutStrategy } from './layout-types.js';
import { resolveMove } from './move.js';
import { asNodeId, type NodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { Store } from './store/index.js';

const id = asNodeId;
const viewport = { w: 300, h: 100 };
const x: Record<string, number> = { a: 0, b: 100, c: 200 };
const geometry = { rectOf: (node: NodeId) => ({ x: x[node] ?? 0, y: 0, z: 0, w: 90, h: 90 }) };
/** Its pane has left the store, so the trial refuses it. */
const stale: HostPreview = { insertId: 'gone', cursor: { x: 5, y: 5 }, insertIndex: 0 };

function scene(containers: Record<string, string[]>, store = new Store()): Store {
  for (const [parent, panes] of Object.entries(containers)) {
    store.registerNode(
      createNode({ id: id(parent), container: { strategyId: 'custom', config: { fill: true } } }),
    );
    store.showNode(id(parent));
    for (const pane of panes) {
      store.registerNode(createNode({ id: id(pane), focus: true, parentId: id(parent) }));
      store.showNode(id(pane));
    }
  }
  return store;
}

describe('the headless layout navigation and admission read', () => {
  it('is the resting one a refused preview fell back to', () => {
    const store = scene({ z: ['a', 'b'] });
    store.updateContainerConfig(id('z'), { inner: { fill: true } });
    store.patchPlacement(id('b'), { page: 1 });
    const pager = pageStrategy(stripStrategy);
    const page = (n: number, preview?: HostPreview) =>
      runStrategyForContainer(
        store,
        id('z'),
        viewport,
        pager,
        { page: n, inner: undefined },
        preview,
      );
    page(0);
    expect([...page(1, stale).placements.keys()]).toEqual(['b']);
    expect(navigableLeaves(store, geometry)).toEqual(['b']);
  });

  it('names a destination strategy first drawn by a refused preview', () => {
    const store = scene({ from: ['a'], to: ['b'] });
    const move = () => resolveMove({ store, from: id('a'), direction: 'right', geometry });
    expect(move()).not.toBeNull();
    const closed = { ...stripStrategy, canAccept: () => false };
    runStrategyForContainer(store, id('to'), viewport, closed, undefined, stale);
    expect(move()).toBeNull();
  });

  it('stays the last one drawn when a layout throws', () => {
    const store = scene({ from: ['a'], to: ['b'] });
    const move = () => resolveMove({ store, from: id('a'), direction: 'right', geometry });
    runStrategyForContainer(store, id('to'), viewport, stripStrategy, undefined);
    const broken: LayoutStrategy = {
      ...stripStrategy,
      canAccept: () => false,
      shownChildren: () => [],
      layout: () => {
        throw new Error('broken');
      },
    };
    expect(() => runStrategyForContainer(store, id('to'), viewport, broken, undefined)).toThrow(
      'broken',
    );
    expect(navigableLeaves(store, geometry)).toEqual(['a', 'b']);
    expect(move()).not.toBeNull();
  });
});

it('previews a split with the strip strategy registered on the store', () => {
  const strategies = { strip: stripStrategy as never };
  const store = scene({ z: ['a', 'b'], out: ['c'] }, new Store({ strategies }));
  const grid = gridStrategy as LayoutStrategy<unknown, string, unknown>;
  const preview: HostPreview = {
    insertId: 'c',
    cursor: { x: 5, y: 5 },
    split: { ontoId: 'a', axis: 'x', edge: 'end' },
  };
  const { placements } = runStrategyForContainer(
    store,
    id('z'),
    viewport,
    grid,
    undefined,
    preview,
  );
  expect([...placements.keys()].sort()).toEqual(['a', 'b', 'c']);
});

it.each([undefined, stale])('leaves flow containers to the host layout engine', (preview) => {
  const store = scene({ z: ['a'] });
  store.setHints(id('z'), { render: 'flow' });
  expect(
    runStrategyForContainer(store, id('z'), viewport, stripStrategy, undefined, preview),
  ).toEqual({ placements: new Map(), affordances: [] });
});

it('uses the first headless stack strategy in the preview trial without publishing it', () => {
  const store = scene({ from: ['b'] });
  store.registerNode(
    createNode({
      id: id('to'),
      container: { strategyId: 'tabs', config: { activeId: 'a', show: 'dropped' } },
    }),
  );
  store.registerNode(createNode({ id: id('a'), parentId: id('to') }));
  store.showNode(id('to'));
  store.showNode(id('a'));
  const draw = (preview?: HostPreview) =>
    runStrategyForContainer(store, id('to'), viewport, stackStrategy, undefined, preview);
  const result = draw({ insertId: 'b', cursor: { x: 5, y: 5 }, insertIndex: 1 });
  expect([...result.placements.keys()]).toEqual(['b']);
  const destination = store.truth.getNode(id('to'))!;
  expect(destination.container?.config).toHaveProperty('activeId', 'a');
  expect(containerStrategy(store, destination)).toBeUndefined();
  draw();
  store.moveNode(id('b'), id('to'));
  expect([...draw().placements.keys()]).toEqual([...result.placements.keys()]);
});

it('uses the descendant registry even when the headless root has the same strategy ID', () => {
  const store = scene({ z: ['a'], from: ['b'] });
  store.registerNode(
    createNode({
      id: id('nested'),
      parentId: id('z'),
      container: { strategyId: 'custom', config: {} },
    }),
  );
  store.registerNode(createNode({ id: id('child'), parentId: id('nested') }));
  store.showNode(id('nested'));
  store.showNode(id('child'));
  const arranges = vi.fn(() => 'row' as const);
  const nested = {
    ...stripStrategy,
    get arranges() {
      return arranges();
    },
  };
  const strategies = new Map([['custom', nested as never]]);
  const draw = (preview?: HostPreview) =>
    runStrategyForContainer(
      store,
      id('z'),
      viewport,
      stripStrategy,
      undefined,
      preview,
      undefined,
      undefined,
      undefined,
      undefined,
      strategies,
    );
  draw();
  expect(arranges).toHaveBeenCalled();
  arranges.mockClear();
  expect(
    draw({ insertId: 'b', cursor: { x: 5, y: 5 }, insertIndex: 1 }).placements.has(id('b')),
  ).toBe(true);
  expect(arranges).toHaveBeenCalled();
});
