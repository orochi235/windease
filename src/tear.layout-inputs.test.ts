import { describe, expect, it, vi } from 'vitest';
import { dropStack } from './dnd/structuralDrop.js';
import { projectDeparture } from './drop-departure.js';
import type { AnyLayoutStrategy } from './index.js';
import {
  asNodeId,
  ContainerHost,
  createNode,
  deserialize,
  desktopStrategy,
  dockNode,
  floatingStrategy,
  floatNode,
  type LayoutItem,
  type NodeId,
  runStrategyForContainer,
  type Size,
  Store,
  serialize,
  stackStrategy,
  stripStrategy,
  swell,
  tilt,
  warp,
} from './index.js';
import { pageStrategy } from './layout/page.js';
import { childrenShowing } from './showing.js';
import { stackKeepsDestination, wrapKeepsTarget } from './store/wrap.js';
import { FakeClock } from './test-utils/fake-clock.js';

type AnyStrategy = AnyLayoutStrategy;

const id = asNodeId;
const ROOT = id('root');
const STACK = id('stack');
const A = id('a');
const B = id('b');
const C = id('c');
const WRAPPER = id('wrapper');
const VIEWPORT = { w: 700, h: 500 };
const CONTENT = { sizing: { w: 'content', h: 'content' } } as const;
const desktop = desktopStrategy() as AnyStrategy;
const floating = floatingStrategy(stripStrategy) as AnyStrategy;

/** root → stack → a, b, c. */
function makeStore(strategyId: string, config: Record<string, unknown> = {}, s = new Store()) {
  s.registerNode(createNode({ id: ROOT, kind: 'zone', container: { strategyId, config } }));
  s.registerNode(
    createNode({ id: STACK, parentId: ROOT, container: { strategyId: 'stack', config: {} } }),
  );
  s.showNode(STACK);
  for (const pane of [A, B, C]) {
    s.registerNode(createNode({ id: pane, parentId: STACK }));
    s.showNode(pane);
  }
  return s;
}

/** Desktop windows with no stored position, in child order. */
function cascade(windows: readonly NodeId[]) {
  const s = makeStore('desktop', { cascade: 30 });
  for (const pane of windows) {
    s.moveNode(pane, ROOT);
    s.setHints(pane, { preferredSize: { w: 120, h: 80 } });
  }
  return s;
}

function draw(s: Store, strategy: AnyStrategy, natural?: ReadonlyMap<string, Size>) {
  const state = s.truth.getContainerState(ROOT) ?? strategy.initialState?.([], {});
  return runStrategyForContainer(s, ROOT, VIEWPORT, strategy, state, undefined, natural).placements;
}

/** A strategy that records what its float hook is handed, and draws nothing. */
function recorder(place: (input: PlaceInput) => Record<string, unknown> = () => ({})) {
  const seen: PlaceInput[] = [];
  const strategy: AnyStrategy = {
    name: 'custom',
    layout: () => ({ placements: new Map(), affordances: [] }),
    float: {
      keys: ['x'],
      place: (input) => {
        seen.push(input);
        return { placement: place(input) };
      },
    },
  };
  return { seen, strategy };
}
type PlaceInput = Parameters<NonNullable<AnyStrategy['float']>['place']>[0];

const itemIn = (items: readonly LayoutItem[] | undefined, pane: NodeId) =>
  items?.find((item) => item.id === pane);

