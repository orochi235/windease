import { describe, expect, it } from 'vitest';
import {
  type CollapsePolicy,
  collapse,
  isEmptyContainer,
  projectContainerDeparture,
  projectedDepartureState,
  resolveCollapse,
  stay,
} from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { beforePromotion, projectDeparture } from './drop-departure.js';
import { pageStrategy } from './layout/page.js';
import { stackStrategy } from './layout/stack.js';

import { stripStrategy } from './layout/strip/index.js';
import type { LayoutStrategy, StrategyRegistry } from './layout-types.js';
import { asNodeId, type ContainerCap } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { shownChildren } from './showing.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';

const ROOT = asNodeId('root');
const SIDE = asNodeId('side');
const MAIN = asNodeId('main');
const PANEL = asNodeId('panel');

/** root ▸ [side (a group, holding `panel` unless `empty`), main]. */
function scene(
  policy?: CollapsePolicy,
  {
    empty = true,
    clock,
    strategies,
  }: { empty?: boolean; clock?: FakeClock; strategies?: StrategyRegistry } = {},
) {
  const store = new Store({
    ...(strategies ? { strategies } : {}),
    ...(policy ? { collapsePolicy: policy } : {}),
    ...(clock ? { clock, throttle: { notifyMs: 100 } } : {}),
  });
  store.registerNode(
    createNode({ kind: 'zone', id: ROOT, container: { strategyId: 'strip', config: {} } }),
  );
  store.registerNode(
    createNode({
      kind: 'group',
      id: SIDE,
      parentId: ROOT,
      container: { strategyId: 'strip', config: { axis: 'y' } },
    }),
  );
  store.registerNode(createNode({ kind: 'panel', focus: true, id: MAIN, parentId: ROOT }));
  for (const id of [ROOT, SIDE, MAIN]) store.showNode(id);
  if (!empty) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: PANEL, parentId: SIDE }));
    store.showNode(PANEL);
  }
  return store;
}

