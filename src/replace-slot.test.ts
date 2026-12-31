import { describe, expect, it } from 'vitest';
import {
  asNodeId,
  ContainerHost,
  createNode,
  desktopStrategy,
  floatingStrategy,
  type LayoutStrategy,
  type NodeId,
  pageStrategy,
  Store,
  stackStrategy,
  stripStrategy,
} from './index.js';

type Any = LayoutStrategy<unknown, string, unknown>;
type Bag = Record<string, unknown>;
const id = asNodeId;
const Z = id('z');
const viewport = { w: 400, h: 200 };

interface Setup {
  strategy: Any;
  config?: Bag;
  state?: unknown;
  children: Record<string, Bag>;
  /** `stackNodes` onto a tab joins its stack, which replaces nothing. */
  stacks?: boolean;
}

function build({ strategy, config = {}, state, children }: Setup) {
  const s = new Store();
  s.registerNode(
    createNode({ id: Z, kind: 'zone', container: { strategyId: 'under-test', config } }),
  );
  s.registerNode(
    createNode({
      id: id('elsewhere'),
      kind: 'zone',
      container: { strategyId: 'strip', config: {} },
    }),
  );
  for (const [n, placement] of Object.entries(children)) {
    s.registerNode(
      createNode({
        id: id(n),
        kind: 'panel',
        parentId: Z,
        placement,
        hints: { preferredSize: { w: 40, h: 30 } },
      }),
    );
    s.showNode(id(n));
  }
  s.registerNode(createNode({ id: id('source'), kind: 'panel', parentId: id('elsewhere') }));
  s.showNode(id('source'));
  if (state !== undefined) s.setContainerState(Z, state);
  const host = new ContainerHost(s, Z, new Map([['under-test', strategy as never]]));
  host.setViewport(viewport);
  return { s, host };
}

/** Each way one child takes another's slot. Returns the child that took it. */
const REPLACE: Record<string, (s: Store, target: NodeId) => NodeId> = {
  stackNodes(s, target) {
    s.stackNodes(id('source'), target, { id: id('w') });
    return id('w');
  },
  splitInto(s, target) {
    s.splitInto(id('source'), target, { id: id('w'), axis: 'x', edge: 'end' });
    return id('w');
  },
  split(s, target) {
    s.split(target, { direction: 'y', newIds: [id('new')], groupId: id('w') });
    return id('w');
  },
};

const ROW = { a: {}, b: {}, c: {} };
const floatingOver = (inner: LayoutStrategy<void, string>) => floatingStrategy(inner) as Any;
const at = {
  f: { x: 0, y: 0, anchor: 'top-left', anchorTo: 'b' },
  g: { x: 0, y: 0, anchor: null, fill: 'b' },
  b: { x: 9, y: 9, anchor: 'top-right' },
};
const FLOATS = { ...ROW, f: { floating: true }, g: { floating: true } };

/** Every built-in strategy that keeps a child's id, bare and wrapped, keeping the id of `b`. */
const KEEPERS: Record<string, Setup> = {
  'strip zoom': { strategy: stripStrategy as Any, config: { zoom: 'b' }, children: ROW },
  'stack zoom and tab': {
    strategy: stackStrategy as Any,
    config: { zoom: 'b', activeId: 'b' },
    stacks: true,
    children: ROW,
  },
  'stack in floating, flat': {
    strategy: floatingOver(stackStrategy),
    config: { activeId: 'b' },
    stacks: true,
    children: ROW,
  },
  'stack in floating, nested': {
    strategy: floatingOver(stackStrategy),
    config: { inner: { activeId: 'b' } },
    stacks: true,
    children: ROW,
  },
  'strip in desktop': {
    strategy: desktopStrategy(stripStrategy) as Any,
    config: { inner: { zoom: 'b' } },
    children: { a: { icon: true }, b: { icon: true }, c: { icon: true } },
  },
  'stack in a page': {
    strategy: pageStrategy(stackStrategy) as Any,
    config: { inner: { activeId: 'b', zoom: 'b' } },
    stacks: true,
    children: ROW,
  },
  'floating anchors': {
    strategy: floatingOver(stripStrategy),
    config: { snap: 'fill' },
    state: { at: { f: at.f, g: at.g } },
    children: FLOATS,
  },
  'floating position': {
    strategy: floatingOver(stripStrategy),
    state: { at },
    children: { ...FLOATS, b: { floating: true } },
  },
  'floating anchors in a page': {
    strategy: pageStrategy(floatingOver(stripStrategy)) as Any,
    state: { page: 0, inner: { at: { f: at.f, g: at.g } } },
    children: FLOATS,
  },
};

const kept = (s: Store) =>
  JSON.stringify([s.truth.getNode(Z)?.container?.config, s.truth.getContainerState(Z)]);