describe('imperative docking and the layout layers', () => {
  it.each(['dock', 'float'] as const)(
    'publishes an in-place %s and its order together',
    (operation) => {
      const clock = new FakeClock();
      const strategy =
        operation === 'float' ? desktop : (floatingStrategy(stackStrategy) as AnyStrategy);
      const s = makeStore(
        'custom',
        {},
        new Store({
          clock,
          strategies: new Map([['custom', strategy]]),
          throttle: { notifyMs: 10, dwell: { focus: 200 }, stagger: { batch: 1, ms: 20 } },
        }),
      );
      s.registerNode(createNode({ id: WRAPPER, parentId: ROOT, focus: true }));
      s.showNode(WRAPPER);
      if (operation === 'float') s.reorderInParent(WRAPPER, 0);
      else s.patchPlacement(WRAPPER, { floating: true, x: 20, y: 20 });
      s.flushNow();
      s.focusNode(WRAPPER);
      const order = () => s.published.getContainerView(ROOT)?.childOrder;
      const placement = () => s.published.getNode(WRAPPER)?.membership?.placement;
      const beforeOrder = order();
      const beforePlacement = placement();
      const snapshots: Array<readonly [readonly NodeId[] | undefined, unknown]> = [];
      s.events.on('throttle.published', () => snapshots.push([order(), placement()]));
      if (operation === 'float') floatNode(s, desktop, WRAPPER, ROOT, { at: { x: 80, y: 60 } });
      else dockNode(s, WRAPPER, ROOT, { at: 0, from: strategy });
      const nextOrder = s.truth.getContainerView(ROOT)?.childOrder;
      const nextPlacement = s.truth.getNode(WRAPPER)?.membership?.placement;
      expect(nextOrder).not.toEqual(beforeOrder);
      expect(nextPlacement).not.toEqual(beforePlacement);
      clock.advance(250);
      expect(snapshots.length).toBeGreaterThan(0);
      for (const [publishedOrder, publishedPlacement] of snapshots) {
        expect(publishedPlacement).toEqual(
          publishedOrder?.[0] === nextOrder?.[0] ? nextPlacement : beforePlacement,
        );
      }
      expect(order()).toEqual(nextOrder);
      expect(placement()).toEqual(nextPlacement);
    },
  );

  it.each(['tiled tab', 'desktop window'] as const)('only reorders a %s', (mode) => {
    const strategy = (
      mode === 'tiled tab' ? floatingStrategy(stackStrategy) : desktopStrategy(stackStrategy)
    ) as AnyStrategy;
    const s = makeStore(
      'custom',
      { activeId: B },
      new Store({
        strategies: new Map([['custom', strategy]]),
      }),
    );
    for (const pane of [A, B]) s.moveNode(pane, ROOT);
    s.patchPlacement(B, mode === 'desktop window' ? { icon: true } : {});
    const placement = mode === 'tiled tab' ? { floating: false } : { x: 80, y: 60 };
    s.patchPlacement(A, placement);
    s.updateContainerConfig(ROOT, { activeId: B });

    dockNode(s, A, ROOT, { at: 0, from: strategy });

    expect(s.getPlacement(A)).toEqual(placement);
    expect(s.getContainerView(ROOT)?.config).toMatchObject({ activeId: B });
    expect(s.getContainerView(ROOT)?.childOrder[0]).toBe(A);
  });

  it.each(['dock', 'float'] as const)('keeps authored desktop icon coordinates on %s', (way) => {
    const source = desktopStrategy(stackStrategy) as AnyStrategy;
    const s = makeStore('desktop');
    s.moveNode(A, ROOT);
    s.patchPlacement(A, { icon: true, x: 80, y: 60 });
    const { strategy, seen } = recorder();
    if (way === 'dock') dockNode(s, A, STACK, { from: source });
    else {
      floatNode(s, strategy, A, STACK, { at: { x: 10, y: 10 }, from: source });
      expect(seen[0]?.incoming?.placement).toMatchObject({ x: 80, y: 60 });
    }
    expect(s.getPlacement(A)).toEqual({ icon: true, x: 80, y: 60 });
  });

  it.each(['dock', 'stack drop', 'other parent'] as const)(
    'keeps the correct page on %s',
    (way) => {
      const strategy = pageStrategy(floatingStrategy(stackStrategy)) as AnyStrategy;
      const s = makeStore(
        'custom',
        { mode: 'assigned', pages: 3, activeId: B },
        new Store({
          strategies: new Map([
            ['custom', strategy],
            ['stack', stackStrategy as AnyStrategy],
          ]),
        }),
      );
      s.moveNode(B, ROOT);
      s.patchPlacement(B, { page: 2 });
      s.setContainerState(ROOT, { page: 2, inner: { at: {}, inner: undefined } });
      floatNode(s, strategy, A, ROOT, { at: { x: 80, y: 60 } });
      expect(s.getPlacement(A)).toMatchObject({ floating: true, page: 2 });

      if (way === 'stack drop') dropStack(s, A, B, WRAPPER, undefined, strategy);
      else dockNode(s, A, way === 'dock' ? ROOT : STACK, { from: strategy });

      expect(s.getPlacement(A)).toEqual(way === 'other parent' ? {} : { page: 2 });
      if (way !== 'other parent') {
        const placements = draw(s, strategy);
        expect(placements.has(A)).toBe(true);
        expect(placements.has(B)).toBe(false);
      }
    },
  );
});

