import { act, cleanup, render } from '@testing-library/react';
import { memo } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { focusHost } from '../focus/strategy-visibility.js';
import {
  asNodeId,
  ContainerHost,
  collapse,
  createNode,
  desktopStrategy,
  floatingStrategy,
  type NodeId,
  pageStrategy,
  runStrategyForContainer,
  Store,
  stackStrategy,
} from '../index.js';
import { withDropOutcome } from '../test-utils/drop-outcome.js';
import { Container } from './Container.js';
import { useStack } from './dnd/useStack.js';
import { type LayoutInfo, LayoutScope } from './LayoutContext.js';
import { Provider } from './Provider.js';
import { StrategyRegistryProvider } from './strategies.js';

afterEach(cleanup);

const id = (s: string) => asNodeId(s);
const floatingStack = floatingStrategy(stackStrategy);
const pagedStack = pageStrategy(stackStrategy);
const desktopStack = desktopStrategy(stackStrategy);
const customStack = {
  ...stackStrategy,
  shownChildren: ({ items }: Parameters<NonNullable<typeof stackStrategy.shownChildren>>[0]) =>
    items.slice(-1).map(({ id }) => id),
};

function seeded(config: Record<string, unknown> = {}): Store {
  const s = new Store();
  s.registerNode(
    createNode({ kind: 'group', container: { strategyId: 'stack', config }, id: id('s1') }),
  );
  for (const [p, title] of [
    ['a', 'Alpha'],
    ['b', 'Beta'],
  ] as const) {
    s.registerNode(createNode({ kind: 'panel', id: id(p), parentId: id('s1'), meta: { title } }));
    s.showNode(id(p));
  }
  return s;
}

function mount(
  store: Store,
  channels?: Map<NodeId, Record<string, number>>,
  layout?: Pick<LayoutInfo, 'previewSourceId' | 'placements' | 'containerId' | 'pageMembers'>,
) {
  const seen: { current: ReturnType<typeof useStack> | null } = { current: null };
  const Probe = memo(function Probe() {
    seen.current = useStack(id('s1'));
    return null;
  });
  render(
    <Provider store={store}>
      <StrategyRegistryProvider
        strategies={{
          stack: stackStrategy as never,
          'floating-stack': floatingStack as never,
          'paged-stack': pagedStack as never,
          'desktop-stack': desktopStack as never,
          'custom-stack': customStack as never,
        }}
      >
        {channels || layout ? (
          <LayoutScope
            value={{
              containerId: id('s1'),
              placements: new Map(),
              unplaced: [],
              settleMs: 0,
              ...(channels ? { channels } : {}),
              ...layout,
            }}
          >
            <Probe />
          </LayoutScope>
        ) : (
          <Probe />
        )}
      </StrategyRegistryProvider>
    </Provider>,
  );
  return seen;
}

const band = { bandX: 0, bandY: 0, bandW: 300, bandH: 24 };