it('settles foreign pins before a collapse policy reads the source strip', () => {
  const from = asNodeId('source-strip');
  const shrinking = asNodeId('shrinking');
  const pinned = asNodeId('pinned');
  const ordinary = asNodeId('ordinary');
  const store = scene(({ getNode }) => ({
    extent: getNode(from)?.container?.childOrder[0] === ordinary ? 24 : 0,
  }));
  store.registerNode(createNode({ id: from, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(
    createNode({
      id: shrinking,
      parentId: from,
      container: { strategyId: 'strip', config: {}, autoPrune: true },
    }),
  );
  store.registerNode(createNode({ id: PANEL, parentId: shrinking }));
  for (const id of [pinned, ordinary]) store.registerNode(createNode({ id, parentId: from }));
  for (const id of [from, shrinking, PANEL, pinned, ordinary]) store.showNode(id);
  store.setPinned(pinned, 1);

  const { removed, replacement } = projectDeparture(store.truth, PANEL, ROOT);
  const prospective = resolveCollapse(store.truth, { id: SIDE }, removed, replacement);
  store.moveNode(PANEL, ROOT);

  expect(store.truth.getContainerView(from)?.childOrder).toEqual([ordinary, pinned]);
  expect(prospective).toEqual({ extent: 24 });
  expect(resolveCollapse(store.truth, { id: SIDE })).toEqual(prospective);
});

it('transfers an active tab to the tray it promotes before running collapse policy', () => {
  const stack = asNodeId('stack');
  const group = asNodeId('group');
  const tray = asNodeId('tray');
  const store = scene(({ id, parentId, getNode }) => {
    const parent = parentId ? getNode(parentId) : undefined;
    const config = parent?.container?.config as { activeId?: string } | undefined;
    return { extent: config?.activeId === id ? 24 : 0 };
  });
  store.registerNode(
    createNode({ id: stack, container: { strategyId: 'stack', config: { activeId: group } } }),
  );
  store.registerNode(
    createNode({
      id: group,
      parentId: stack,
      container: { strategyId: 'strip', config: {}, autoUnsplit: true },
    }),
  );
  store.registerNode(createNode({ id: PANEL, parentId: group }));
  store.registerNode(
    createNode({ id: tray, parentId: group, container: { strategyId: 'strip', config: {} } }),
  );
  for (const id of [stack, group, PANEL, tray]) store.showNode(id);

  const { removed, replacement } = projectDeparture(store.truth, PANEL, ROOT);
  const prospective = resolveCollapse(store.truth, { id: tray }, removed, replacement);
  store.moveNode(PANEL, ROOT);

  expect(store.truth.getParent(tray)?.id).toBe(stack);
  expect(prospective).toEqual({ extent: 24 });
  expect(resolveCollapse(store.truth, { id: tray })).toEqual(prospective);
});

describe('a policy reading the parent an unsplit lifts a pane into', () => {
  const PARENT = asNodeId('parent');
  const GROUP = asNodeId('group');
  const TRAY = asNodeId('tray');
  const OTHER = asNodeId('other');

  /** parent ▸ [group ▸ [panel, tray], other]; `tray` is empty. */
  function lifting(
    strategyId: 'stack' | 'strip' | 'moded',
    config: object,
    policy: CollapsePolicy,
    strategies?: StrategyRegistry,
  ) {
    const store = scene(policy, strategies ? { strategies } : {});
    store.registerNode(createNode({ id: PARENT, container: { strategyId, config } }));
    store.registerNode(
      createNode({
        id: GROUP,
        parentId: PARENT,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    store.registerNode(createNode({ id: PANEL, parentId: GROUP }));
    store.registerNode(
      createNode({ id: TRAY, parentId: GROUP, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: OTHER, parentId: PARENT }));
    for (const id of [PARENT, GROUP, PANEL, TRAY, OTHER]) store.showNode(id);
    return store;
  }
  /** The tray's extent as projected, and once `panel` has moved out. */
  function extents(store: Store) {
    const { removed, replacement } = projectDeparture(store.truth, PANEL, ROOT);
    const projected = resolveCollapse(store.truth, { id: TRAY }, removed, replacement);
    store.moveNode(PANEL, ROOT);
    expect(store.truth.getParent(TRAY)?.id).toBe(PARENT);
    return [projected, resolveCollapse(store.truth, { id: TRAY })];
  }
  const opensWhen =
    (test: (container: ContainerCap) => boolean): CollapsePolicy =>
    ({ parentId, getNode }) => {
      const container = parentId && getNode(parentId)?.container;
      return { extent: container && test(container) ? 40 : 0 };
    };

  it('finds the lifted pane in the tabs the stack goes back to', () => {
    const store = lifting(
      'stack',
      { fallback: 'recent', activeId: GROUP },
      opensWhen(({ recentIds }) => recentIds?.[0] === TRAY),
    );
    store.updateContainerConfig(PARENT, { activeId: OTHER });
    expect(store.truth.getNode(PARENT)?.container?.recentIds).toEqual([GROUP]);
    const shown = () =>
      shownChildren(store.truth, store.truth.getNode(PARENT)!, {
        departing: PANEL,
        removeSlot: true,
      });
    expect(shown()).toEqual(new Set([OTHER]));
    expect(extents(store)).toEqual([{ extent: 40 }, { extent: 40 }]);
  });

  it('finds the lifted pane active where the saved tab is gone', () => {
    const store = lifting(
      'stack',
      { activeId: 'gone' },
      opensWhen(({ config }) => (config as { activeId?: string }).activeId === TRAY),
    );
    expect(extents(store)).toEqual([{ extent: 40 }, { extent: 40 }]);
  });

  it('finds the tab a stack falls back to when its active one leaves', () => {
    const configs: unknown[] = [];
    const store = scene(({ id, getNode }) => {
      const parent = getNode(PARENT)?.container;
      if (id === TRAY) configs.push(parent?.config);
      return (parent?.config as { activeId?: string })?.activeId === TRAY ? null : { extent: 0 };
    });
    store.registerNode(
      createNode({
        id: PARENT,
        container: { strategyId: 'stack', config: { activeId: PANEL, fallback: 'next' } },
      }),
    );
    store.registerNode(createNode({ id: PANEL, parentId: PARENT }));
    store.registerNode(
      createNode({ id: TRAY, parentId: PARENT, container: { strategyId: 'strip', config: {} } }),
    );
    for (const id of [PARENT, PANEL, TRAY]) store.showNode(id);
    const shown = shownChildren(store.truth, store.truth.getNode(PARENT)!, {
      departing: PANEL,
      removeSlot: true,
    });
    const projected = configs.at(-1);
    store.moveNode(PANEL, ROOT);
    expect(projected).toEqual({ activeId: TRAY, fallback: 'next' });
    expect(store.truth.getNode(PARENT)?.container?.config).toEqual(projected);
    expect(shown).toEqual(new Set([TRAY]));
  });

  describe('whose strategy carries its state across', () => {
    /** Writes down what it is asked with: its state, and each child held collapsed. */
    const moded: LayoutStrategy<unknown, string, unknown> = {
      ...(stripStrategy as unknown as LayoutStrategy<unknown, string, unknown>),
      name: 'moded',
      initialState: () => 'seeded',
      renameChild: ({ state, items }) => ({
        state: `${state} ${items.map(({ id, collapse }) => `${id}:${collapse?.extent}`)}`,
      }),
    };
    /** The state the policy reads as projected, as focus projects it, and once committed. */
    function states(prepare: (store: Store) => void) {
      const seen: unknown[] = [];
      const store = lifting(
        'moded',
        {},
        ({ id, parentId, getNode }) => {
          if (id === TRAY && parentId === PARENT) seen.push(getNode(PARENT)?.container?.state);
          return { extent: 0 };
        },
        new Map([['moded', moded]]),
      );
      prepare(store);
      const { removed, replacement } = projectDeparture(store.truth, PANEL, ROOT);
      resolveCollapse(store.truth, { id: TRAY }, removed, replacement);
      const projected = seen.at(-1);
      shownChildren(store.truth, store.truth.getNode(PARENT)!, {
        departing: PANEL,
        removeSlot: true,
      });
      const focused = seen.at(-1);
      store.moveNode(PANEL, ROOT);
      expect(store.truth.getParent(TRAY)?.id).toBe(PARENT);
      return { projected, focused, committed: store.truth.getContainerState(PARENT) };
    }

    it.each<[string, (store: Store) => void, string]>([
      ['a stored null', (store) => store.setContainerState(PARENT, null), 'null'],
      ['nothing stored', () => {}, 'seeded'],
      [
        'a state only the last layout was handed',
        (store) => void runStrategyForContainer(store, PARENT, { w: 600, h: 400 }, moded, 'drawn'),
        'drawn',
      ],
    ])('reads what the unsplit will store, from %s', (_name, prepare, state) => {
      const { projected, focused, committed } = states(prepare);
      expect(committed).toBe(`${state} group:undefined,other:undefined`);
      expect(projected).toBe(committed);
      expect(focused).toBe(committed);
    });

    it('hands the rename an empty collapsed sibling as the unsplit does', () => {
      const { projected, focused, committed } = states((store) => {
        store.unregisterNode(OTHER);
        store.registerNode(
          createNode({
            id: OTHER,
            parentId: PARENT,
            container: { strategyId: 'strip', config: {} },
          }),
        );
        store.showNode(OTHER);
      });
      expect(committed).toBe('seeded group:undefined,other:0');
      expect(projected).toBe(committed);
      expect(focused).toBe(committed);
    });
  });

  it('keeps the promoted tab in recent history when zoom still shows a different tab', () => {
    const store = lifting(
      'stack',
      { fallback: 'recent', activeId: GROUP },
      opensWhen(({ recentIds }) => recentIds?.includes(TRAY) === true),
    );
    store.updateContainerConfig(PARENT, { zoom: OTHER });
    expect(store.truth.getNode(PARENT)?.container?.recentIds).toContain(GROUP);
    expect(extents(store)).toEqual([{ extent: 40 }, { extent: 40 }]);
  });

  it('finds the zoom left behind when only a hidden pane remained', () => {
    const store = lifting(
      'strip',
      { zoom: GROUP },
      opensWhen(({ config }) => (config as { zoom?: string }).zoom === TRAY),
    );
    store.hideNode(TRAY);
    expect(extents(store)).toEqual([{ extent: 0 }, { extent: 0 }]);
  });
});

it('presents the same child order to a policy before and after a projected departure', () => {
  const store = scene(
    ({ id, getNode }) => ({ extent: getNode(id)?.container?.childOrder.length ? 24 : 0 }),
    { empty: false },
  );

  const preview = resolveCollapse(store.published, { id: SIDE }, new Set([PANEL]));
  store.moveNode(PANEL, ROOT);

  expect(preview).toEqual({ extent: 0 });
  expect(resolveCollapse(store.published, { id: SIDE })).toEqual(preview);
});

describe('isEmptyContainer', () => {
  it('is true for a container with no children', () => {
    expect(isEmptyContainer(scene().published, SIDE)).toBe(true);
  });

  it('is false while a child would reach layout', () => {
    expect(isEmptyContainer(scene(undefined, { empty: false }).published, SIDE)).toBe(false);
  });

  it('is empty while a registered child is still waiting to be shown', () => {
    const store = scene(collapse());
    store.registerNode(createNode({ id: PANEL, parentId: SIDE }));
    expect(isEmptyContainer(store.published, SIDE)).toBe(true);
    expect(resolveCollapse(store.published, { id: SIDE })).toEqual({ extent: 0 });
    store.showNode(PANEL);
    expect(isEmptyContainer(store.published, SIDE)).toBe(false);
  });

  it('is true when every child is hidden', () => {
    const store = scene(undefined, { empty: false });
    store.hideNode(PANEL);
    expect(isEmptyContainer(store.published, SIDE)).toBe(true);
  });

  it('is false for a node that is not a container', () => {
    expect(isEmptyContainer(scene().published, MAIN)).toBe(false);
  });
});

describe('a container whose host filters its children', () => {
  it('is empty when none of them reach its layout', () => {
    const store = scene(collapse(), { empty: false });
    const registry = new Map([['strip', stripStrategy as never]]);
    const outer = new ContainerHost(store, ROOT, registry);
    outer.setViewport({ w: 600, h: 400 });
    expect(outer.layout().placements.get(SIDE)?.collapsed).toBeFalsy();

    const inner = new ContainerHost(store, SIDE, registry, {
      includeChild: ({ id }) => id !== PANEL,
    });
    expect(isEmptyContainer(store.published, SIDE)).toBe(true);
    expect(outer.layout().placements.get(SIDE)?.collapsed).toBe(true);

    // A second view that draws the pane keeps the container open.
    const other = new ContainerHost(store, SIDE, registry);
    expect(isEmptyContainer(store.published, SIDE)).toBe(false);
    expect(outer.layout().placements.get(SIDE)?.collapsed).toBeFalsy();
    for (const host of [other, inner, outer]) host.destroy();
  });
});

describe('resolveCollapse', () => {
  it('exposes prospective membership and hides departed records from policy reads', () => {
    const store = scene(
      ({ id, getNode }) => ({
        extent: getNode(id)?.membership?.parentId === MAIN && !getNode(PANEL) ? 12 : 0,
      }),
      { empty: false },
    );

    const preview = resolveCollapse(
      store.published,
      { id: SIDE, parentId: MAIN, parent: { strategyId: 'strip', config: {} } },
      new Set([SIDE, PANEL]),
    );

    expect(preview).toEqual({ extent: 12 });
    expect(store.truth.getParent(SIDE)?.id).toBe(ROOT);
  });

  it('answers null with no policy, which is how a store behaved before', () => {
    expect(resolveCollapse(scene().published, { id: SIDE })).toBeNull();
  });

  it('returns the extent the policy chose', () => {
    const store = scene(() => ({ extent: 24 }));
    expect(resolveCollapse(store.published, { id: SIDE })).toEqual({ extent: 24 });
  });

  it('uses published membership while an unregister notification is still pending', () => {
    const clock = new FakeClock();
    const store = scene(collapse({ to: 24 }), { clock });
    store.flushNow();
    const seen: unknown[] = [];
    store.events.on('node.unregistered', ({ id }) => {
      if (id === SIDE) seen.push(store.truth.getNode(id), resolveCollapse(store.published, { id }));
    });

    store.unregisterNode(SIDE);

    expect(seen).toEqual([undefined, { extent: 24 }]);
    clock.advance(100);
    expect(resolveCollapse(store.published, { id: SIDE })).toBeNull();
  });

  it('gives layout the published policy inputs and strict split the live ones', () => {
    const store = scene(({ id, getNode }) => ({ extent: getNode(id)?.meta?.keepRail ? 24 : 0 }), {
      clock: new FakeClock(),
    });
    const extra = asNodeId('extra');
    const split = () =>
      store.split(ROOT, {
        direction: 'x',
        newIds: [extra],
        strict: { size: { w: 100, h: 100 }, minSize: { w: 100, h: 0 } },
      });
    store.setMeta(SIDE, { keepRail: true });
    store.flushNow();
    expect(split).toThrow(expect.objectContaining({ code: 'no-space' }));
    expect(store.truth.getNode(extra)).toBeUndefined();

    store.setMeta(SIDE, { keepRail: false });
    expect(resolveCollapse(store.published, { id: SIDE })).toEqual({ extent: 24 });
    split();
    expect(store.truth.getNode(extra)?.membership?.parentId).toBe(ROOT);
  });

  it('reads null as a refusal and undefined as a deferral, both leaving the container open', () => {
    expect(resolveCollapse(scene(() => null).published, { id: SIDE })).toBeNull();
    expect(resolveCollapse(scene(() => undefined).published, { id: SIDE })).toBeNull();
  });

  it('never asks about a container that still holds a child', () => {
    let asked = 0;
    const store = scene(
      () => {
        asked++;
        return { extent: 0 };
      },
      { empty: false },
    );
    expect(resolveCollapse(store.published, { id: SIDE })).toBeNull();
    expect(asked).toBe(0);
  });

  it('never asks about a root, which no parent lays out', () => {
    let asked = 0;
    const store = scene(() => {
      asked++;
      return { extent: 0 };
    });
    store.unregisterNode(SIDE);
    store.unregisterNode(MAIN);
    expect(resolveCollapse(store.published, { id: ROOT })).toBeNull();
    expect(asked).toBe(0);
  });

  it.each([new Error('boom'), Symbol('boom')])(
    'treats a policy that throws %s as a deferral',
    (thrown) => {
      const store = scene(() => {
        throw thrown;
      });
      expect(resolveCollapse(store.published, { id: SIDE })).toBeNull();
    },
  );

  it.each([
    ['negative', -1],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['a string', '24' as unknown as number],
  ])('treats a %s extent as a deferral', (_, extent) => {
    const store = scene(() => ({ extent }));
    expect(resolveCollapse(store.published, { id: SIDE })).toBeNull();
  });

  it('hands the policy the drag the caller described', () => {
    const seen: unknown[] = [];
    const store = scene(({ id, drag }) => {
      seen.push(drag?.ids, drag?.accepts(id));
      return undefined;
    });
    resolveCollapse(store.published, {
      id: SIDE,
      drag: { ids: [PANEL], accepts: (t) => t === SIDE },
    });
    expect(seen).toEqual([[PANEL], true]);
  });

  it('can consult an independent container during a policy lookup', () => {
    const other = asNodeId('other-side');
    const store = scene((input) =>
      input.id === SIDE
        ? { extent: 24 }
        : resolveCollapse(input.store.published, { id: SIDE }) === null
          ? { extent: 12 }
          : null,
    );
    store.registerNode(
      createNode({ id: other, parentId: ROOT, container: { strategyId: 'strip', config: {} } }),
    );
    expect(resolveCollapse(store.published, { id: other })).toBeNull();
  });

  it('answers a policy that calls back into it without recursing', () => {
    let asked = 0;
    const store = scene((input) => {
      asked++;
      const inner = resolveCollapse(input.store.published, input);
      return inner ?? { extent: 12 };
    });
    expect(resolveCollapse(store.published, { id: SIDE })).toEqual({ extent: 12 });
    // A stack overflow is caught like any other throw, so the answer alone
    // cannot tell a guarded policy from one that recursed until it died.
    expect(asked).toBe(1);
  });
});

describe('the built-in policies', () => {
  it('stay refuses, so the container keeps its extent', () => {
    expect(resolveCollapse(scene(stay).published, { id: SIDE })).toBeNull();
  });

  it('collapse() takes the container to zero', () => {
    expect(resolveCollapse(scene(collapse()).published, { id: SIDE })).toEqual({ extent: 0 });
  });

  it('collapse({ to }) leaves a rail', () => {
    expect(resolveCollapse(scene(collapse({ to: 24 })).published, { id: SIDE })).toEqual({
      extent: 24,
    });
  });

  it('collapse({ dragTo }) opens for a drag the container would take', () => {
    const store = scene(collapse({ dragTo: 200 }));
    const accepts = (taken: boolean) => ({ ids: [PANEL], accepts: () => taken });
    expect(resolveCollapse(store.published, { id: SIDE, drag: accepts(true) })).toEqual({
      extent: 200,
    });
    expect(resolveCollapse(store.published, { id: SIDE, drag: accepts(false) })).toEqual({
      extent: 0,
    });
    expect(resolveCollapse(store.published, { id: SIDE })).toEqual({ extent: 0 });
  });
});

it('settles strategy state before a collapse policy reads a departed container', () => {
  const strategy: LayoutStrategy<string[]> = {
    name: 'custom',
    layout: (input) => stripStrategy.layout({ ...input, state: undefined }),
    initialState: () => [],
    depart: (id, state) => state.filter((child) => child !== id),
  };
  const registry = new Map([['custom', strategy]]);
  const store = scene(({ getNode }) => ({
    extent: (getNode(ROOT)?.container?.state as string[] | undefined)?.includes(MAIN) ? 10 : 20,
  }));
  store.setStrategy(ROOT, 'custom');
  const host = new ContainerHost(store, ROOT, registry);
  host.setViewport({ w: 300, h: 200 });
  store.setContainerState(ROOT, [MAIN]);
  expect(resolveCollapse(store.truth, { id: SIDE }, new Set([MAIN]))).toEqual({ extent: 20 });
  store.moveNode(MAIN, SIDE);
  expect(store.truth.getNode(ROOT)?.container?.state).toEqual([]);
  host.destroy();
});

it('shows the settled fallback in an unsplitting stack before promotion', () => {
  const store = scene(undefined, { empty: false });
  store.setStrategy(SIDE, 'stack');
  store.moveNode(MAIN, SIDE);
  store.updateContainerConfig(SIDE, { activeId: PANEL, fallback: 'next' });
  const read = beforePromotion(store.truth, (id) => store.truth.getNode(id), new Set([PANEL]), {
    group: store.truth.getNode(SIDE)!,
    survivor: store.truth.getNode(MAIN)!,
  });
  expect(read(SIDE)?.container?.config).toMatchObject({ activeId: MAIN });
  store.moveNode(PANEL, ROOT);
  expect(read(SIDE)?.container?.config).toEqual(store.truth.getNode(SIDE)?.container?.config);
});

it('projects a matching membership for the survivor arriving from a pruned wrapper', () => {
  const store = scene(undefined, { empty: false });
  const wrapper = asNodeId('wrapper');
  store.registerNode(
    createNode({
      id: wrapper,
      parentId: SIDE,
      container: { strategyId: 'strip', config: {}, autoPrune: true },
    }),
  );
  store.showNode(wrapper);
  store.moveNode(PANEL, wrapper);
  const read = beforePromotion(
    store.truth,
    (id) => store.truth.getNode(id),
    new Set([PANEL, wrapper]),
    { group: store.truth.getNode(SIDE)!, survivor: store.truth.getNode(PANEL)! },
  );
  expect(read(SIDE)?.container?.childOrder).toEqual([PANEL]);
  expect(read(PANEL)?.membership?.parentId).toBe(SIDE);
  expect(read(wrapper)).toBeUndefined();
});

it.each([false, true])(
  'projects an implicit floating slot like unsplit (position depends on id: %s)',
  (byId) => {
    const strategy: LayoutStrategy = {
      name: 'implicit-float',
      layout: ({ items }) => ({
        placements: new Map(
          items.map((item) => [
            item.id,
            {
              x: Number(item.placement?.x ?? (byId && item.id === MAIN ? 100 : 30)),
              y: 40,
              w: 100,
              h: 80,
              z: 0,
            },
          ]),
        ),
        affordances: [],
      }),
      float: {
        keys: ['x'],
        hasImplicitPosition: (item) => item.placement?.x === undefined,
        place: ({ at }) => ({ placement: { x: at.x } }),
      },
    };
    const store = scene(undefined, { empty: false });
    store.setStrategy(ROOT, strategy.name);
    store.setAutoUnsplit(SIDE, true);
    store.moveNode(MAIN, SIDE);
    const destination = asNodeId('destination');
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(destination);
    const host = new ContainerHost(store, ROOT, new Map([[strategy.name, strategy]]));
    host.setViewport({ w: 300, h: 200 });
    const { replacement } = projectDeparture(store.truth, PANEL, destination);
    store.moveNode(PANEL, destination);
    expect(store.truth.getParent(MAIN)?.id).toBe(ROOT);
    expect(store.truth.getPlacement(MAIN).x).toBe(byId ? 30 : undefined);
    expect(replacement?.survivor.membership?.placement.x).toBe(store.truth.getPlacement(MAIN).x);
    host.destroy();
  },
);

it('projects the fallback tab on the page settled by departure', () => {
  const pager = pageStrategy(stackStrategy);
  const strategy: typeof pager = {
    ...pager,
    depart: (id, state, context) => ({ ...(pager.depart?.(id, state, context) ?? state), page: 1 }),
  };
  const store = scene();
  const before = asNodeId('before');
  const after = asNodeId('after');
  store.setStrategy(ROOT, 'paged-stack');
  for (const [id, page] of [
    [before, 0],
    [after, 1],
  ] as const) {
    store.registerNode(createNode({ id, parentId: ROOT, placement: { page } }));
    store.showNode(id);
  }
  store.patchPlacement(MAIN, { page: 0 });
  store.patchPlacement(SIDE, { page: 0 });
  store.updateContainerConfig(ROOT, { inner: { activeId: MAIN, fallback: 'next' } });
  store.setContainerState(ROOT, { page: 0 });
  const host = new ContainerHost(store, ROOT, new Map([['paged-stack', strategy]]));
  host.setViewport({ w: 300, h: 200 });
  try {
    const node = store.truth.getNode(ROOT)!;
    const departing = new Set([MAIN]);
    const projection = projectContainerDeparture(
      store.truth,
      (id) => store.truth.getNode(id),
      node,
      node.container!.childOrder.filter((id) => !departing.has(id)),
      departing,
      (id) => departing.has(id),
    );
    store.moveNode(MAIN, SIDE);
    const live = store.truth.getNode(ROOT)?.container;
    expect(live?.config).toMatchObject({ inner: { activeId: after } });
    expect(projection.config).toEqual(live?.config);
  } finally {
    host.destroy();
  }
});

it.each([false, true])('takes back writes from a projected departure that throws: %s', (throws) => {
  const store = new Store();
  const extra = asNodeId('extra');
  store.registerNode(createNode({ id: ROOT, container: { strategyId: 'custom', config: {} } }));
  const strategy = {
    ...stackStrategy,
    depart() {
      store.registerNode(createNode({ id: extra, parentId: ROOT }));
      if (throws) throw new Error('departure');
      return 'next';
    },
  };
  const host = new ContainerHost(store, ROOT, new Map([['custom', strategy as never]]));
  store.transact(() => {
    expect(projectedDepartureState(store.truth, store.truth.getNode(ROOT)!, 'old', PANEL)).toBe(
      throws ? 'old' : 'next',
    );
    expect(store.truth.getNode(extra)).toBeUndefined();
  });
  host.destroy();
});

it('projects departure hooks using the strategy on the supplied record', () => {
  const store = new Store();
  store.registerNode(createNode({ id: ROOT, container: { strategyId: 'old', config: {} } }));
  const strategy = (name: string) => ({ ...stackStrategy, depart: () => name });
  const host = new ContainerHost(
    store,
    ROOT,
    new Map([
      ['old', strategy('old') as never],
      ['new', strategy('new') as never],
    ]),
  );
  const old = store.truth.getNode(ROOT)!;
  store.setStrategy(ROOT, 'new');
  expect(projectedDepartureState(store.truth, old, {}, PANEL)).toBe('old');
  expect(projectedDepartureState(store.truth, store.truth.getNode(ROOT)!, {}, PANEL)).toBe('new');
  host.destroy();
});

it('projects the first recent visit when departure switches pages', () => {
  const pager = pageStrategy(stackStrategy);
  const strategy: typeof pager = {
    ...pager,
    depart: () => ({ page: 1, inner: undefined }),
  };
  const store = scene();
  const next = asNodeId('next');
  store.setStrategy(ROOT, 'paged-stack');
  store.registerNode(createNode({ id: next, parentId: ROOT, placement: { page: 1 } }));
  store.showNode(next);
  store.patchPlacement(MAIN, { page: 0 });
  store.patchPlacement(SIDE, { page: 0 });
  store.updateContainerConfig(ROOT, { inner: { activeId: SIDE, fallback: 'recent' } });
  store.setContainerState(ROOT, { page: 0 });
  const host = new ContainerHost(store, ROOT, new Map([['paged-stack', strategy]]));
  host.setViewport({ w: 300, h: 200 });
  const node = store.truth.getNode(ROOT)!;
  const departing = new Set([MAIN]);
  expect(node.container?.recentIds).toBeUndefined();
  const projection = projectContainerDeparture(
    store.truth,
    (id) => store.truth.getNode(id),
    node,
    node.container!.childOrder.filter((id) => !departing.has(id)),
    departing,
    (id) => departing.has(id),
  );
  expect(projection.recentIds).toEqual([SIDE]);
  store.moveNode(MAIN, SIDE);
  expect(store.truth.getNode(ROOT)?.container?.recentIds).toEqual(projection.recentIds);
  host.destroy();
});