describe.each(Object.entries(KEEPERS))('%s', (_name, setup) => {
  const replacing = Object.entries(REPLACE).filter(
    ([op]) => !(setup.stacks && op === 'stackNodes'),
  );
  it.each(replacing)('%s leaves no mention of the replaced child', (_op, replace) => {
    const { s, host } = build(setup);
    const before = kept(s);
    expect(before).toContain('"b"');

    const by = replace(s, id('b'));
    expect(s.truth.getNode(by)?.membership?.parentId).toBe(Z);
    expect(kept(s)).toBe(before.replaceAll('"b"', `"${by}"`));

    // Unsplit is the fourth replacement: the wrapper gives way to the one child left in it.
    for (const extra of s.truth.getChildren(by).filter((child) => child.id !== 'b')) {
      s.setAutoUnsplit(by, false);
      s.unregisterNode(extra.id);
    }
    s.unsplit(by);
    expect(kept(s)).toBe(before);
    expect(s.truth.getChildren(Z).map((child) => child.id)).toEqual(Object.keys(setup.children));
    host.destroy();
  });
});

describe('a strategy that resets its state when its selected child is replaced', () => {
  /** Shows the child its state names, or its first without one. */
  const selecting = {
    name: 'selecting',
    layout: ({ items, state, container }) => {
      const shown = state ?? items[0]?.id;
      const rect = { x: 0, y: 0, z: 0, ...container };
      return { placements: new Map(shown ? [[shown, rect]] : []), affordances: [] };
    },
    renameChild: ({ from, state }) => (state === from ? { state: undefined } : {}),
  } as LayoutStrategy<string | undefined> as Any;
  const wraps = [
    ['bare', selecting, 'b'],
    ['in floating', floatingStrategy(selecting) as Any, { at: {}, inner: 'b' }],
    ['in a page', pageStrategy(selecting) as Any, { page: 0, inner: 'b' }],
  ] as const;

  it.each(
    wraps.flatMap(([name, ...rest]) => Object.keys(REPLACE).map((op) => [op, name, ...rest])),
  )('%s drops the selection, %s', (op, _name, strategy, state) => {
    const { s, host } = build({ strategy: strategy as Any, state, children: ROW });
    expect([...host.layout().placements.keys()]).toEqual(['b']);

    REPLACE[op as string]!(s, id('b'));

    expect(JSON.stringify(s.truth.getContainerState(Z)) ?? '').not.toContain('"b"');
    expect([...host.layout().placements.keys()]).toEqual(['a']);
    host.destroy();
  });
});

describe('a hidden child', () => {
  it.each(Object.keys(REPLACE))('is in its slot when %s asks for its new name', (op) => {
    type Input = Parameters<NonNullable<Any['renameChild']>>[0];
    const asked: Input[] = [];
    const strategy = {
      ...(stripStrategy as Any),
      renameChild: (input: Input) => {
        asked.push(input);
        return {};
      },
    } as Any;
    const { s, host } = build({ strategy, children: { ...ROW, b: { key: 'kept' }, d: {} } });
    for (const pane of ['a', 'b', 'c']) s.hideNode(id(pane));

    REPLACE[op]!(s, id('b'));

    const { items, hidden } = asked[0]!;
    expect(items.map((item) => [item.id, item.placement?.key])).toEqual([
      ['b', 'kept'],
      ['d', undefined],
    ]);
    expect(hidden?.map(({ id, before }) => [id, before])).toEqual([
      ['a', 0],
      ['b', 0],
      ['c', 1],
    ]);
    host.destroy();
  });

  it.each([
    ['bare', stackStrategy as Any],
    ['in floating', floatingOver(stackStrategy)],
    ['in a page', pageStrategy(stackStrategy) as Any],
  ])('leaves the stack on the tab it shows when split ahead of it, %s', (_name, strategy) => {
    const { s, host } = build({ strategy, children: ROW });
    s.hideNode(id('a'));
    const tabs = () => [...host.layout().placements.keys()];
    expect(tabs()).toEqual(['b']);

    REPLACE.split!(s, id('a'));
    expect(tabs()).toEqual(['b']);

    s.showNode(id('a'));
    s.unsplit(id('w'));
    expect(tabs()).toEqual(['b']);
    host.destroy();
  });

  it.each(Object.entries(REPLACE))(
    '%s leaves its zoom dormant in a wrapped row',
    (_op, replace) => {
      const { s, host } = build(KEEPERS['strip in desktop']!);
      s.hideNode(id('b'));
      const drawn = () => [...host.layout().placements.keys()].sort();
      expect(drawn()).toEqual(['a', 'c']);

      replace(s, id('b'));

      expect(s.truth.getNode(Z)?.container?.config).toEqual({ inner: { zoom: 'b' } });
      expect(drawn()).toEqual(['a', 'c', 'w']);
      host.destroy();
    },
  );
});

describe('a pane other panes are anchored to, or fill', () => {
  it.each(Object.entries(REPLACE))('%s keeps them where they were', (_op, replace) => {
    const { s, host } = build({
      strategy: floatingOver(stripStrategy),
      config: { axis: 'x', fill: true, snap: 'fill' },
      state: { at: { f: at.f, g: at.g } },
      children: { a: {}, b: {}, f: { floating: true }, g: { floating: true } },
    });
    const before = host.layout().placements;
    replace(s, id('b'));
    const after = host.layout().placements;
    expect(after.get(id('f'))).toEqual(before.get(id('f')));
    expect(before.get(id('f'))).toBeDefined();
    expect(after.get(id('g'))).toEqual(before.get(id('g')));
    expect(before.get(id('g'))).toBeDefined();
    host.destroy();
  });
});