describe('useStack', () => {
  it('reports tabs in childOrder, titled from meta', () => {
    const seen = mount(seeded());
    expect(seen.current?.tabs).toEqual([
      { id: id('a'), title: 'Alpha' },
      { id: id('b'), title: 'Beta' },
    ]);
  });

  it('defaults activeId to the first child', () => {
    expect(mount(seeded()).current?.activeId).toBe(id('a'));
  });

  it('keeps the body tab selected when a sibling is a same-stack split placeholder', () => {
    const state = mount(seeded({ activeId: 'b' }), undefined, {
      previewSourceId: id('a'),
      placements: new Map([
        [id('a'), { x: 0, y: 24, z: 0, w: 100, h: 80 }],
        [id('b'), { x: 100, y: 24, z: 0, w: 200, h: 80 }],
      ]),
    }).current;
    expect(state?.activeId).toBe(id('b'));
  });

  it('leaves the real tabs unselected when the only placed child is an incoming preview', () => {
    const incoming = id('incoming');
    const state = mount(seeded({ activeId: 'b' }), undefined, {
      previewSourceId: incoming,
      placements: new Map([[incoming, { x: 0, y: 24, z: 0, w: 300, h: 80 }]]),
    }).current;
    expect(state?.tabs.map((tab) => tab.id)).toEqual([id('a'), id('b')]);
    expect(state?.activeId).toBeUndefined();
  });

  it('reports the incoming preview band even when the stack has no committed tabs', () => {
    const store = seeded();
    store.unregisterNode(id('a'));
    store.unregisterNode(id('b'));
    const incoming = id('incoming');
    const state = mount(store, new Map([[incoming, { ...band, bandH: 30 }]]), {
      previewSourceId: incoming,
      placements: new Map([[incoming, { x: 0, y: 30, z: 0, w: 300, h: 80 }]]),
    }).current;
    expect(state?.tabs).toEqual([]);
    expect(state?.band?.h).toBe(30);
  });

  it('keeps a nested stack selection while the enclosing layout previews a drop', () => {
    const incoming = id('incoming');
    const state = mount(
      seeded({ activeId: 'b' }),
      new Map([
        [incoming, band],
        [id('a'), band],
      ]),
      {
        containerId: id('outer'),
        previewSourceId: incoming,
        placements: new Map([[incoming, { x: 0, y: 24, z: 0, w: 300, h: 80 }]]),
      },
    ).current;
    expect(state?.activeId).toBe(id('b'));
    expect(state?.band).toBeUndefined();
  });

  it('reports the configured activeId', () => {
    expect(mount(seeded({ activeId: 'b' })).current?.activeId).toBe(id('b'));
  });

  it('uses the next visible tab and its band when the first child is hidden', () => {
    const store = seeded({ activeId: 'a' });
    store.hideNode(id('a'));
    const state = mount(store, new Map([[id('b'), band]])).current;
    expect(state?.tabs.map((tab) => tab.id)).toEqual([id('b')]);
    expect(state?.activeId).toBe(id('b'));
    expect(state?.band?.h).toBe(24);
  });

  it('reports the zoomed tab while the stack shows it', () => {
    expect(mount(seeded({ activeId: 'a', zoom: 'b' })).current?.activeId).toBe(id('b'));
  });

  it('reports the regular active tab when the zoom target is collapsed', async () => {
    const store = new Store({ collapsePolicy: collapse() });
    store.registerNode(
      createNode({
        id: id('s1'),
        kind: 'group',
        container: { strategyId: 'stack', config: { activeId: 'a', zoom: 'b' } },
      }),
    );
    store.registerNode(createNode({ id: id('a'), kind: 'panel', parentId: id('s1') }));
    store.registerNode(
      createNode({
        id: id('b'),
        kind: 'group',
        parentId: id('s1'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('a'));
    store.showNode(id('b'));
    const seen = mount(store);
    expect(seen.current?.activeId).toBe(id('a'));
    await act(async () => {
      store.registerNode(createNode({ id: id('content'), kind: 'panel', parentId: id('b') }));
      store.showNode(id('content'));
    });
    expect(seen.current?.activeId).toBe(id('b'));
  });

  it('selects the tab the host draws under drag-dependent collapse', async () => {
    const store = new Store({ collapsePolicy: ({ drag }) => (drag ? { extent: 20 } : null) });
    const stack = id('s1');
    const tab = id('b');
    store.registerNode(
      createNode({
        id: stack,
        kind: 'group',
        container: { strategyId: 'stack', config: { activeId: 'a', zoom: 'b' } },
      }),
    );
    store.registerNode(createNode({ id: id('a'), kind: 'panel', parentId: stack }));
    store.registerNode(
      createNode({
        id: tab,
        kind: 'group',
        parentId: stack,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('a'));
    store.showNode(tab);
    const host = new ContainerHost(store, stack, new Map([['stack', stackStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    try {
      const seen = mount(store);
      expect(host.layout().placements.has(tab)).toBe(true);
      expect(seen.current?.activeId).toBe(tab);
      await act(async () => host.setDrag({ ids: [id('source')], accepts: () => false }));
      expect(host.layout().placements.has(id('a'))).toBe(true);
      expect(seen.current?.activeId).toBe(id('a'));
    } finally {
      host.destroy();
    }
  });

  it('reports the first child when activeId names one that has left', () => {
    // Matches the strategy's own fallback, so the model and the body agree.
    expect(mount(seeded({ activeId: 'gone' })).current?.activeId).toBe(id('a'));
  });

  it('activate writes the config and the next render reports it', async () => {
    const store = seeded();
    const seen = mount(store);
    // The store notifies on a microtask, so the sync form of `act` returns
    // before React has re-rendered.
    await act(async () => {
      seen.current?.activate(id('b'));
    });
    expect(store.getNode(id('s1'))?.container?.config).toMatchObject({ activeId: id('b') });
    expect(seen.current?.activeId).toBe(id('b'));
  });

  it('activate switches tabs on a stack locked against rearrangement', async () => {
    const store = seeded();
    store.setLock(id('s1'), { arrange: true });
    const seen = mount(store);
    await act(async () => {
      seen.current?.activate(id('b'));
    });
    expect(seen.current?.activeId).toBe(id('b'));
  });

  it('activate is a no-op for an id that is not a child', () => {
    const store = seeded();
    const seen = mount(store);
    const before = store.getNode(id('s1'))?.container?.config;
    act(() => seen.current?.activate('elsewhere' as NodeId));
    expect(store.getNode(id('s1'))?.container?.config).toBe(before);
  });

  it('reports the band from the stack layout in scope', () => {
    const channels = new Map([
      [id('a'), band],
      [id('b'), band],
    ]);
    expect(mount(seeded(), channels).current?.band).toEqual({ x: 0, y: 0, z: 0, w: 300, h: 24 });
  });

  it('finds the placed tab and its band when a floating pane comes first', () => {
    const store = seeded({ inner: { activeId: 'b' } });
    store.setStrategy(id('s1'), 'floating-stack');
    store.patchPlacement(id('a'), { floating: true });
    const state = mount(store, new Map([[id('b'), band]]), {
      placements: new Map([
        [id('a'), { x: 0, y: 24, z: 1, w: 120, h: 80 }],
        [id('b'), { x: 0, y: 24, z: 0, w: 300, h: 80 }],
      ]),
    }).current;
    expect(state?.activeId).toBe(id('b'));
    expect(state?.tabs.map(({ id }) => id)).toEqual(['b']);
    expect(state?.band).toMatchObject({ w: 300, h: 24 });
  });

  it('reads the inner stack selection outside the layout scope', async () => {
    const store = seeded({ inner: { activeId: 'b' } });
    store.setStrategy(id('s1'), 'floating-stack');
    const seen = mount(store);
    expect(seen.current?.activeId).toBe(id('b'));
    await act(async () => seen.current?.activate(id('a')));
    expect(seen.current?.activeId).toBe(id('a'));
  });

  it('reads the assigned page and activates tabs on any page outside layout scope', async () => {
    const store = seeded({ pages: 3, inner: { activeId: 'c', headerSize: 24, fallback: 'prev' } });
    const stack = id('s1');
    const second = id('b');
    const third = id('c');
    store.setStrategy(stack, 'paged-stack');
    store.patchPlacement(second, { page: 1 });
    store.registerNode(createNode({ id: third, parentId: stack, placement: { page: 1 } }));
    store.showNode(third);
    store.setContainerState(stack, { page: 1 });
    const seen = mount(store);
    expect(seen.current?.tabs.map(({ id }) => id)).toEqual([second, third]);
    expect(seen.current?.activeId).toBe(third);
    await act(async () => seen.current?.activate(second));
    expect(store.getNode(stack)?.container?.config).toEqual({
      pages: 3,
      inner: { activeId: second, headerSize: 24, fallback: 'prev' },
    });
    expect(seen.current?.activeId).toBe(second);
    await act(async () => seen.current?.activate(id('a')));
    expect(store.getContainerState(stack)).toMatchObject({ page: 0 });
    expect(seen.current?.activeId).toBe(id('a'));
    await act(async () => seen.current?.activate(second));
    expect(seen.current?.activeId).toBe(second);
    await act(async () => store.hideNode(second));
    expect(store.getNode(stack)?.container?.config).toMatchObject({ inner: { activeId: third } });
    expect(seen.current?.activeId).toBe(third);
    await act(async () => store.setContainerState(stack, { page: 2 }));
    expect(seen.current?.activeId).toBeUndefined();
    expect(seen.current?.tabs).toEqual([]);
  });

  it('updates a memoized external tab model when the parent changes membership rules', async () => {
    const store = seeded({ minimize: 'shade', inner: { activeId: 'a' } });
    store.setStrategy(id('s1'), 'desktop-stack');
    store.patchPlacement(id('a'), { icon: true });
    store.patchPlacement(id('b'), { minimized: true });
    const seen = mount(store);
    expect(seen.current?.tabs.map(({ id }) => id)).toEqual(['a']);
    await act(async () => store.updateContainerConfig(id('s1'), { minimize: 'icon' }));
    expect(seen.current?.activeId).toBe('a');
    expect(seen.current?.tabs.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('reads the registered stack selection outside its layout scope', () => {
    const store = seeded();
    store.setStrategy(id('s1'), 'custom-stack');
    expect(mount(store).current?.activeId).toBe('b');
  });

  it('selects a tab admitted by another rendering of the same stack', async () => {
    const store = seeded();
    const stack = id('s1');
    const strategies = new Map([['stack', stackStrategy as never]]);
    const first = new ContainerHost(store, stack, strategies, {
      includeChild: (child) => child.id === 'a',
    });
    const second = new ContainerHost(store, stack, strategies, {
      includeChild: (child) => child.id === 'b',
    });
    first.setViewport({ w: 300, h: 200 });
    second.setViewport({ w: 300, h: 200 });
    try {
      const seen = mount(store);
      expect(seen.current?.tabs.map(({ id }) => id)).toEqual(['b']);
      await act(async () => seen.current?.activate(id('a')));
      expect(store.truth.getNode(stack)?.container?.config).toMatchObject({ activeId: 'a' });
      expect(seen.current?.tabs.map(({ id }) => id)).toEqual(['b']);
    } finally {
      second.destroy();
      first.destroy();
    }
  });

  it('updates external tabs after a headless viewport redraw', async () => {
    const store = seeded();
    const stack = id('s1');
    const strategy = {
      ...stackStrategy,
      layout: (input: Parameters<typeof stackStrategy.layout>[0]) =>
        stackStrategy.layout({
          ...input,
          options: { ...input.options, activeId: input.container.w < 200 ? 'b' : 'a' },
        }),
    };
    const draw = (w: number) =>
      runStrategyForContainer(store, stack, { w, h: 160 }, strategy, undefined);
    draw(300);
    const seen = mount(store);
    expect(seen.current?.activeId).toBe('a');
    await act(async () => {
      draw(150);
    });
    expect(seen.current?.activeId).toBe('b');
    const unchanged = seen.current;
    await act(async () => {
      draw(150);
    });
    expect(seen.current).toBe(unchanged);
  });

  it('selects the current flowed page inside and outside the layout scope', async () => {
    const store = seeded({ mode: 'flowed' });
    const stack = id('s1');
    store.setStrategy(stack, 'paged-stack');
    const first = { page: 0, inner: undefined };
    store.setContainerState(stack, first);
    const drawn = runStrategyForContainer(store, stack, { w: 300, h: 160 }, pagedStack, first);
    const scoped = mount(store, new Map(drawn.channels), { placements: drawn.placements });
    const external = mount(store);
    expect(scoped.current?.tabs.map(({ id }) => id)).toEqual(['a']);
    expect(scoped.current?.activeId).toBe('a');
    expect(external.current?.tabs.map(({ id }) => id)).toEqual(['a']);
    await act(async () => store.setContainerState(stack, { ...first, page: 1 }));
    expect(external.current?.tabs.map(({ id }) => id)).toEqual(['b']);
    expect(external.current?.activeId).toBe('b');
  });

  it.each(['assigned', 'flowed'])('uses the inner flowed page inside a %s pager', (mode) => {
    const store = seeded({ mode, inner: { mode: 'flowed' } });
    const stack = id('s1');
    const nested = pageStrategy(pagedStack);
    store.setStrategy(stack, 'nested-stack');
    const drawn = runStrategyForContainer(
      store,
      stack,
      { w: 300, h: 160 },
      nested as never,
      undefined,
    );
    expect(drawn.placements.has(id('a'))).toBe(true);
    expect(drawn.placements.has(id('b'))).toBe(false);
    expect(mount(store).current?.tabs.map(({ id }) => id)).toEqual(['a']);
  });

  it('keeps an incoming preview on its own flowed page inside an assigned pager', () => {
    const store = seeded({ inner: { mode: 'flowed' } });
    const stack = id('s1');
    const incoming = id('incoming');
    const from = id('from');
    store.registerNode(
      createNode({ id: from, kind: 'zone', container: { strategyId: 'stack', config: {} } }),
    );
    store.registerNode(createNode({ id: incoming, kind: 'panel', parentId: from }));
    store.showNode(incoming);
    const nested = pageStrategy(pagedStack);
    const registry = new Map([['nested-stack', nested as never]]);
    store.setStrategy(stack, 'nested-stack');
    const host = new ContainerHost(store, stack, registry);
    try {
      host.setViewport({ w: 300, h: 160 });
      host.setPreview(
        withDropOutcome(
          store,
          stack,
          { insertId: incoming, insertIndex: 0, cursor: { x: 10, y: 50 } },
          registry,
        ),
      );
      const drawn = host.layout();
      expect(drawn.isPreview).toBe(true);
      expect(drawn.pageMembers).toEqual(new Set([incoming]));
      expect(drawn.placements.has(incoming)).toBe(true);
      const seen = mount(store, new Map(drawn.channels), {
        placements: drawn.placements,
        pageMembers: drawn.pageMembers!,
        previewSourceId: incoming,
      });
      expect(seen.current?.tabs).toEqual([]);
    } finally {
      host.destroy();
    }
  });

  it('reports each tab its own bar under stacked tabs', () => {
    const channels = new Map([
      [id('a'), { ...band, bandH: 48, tabX: 0, tabY: 0, tabW: 300, tabH: 24 }],
      [id('b'), { ...band, bandH: 48, tabX: 0, tabY: 24, tabW: 300, tabH: 24 }],
    ]);
    const tabs = mount(seeded(), channels).current?.tabs;
    expect(tabs?.map((t) => t.bar)).toEqual([
      { x: 0, y: 0, z: 0, w: 300, h: 24 },
      { x: 0, y: 24, z: 0, w: 300, h: 24 },
    ]);
  });

  it('selects the same tab as the host when the strategy uses hidden slots', () => {
    const store = seeded();
    store.registerNode(createNode({ kind: 'panel', id: id('c'), parentId: id('s1') }));
    store.showNode(id('c'));
    store.hideNode(id('b'));
    const strategy = {
      ...stackStrategy,
      layout: (input: Parameters<typeof stackStrategy.layout>[0]) =>
        stackStrategy.layout({
          ...input,
          options: { ...input.options, activeId: input.items[input.hidden?.[0]?.before ?? 0]?.id },
        }),
    };
    const host = new ContainerHost(store, id('s1'), new Map([['stack', strategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    try {
      expect(host.layout().placements.has(id('c'))).toBe(true);
      expect(mount(store).current?.activeId).toBe(id('c'));
    } finally {
      host.destroy();
    }
  });

  it('uses the same explicit null state as the host', () => {
    const store = seeded();
    store.setContainerState(id('s1'), null);
    const strategy = {
      ...stackStrategy,
      initialState: () => ({}),
      layout: (input: Parameters<typeof stackStrategy.layout>[0]) =>
        stackStrategy.layout({
          ...input,
          options: { ...input.options, activeId: input.state === null ? 'b' : 'a' },
        }),
    };
    const host = new ContainerHost(store, id('s1'), new Map([['stack', strategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    try {
      expect(host.layout().placements.has(id('b'))).toBe(true);
      expect(mount(store).current?.activeId).toBe(id('b'));
    } finally {
      host.destroy();
    }
  });

  it('follows the host of a stack it draws outside of', async () => {
    const store = seeded();
    const seen = mount(store);
    const showsLastWhenShort = {
      ...stackStrategy,
      layout: (input: Parameters<typeof stackStrategy.layout>[0]) =>
        stackStrategy.layout({
          ...input,
          options: { ...input.options, activeId: input.container.h < 100 ? 'b' : 'a' },
        }),
    };
    const strategies = new Map([['stack', showsLastWhenShort as never]]);
    const host = new ContainerHost(store, id('s1'), strategies);
    await act(async () => host.setViewport({ w: 200, h: 200 }));
    expect(seen.current?.activeId).toBe(id('a'));
    await act(async () => host.setViewport({ w: 200, h: 40 }));
    expect(seen.current?.activeId).toBe(id('b'));
    const taller = new ContainerHost(store, id('s1'), strategies);
    await act(async () => taller.setViewport({ w: 200, h: 200 }));
    expect(seen.current?.activeId).toBe(id('a'));
    await act(async () => taller.destroy());
    expect(seen.current?.activeId).toBe(id('b'));
    host.destroy();
  });

  it.each([
    ['stack', { activeId: 'b', headerSize: 24 }],
    ['floating-stack', { inner: { activeId: 'b', headerSize: 24 } }],
    ['paged-stack', { inner: { activeId: 'b', headerSize: 24 } }],
  ])('selects one tab in and out of scope when a %s has no room for its body', (name, config) => {
    const store = seeded(config);
    store.setStrategy(id('s1'), name);
    const strategy = { 'floating-stack': floatingStack, 'paged-stack': pagedStack }[name];
    const host = new ContainerHost(
      store,
      id('s1'),
      new Map([[name, (strategy ?? stackStrategy) as never]]),
    );
    host.setViewport({ w: 300, h: 24 });
    const { placements, channels } = host.layout();
    expect(placements.get(id('b'))?.h).toBe(0);
    const scoped = mount(store, new Map(channels), { placements }).current;
    const external = mount(store).current;
    expect(scoped?.activeId).toBe(id('b'));
    expect(external?.activeId).toBe(id('b'));
    expect(external?.tabs.map((tab) => tab.id)).toEqual(scoped?.tabs.map((tab) => tab.id));
    host.destroy();
  });

  describe('with views that disagree about which children are tabs', () => {
    const PLAIN = { stack: stackStrategy as never };
    const FLOATING = { stack: floatingStack as never };
    type Model = ReturnType<typeof useStack>;

    function Strip({ name, models }: { name: string; models: Map<string, Model> }) {
      models.set(name, useStack(id('s1')));
      return null;
    }

    function floatingFirstTab() {
      const store = seeded();
      store.registerNode(createNode({ kind: 'panel', id: id('c'), parentId: id('s1') }));
      store.showNode(id('c'));
      store.patchPlacement(id('a'), { floating: true });
      return store;
    }

    const tabsOf = (model: Model | undefined) => model?.tabs.map((tab) => tab.id);

    it.each([
      ['plain', 'floating'],
      ['floating', 'plain'],
    ])('describes the view each strip is inside, with %s mounted before %s', async (...order) => {
      const store = floatingFirstTab();
      const models = new Map<string, Model>();
      const strategies: Record<string, typeof PLAIN> = { plain: PLAIN, floating: FLOATING };
      const views = (names: string[]) => (
        <Provider store={store}>
          {names.map((name) => (
            <StrategyRegistryProvider key={name} strategies={strategies[name]!}>
              <Container
                parentId={id('s1')}
                viewport={{ w: 300, h: 200 }}
                overlay={<Strip name={name} models={models} />}
              />
            </StrategyRegistryProvider>
          ))}
        </Provider>
      );
      const { rerender } = render(views(order.slice(0, 1)));
      await act(async () => rerender(views(order)));

      expect(tabsOf(models.get('plain'))).toEqual(['a', 'b', 'c']);
      expect(models.get('plain')?.activeId).toBe('a');
      expect(tabsOf(models.get('floating'))).toEqual(['b', 'c']);
      expect(models.get('floating')?.activeId).toBe('b');

      const config = () => store.getNode(id('s1'))?.container?.config;
      await act(async () => models.get('plain')?.activate(id('c')));
      expect(models.get('plain')?.activeId).toBe('c');
      await act(async () => models.get('floating')?.activate(id('a')));
      expect(config()).toEqual({ activeId: 'c' });
      await act(async () => models.get('plain')?.activate(id('a')));
      expect(config()).toEqual({ activeId: 'a' });
      expect(models.get('plain')?.activeId).toBe('a');
      // Every strip has rendered again since the last view mounted.
      expect(tabsOf(models.get('plain'))).toEqual(['a', 'b', 'c']);
      expect(tabsOf(models.get('floating'))).toEqual(['b', 'c']);
      expect(models.get('floating')?.activeId).toBe('b');
    });

    it.each([
      ['plain', PLAIN, FLOATING, ['a', 'b', 'c']],
      ['floating', FLOATING, PLAIN, ['b', 'c']],
    ])(
      'activates the tabs of a mounted %s view from a strip under another registry',
      async (_name, mounted, strips, listed) => {
        const store = floatingFirstTab();
        const models = new Map<string, Model>();
        render(
          <Provider store={store}>
            <StrategyRegistryProvider strategies={strips}>
              <Strip name="external" models={models} />
            </StrategyRegistryProvider>
            <StrategyRegistryProvider strategies={mounted}>
              <Container parentId={id('s1')} viewport={{ w: 300, h: 200 }} />
            </StrategyRegistryProvider>
          </Provider>,
        );
        await act(async () => {});
        expect(tabsOf(models.get('external'))).toEqual(listed);
        for (const tab of [...listed].reverse()) {
          await act(async () => models.get('external')?.activate(id(tab)));
          expect(models.get('external')?.activeId).toBe(tab);
        }
        const before = store.getNode(id('s1'))?.container?.config;
        await act(async () => models.get('external')?.activate(id('a')));
        expect(models.get('external')?.activeId).toBe(listed[0]);
        expect(store.getNode(id('s1'))?.container?.config).toEqual(before);
      },
    );
  });

  it('reports no band outside the stack layout', () => {
    const elsewhere = new Map([[id('other'), band]]);
    expect(mount(seeded(), elsewhere).current?.band).toBeUndefined();
    expect(mount(seeded()).current?.band).toBeUndefined();
  });
});

it('watches the host for the published render mode through a held change in either direction', () => {
  const store = new Store({ throttle: { notifyMs: 20, dwell: { lifecycle: 100 } } });
  const parent = id('s1');
  const a = id('a');
  const b = id('b');
  store.registerNode(
    createNode({
      id: parent,
      container: { strategyId: 'stack', config: { activeId: b } },
    }),
  );
  for (const child of [a, b]) {
    store.registerNode(createNode({ id: child, parentId: parent }));
    store.showNode(child);
  }
  store.flushNow();
  const measured = new ContainerHost(store, parent, new Map([['stack', stackStrategy]]));
  measured.setViewport({ w: 300, h: 100 });
  let admitted = a;
  const latest = new ContainerHost(store, parent, new Map(), {
    includeChild: (node) => node.id === admitted,
  });
  const model = mount(store);
  expect(model.current?.activeId).toBe(b);

  act(() => {
    store.showNode(parent);
    store.setHints(parent, { render: 'flow' });
    measured.setViewport({ w: 320, h: 100 });
  });
  expect(model.current?.activeId).toBe(b);
  act(() => store.flushNow());
  expect(model.current?.activeId).toBe(a);

  // An input change on the newly chosen host must reach the external strip.
  act(() => {
    admitted = b;
    latest.setPointer({ x: 1, y: 1 });
  });
  expect(model.current?.activeId).toBe(b);
  act(() => {
    store.hideNode(parent);
    store.setHints(parent, { render: 'placed' });
    admitted = a;
    latest.setPointer(null);
  });
  expect(model.current?.activeId).toBe(a);
  act(() => store.flushNow());
  expect(model.current?.activeId).toBe(b);
  latest.destroy();
  measured.destroy();
});

it('updates an external stack when its host filter reads changed metadata', async () => {
  const store = seeded();
  const flag = id('flag');
  store.registerNode(createNode({ id: flag, meta: { tab: 'a' } }));
  const host = new ContainerHost(store, id('s1'), new Map([['stack', stackStrategy as never]]), {
    includeChild: (child) => child.id === store.published.getNode(flag)?.meta?.tab,
  });
  host.setViewport({ w: 300, h: 200 });
  try {
    host.layout();
    const seen = mount(store);
    expect(seen.current?.tabs.map((tab) => tab.id)).toEqual(['a']);
    const initial = focusHost(store, id('s1'))!.inputs();
    await act(async () => store.setMeta(flag, { unrelated: true }));
    expect(focusHost(store, id('s1'))!.inputs()).toBe(initial);
    await act(async () => {
      expect(() =>
        store.transact(() => {
          store.setMeta(flag, { tab: 'b' });
          throw new Error('roll back filter');
        }),
      ).toThrow('roll back filter');
    });
    expect(seen.current?.tabs.map((tab) => tab.id)).toEqual(['a']);
    await act(async () => store.transact(() => store.setMeta(flag, { tab: 'b' })));
    expect(seen.current?.tabs.map((tab) => tab.id)).toEqual(['b']);
    expect(seen.current?.activeId).toBe('b');
    await act(async () => store.setMeta(flag, { tab: 'a' }));
    expect(seen.current?.tabs.map((tab) => tab.id)).toEqual(['a']);
  } finally {
    host.destroy();
  }
});