describe('a container drawn headless', () => {
  it('gives a float its viewport and the sizes it was drawn with', () => {
    const s = makeStore('custom');
    s.setHints(STACK, CONTENT);
    const { seen, strategy } = recorder();
    draw(s, strategy, new Map([[STACK, { w: 210, h: 40 }]]));

    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 }, size: { w: 90, h: 60 } });

    expect(seen).toHaveLength(1);
    expect(seen[0]?.container).toEqual(VIEWPORT);
    expect(itemIn(seen[0]?.items, STACK)?.natural).toEqual({ w: 210, h: 40 });
  });

  it('gives a float the size its source was drawn at, even once that source is pruned', () => {
    const s = makeStore('custom');
    for (const pane of [B, C]) s.unregisterNode(pane);
    s.setAutoPrune(STACK, true);
    s.setHints(A, CONTENT);
    const size = { w: 130, h: 70 };
    const stack = stackStrategy as AnyStrategy;
    const natural = new Map([[A, size]]);
    runStrategyForContainer(s, STACK, VIEWPORT, stack, undefined, undefined, natural);
    const { seen, strategy } = recorder();

    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 } });

    expect(s.truth.getNode(STACK)).toBeUndefined();
    expect(seen[0]?.incoming?.natural).toEqual(size);
  });

  it.each(['prune', 'unsplit'] as const)(
    'gives a float the size its caller finds through the source, past its %s',
    (left) => {
      const s = makeStore('custom');
      s.unregisterNode(C);
      if (left === 'prune') s.unregisterNode(B);
      s.setAutoPrune(STACK, true);
      s.setAutoUnsplit(STACK, true);
      for (const pane of s.truth.getChildren(STACK)) s.setHints(pane.id, CONTENT);
      const sizes = { a: { w: 130, h: 70 }, b: { w: 90, h: 50 } };
      s.updateContainerConfig(STACK, { sizes });
      const { seen, strategy } = recorder();

      floatNode(s, strategy, A, ROOT, {
        at: { x: 5, y: 5 },
        naturalSizeOf: (parent, pane) =>
          (s.truth.getNode(parent)?.container?.config as { sizes: typeof sizes } | undefined)
            ?.sizes[pane as 'a' | 'b'],
      });

      expect(s.truth.getNode(STACK)).toBeUndefined();
      expect(seen[0]?.incoming?.natural).toEqual(sizes.a);
      if (left === 'unsplit') expect(itemIn(seen[0]?.items, B)?.natural).toEqual(sizes.b);
    },
  );

  it('takes a membership-based measurement with the pane when the source survives', () => {
    const s = makeStore('custom');
    s.setHints(A, CONTENT);
    const { seen, strategy } = recorder();
    const size = { w: 130, h: 70 };

    floatNode(s, strategy, A, ROOT, {
      at: { x: 5, y: 5 },
      naturalSizeOf: (parent, pane) =>
        s.truth.getParent(pane)?.id === parent && pane === A ? size : undefined,
    });

    expect(s.truth.getChildren(STACK).map((child) => child.id)).toEqual([B, C]);
    expect(seen[0]?.incoming?.natural).toEqual(size);
  });

  it('preserves a cascade slot drawn through a live swell pointer', () => {
    const strategy = warp(desktop, [swell({ reach: 200, gain: 0.5 })]) as AnyStrategy;
    const s = makeStore(
      'custom',
      { cascade: 30 },
      new Store({
        strategies: new Map([['custom', strategy]]),
      }),
    );
    for (const pane of [A, B]) {
      s.moveNode(pane, ROOT);
      s.setHints(pane, { preferredSize: { w: 120, h: 80 } });
    }
    const pointer = { x: 70, y: 80 };
    const layout = () =>
      runStrategyForContainer(
        s,
        ROOT,
        VIEWPORT,
        strategy,
        s.getContainerState(ROOT) ?? strategy.initialState?.([], {}),
        undefined,
        undefined,
        pointer,
      ).placements;
    const before = layout().get(B)!;

    s.stackNodes(A, B, { id: WRAPPER });

    expect(layout().get(WRAPPER)?.x).toBeCloseTo(before.x, 3);
    expect(layout().get(WRAPPER)?.y).toBeCloseTo(before.y, 3);
  });

  it('keeps an implicit window position when its cascade moves', () => {
    const s = cascade([A, B]);
    const held = draw(s, desktop).get(B);
    expect(held?.x).toBeGreaterThan(0);

    s.stackNodes(A, B, { id: WRAPPER });

    expect(draw(s, desktop).get(WRAPPER)).toMatchObject({ x: held?.x, y: held?.y });
  });

  it('docks both windows of a new stack', () => {
    const s = cascade([A, B]);
    s.patchPlacement(A, { x: 10, y: 15 });
    s.patchPlacement(B, { x: 200, y: 90 });
    draw(s, desktop);

    s.stackNodes(A, B, { id: WRAPPER });

    expect(s.getPlacement(A)).toEqual({});
    expect(s.getPlacement(B)).toEqual({});
    expect(s.getPlacement(WRAPPER)).toEqual({ x: 200, y: 90 });
  });
});

describe('a container whose host has yet to measure it', () => {
  const size = { w: 240, h: 160 };
  const registry = new Map([
    ['stack', stackStrategy],
    ['desktop', desktop],
  ]) as never;

  /** `parent` laid out headless with `pane` measured, and then mounted. */
  function mounted(parent: NodeId, pane: NodeId) {
    const s = makeStore('desktop');
    if (parent === ROOT) s.moveNode(pane, ROOT);
    s.setHints(pane, CONTENT);
    const strategy = parent === ROOT ? desktop : (stackStrategy as AnyStrategy);
    const natural = new Map([[pane, size]]);
    const state = strategy.initialState?.([], {});
    runStrategyForContainer(s, parent, VIEWPORT, strategy, state, undefined, natural);
    return { s, host: new ContainerHost(s, parent, registry) };
  }

  it.each([false, true])('still knows the size a tab was drawn with (pruned %s)', (prunes) => {
    const { s, host } = mounted(STACK, A);
    if (prunes) {
      for (const pane of [B, C]) s.unregisterNode(pane);
      s.setAutoPrune(STACK, true);
    }
    const { seen, strategy } = recorder();
    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 } });
    expect(s.truth.getNode(STACK) === undefined).toBe(prunes);
    expect(seen[0]?.incoming?.natural).toEqual(size);
    host.destroy();
  });

  it('wraps a window at the size a float beside it reads', () => {
    const { s, host } = mounted(ROOT, A);
    s.patchPlacement(A, { x: 10, y: 20 });
    const { seen, strategy } = recorder();
    floatNode(s, strategy, B, ROOT, { at: { x: 5, y: 5 } });
    expect(itemIn(seen[0]?.items, A)?.natural).toEqual(size);
    s.stackNodes(C, A, { id: WRAPPER });
    expect(s.truth.getNode(WRAPPER)?.hints?.preferredSize).toEqual(size);
    host.destroy();
  });

  it('forgets the old size once the host has measured, even for a child it lets go', () => {
    const { s, host } = mounted(STACK, A);
    host.setNaturalSize(A, { w: 90, h: 50 });
    host.setNaturalSize(A, null);
    const { seen, strategy } = recorder();
    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 } });
    expect(seen[0]?.incoming).toBeDefined();
    expect(seen[0]?.incoming?.natural).toBeUndefined();
    host.destroy();
  });
});

