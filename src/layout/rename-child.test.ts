import { describe, expect, it } from 'vitest';
import { collapse } from '../collapse.js';
import { createNode } from '../constructors.js';
import type { LayoutItem, LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { desktopStrategy } from './desktop/index.js';
import { floatingStrategy } from './floating.js';
import { pageStrategy } from './page.js';
import { stackStrategy } from './stack.js';
import { stripStrategy } from './strip/index.js';
import { type Pass, warp } from './warp.js';

type Any = LayoutStrategy<unknown, string, unknown>;
type Bag = Record<string, unknown>;

const still: Pass = { name: 'still', moves: true, apply: (r) => r, invert: (p) => p };
const nested = (inner: Bag): Bag => ({ inner });

/** Each wrapper, how its config holds the inner strategy's, and what makes a child the inner's. */
const WRAPPERS: [string, (inner: Any) => Any, (inner: Bag) => Bag, Bag][] = [
  ['bare', (i) => i, (o) => o, {}],
  ['floating, flat', (i) => floatingStrategy(i) as Any, (o) => o, {}],
  ['floating, nested', (i) => floatingStrategy(i) as Any, nested, {}],
  ['desktop', (i) => desktopStrategy(i) as Any, nested, { icon: true }],
  ['page', (i) => pageStrategy(i) as Any, nested, {}],
  ['warp', (i) => warp(i, [still]) as Any, (o) => o, {}],
  [
    'page over floating',
    (i) => pageStrategy(floatingStrategy(i)) as Any,
    (o) => nested(nested(o)),
    {},
  ],
];

const row = (placement: Bag): LayoutItem[] => ['a', 'b', 'c'].map((id) => ({ id, placement }));

function rename(strategy: Any, items: LayoutItem[], options: Bag, from: string, state?: unknown) {
  return strategy.renameChild?.({
    from,
    to: 'w',
    items,
    options,
    state: state ?? strategy.initialState?.(items, options),
  });
}

describe.each(WRAPPERS)('renameChild, %s', (_name, wrap, config, placement) => {
  const items = row(placement);
  it.each([
    ['strip zoom', stripStrategy as Any, { zoom: 'b', gap: 4 }, { zoom: 'w', gap: 4 }],
    [
      'stack zoom',
      stackStrategy as Any,
      { zoom: 'b', activeId: 'a' },
      { zoom: 'w', activeId: 'a' },
    ],
    ['stack activeId', stackStrategy as Any, { activeId: 'b' }, { activeId: 'w' }],
  ])('%s', (_what, inner, before, after) => {
    const options = config(before);
    const patch = rename(wrap(inner), items, options, 'b')?.options;
    expect({ ...options, ...patch }).toEqual(config(after));
  });

  it('leaves config that names another child alone', () => {
    const options = config({ zoom: 'a', activeId: 'a' });
    expect(rename(wrap(stackStrategy as Any), items, options, 'b')?.options).toBeUndefined();
  });

  it('names the tab a stack shows by default', () => {
    const strategy = wrap(stackStrategy as Any);
    for (const before of [{}, { activeId: 'gone' }]) {
      const options = config(before);
      const patch = rename(strategy, items, options, 'a')?.options;
      expect({ ...options, ...patch }).toEqual(config({ activeId: 'w' }));
      expect(rename(strategy, items, options, 'b')?.options).toBeUndefined();
    }
  });
});

it('retains the saved active tab on another page when its slot is taken over', () => {
  const strategy = pageStrategy(stackStrategy) as Any;
  const items = [
    { id: 'a', placement: { page: 0 } },
    { id: 'b', placement: { page: 1 } },
  ];
  const before = { inner: { activeId: 'b' } };
  expect(rename(strategy, items, before, 'b')?.options).toMatchObject({ inner: { activeId: 'w' } });
});

it('keeps the saved hidden tab when replacing the currently displayed fallback', () => {
  expect(
    stackStrategy.renameChild?.({
      from: 'b',
      to: 'w',
      items: [{ id: 'b' }],
      state: undefined,
      options: { activeId: 'a' },
      hasChild: (id) => id === 'a' || id === 'b',
    })?.options,
  ).toBeUndefined();
});

it('does not turn a collapsed row slot into the active zoom', () => {
  expect(
    rename(
      stripStrategy as Any,
      [{ id: 'a', collapse: { extent: 24 } }, { id: 'b' }],
      { zoom: 'a' },
      'a',
    )?.options,
  ).toBeUndefined();
});

describe('renameChild, floating positions', () => {
  const floating = { floating: true };
  const items: LayoutItem[] = [
    { id: 'a' },
    { id: 'b' },
    { id: 'f', placement: floating },
    { id: 'g', placement: floating },
  ];
  const at = {
    f: { x: 0, y: 0, anchor: 'top-left', anchorTo: 'b' },
    g: { x: 5, y: 6, anchor: null, fill: 'b' },
  };
  const strategy = floatingStrategy(stripStrategy) as Any;

  it('renames the pane other children are anchored to, or fill', () => {
    expect(rename(strategy, items, {}, 'b', { at })?.state).toMatchObject({
      at: { f: { anchorTo: 'w' }, g: { fill: 'w' } },
    });
  });

  it('moves a floating child’s own position, anchor and all', () => {
    const state = rename(strategy, items, {}, 'f', { at })?.state as { at: Bag };
    expect(state.at).toEqual({ w: at.f, g: at.g });
  });

  it('gives an unstored floating child its default corner under the new id', () => {
    const options = { defaultAnchor: 'bottom-right' };
    const state = rename(strategy, items, options, 'f', { at: {} })?.state as { at: Bag };
    expect(state.at).toEqual({ w: expect.objectContaining({ anchor: 'bottom-right' }) });
  });

  it('keeps the same state when nothing names the child', () => {
    const state = { at };
    const next = rename(strategy, items, {}, 'a', state)?.state;
    expect(next === undefined || next === state).toBe(true);
  });

  it('reaches a floating strategy inside a page and a warp', () => {
    const paged = pageStrategy(floatingStrategy(stripStrategy)) as Any;
    expect(rename(paged, items, {}, 'b', { page: 0, inner: { at } })?.state).toMatchObject({
      page: 0,
      inner: { at: { f: { anchorTo: 'w' }, g: { fill: 'w' } } },
    });
    expect(rename(warp(strategy, [still]) as Any, items, {}, 'b', { at })?.state).toMatchObject({
      at: { f: { anchorTo: 'w' }, g: { fill: 'w' } },
    });
  });

  it.each([
    ['strip', stripStrategy],
    ['stack', stackStrategy],
  ] as const)('keeps inner %s zoom dormant when replacing a floating child', (_name, inner) => {
    const wrapped = floatingStrategy(inner as Any) as Any;
    const result = rename(wrapped, items, { zoom: 'f' }, 'f', { at });
    expect(result?.options).toBeUndefined();
    expect(result?.state).toMatchObject({ at: { w: at.f } });
  });

  it('renames in the inner strategy and in its own positions at once', () => {
    const r = rename(strategy, items, { zoom: 'b' }, 'b', { at });
    expect(r?.options).toEqual({ zoom: 'w' });
    expect(r?.state).toMatchObject({ at: { g: { fill: 'w' } } });
  });
});

it.each([false, true])(
  'renames zoom using the outgoing child’s assigned page (nested: %s)',
  (nestedPage) => {
    const page = pageStrategy(stripStrategy);
    const strategy = (nestedPage ? pageStrategy(page) : page) as Any;
    const items: LayoutItem[] = [
      { id: 'front', placement: { page: 0 } },
      { id: 'a', placement: { page: 1 }, collapse: { extent: 24 } },
      { id: 'b', placement: { page: 1 } },
    ];
    const config = (zoom: string) => (nestedPage ? nested(nested({ zoom })) : nested({ zoom }));
    const options = config('a');
    const state = nestedPage
      ? { page: 0, inner: { page: 0, inner: undefined } }
      : { page: 0, inner: undefined };
    expect(rename(strategy, items, options, 'a', state)?.options).toBeUndefined();
    delete items[1]!.collapse;
    expect(rename(strategy, items, options, 'a', state)?.options).toEqual(config('w'));
  },
);

it.each([0, 1])(
  'keeps a collapsed pane’s zoom dormant when splitting with page %s selected',
  (page) => {
    const strategy = pageStrategy(stripStrategy);
    const store = new Store({
      strategies: new Map([['page', strategy as Any]]),
      collapsePolicy: collapse({ to: 24 }),
    });
    const parent = asNodeId('parent');
    const a = asNodeId('a');
    const b = asNodeId('b');
    const wrapper = asNodeId('wrapper');
    store.registerNode(
      createNode({
        id: parent,
        container: { strategyId: 'page', config: { inner: { axis: 'x', zoom: a } } },
      }),
    );
    for (const [id, childPage] of [
      [asNodeId('front'), 0],
      [a, 1],
      [b, 1],
    ] as const) {
      store.registerNode(createNode({ id, parentId: parent, placement: { page: childPage } }));
      store.showNode(id);
    }
    store.ensureContainer(a, 'strip', {});
    store.setContainerState(parent, { page, inner: undefined });
    store.split(a, { direction: 'y', groupId: wrapper, newIds: [asNodeId('new')] });
    expect(store.getContainerState(parent)).toMatchObject({ page });
    expect(store.getNode(parent)?.container?.config).toMatchObject({ inner: { zoom: a } });
    const result = runStrategyForContainer(store, parent, { w: 400, h: 300 }, strategy as Any, {
      page: 1,
      inner: undefined,
    });
    expect(result.placements.has(wrapper)).toBe(true);
    expect(result.placements.has(b)).toBe(true);
  },
);