describe('a container with mounted hosts', () => {
  it('reads sibling sizes from the host whose viewport it uses', () => {
    const s = makeStore('custom');
    s.setHints(STACK, CONTENT);
    const { seen, strategy } = recorder();
    const registry = new Map([['custom', strategy]]);
    const measured = new ContainerHost(s, ROOT, registry);
    measured.setViewport(VIEWPORT);
    measured.setNaturalSize(STACK, { w: 210, h: 40 });
    const unmeasured = new ContainerHost(s, ROOT, registry);
    unmeasured.setNaturalSize(STACK, { w: 55, h: 40 });

    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 } });

    expect(seen[0]?.container).toEqual(VIEWPORT);
    expect(itemIn(seen[0]?.items, STACK)?.natural).toEqual({ w: 210, h: 40 });
    measured.destroy();
    unmeasured.destroy();
  });

  it('ignores an earlier headless float once a host tiles the container', () => {
    const s = makeStore('custom');
    const { strategy } = recorder(() => ({ x: 5 }));
    floatNode(s, strategy, A, ROOT, { at: { x: 5, y: 5 } });
    const host = new ContainerHost(s, ROOT, new Map([['custom', stripStrategy as AnyStrategy]]));
    host.setViewport(VIEWPORT);

    s.stackNodes(B, A, { id: WRAPPER });

    expect(s.getPlacement(A)).toEqual({ x: 5 });
    host.destroy();
  });
});

describe('the fixed size of a floated pane', () => {
  it('is what an unsized float of an unmeasured tab draws at', () => {
    const s = makeStore('floating');
    const size = { w: 240, h: 160 };
    s.patchPlacement(A, { size });

    floatNode(s, floating, A, ROOT, { at: { x: 20, y: 30 } });

    expect(draw(s, floating).get(A)).toMatchObject({ x: 20, y: 30, ...size });
  });

  it('survives an unsized transfer when it was set after the tear', () => {
    const s = makeStore('custom');
    const { strategy } = recorder();
    const source = { ...strategy, float: { ...strategy.float!, keys: ['size'] } };
    const other = id('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'desktop', config: {} } }));
    floatNode(s, source, A, ROOT, { at: { x: 0, y: 0 }, size: { w: 300, h: 200 } });
    s.patchPlacement(A, { size: { w: 180 } });

    floatNode(s, desktop, A, other, { at: { x: 40, y: 50 }, from: source });

    expect(s.getPlacement(A)).toMatchObject({ x: 40, y: 50, size: { w: 180 } });
  });

  it('comes back when the stack made around it docks', () => {
    const s = makeStore('floating');
    s.patchPlacement(A, { size: { w: 180 } });
    floatNode(s, floating, A, ROOT, { at: { x: 0, y: 0 }, size: { w: 300, h: 200 } });
    s.stackNodes(B, A, { id: WRAPPER });

    dockNode(s, WRAPPER, STACK, { from: floating });

    expect(s.getPlacement(WRAPPER)).toEqual({ size: { w: 180 } });
  });
});

describe('a fixed size under a float hook that declares one', () => {
  const OWN = { w: 240, h: 160 };
  const HOOKS = { w: 400, h: 300 };
  const at = { x: 20, y: 30 };
  /** Gives `size` to the panes it is told to, and leaves the rest theirs. */
  const hybrid = (writes: boolean): AnyStrategy => ({
    name: 'hybrid',
    layout: () => ({ placements: new Map(), affordances: [] }),
    float: {
      keys: ['floating', 'size'],
      place: () => ({ placement: { floating: true, ...(writes ? { size: HOOKS } : {}) } }),
    },
  });
  const other = id('other');

  function floated(strategy: AnyStrategy, own: Size | undefined) {
    const s = makeStore('custom', {}, new Store({ strategies: new Map([['custom', strategy]]) }));
    s.registerNode(createNode({ id: other, container: { strategyId: 'desktop', config: {} } }));
    if (own) s.patchPlacement(A, { size: own });
    floatNode(s, strategy, A, ROOT, { at });
    return s;
  }
  it.each([OWN, undefined])('positions an unsized transfer at its final size (%j)', (own) => {
    const source = hybrid(true);
    const s = floated(source, own);
    s.setHints(A, { preferredSize: { w: 120, h: 90 } });
    const destination = warp(desktop, [swell({ reach: 300, gain: 0.5 })]) as AnyStrategy;
    const pointer = { x: 150, y: 100 };
    const target = { x: 80, y: 100 };
    const layout = () =>
      runStrategyForContainer(
        s,
        other,
        VIEWPORT,
        destination,
        s.getContainerState(other) ?? destination.initialState?.([], {}),
        undefined,
        undefined,
        pointer,
      ).placements;
    layout();

    floatNode(s, destination, A, other, { at: target, container: VIEWPORT, from: source });

    expect(s.getPlacement(A).size).toEqual(own);
    expect(layout().get(A)?.x).toBeCloseTo(target.x, 3);
    expect(layout().get(A)?.y).toBeCloseTo(target.y, 3);
  });

  const leave = {
    dock: (s: Store, pane: NodeId, from: AnyStrategy) => dockNode(s, pane, STACK, { from }),
    transfer: (s: Store, pane: NodeId, from: AnyStrategy) =>
      floatNode(s, desktop, pane, other, { at, from }),
  };
  const left = { dock: {}, transfer: at };

  describe.each(['dock', 'transfer'] as const)('left by %s', (way) => {
    it.each<[string, boolean, Size | undefined]>([
      ['the pane’s own, which the hook kept', false, OWN],
      ['the pane’s own, which the hook replaced', true, OWN],
      ['the hook’s alone', true, undefined],
    ])('goes back to what it was: %s', (_name, writes, own) => {
      const strategy = hybrid(writes);
      const s = floated(strategy, own);
      expect(s.getPlacement(A).size).toEqual(writes ? HOOKS : own);
      leave[way](s, A, strategy);
      expect(s.getPlacement(A)).toEqual({ ...left[way], ...(own ? { size: own } : {}) });
    });

    it('is the one set since the hook wrote its own', () => {
      const strategy = hybrid(true);
      const s = floated(strategy, OWN);
      const newer = { w: 111, h: 99 };
      s.patchPlacement(A, { size: newer });
      leave[way](s, A, strategy);
      dockNode(s, A, STACK, { from: way === 'dock' ? strategy : desktop });
      expect(s.getPlacement(A)).toEqual({ size: newer });
    });
  });

  it('comes back after the pane is floated again, sized or not', () => {
    const strategy = hybrid(true);
    const s = floated(strategy, OWN);
    floatNode(s, strategy, A, ROOT, { at, size: { w: 90, h: 60 } });
    expect(s.getPlacement(A).size).toBeUndefined();
    floatNode(s, strategy, A, ROOT, { at });
    expect(s.getPlacement(A).size).toEqual(HOOKS);
    dockNode(s, A, STACK, { from: strategy });
    expect(s.getPlacement(A)).toEqual({ size: OWN });
    expect(s.truth.getNode(A)?.hints?.preferredSize).toBeUndefined();
  });

  it.each([true, false])(
    'is owned the same way by a wrapper in its slot (hook writes %s)',
    (writes) => {
      const strategy = hybrid(writes);
      const s = floated(strategy, OWN);
      s.stackNodes(B, A, { id: WRAPPER });
      expect(s.getPlacement(A)).toEqual({ size: OWN });
      expect(s.getPlacement(WRAPPER).size).toEqual(writes ? HOOKS : OWN);
      dockNode(s, WRAPPER, STACK, { from: strategy });
      expect(s.getPlacement(WRAPPER)).toEqual({ size: OWN });
    },
  );

  it('is owned the same way by the child left in a slot', () => {
    const strategy = hybrid(true);
    const s = floated(strategy, undefined);
    s.stackNodes(B, A, { id: WRAPPER });
    s.patchPlacement(B, { size: OWN });
    s.moveNode(A, STACK);
    expect(s.truth.getParent(B)?.id).toBe(ROOT);
    expect(s.getPlacement(B).size).toEqual(HOOKS);
    dockNode(s, B, STACK, { from: strategy });
    expect(s.getPlacement(B)).toEqual({ size: OWN });
  });
});

describe('a pane others snap to', () => {
  const hook = floating.float!;
  const held = (at: Record<string, unknown>) => ({ inner: undefined, at });

  it.each([true, false])('lets go of them as it floats elsewhere (hosted %s)', (hosted) => {
    const s = makeStore('floating', { snap: 'fill' });
    const other = id('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'desktop', config: {} } }));
    s.moveNode(B, ROOT);
    floatNode(s, floating, A, ROOT, { at: { x: 20, y: 30 }, size: { w: 90, h: 60 } });
    const { at } = s.getContainerState(ROOT) as { at: Record<string, object> };
    s.setContainerState(ROOT, held({ [A]: { ...at[A], fill: B } }));
    const host = hosted
      ? new ContainerHost(s, ROOT, new Map([['floating', floating]]) as never)
      : undefined;
    host?.setViewport(VIEWPORT);

    floatNode(s, desktop, B, other, { at: { x: 5, y: 5 }, from: floating });
    s.moveNode(B, ROOT);

    expect(s.getContainerState(ROOT)).toEqual(held({ [A]: { x: 20, y: 30, anchor: null } }));
    host?.destroy();
  });

  it('leaves an anchored pane where it was shown', () => {
    const state = held({
      [A]: { x: 0, y: 0, anchor: 'top-left', anchorTo: B, anchoredAt: { x: 40, y: 50 } },
      [C]: { x: 1, y: 2, anchor: null },
    });
    expect(hook.release?.({ id: B, state })).toEqual(
      held({ [A]: { x: 40, y: 50, anchor: null }, [C]: { x: 1, y: 2, anchor: null } }),
    );
    expect(hook.release?.({ id: 'stranger', state })).toBe(state);
  });
});

describe('a slot replaced in place', () => {
  function tokenStrategy(): AnyStrategy {
    return {
      name: 'tokens',
      layout: ({ items }) => ({
        placements: new Map(
          items.flatMap(({ id: child, placement }) => {
            const { token } = (placement ?? {}) as { token?: string };
            const [owner, x, y] = token?.split(':') ?? [];
            return owner === child ? [[child, { x: +x!, y: +y!, z: 0, w: 90, h: 60 }]] : [];
          }),
        ),
        affordances: [],
      }),
      float: {
        keys: ['token'],
        place: ({ id: child, at }) => ({ placement: { token: `${child}:${at.x}:${at.y}` } }),
      },
    };
  }

  it('takes the placement a hook without state writes for the wrapper’s own id', () => {
    const strategy = tokenStrategy();
    const s = makeStore('custom', {}, new Store({ strategies: new Map([['custom', strategy]]) }));
    floatNode(s, strategy, A, ROOT, { at: { x: 20, y: 30 }, container: VIEWPORT });

    s.stackNodes(B, A, { id: WRAPPER });

    expect(s.getPlacement(WRAPPER)).toEqual({ token: 'wrapper:20:30' });
    expect(draw(s, strategy).get(WRAPPER)).toMatchObject({ x: 20, y: 30 });
  });

  describe.each<[string, (inner: AnyStrategy) => AnyStrategy]>([
    ['bare', (inner) => inner],
    ['page', (inner) => pageStrategy(inner) as AnyStrategy],
    ['warp', (inner) => warp(inner, [tilt({ tilt: 0.4 })]) as AnyStrategy],
  ])('%s token placement', (_name, wrap) => {
    it.each(
      (['stack', 'splitInto', 'split'] as const).flatMap((operation) =>
        [false, true].map((measured) => ({ operation, measured })),
      ),
    )('renames through $operation and unsplit (measured: $measured)', ({ operation, measured }) => {
      const inner = tokenStrategy();
      const place = vi.spyOn(inner.float!, 'place');
      const strategy = wrap({
        ...inner,
        renameChild: ({ from, to, items }) => {
          const token = items.find(({ id }) => id === from)?.placement?.token;
          return typeof token === 'string'
            ? { placement: { token: to + token.slice(from.length) } }
            : {};
        },
      });
      const s = makeStore('custom', {}, new Store({ strategies: new Map([['custom', strategy]]) }));
      floatNode(s, strategy, A, ROOT, {
        at: { x: 20, y: 30 },
        ...(measured ? { container: VIEWPORT } : {}),
      });
      s.patchPlacement(A, { wrapperData: 'kept' });
      const suffix = String(s.getPlacement(A)?.token).slice(A.length);
      const sibling = operation === 'split' ? id('new') : B;

      const host = measured
        ? new ContainerHost(s, ROOT, new Map([['custom', strategy]]))
        : undefined;
      host?.setViewport(VIEWPORT);

      if (operation === 'stack') s.stackNodes(B, A, { id: WRAPPER });
      if (operation === 'splitInto') s.splitInto(B, A, { id: WRAPPER, axis: 'x', edge: 'end' });
      if (operation === 'split')
        s.split(A, { direction: 'x', groupId: WRAPPER, newIds: [sibling] });

      expect(s.getPlacement(WRAPPER)).toMatchObject({
        token: WRAPPER + suffix,
        wrapperData: 'kept',
      });
      s.setAutoUnsplit(WRAPPER, true);
      const { replacement } = projectDeparture(s.truth, sibling);
      expect(replacement?.survivor.membership?.placement.token).toBe(A + suffix);
      if (host) {
        expect(
          childrenShowing(s.truth, s.truth.getNode(ROOT)!, {
            departing: sibling,
            replacement: replacement!,
          }).get(A),
        ).toBe('open');
      }
      s.unregisterNode(sibling);
      expect(s.getPlacement(A)?.token).toBe(A + suffix);
      expect(draw(s, strategy).has(A)).toBe(true);
      expect(place).toHaveBeenCalledTimes(1);
      host?.destroy();
    });
  });

  it.each<[string, AnyStrategy]>([
    ['desktop', desktop],
    ['page(desktop)', pageStrategy(desktop) as AnyStrategy],
    ['warp(desktop)', warp(desktop, [tilt({ tilt: 0.4 })]) as AnyStrategy],
  ])('keeps the stored position of a window %s draws elsewhere', (_name, strategy) => {
    const clamp = { clamp: 'all' };
    const s = makeStore(
      'custom',
      { ...clamp, inner: clamp },
      new Store({ strategies: new Map([['custom', strategy]]) }),
    );
    s.setHints(A, { preferredSize: { w: 240, h: 160 } });
    floatNode(s, strategy, A, ROOT, { at: { x: 20, y: 30 }, container: VIEWPORT });
    s.patchPlacement(A, { x: 5000, y: 4000 });
    expect(draw(s, strategy).get(A)?.x).toBeLessThan(VIEWPORT.w);

    s.stackNodes(B, A, { id: WRAPPER });

    expect(s.getPlacement(WRAPPER)).toMatchObject({ x: 5000, y: 4000 });
  });

  it.each<[string, AnyStrategy]>([
    ['floating', floating],
    ['page(floating)', pageStrategy(floating) as AnyStrategy],
    ['warp(floating)', warp(floating, [tilt({ tilt: 0.4 })]) as AnyStrategy],
  ])('keeps the extent %s drew it at over a smaller fixed size', (_name, strategy) => {
    const s = makeStore('custom', {}, new Store({ strategies: new Map([['custom', strategy]]) }));
    s.patchPlacement(A, { size: { w: 120, h: 80 } });
    s.setHints(A, { preferredSize: { w: 240, h: 160 } });
    floatNode(s, strategy, A, ROOT, { at: { x: 20, y: 30 }, container: VIEWPORT });
    const before = draw(s, strategy).get(A);

    s.stackNodes(B, A, { id: WRAPPER });

    expect(s.truth.getNode(WRAPPER)?.hints?.preferredSize).toEqual({ w: 240, h: 160 });
    const after = draw(s, strategy).get(WRAPPER);
    for (const key of ['x', 'y', 'w', 'h'] as const)
      expect(after?.[key]).toBeCloseTo(before![key], 3);
  });

  it('releases nothing for a child its strategy tiles', () => {
    const s = makeStore('custom');
    for (const pane of [A, B]) s.moveNode(pane, ROOT);
    const strategy: AnyStrategy = {
      name: 'custom',
      layout: () => ({ placements: new Map(), affordances: [] }),
      float: {
        keys: ['floating'],
        floats: (item) => item.placement?.floating === true,
        place: () => ({ placement: { floating: true } }),
        release: ({ id }) => {
          throw new Error(`${id} has no floating position`);
        },
      },
    };
    const host = new ContainerHost(s, ROOT, new Map([['custom', strategy]]));
    host.setViewport(VIEWPORT);

    s.stackNodes(A, B, { id: WRAPPER });

    expect(s.truth.getContainerView(WRAPPER)?.childOrder).toEqual([B, A]);
    host.destroy();
  });

  it('leaves the next window of a cascade where it was', () => {
    const s = cascade([A, B]);
    const host = new ContainerHost(s, ROOT, new Map([['desktop', desktop]]));
    host.setViewport(VIEWPORT);
    const before = host.layout().placements;
    const [first, next] = [before.get(A), before.get(B)];

    s.split(A, { direction: 'x', groupId: WRAPPER, newIds: [id('new')] } as never);

    const after = host.layout().placements;
    expect(after.get(WRAPPER)).toMatchObject({ x: first?.x, y: first?.y });
    expect(after.get(B)).toMatchObject({ x: next?.x, y: next?.y });
    host.destroy();
  });

  it.each([
    ['without the new group', [A, B, C]],
    ['holding only the window split', [B]],
  ])('is read whole from the measured view, not a filtered one %s', (_filter, shown) => {
    const s = cascade([A, B, C]);
    const registry = new Map([['desktop', desktop]]);
    const host = new ContainerHost(s, ROOT, registry);
    host.setViewport(VIEWPORT);
    const filtered = new ContainerHost(s, ROOT, registry, {
      includeChild: (child) => shown.includes(child.id),
    });
    const before = host.layout().placements;

    s.split(B, { direction: 'x', groupId: WRAPPER, newIds: [id('new')] } as never);

    const after = host.layout().placements;
    const at = (rect: { x: number; y: number } | undefined) => [rect?.x, rect?.y];
    expect(at(after.get(WRAPPER))).toEqual(at(before.get(B)));
    expect(at(after.get(C))).toEqual(at(before.get(C)));
    expect(s.getPlacement(WRAPPER)).not.toHaveProperty('x');
    filtered.destroy();
    host.destroy();
  });

  it.each([
    ['none', {}],
    ['its own', { size: { w: 90 } }],
  ])('is not handed to the survivor of its group, which docks with %s', (_, own) => {
    const s = makeStore('floating');
    const group = id('group');
    s.registerNode(
      createNode({
        id: group,
        parentId: ROOT,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    s.showNode(group);
    s.moveNode(A, group);
    s.moveNode(B, group);
    s.patchPlacement(A, own);
    s.patchPlacement(group, { size: { w: 140 } });
    const host = new ContainerHost(s, ROOT, new Map([['floating', floating]]));
    host.setViewport(VIEWPORT);
    floatNode(s, floating, group, ROOT, { at: { x: 0, y: 0 }, size: { w: 300, h: 200 } });

    const projected = projectDeparture(s.truth, B).replacement?.survivor;
    s.unregisterNode(B);

    expect(s.truth.getParent(A)?.id).toBe(ROOT);
    expect(s.getPlacement(A)).toEqual(projected?.membership?.placement);
    expect(s.truth.getNode(A)?.hints?.preferredSize).toEqual({ w: 300, h: 200 });
    dockNode(s, A, STACK, { from: floating });
    expect(s.getPlacement(A)).toEqual(own);
    host.destroy();
  });

  /** A sized `group` of A and B, floated on the root's desktop. */
  function floatedGroup(config: Record<string, unknown> = {}, store?: Store) {
    const s = makeStore('desktop', config, store);
    const group = id('group');
    s.registerNode(
      createNode({
        id: group,
        parentId: ROOT,
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    s.showNode(group);
    s.moveNode(A, group);
    s.moveNode(B, group);
    s.setHints(A, { preferredSize: { w: 90, h: 70 } });
    floatNode(s, desktop, group, ROOT, { at: { x: 40, y: 30 }, size: { w: 300, h: 200 } });
    return { s, group };
  }

  /** What the survivor has as projected, and once B is gone. */
  function lifted(s: Store) {
    const projected = projectDeparture(s.truth, B).replacement?.survivor;
    s.unregisterNode(B);
    const live = s.truth.getNode(A);
    expect(live?.membership?.parentId).toBe(ROOT);
    return [projected, live].map((node) => ({
      size: node?.hints?.preferredSize,
      placement: node?.membership?.placement,
    }));
  }

  it('projects the placement a float hook writes for the survivor', () => {
    const { strategy } = recorder(({ id, at }) => ({ x: at.x, holder: id }));
    const naming: AnyStrategy = {
      ...strategy,
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 5, y: 6, z: 0, w: 250, h: 150 }])),
        affordances: [],
      }),
    };
    const { s, group } = floatedGroup();
    s.patchPlacement(group, { holder: group });
    const host = new ContainerHost(s, ROOT, new Map([['desktop', naming]]));
    host.setViewport(VIEWPORT);
    const [projected, live] = lifted(s);
    expect(live?.placement).toMatchObject({ x: 5, holder: A });
    expect(projected).toEqual(live);
    host.destroy();
  });

  it('projects the state a float hook keeps a survivor’s position in', () => {
    const { strategy } = recorder();
    const keeping: AnyStrategy = {
      ...strategy,
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 5, y: 6, z: 0, w: 250, h: 150 }])),
        affordances: [],
      }),
      float: { keys: ['x'], place: ({ id, at }) => ({ placement: {}, state: { [id]: at.x } }) },
    };
    const { s } = floatedGroup();
    const host = new ContainerHost(s, ROOT, new Map([['desktop', keeping]]));
    host.setViewport(VIEWPORT);
    const projected = projectDeparture(s.truth, B).replacement;
    s.unregisterNode(B);
    expect(s.truth.getContainerState(ROOT)).toEqual({ [A]: 5 });
    expect(projected?.parentState).toEqual({ [A]: 5 });
    host.destroy();
  });

  it('projects the published tree by the strategy published with it', () => {
    const s = new Store({
      strategies: new Map([['desktop', desktop]]),
      clock: new FakeClock(),
      throttle: { notifyMs: 100 },
    });
    const { group } = floatedGroup({}, s);
    s.flushNow();
    s.setStrategy(ROOT, 'strip');
    expect(s.published.getNode(ROOT)?.container?.strategyId).toBe('desktop');
    const survivor = projectDeparture(s.published, B).replacement?.survivor;
    expect(survivor?.hints?.preferredSize).toEqual({ w: 300, h: 200 });
    expect(s.published.getNode(group)).toBeDefined();
  });

  it('leaves a survivor its own size in a restored store nothing has floated in', () => {
    const store = deserialize(serialize(floatedGroup().s));
    const [projected, live] = lifted(store);
    expect(live?.size).toEqual({ w: 90, h: 70 });
    expect(projected).toEqual(live);
  });

  it('checks floating departure eligibility without laying out the source row', () => {
    let layouts = 0;
    const strategy: AnyStrategy = {
      ...desktop,
      layout: (input) => {
        layouts++;
        return desktop.layout(input);
      },
    };
    const { s, group } = floatedGroup();
    s.setHints(group, { preferredSize: undefined });
    const host = new ContainerHost(s, ROOT, new Map([['desktop', strategy]]));
    host.setViewport(VIEWPORT);
    try {
      layouts = 0;
      expect(wrapKeepsTarget(s, B, C)).toBe(true);
      expect(wrapKeepsTarget(s, B, group)).toBe(false);
      expect(stackKeepsDestination(s, B, STACK)).toBe(true);
      expect(layouts).toBe(0);
    } finally {
      host.destroy();
    }
  });

  it('sizes a survivor by the slot its unsized group was drawn at', () => {
    const roomy: AnyStrategy = {
      name: 'roomy',
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 5, y: 6, z: 0, w: 250, h: 150 }])),
        affordances: [],
      }),
      float: {
        keys: ['x', 'y'],
        hasImplicitPosition: () => true,
        place: () => ({ placement: {} }),
      },
    };
    const { s, group } = floatedGroup();
    // The size record stays while the host takes the size back.
    s.setHints(group, { preferredSize: undefined });
    const host = new ContainerHost(s, ROOT, new Map([['desktop', roomy]]));
    host.setViewport(VIEWPORT);
    const [projected, live] = lifted(s);
    expect(live?.size).toEqual({ w: 250, h: 150 });
    expect(projected).toEqual(live);
    host.destroy();
  });
});
