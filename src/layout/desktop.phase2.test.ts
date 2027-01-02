import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { desktopResizeAnchor, desktopResizeEdge } from '../index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { Affordance, AnyLayoutStrategy, LayoutItem, Size } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { dockNode, floatNode } from '../tear.js';
import { captureTrace } from '../test-utils/capture-trace.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { mapChannelRects } from './channel-rects.js';
import type { DesktopConfig } from './desktop/config.js';
import { desktopStrategy } from './desktop/index.js';
import { mirrorFrame } from './desktop/mirror.js';
import { layers } from './desktop/place.js';
import { dispatchControl, unzoomForDrag } from './desktop-controls.js';
import { carryAffordance, carryEvent, outward } from './frame-fields.js';
import { gridStrategy } from './grid/index.js';
import { GRID_SEAM_BANDS, type GridSeam } from './grid/seams.js';
import { pageStrategy } from './page.js';
import { shelfStrategy } from './shelf.js';
import { stackStrategy } from './stack.js';
import { stuckRect } from './sticky.js';
import { stripStrategy } from './strip/index.js';
import { tilt, warp } from './warp.js';

const Z = asNodeId('z');
const CONTAINER = { w: 400, h: 300 };

interface Win {
  id: string;
  focus?: boolean;
  placement?: Record<string, unknown>;
  w?: number;
  h?: number;
  minSize?: Size;
  maxSize?: Size;
}

function desktop(config: Record<string, unknown>, wins: Win[], s = new Store()): Store {
  s.registerNode(createNode({ kind: 'zone', id: Z, container: { strategyId: 'desktop', config } }));
  for (const { id, focus, placement = {}, w = 100, h = 80, minSize, maxSize } of wins) {
    const nid = asNodeId(id);
    const hints: Record<string, Size> = { preferredSize: { w, h } };
    if (minSize) hints.minSize = minSize;
    if (maxSize) hints.maxSize = maxSize;
    s.registerNode(
      createNode({
        kind: 'window',
        id: nid,
        parentId: Z,
        placement,
        hints,
        ...(focus ? { focus } : {}),
      }),
    );
    s.showNode(nid);
  }
  return s;
}

type Inner = AnyLayoutStrategy;

function harness(inner?: Inner) {
  const strategy = desktopStrategy(inner);
  const itemsOf = (s: Store): LayoutItem[] => s.getChildren(Z).map((n) => nodeToLayoutItem(n));
  const optionsOf = (s: Store) =>
    (s.getNode(Z)?.container?.config ?? {}) as Record<string, unknown>;
  const layoutOf = (s: Store, container: Size = CONTAINER) => {
    const items = itemsOf(s);
    const options = optionsOf(s);
    return strategy.layout({
      items,
      container,
      state: strategy.initialState(items, options),
      options,
    });
  };
  const affordance = (s: Store, id: string, container = CONTAINER): Affordance => {
    const aff = layoutOf(s, container).affordances.find((a) => a.id === id);
    if (!aff) throw new Error(`no affordance ${id}`);
    return aff;
  };
  const drag = (s: Store, id: string, dx: number, dy: number, container = CONTAINER) =>
    dispatchStrategyAffordance(strategy, {
      event: { affordanceId: id, kind: 'drag', payload: { dx, dy } },
      affordance: affordance(s, id, container),
      store: s,
      parentId: Z,
      container,
      options: optionsOf(s),
      items: itemsOf(s),
    });
  const click = (s: Store, id: string) =>
    dispatchStrategyAffordance(strategy, {
      event: { affordanceId: id, kind: 'click', payload: {} },
      affordance: affordance(s, id),
      store: s,
      parentId: Z,
      container: CONTAINER,
      options: optionsOf(s),
      items: itemsOf(s),
    });
  return { strategy, layoutOf, affordance, drag, click };
}

const placementOf = (s: Store, id: string) => s.getNode(asNodeId(id))?.membership?.placement ?? {};

describe('desktop icon-layer routing', () => {
  it('applies the container drop policy to the committed nested grid layout', () => {
    const { strategy } = harness(gridStrategy as Inner);
    const options = { inner: { cols: 1, maxRows: 2, compact: 'up' }, drop: { cell: 'displace' } };
    const container = { w: 100, h: 100 };
    const items = [
      { id: 'a', placement: { icon: true, cell: { col: 0, row: 0 } } },
      { id: 'b', placement: { icon: true, cell: { col: 0, row: 1 } } },
    ];
    const cell = strategy.cellAt?.({
      items,
      options,
      container,
      point: { x: 25, y: 20 },
      sourceId: 'b',
    });
    expect(cell).toMatchObject({ col: 0, row: 0, priority: expect.any(Number) });
    if (!cell || cell.flowBefore !== undefined) throw new Error('expected a reserved icon cell');
    const landed = items.map((item) =>
      item.id === 'b' ? { ...item, placement: { ...item.placement, cell } } : item,
    );
    const result = strategy.layout({
      items: landed,
      options,
      container,
      state: strategy.initialState(landed, options),
    });
    expect(result.placements.get('b')?.y).toBe(0);
    expect(result.placements.get('a')?.y).toBeGreaterThan(0);
  });

  it('includes a direct icon arrival supplied only through insertItem', () => {
    const { strategy } = harness(gridStrategy as Inner);
    const items = [{ id: 'a', placement: { icon: true, cell: { col: 0, row: 0 } } }];
    const options = { inner: { cols: 2 } };
    const result = strategy.layout({
      items,
      options,
      container: CONTAINER,
      state: strategy.initialState(items, options),
      preview: {
        reorder: false,
        insertId: 'b',
        insertItem: { id: 'b', placement: { icon: true } },
        cursor: { x: 300, y: 25 },
        cell: { col: 1, row: 0 },
      },
    });
    expect(result.placements.get('b')).toMatchObject({ x: 200, y: 0 });
  });

  it('leaves window navigation to geometry and forwards navigation from icons', () => {
    const navigate = vi.fn(() => null);
    const inner: Inner = {
      name: 'icons',
      layout: () => ({ placements: new Map(), affordances: [] }),
      navigate,
    };
    const { strategy } = harness(inner);
    const items = [{ id: 'icon', placement: { icon: true } }, { id: 'window' }];
    const input = { items, options: {}, direction: 'right' } as const;
    expect(strategy.navigate?.({ ...input, from: 'window' })).toBeUndefined();
    expect(navigate).not.toHaveBeenCalled();
    expect(strategy.navigate?.({ ...input, from: 'icon' })).toBeNull();
    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ items: [items[0]] }));
  });

  it('puts foreground windows above explicit paint depths on icon affordances', () => {
    const inner: Inner = {
      name: 'icons',
      layout: () => ({
        placements: new Map([['icon', { x: 0, y: 0, z: 0, w: 75, h: 75 }]]),
        affordances: [
          {
            id: 'icon-control',
            kind: 'click',
            rect: { x: 0, y: 0, z: 0, w: 50, h: 50 },
            paintDepth: 10,
          },
        ],
      }),
    };
    const { layoutOf } = harness(inner);
    const s = desktop({}, [{ id: 'icon', placement: { icon: true } }, { id: 'window' }]);
    expect(layoutOf(s).placements.get('window')?.z).toBeGreaterThan(10);
  });

  it.each([false, true])(
    'floats a pane with carried icon and minimize flags (icon layer = %s)',
    (icons) => {
      const { strategy, layoutOf } = harness(icons ? (gridStrategy as Inner) : undefined);
      const s = desktop({ minimize: 'icon' }, []);
      const from = asNodeId('stack');
      const id = asNodeId('pane');
      s.registerNode(createNode({ id: from, container: { strategyId: 'stack', config: {} } }));
      s.registerNode(
        createNode({
          id,
          parentId: from,
          hints: { preferredSize: { w: 80, h: 60 } },
          placement: { icon: true, minimized: true, payload: 9 },
        }),
      );
      s.showNode(id);
      floatNode(s, strategy as Inner, id, Z, { at: { x: 120, y: 80 } });
      expect(s.truth.getPlacement(id)).toEqual({ x: 120, y: 80, payload: 9 });
      expect(layoutOf(s).placements.get(id)).toMatchObject({ x: 120, y: 80, w: 80, h: 60 });
    },
  );

  it('docks a shaded window from a desktop without an icon layer', () => {
    const { strategy } = harness();
    const s = desktop({ minimize: 'icon' }, [{ id: 'pane' }]);
    const id = asNodeId('pane');
    const to = asNodeId('stack');
    s.registerNode(
      createNode({ id: to, container: { strategyId: 'stack', config: { tear: 'float' } } }),
    );
    floatNode(s, strategy as Inner, id, Z, { at: { x: 120, y: 80 }, size: { w: 170, h: 100 } });
    s.patchPlacement(id, { minimized: true });
    const pane = nodeToLayoutItem(s.truth.getNode(id)!);
    expect(strategy.float?.floats?.(pane, { minimize: 'icon' })).toBe(true);
    dockNode(s, id, to, { from: strategy as Inner });
    expect(s.truth.getPlacement(id)).not.toHaveProperty('x');
    expect(s.truth.getPlacement(id)).not.toHaveProperty('y');
    expect(s.truth.getNode(id)?.hints?.preferredSize).toEqual({ w: 100, h: 80 });
  });
});

it('rechecks desktop Close when a grandchild destroy lock changes', () => {
  const { strategy } = harness();
  const s = desktop({ controls: ['close'] }, [{ id: 'a' }]);
  const window = asNodeId('a');
  s.ensureContainer(window, 'strip', {});
  const group = asNodeId('group');
  const leaf = asNodeId('leaf');
  s.registerNode(
    createNode({ id: group, parentId: window, container: { strategyId: 'strip', config: {} } }),
  );
  s.registerNode(createNode({ id: leaf, parentId: group }));
  const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
  host.setViewport(CONTAINER);
  const close = () => host.layout().affordances.some(({ id }) => id === 'desktop:close:a');
  expect(close()).toBe(true);
  s.setLock(leaf, { destroy: true });
  expect(close()).toBe(false);
  s.setLock(leaf, { destroy: false });
  expect(close()).toBe(true);
  host.destroy();
});

describe('desktop minimize placement', () => {
  it('releases a locked neighbor hold once an icon returns to the cascade', () => {
    const { layoutOf, click } = harness(desktopStrategy() as Inner);
    const s = desktop(
      { minimize: 'icon', controls: ['minimize'], inner: { controls: ['minimize'] } },
      [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    );
    s.setLock(asNodeId('b'), { move: true });
    const before = layoutOf(s).placements;
    click(s, 'desktop:minimize:a');
    expect(layoutOf(s).placements.get('b')).toMatchObject({ x: 24, y: 24 });
    click(s, 'desktop:minimize:a');
    expect(layoutOf(s).placements.get('b')).toEqual(before.get('b'));
    expect(layoutOf(s).placements.get('c')).toEqual(before.get('c'));
    expect(placementOf(s, 'b')).not.toHaveProperty('shadePosition');
  });
  it('shades in place and preserves a move-locked neighbor in a wrapped cascade', () => {
    const { layoutOf, click } = harness();
    const s = desktop({ wrap: true, controls: ['minimize'] }, [
      { id: 'a', h: 80 },
      { id: 'b', h: 290 },
      { id: 'c', h: 80 },
    ]);
    s.setLock(asNodeId('c'), { move: true });
    const before = layoutOf(s).placements;
    expect(before.get('b')).toMatchObject({ x: 0, y: 0, h: 290 });
    expect(before.get('c')).toMatchObject({ x: 24, y: 24 });
    click(s, 'desktop:minimize:b');
    const after = layoutOf(s).placements;
    expect(after.get('b')).toMatchObject({ x: 0, y: 0, h: 28 });
    expect(after.get('c')).toEqual(before.get('c'));
  });

  it('keeps later cascade slots while a clamped automatic window is shaded', () => {
    const { layoutOf, click } = harness();
    const s = desktop({ clamp: 'all', controls: ['minimize'] }, [
      { id: 'a' },
      { id: 'b', h: 290 },
      { id: 'c' },
    ]);
    const before = layoutOf(s).placements.get('c');
    expect(before).toMatchObject({ x: 48, y: 48 });
    click(s, 'desktop:minimize:b');
    expect(layoutOf(s).placements.get('c')).toEqual(before);
    click(s, 'desktop:minimize:b');
    expect(layoutOf(s).placements.get('c')).toEqual(before);
    expect(placementOf(s, 'b')).not.toHaveProperty('desktopCascade');
  });

  it('shades at the displayed title position of a clamped window', () => {
    const { layoutOf, click } = harness();
    const s = desktop({ clamp: 'all', controls: ['minimize'] }, [
      { id: 'a', h: 100, placement: { x: 12, y: 270 } },
    ]);
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 12, y: 200, h: 100 });
    click(s, 'desktop:minimize:a');
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 12, y: 200, h: 28 });
    expect(placementOf(s, 'a')).toMatchObject({
      x: 12,
      y: 200,
      minimized: true,
      shadePosition: { prior: { x: 12, y: 270 }, wrote: { y: 200 } },
    });
    click(s, 'desktop:minimize:a');
    expect(layoutOf(s, { w: 400, h: 400 }).placements.get('a')).toMatchObject({ x: 12, y: 270 });
    expect(placementOf(s, 'a').shadePosition).toBeUndefined();
  });

  it('holds a locked outer cascade slot when the inner desktop restores an icon', () => {
    const { layoutOf, click } = harness(desktopStrategy() as Inner);
    const s = desktop({ minimize: 'icon', inner: { controls: ['minimize'] } }, [
      { id: 'a', placement: { minimized: true } },
      { id: 'b' },
    ]);
    s.setLock(asNodeId('b'), { move: true });
    const before = layoutOf(s);
    const restore = before.affordances.find((affordance) => affordance.label === 'restore');
    expect(restore?.id).toBe('inner:desktop:minimize:a');
    expect(before.placements.get('b')).toMatchObject({ x: 0, y: 0 });
    click(s, restore!.id);
    const after = layoutOf(s);
    expect(placementOf(s, 'a').minimized).toBe(false);
    expect(after.placements.get('a')).toMatchObject({ h: 80 });
    expect(after.placements.get('b')).toMatchObject({ x: 0, y: 0 });
  });
});

describe('desktop window depth', () => {
  it('does not exchange icon slots through a shaded window’s depth control', () => {
    const trace = captureTrace('layout');
    const { strategy, layoutOf } = harness(gridStrategy as Inner);
    const options = {
      controls: ['depth', 'minimize'],
      minimize: 'icon',
      inner: { maxItems: 1, cols: 1 },
    };
    const s = desktop(options, [
      { id: 'back' },
      { id: 'icon', placement: { minimized: true } },
      { id: 'shade', placement: { minimized: true } },
    ]);
    const layout = layoutOf(s);
    expect(layout.placements.get('shade')?.h).toBe(28);
    expect(layout.placements.get('icon')?.h).toBeGreaterThan(28);
    expect(trace.matching(/shade minimized to an icon rejected by the icon layer/)).not.toEqual([]);
    expect(layout.affordances.map(({ id }) => id)).not.toContain('desktop:depth:shade');
    const affordanceId = 'desktop:depth:shade';
    dispatchStrategyAffordance(strategy, {
      event: { affordanceId, kind: 'click', payload: {} },
      affordance: { id: affordanceId, kind: 'click', rect: layout.placements.get('shade')! },
      store: s,
      parentId: Z,
      container: CONTAINER,
      options,
      items: s.getChildren(Z).map(nodeToLayoutItem),
    });
    expect(s.getNode(Z)?.container?.childOrder).toEqual(['back', 'icon', 'shade']);
    expect(trace.matching(/shade depth refused/)).not.toEqual([]);
    const { click } = harness(gridStrategy as Inner);
    click(s, 'desktop:depth:back');
    expect(layoutOf(s).placements).toEqual(layout.placements);
  });

  it('keeps a shade from a full icon layer beneath every window the depth control moves', () => {
    const { click, layoutOf } = harness(gridStrategy as Inner);
    const s = desktop({ controls: ['depth'], minimize: 'icon', inner: { maxItems: 1, cols: 1 } }, [
      { id: 'a' },
      { id: 'b' },
      { id: 'icon', placement: { minimized: true } },
      { id: 'shade', placement: { minimized: true, rank: 9 } },
    ]);
    const stack = () => {
      const { placements } = layoutOf(s);
      return ['a', 'b', 'shade'].sort((x, y) => placements.get(x)!.z - placements.get(y)!.z);
    };
    expect(stack()).toEqual(['shade', 'a', 'b']);
    click(s, 'desktop:depth:a');
    expect(stack()).toEqual(['shade', 'b', 'a']);
    click(s, 'desktop:depth:a');
    expect(stack()).toEqual(['shade', 'a', 'b']);
  });

  it.each([0, 2])('changes paint depth while preserving pinned order at endpoint %i', (pin) => {
    const { click, layoutOf } = harness();
    const ids = ['back', 'middle', 'front'];
    const s = desktop(
      { controls: ['depth'] },
      ids.map((id) => ({ id })),
    );
    s.setAllowsPinning(Z, true);
    const held = asNodeId(ids[pin]!);
    s.setPinned(held, pin);
    const before = layoutOf(s).placements;
    click(s, pin === 0 ? 'desktop:depth:front' : 'desktop:depth:back');
    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual(ids);
    const after = layoutOf(s).placements;
    expect(after.get(pin === 0 ? 'front' : 'back')?.z).toBe(pin === 0 ? 1 : 3);
    for (const id of ids) {
      expect(after.get(id)).toMatchObject({ x: before.get(id)?.x, y: before.get(id)?.y });
    }
  });

  it('keeps depth available for a window intentionally minimized to a shade', () => {
    const { click, layoutOf } = harness();
    const s = desktop({ controls: ['depth'], minimize: 'shade' }, [
      { id: 'back' },
      { id: 'shade', placement: { minimized: true } },
    ]);
    s.setLock(asNodeId('shade'), { move: true });
    expect(layoutOf(s).placements.get('shade')?.h).toBe(28);
    click(s, 'desktop:depth:shade');
    expect(s.getNode(Z)?.container?.childOrder).toEqual(['back', 'shade']);
    expect(layoutOf(s).placements.get('shade')?.z).toBe(1);
  });

  it('keeps the saved icon cell when toggling window depth', () => {
    const { click } = harness(gridStrategy as Inner);
    const cell = { col: 2, row: 0 };
    const s = desktop({ controls: ['depth', 'minimize'], minimize: 'icon', inner: { cols: 3 } }, [
      { id: 'back' },
      { id: 'front', placement: { minimized: true, cell } },
    ]);
    click(s, 'desktop:minimize:front');
    click(s, 'desktop:depth:front');
    expect(s.getNode(Z)?.container?.childOrder).toEqual(['back', 'front']);
    expect(placementOf(s, 'front').rank).toBe(-1);
    click(s, 'desktop:minimize:front');
    expect(placementOf(s, 'front')).toMatchObject({ minimized: true, cell });
  });

  it('keeps pinned and unpinned shelf icons in their cells when changing window depth', () => {
    const { click, layoutOf } = harness(shelfStrategy as Inner);
    const s = desktop({ controls: ['depth'] }, [
      { id: 'back' },
      { id: 'pinned-icon', placement: { icon: true } },
      { id: 'icon', placement: { icon: true } },
      { id: 'front' },
    ]);
    s.setAllowsPinning(Z, true);
    s.setPinned(asNodeId('pinned-icon'), 1);
    const before = layoutOf(s).placements;
    expect(before.get('pinned-icon')).toBeDefined();
    expect(before.get('icon')).toBeDefined();

    click(s, 'desktop:depth:back');
    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual([
      'back',
      'pinned-icon',
      'icon',
      'front',
    ]);
    const after = layoutOf(s).placements;
    expect(after.get('back')?.z).toBeGreaterThan(after.get('front')!.z);
    expect(after.get('pinned-icon')).toEqual(before.get('pinned-icon'));
    expect(after.get('icon')).toEqual(before.get('icon'));
    expect(s.getPinnedIndex(asNodeId('pinned-icon'))).toBe(1);
  });

  it('toggles depth from the live rank with the same published geometry', () => {
    const { strategy, affordance } = harness();
    const options = { controls: ['depth'] };
    const s = desktop(
      options,
      [{ id: 'back' }, { id: 'front' }],
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    s.flushNow();
    const affordanceId = 'desktop:depth:front';
    const input = {
      event: { affordanceId, kind: 'click', payload: {} } as const,
      affordance: affordance(s, affordanceId),
      store: s,
      parentId: Z,
      container: CONTAINER,
      options,
      items: s.getChildren(Z).map(nodeToLayoutItem),
    };
    dispatchStrategyAffordance(strategy, input);
    expect(s.getPlacement(asNodeId('front')).rank).toBe(-1);
    dispatchStrategyAffordance(strategy, input);
    expect(s.getPlacement(asNodeId('front')).rank).toBe(1);
    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual(['back', 'front']);
  });

  it('preserves move-locked cascade positions while changing stacking order', () => {
    const { strategy } = harness();
    const s = desktop({ controls: ['depth'] }, [
      { id: 'back' },
      { id: 'front' },
      { id: 'utility', placement: { layer: 'top' } },
    ]);
    s.setLock(asNodeId('front'), { move: true });
    s.setLock(asNodeId('utility'), { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const before = host.layout().placements;
    const front = asNodeId('front');
    const utility = asNodeId('utility');
    const event = { affordanceId: 'desktop:depth:front', kind: 'click', payload: {} } as const;
    expect(before.get(front)).toMatchObject({ x: 24, y: 24, z: 2 });
    expect(before.get(utility)).toMatchObject({ x: 48, y: 48, z: 3 });

    const commit = vi.fn();
    host.registerPlacementControl(utility, commit);
    host.dispatchAffordance(event);

    const after = host.layout().placements;
    expect(s.getNode(Z)?.container?.childOrder).toEqual(['back', 'front', 'utility']);
    expect(after.get(front)).toMatchObject({ x: 24, y: 24, z: 1 });
    expect(after.get(utility)).toEqual(before.get(utility));
    expect(placementOf(s, 'front')).toEqual({ rank: -1 });
    expect(placementOf(s, 'back')).toEqual({});
    expect(commit).not.toHaveBeenCalled();
    host.destroy();
  });

  it.each(['drag', 'zoom'] as const)(
    'preserves the cascade when a controlled %s needs holds',
    (action) => {
      const { strategy } = harness();
      const s = desktop({ drag: true, controls: ['zoom'] }, [
        { id: 'mover' },
        { id: 'held' },
        { id: 'last' },
      ]);
      s.setLock(asNodeId('held'), { move: true });
      const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
      host.setViewport(CONTAINER);
      const before = host.layout().placements;
      host.registerPlacementControl(asNodeId('mover'), () => {});
      host.dispatchAffordance(
        action === 'drag'
          ? { kind: 'drag', affordanceId: 'desktop:drag:mover', payload: { dx: 50, dy: 0 } }
          : { kind: 'click', affordanceId: 'desktop:zoom:mover', payload: {} },
      );

      expect(placementOf(s, 'held')).not.toHaveProperty('x');
      expect(host.layout().placements).toEqual(before);
      host.destroy();
    },
  );

  it('sends a front window behind a pinned peer while preserving the held slot', () => {
    const { click, layoutOf } = harness();
    const s = desktop({ controls: ['depth'] }, [
      { id: 'utility', placement: { layer: 'top' } },
      { id: 'back' },
      { id: 'front' },
    ]);
    s.setAllowsPinning(Z, true);
    s.setPinned(asNodeId('back'), 1);
    click(s, 'desktop:depth:front');
    expect(s.getNode(Z)?.container?.childOrder).toEqual(['utility', 'back', 'front']);
    expect(layoutOf(s).placements.get('front')?.z).toBe(1);
    expect(s.getPinnedIndex(asNodeId('back'))).toBe(1);
    expect(layoutOf(s).placements.get('utility')?.z).toBe(3);
  });

  it('emits only a placement event when depth changes', () => {
    const { strategy } = harness();
    const front = asNodeId('front');
    const s = desktop({ controls: ['depth'] }, [{ id: 'back' }, { id: front }]);
    s.setLock(front, { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const reordered = vi.fn();
    const placed = vi.fn();
    s.events.on('node.reordered', reordered);
    s.events.on('node.placementChanged', placed);

    host.dispatchAffordance({ affordanceId: 'desktop:depth:front', kind: 'click', payload: {} });

    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual(['back', 'front']);
    expect(host.layout().placements.get(front)).toMatchObject({ x: 24, y: 24, z: 1 });
    expect(reordered).not.toHaveBeenCalled();
    expect(placed).toHaveBeenCalledWith(expect.objectContaining({ id: front }));
    host.destroy();
  });

  it('focus raises without requesting a controlled peer to move', () => {
    const { strategy } = harness();
    const a = asNodeId('a');
    const s = desktop({ raise: 'focus' }, [{ id: a, focus: true }, { id: 'b' }]);
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const commit = vi.fn();
    host.registerPlacementControl(asNodeId('b'), commit);
    const before = host.layout().placements.get(asNodeId('b'));
    s.focusNode(a);

    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual([a, 'b']);
    expect(s.getPlacement(a)).toEqual({ rank: 1 });
    expect(host.layout().placements.get(asNodeId('b'))).toEqual({ ...before, z: 1 });
    expect(commit).not.toHaveBeenCalled();
    host.destroy();
  });

  it('keeps child order when a depth listener removes the target', () => {
    const { strategy } = harness();
    const front = asNodeId('front');
    const s = desktop({ controls: ['depth'] }, [{ id: 'back' }, { id: front }]);
    s.setLock(front, { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    let reordered: readonly string[] | undefined;
    s.events.on('node.placementChanged', ({ id }) => {
      if (id !== front) return;
      reordered = s.truth.getNode(Z)?.container?.childOrder;
      s.unregisterNode(front);
    });
    host.dispatchAffordance({ affordanceId: 'desktop:depth:front', kind: 'click', payload: {} });
    expect(reordered).toEqual(['back', 'front']);
    expect(s.truth.getNode(front)).toBeUndefined();
    host.destroy();
  });

  it('keeps the move-locked cascade position during a focus raise', () => {
    const { strategy } = harness();
    const s = desktop({ raise: 'focus' }, [{ id: 'a', focus: true }, { id: 'b' }]);
    const a = asNodeId('a');
    s.setLock(a, { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    expect(host.layout().placements.get(a)).toMatchObject({ x: 0, y: 0, z: 1 });
    s.focusNode(a);
    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual(['a', 'b']);
    expect(host.layout().placements.get(a)).toMatchObject({ x: 0, y: 0, z: 2 });
    host.destroy();
  });

  it('raises a move-locked shaded fallback with a rank patch alone', () => {
    const { strategy } = harness();
    const s = desktop({ minimize: 'icon' }, [
      { id: 'a', placement: { minimized: true } },
      { id: 'b' },
    ]);
    const a = asNodeId('a');
    s.setLock(a, { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    try {
      const before = host.layout().placements.get(a)!;
      s.raise(a);
      expect(s.truth.getContainerView(Z)?.childOrder).toEqual([a, 'b']);
      expect(s.truth.getPlacement(a)).toEqual({ minimized: true, rank: 1 });
      expect(host.layout().placements.get(a)).toEqual({ ...before, z: 2 });
    } finally {
      host.destroy();
    }
  });

  it('preserves a position written by a listener responding to a Depth change', () => {
    const { strategy } = harness();
    const s = desktop({ controls: ['depth'] }, [{ id: 'a' }, { id: 'b' }]);
    const b = asNodeId('b');
    s.setLock(b, { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const reordered = vi.fn();
    s.events.on('node.reordered', reordered);
    s.events.on('node.placementChanged', ({ id }) => {
      const placement = s.truth.getPlacement(id);
      if (id === b && placement.rank === -1 && placement.x === undefined)
        s.patchPlacement(b, { x: 65, y: 70 }, { force: true });
    });
    try {
      host.dispatchAffordance({ affordanceId: 'desktop:depth:b', kind: 'click', payload: {} });
      expect(s.truth.getPlacement(b)).toEqual({ rank: -1, x: 65, y: 70 });
      expect(reordered).not.toHaveBeenCalled();
      expect(s.truth.getContainerView(Z)?.childOrder).toEqual(['a', b]);
    } finally {
      host.destroy();
    }
  });

  it('raises implicit desktop windows without moving their cascade slots', () => {
    const { strategy } = harness();
    const s = desktop({ raise: 'click', drag: true }, [{ id: 'a' }, { id: 'b' }]);
    const a = asNodeId('a');
    const b = asNodeId('b');
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const before = host.layout().placements;

    s.raise(a);

    expect(s.truth.getNode(Z)?.container?.childOrder).toEqual([a, b]);
    const after = host.layout().placements;
    expect(after.get(a)).toEqual({ ...before.get(a), z: 2 });
    expect(after.get(b)).toEqual({ ...before.get(b), z: 1 });
    host.destroy();
  });

  it.each([{ x: 120 }, { y: 120 }])(
    'keeps a move-locked cascade position with only one explicit coordinate (%o)',
    (placement) => {
      const { strategy } = harness();
      const s = desktop({ raise: 'focus' }, [{ id: 'a', focus: true, placement }, { id: 'b' }]);
      const a = asNodeId('a');
      s.setLock(a, { move: true });
      const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
      host.setViewport(CONTAINER);
      const before = host.layout().placements.get(a);
      expect(before).toMatchObject({ x: 0, y: 0, z: 1 });

      s.focusNode(a);

      expect(host.layout().placements.get(a)).toEqual({ ...before, z: 2 });
      host.destroy();
    },
  );
});

describe('desktop gesture placement', () => {
  it('does not expose a title move handle for a move-locked window', () => {
    const { layoutOf } = harness();
    const s = desktop({ drag: true }, [{ id: 'locked' }, { id: 'open' }]);
    s.setLock(asNodeId('locked'), { move: true });
    const handles = layoutOf(s).affordances.map(({ id }) => id);
    expect(handles).toContain('desktop:drag:open');
    expect(handles).not.toContain('desktop:drag:locked');
  });

  it('respects a new drag override when a stale title affordance dispatches', () => {
    const { strategy } = harness();
    const a = asNodeId('a');
    const s = desktop(
      { drag: true },
      [{ id: a, placement: { x: 20, y: 30 } }],
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    s.flushNow();
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    host.layout();
    const event = {
      affordanceId: 'desktop:drag:a',
      kind: 'drag',
      payload: { dx: 15, dy: 25 },
    } as const;
    s.setPlacement(a, 'drag', false);
    host.dispatchAffordance(event);
    expect(s.getPlacement(a)).toMatchObject({ x: 20, y: 30 });
    s.setPlacement(a, 'drag', 'y');
    host.dispatchAffordance(event);
    expect(s.getPlacement(a)).toMatchObject({ x: 20, y: 55 });
    host.destroy();
  });

  it.each(['desktop:drag:a', 'desktop:resize:e:a'])(
    'keeps a move-locked peer in its cascade slot after %s',
    (affordanceId) => {
      const { strategy } = harness();
      const s = desktop({ drag: true, resizable: true }, [{ id: 'a' }, { id: 'b' }]);
      const b = asNodeId('b');
      s.setLock(b, { move: true });
      const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
      host.setViewport(CONTAINER);
      expect(host.layout().placements.get(b)).toMatchObject({ x: 24, y: 24 });
      host.dispatchAffordance({ affordanceId, kind: 'drag', payload: { dx: 10 } });
      expect(host.layout().placements.get(b)).toMatchObject({ x: 24, y: 24 });
      expect(s.getPlacement(b)).toEqual({});
      host.destroy();
    },
  );

  it('hands off a title drag after placement observers install its owner', () => {
    const { strategy } = harness();
    const store = desktop({ drag: true }, [{ id: 'a' }, { id: 'b' }]);
    const a = asNodeId('a');
    const b = asNodeId('b');
    store.setLock(b, { move: true });
    const host = new ContainerHost(store, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    host.layout();
    const commit = vi.fn();
    store.events.on('node.placementChanged', ({ id }) => {
      if (id === a) host.registerPlacementControl(a, commit);
    });
    store.events.on('node.metaChanged', () => {
      host.dispatchAffordance({
        affordanceId: 'desktop:drag:a',
        kind: 'drag',
        payload: { dx: 10 },
      });
    });
    store.setMeta(a, { title: 'drag' });
    expect(store.getPlacement(b)).toEqual({});
    expect(host.layout().placements.get(b)).toMatchObject({ x: 24, y: 24 });
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({ x: 10, y: 0 }), {
      affordanceId: 'desktop:drag:a',
      parentId: Z,
    });
    host.destroy();
  });

  it('accumulates incremental title drags and edge resizes before publication', () => {
    const { strategy } = harness();
    const s = desktop(
      { drag: true, resizable: true },
      [{ id: 'a' }],
      new Store({ throttle: { notifyMs: 100 }, clock: new FakeClock() }),
    );
    s.flushNow();
    const a = asNodeId('a');
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    host.layout();
    for (const affordanceId of ['desktop:drag:a', 'desktop:resize:e:a']) {
      for (let repeat = 0; repeat < 2; repeat++) {
        host.dispatchAffordance({ affordanceId, kind: 'drag', payload: { dx: 10 } });
      }
    }
    expect(s.truth.getNode(a)?.membership?.placement).toMatchObject({
      x: 20,
      y: 0,
      size: { w: 120 },
    });
    host.destroy();
  });
});

describe('desktop resize', () => {
  const { strategy, layoutOf, affordance, drag } = harness();
  const ids = (s: Store) => layoutOf(s).affordances.map((a) => a.id);

  it('emits nothing to resize unless asked', () => {
    const s = desktop({}, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    expect(ids(s)).toEqual([]);
  });

  it('puts an affordance on each edge and corner of a window', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    const kinds = Object.fromEntries(layoutOf(s).affordances.map((a) => [a.id, a.kind]));
    expect(kinds).toEqual({
      'desktop:resize:n:a': 'resize-y',
      'desktop:resize:s:a': 'resize-y',
      'desktop:resize:w:a': 'resize-x',
      'desktop:resize:e:a': 'resize-x',
      'desktop:resize:nw:a': 'resize-xy',
      'desktop:resize:ne:a': 'resize-xy',
      'desktop:resize:sw:a': 'resize-xy',
      'desktop:resize:se:a': 'resize-xy',
    });
  });

  it('lays the edges 6px thick inside the window, with 12px corners between them', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    expect(affordance(s, 'desktop:resize:e:a').rect).toEqual({ x: 104, y: 32, z: 1, w: 6, h: 56 });
    expect(affordance(s, 'desktop:resize:n:a').rect).toEqual({ x: 22, y: 20, z: 1, w: 76, h: 6 });
    expect(affordance(s, 'desktop:resize:se:a').rect).toEqual({
      x: 98,
      y: 88,
      z: 1,
      w: 12,
      h: 12,
    });
  });

  it('keeps the north edge usable on a narrow window with no enabled corners', () => {
    const s = desktop({ resizable: ['n'] }, [{ id: 'a', w: 20, h: 40 }]);
    expect(affordance(s, 'desktop:resize:n:a').rect).toMatchObject({ x: 0, w: 20, h: 6 });
  });

  it('preserves the saved vertical position through horizontal resize and drag', () => {
    const s = desktop({ clamp: 'all', resizable: ['e'], drag: 'x' }, [
      { id: 'a', placement: { x: 30, y: 400 }, h: 100 },
    ]);
    expect(layoutOf(s).placements.get('a')?.y).toBe(200);
    drag(s, 'desktop:resize:e:a', -20, 0);
    expect(placementOf(s, 'a')).toMatchObject({ size: { w: 80 }, y: 400 });
    drag(s, 'desktop:drag:a', 20, 0);
    expect(layoutOf(s, { w: 400, h: 600 }).placements.get('a')).toMatchObject({
      x: 50,
      y: 400,
      w: 80,
    });
  });

  it.each([
    ['top-right', 'nesw-resize'],
    ['bottom-left', 'nesw-resize'],
    ['bottom-right', 'nwse-resize'],
  ] as const)('reflects the diagonal cursor for %s', (iconFrom, cursor) => {
    const s = desktop({ resizable: ['se'] }, [{ id: 'a' }]);
    const corner = affordance(s, 'desktop:resize:se:a');
    expect(carryAffordance(corner, outward(mirrorFrame({ iconFrom }, CONTAINER))).cursor).toBe(
      cursor,
    );
  });

  it('honors edgeSize', () => {
    const s = desktop({ resizable: true, edgeSize: 4 }, [{ id: 'a', placement: { x: 0, y: 0 } }]);
    expect(affordance(s, 'desktop:resize:s:a').rect).toEqual({ x: 8, y: 76, z: 1, w: 84, h: 4 });
    expect(affordance(s, 'desktop:resize:nw:a').rect).toMatchObject({ w: 8, h: 8 });
  });

  it('names the child it resizes, and a cursor for each direction', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 0, y: 0 } }]);
    expect(affordance(s, 'desktop:resize:ne:a')).toMatchObject({
      childId: 'a',
      affects: ['a'],
      cursor: 'nesw-resize',
      label: 'resize',
    });
    expect(affordance(s, 'desktop:resize:w:a').cursor).toBe('ew-resize');
    expect(affordance(s, 'desktop:resize:s:a').cursor).toBe('ns-resize');
    expect(affordance(s, 'desktop:resize:se:a').cursor).toBe('nwse-resize');
  });

  it("lets a window's placement override the container's resize", () => {
    const s = desktop({ resizable: true }, [
      { id: 'a', placement: { resizable: false } },
      { id: 'b', placement: { x: 0, y: 0 } },
    ]);
    expect(ids(s).some((id) => id.endsWith(':a'))).toBe(false);
    const t = desktop({}, [{ id: 'c', placement: { resizable: true } }]);
    expect(ids(t)).toHaveLength(8);
  });

  it('gives a shaded window nothing to resize', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { minimized: true } }]);
    expect(ids(s)).toEqual([]);
  });

  it.each([12, 20])('keeps the center of a %dpx window title free of resize handles', (w) => {
    const s = desktop({ resizable: true, drag: true, handleSize: 6 }, [{ id: 'a', w }]);
    const { rect: title } = affordance(s, 'desktop:drag:a');
    const x = title.x + title.w / 2;
    const y = title.y + title.h / 2;
    const { layoutOf } = harness();
    expect(
      layoutOf(s).affordances.filter(
        ({ rect, id }) =>
          id.startsWith('desktop:resize:') &&
          x >= rect.x &&
          x < rect.x + rect.w &&
          y >= rect.y &&
          y < rect.y + rect.h,
      ),
    ).toEqual([]);
  });

  it('draws the edges above the title band, and the minimize box above both', () => {
    const s = desktop({ resizable: true, drag: true, minimizable: true }, [
      { id: 'a', placement: { x: 0, y: 0 } },
    ]);
    const order = ids(s);
    expect(order.indexOf('desktop:drag:a')).toBeLessThan(order.indexOf('desktop:resize:n:a'));
    expect(order.indexOf('desktop:resize:se:a')).toBeLessThan(order.indexOf('desktop:minimize:a'));
  });

  it('reports each edge as its position, with the range the drag can reach', () => {
    const s = desktop({ resizable: true }, [
      {
        id: 'a',
        placement: { x: 100, y: 50 },
        minSize: { w: 40, h: 30 },
        maxSize: { w: 150, h: 500 },
      },
    ]);
    expect(affordance(s, 'desktop:resize:e:a').bounds).toEqual({
      orientation: 'horizontal',
      valueNow: 200,
      valueMin: 140,
      valueMax: 250,
      atMin: false,
      atMax: false,
    });
    // The top edge can rise to the container's top, and fall to the floor.
    expect(affordance(s, 'desktop:resize:n:a').bounds).toEqual({
      orientation: 'vertical',
      valueNow: 50,
      valueMin: 0,
      valueMax: 100,
      atMin: false,
      atMax: false,
    });
    expect(affordance(s, 'desktop:resize:se:a').bounds).toBeUndefined();
  });

  it('flags an edge that sits at the end of its range', () => {
    const s = desktop({ resizable: true }, [
      { id: 'a', placement: { x: 0, y: 0 }, minSize: { w: 100, h: 10 } },
    ]);
    expect(affordance(s, 'desktop:resize:w:a').bounds).toMatchObject({ atMin: true, atMax: true });
    expect(affordance(s, 'desktop:resize:e:a').bounds).toMatchObject({ atMin: true, atMax: false });
  });

  it('writes placement.size from the right edge, keeping the other axis', () => {
    const s = desktop({ resizable: true }, [
      { id: 'a', placement: { x: 10, y: 20, size: { h: 90 } } },
    ]);
    drag(s, 'desktop:resize:e:a', 30, 99);
    expect(placementOf(s, 'a')).toEqual({ x: 10, y: 20, size: { w: 130, h: 90 } });
    expect(layoutOf(s).placements.get('a')).toEqual({ x: 10, y: 20, z: 1, w: 130, h: 90 });
  });

  it('moves x with the left edge so the right edge stays put', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 50, y: 20 } }]);
    drag(s, 'desktop:resize:w:a', -20, 0);
    expect(placementOf(s, 'a')).toMatchObject({ x: 30, y: 20, size: { w: 120 } });
  });

  it('resizes both axes from a corner, moving y from a top corner', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 50, y: 60 } }]);
    drag(s, 'desktop:resize:ne:a', 10, -15);
    expect(layoutOf(s).placements.get('a')).toEqual({ x: 50, y: 45, z: 1, w: 110, h: 95 });
    drag(s, 'desktop:resize:se:a', -5, 5);
    expect(layoutOf(s).placements.get('a')).toEqual({ x: 50, y: 45, z: 1, w: 105, h: 100 });
  });

  it('writes the position a cascaded window shows at when its left edge moves', () => {
    const s = desktop({ resizable: true, cascade: 30 }, [{ id: 'a' }, { id: 'b' }]);
    drag(s, 'desktop:resize:w:b', 10, 0);
    expect(placementOf(s, 'b')).toMatchObject({ x: 40, y: 30, size: { w: 90 } });
  });

  it('stops at hints.minSize and hints.maxSize', () => {
    const s = desktop({ resizable: true }, [
      {
        id: 'a',
        placement: { x: 100, y: 100 },
        minSize: { w: 60, h: 50 },
        maxSize: { w: 120, h: 100 },
      },
    ]);
    drag(s, 'desktop:resize:se:a', 500, -500);
    expect(layoutOf(s).placements.get('a')).toMatchObject({ w: 120, h: 50 });
    drag(s, 'desktop:resize:w:a', 500, 0);
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 160, w: 60 });
  });

  it('keeps a window twice the edge size across with no minSize', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 0, y: 0 } }]);
    drag(s, 'desktop:resize:se:a', -500, -500);
    expect(layoutOf(s).placements.get('a')).toMatchObject({ w: 12, h: 12 });
  });

  it("stops a growing edge at the container's edge", () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 350, y: 10 } }]);
    drag(s, 'desktop:resize:e:a', 80, 0);
    // Already past the edge: it may not grow further, and is not pulled back.
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 350, w: 100 });
    const t = desktop({ resizable: true }, [{ id: 'b', placement: { x: 30, y: 10 } }]);
    drag(t, 'desktop:resize:w:b', -80, 0);
    expect(layoutOf(t).placements.get('b')).toMatchObject({ x: 0, w: 130 });
  });

  it('refuses to resize a window whose lock forbids resizing', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    const handle = affordance(s, 'desktop:resize:se:a');
    s.setLock(asNodeId('a'), { resize: true });
    expect(ids(s)).not.toContain(handle.id);
    dispatchStrategyAffordance(strategy, {
      event: { affordanceId: handle.id, kind: 'drag', payload: { dx: 30, dy: 30 } },
      affordance: handle,
      store: s,
      parentId: Z,
      container: CONTAINER,
      options: { resizable: true },
      items: s.getChildren(Z).map(nodeToLayoutItem),
    });
    expect(placementOf(s, 'a')).toEqual({ x: 10, y: 20 });
  });

  it('leaves the title control room when a resize lock suppresses both top corners', () => {
    const s = desktop({ resizable: true, controls: ['minimize'] }, [{ id: 'a', w: 24, h: 40 }]);
    s.setLock(asNodeId('a'), { resize: true });
    expect(affordance(s, 'desktop:minimize:a').rect.w).toBeGreaterThan(0);
  });

  it('moves no edge that would move a window whose lock forbids moving', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    s.setLock(asNodeId('a'), { move: true });
    drag(s, 'desktop:resize:ne:a', 30, -10);
    expect(layoutOf(s).placements.get('a')).toEqual({ x: 10, y: 20, z: 1, w: 130, h: 80 });
  });

  it.each(['all', 'bar'] as const)(
    'keeps move-locked cascade columns anchored with clamp %s',
    (clamp) => {
      const s = desktop({ resizable: true, clamp }, [{ id: 'a' }, { id: 'b', w: 390, h: 290 }]);
      s.setLock(asNodeId('b'), { move: true });
      const rect = layoutOf(s).placements.get('b');
      expect(rect).toMatchObject({ x: 10, w: 390 });
      expect(affordance(s, 'desktop:resize:e:b').bounds?.valueMin).toBe(400);
      drag(s, 'desktop:resize:e:b', -100, 0);
      expect(layoutOf(s).placements.get('b')).toEqual(rect);
    },
  );

  it('preserves the opposite displayed edge when shrinking a clamped window', () => {
    const s = desktop({ resizable: true, clamp: 'all' }, [
      { id: 'a', placement: { x: 350, y: 20 }, w: 200 },
    ]);
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 200, w: 200 });
    drag(s, 'desktop:resize:e:a', -50, 0);
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 200, w: 150 });
  });

  it('keeps a pane with zero minimum visible after shrinking it', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', minSize: { w: 0, h: 40 } }]);
    drag(s, 'desktop:resize:e:a', -100, 0);
    expect(layoutOf(s).placements.get('a')?.w).toBe(1);
  });

  it('omits resize handles and ranges that require moving a locked window', () => {
    const s = desktop({ resizable: true }, [{ id: 'a' }]);
    s.setLock(asNodeId('a'), { move: true });
    expect(ids(s)).not.toContain('desktop:resize:w:a');
    expect(ids(s)).not.toContain('desktop:resize:n:a');
    expect(affordance(s, 'desktop:resize:ne:a').kind).toBe('resize-x');
  });

  it('resizes through a ContainerHost with no DOM', () => {
    const s = desktop({ resizable: true }, [{ id: 'a', placement: { x: 10, y: 20 } }]);
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as never]]));
    host.setViewport(CONTAINER);
    host.dispatchAffordance({
      affordanceId: 'desktop:resize:se:a',
      kind: 'drag',
      payload: { dx: 3, dy: 4 },
    });
    expect(host.layout().placements.get(asNodeId('a'))).toMatchObject({ w: 103, h: 84 });
    host.destroy();
  });

  it('declares resizable and edgeSize in its config spec', () => {
    expect(strategy.configSpec).toMatchObject({ edgeSize: 'number' });
    expect(strategy.configSpec).toHaveProperty('resizable');
  });
});

describe('desktop layer', () => {
  const { layoutOf, affordance } = harness();
  const zs = (s: Store, ids: string[]) => ids.map((id) => layoutOf(s).placements.get(id)?.z);

  it('draws a window on the top layer above every window without it', () => {
    const s = desktop({}, [
      { id: 'dock', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 'a', placement: { x: 10, y: 10 } },
      { id: 'b', placement: { x: 20, y: 20 } },
    ]);
    expect(zs(s, ['a', 'b', 'dock'])).toEqual([1, 2, 3]);
  });

  it('keeps child order within each layer', () => {
    const s = desktop({}, [
      { id: 't1', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 'a', placement: { x: 0, y: 0 } },
      { id: 't2', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 'b', placement: { x: 0, y: 0 } },
    ]);
    expect(zs(s, ['a', 'b', 't1', 't2'])).toEqual([1, 2, 3, 4]);
  });

  it('keeps a raised window under the top layer', () => {
    const s = desktop({}, [
      { id: 'a', placement: { x: 0, y: 0 } },
      { id: 'dock', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 'b', placement: { x: 0, y: 0 } },
    ]);
    s.raise(asNodeId('a'));
    expect(zs(s, ['b', 'a', 'dock'])).toEqual([1, 2, 3]);
  });

  it('raises a top-layer window among its own layer', () => {
    const s = desktop({}, [
      { id: 't1', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 't2', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 'a', placement: { x: 0, y: 0 } },
    ]);
    s.raise(asNodeId('t1'));
    expect(zs(s, ['a', 't2', 't1'])).toEqual([1, 2, 3]);
  });

  it("stacks a window's affordances at its layered z", () => {
    const s = desktop({ drag: true, resizable: true }, [
      { id: 'dock', placement: { x: 0, y: 0, layer: 'top' } },
      { id: 'a', placement: { x: 0, y: 0 } },
    ]);
    expect(affordance(s, 'desktop:drag:dock').rect.z).toBe(2);
    expect(affordance(s, 'desktop:resize:se:dock').rect.z).toBe(2);
    expect(affordance(s, 'desktop:drag:a').rect.z).toBe(1);
  });

  it('treats any other layer value as the normal layer', () => {
    const s = desktop({}, [
      { id: 'a', placement: { x: 0, y: 0, layer: 'bottom' } },
      { id: 'b', placement: { x: 0, y: 0 } },
    ]);
    expect(zs(s, ['a', 'b'])).toEqual([1, 2]);
  });

  it('keeps the cascade in child order, whatever the layer', () => {
    const s = desktop({ cascade: 30 }, [{ id: 'dock', placement: { layer: 'top' } }, { id: 'a' }]);
    expect(layoutOf(s).placements.get('dock')).toMatchObject({ x: 0, y: 0, z: 2 });
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 30, y: 30, z: 1 });
  });
});

describe('projected desktop icons', () => {
  it('forwards only icon-layer arrivals to the inner page strategy', () => {
    const strategy = desktopStrategy(pageStrategy(gridStrategy));
    const config = {};
    const s = desktop(config, [{ id: 'a', placement: { page: 2 } }]);
    const a = asNodeId('a');
    const items = s.getChildren(Z).map((node) => nodeToLayoutItem(node));
    const state = strategy.initialState(items, config);
    const next = strategy.land?.({
      ids: [a],
      state,
      store: s,
      parentId: Z,
      container: CONTAINER,
      options: config,
      items,
    });
    expect(next).toBe(state);
    expect(placementOf(s, 'a').page).toBe(2);
  });

  it('keeps window drops independent from icon capacity and cell previews', () => {
    const strategy = desktopStrategy(gridStrategy);
    const options = { inner: { maxItems: 1, cols: 2, drop: { cell: true } } };
    const icon: LayoutItem = { id: 'icon', placement: { icon: true } };
    const window: LayoutItem = { id: 'window', natural: { w: 100, h: 80 } };
    const items = [icon, window];
    const state = strategy.initialState(items, options);
    expect(strategy.canAccept?.(items, options, { sourceId: 'window', state })).toBe(true);
    expect(
      strategy.canAccept?.([icon, { id: 'icon2', placement: { icon: true } }], options, {
        sourceId: 'icon2',
        state,
      }),
    ).toBe(false);
    expect(
      strategy.cellAt?.({
        items: [icon],
        options: { ...options, drop: { cell: true, fit: 'refuse' } },
        state,
        sourceId: 'window',
        insertItem: window,
        point: { x: 270, y: 20 },
        container: CONTAINER,
      }),
    ).toBeNull();
    const preview = strategy.layout({
      items,
      options,
      state,
      container: CONTAINER,
      preview: {
        reorder: true,
        insertId: 'window',
        cell: { col: 1, row: 0 },
        cursor: { x: 270, y: 20 },
      },
    });
    expect(preview.isPreview).toBeUndefined();
    expect(preview.placements.has('window')).toBe(true);
    expect(preview.unplaced).toBeUndefined();
  });

  it('accepts a typed raise option alongside title dragging', () => {
    const config: DesktopConfig = { raise: 'click', drag: true };
    const s = desktop({ ...config }, [{ id: 'window' }]);
    expect(harness().affordance(s, 'desktop:drag:window').kind).toBe('drag-xy');
  });

  it('remaps the desktop insertion index to the displayed icon subset', () => {
    const items: LayoutItem[] = [
      { id: 'window', hints: { preferredSize: { w: 100, h: 80 } } },
      { id: 'a', placement: { icon: true } },
      { id: 'b', placement: { icon: true } },
    ];
    const seen: number[] = [];
    const strategy = desktopStrategy({
      name: 'observe icon insertion',
      layout: ({ preview }) => {
        if (preview?.insertIndex !== undefined) seen.push(preview.insertIndex);
        return { placements: new Map(), affordances: [] };
      },
    });
    strategy.layout({
      items,
      options: {},
      container: CONTAINER,
      state: strategy.initialState(items, {}),
      preview: { reorder: true, insertId: 'b', insertIndex: 2, cursor: { x: 0, y: 0 } },
    });
    expect(seen).toEqual([1]);
  });

  it('keeps the actual window above icons with positive inner depth', () => {
    const config = {};
    const { layoutOf } = harness({
      name: 'layered',
      layout: ({ items }) => ({
        placements: new Map(items.map((item) => [item.id, { x: 0, y: 0, w: 64, h: 64, z: 4 }])),
        affordances: [],
      }),
    });
    const s = desktop(config, [{ id: 'icon', placement: { icon: true } }, { id: 'window' }]);
    const layout = layoutOf(s);
    expect(layout.placements.get('window')!.z).toBeGreaterThan(layout.placements.get('icon')!.z);
  });

  it('withholds the inner desktop drag handle from a projected icon', () => {
    const { layoutOf } = harness(desktopStrategy() as Inner);
    const s = desktop({ minimize: 'icon', inner: { drag: true } }, [
      { id: 'a', placement: { minimized: true, x: 12, y: 15 } },
      { id: 'b', placement: { drag: true } },
    ]);
    const result = layoutOf(s);
    expect(result.placements.has('a')).toBe(true);
    expect(
      result.affordances.find((a) => a.childId === 'a' && a.kind.startsWith('drag-')),
    ).toBeUndefined();
    expect(result.affordances.find((a) => a.childId === 'b' && a.kind === 'drag-xy')).toBeDefined();
    expect(placementOf(s, 'a')).toMatchObject({ x: 12, y: 15 });
  });

  it('can zoom a shaded window that could not reserve an icon slot', () => {
    const { strategy, layoutOf, affordance } = harness(gridStrategy as Inner);
    const options = {
      minimize: 'icon',
      controls: ['minimize', 'zoom'],
      inner: { maxItems: 1, cols: 1 },
    };
    const s = desktop(options, [
      { id: 'icon', placement: { icon: true } },
      { id: 'a', placement: { minimized: true, x: 17, y: 27 } },
    ]);
    const id = 'desktop:zoom:a';
    const click = () =>
      dispatchStrategyAffordance(strategy, {
        event: { affordanceId: id, kind: 'click', payload: {} },
        affordance: affordance(s, id),
        store: s,
        parentId: Z,
        container: CONTAINER,
        options,
        items: s.getChildren(Z).map((node) => nodeToLayoutItem(node)),
      });

    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 17, y: 27, h: 28 });
    click();
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 0, y: 0, ...CONTAINER });
    expect(placementOf(s, 'a').minimized).toBeUndefined();
    click();
    expect(layoutOf(s).placements.get('a')).toMatchObject({ x: 17, y: 27, h: 80 });
  });

  it('uses the same hidden icon reservation when dispatching the shade’s zoom', () => {
    const strategy = desktopStrategy({
      name: 'reserve hidden icon slot',
      layout: ({ hidden, items }) => ({
        placements: new Map(
          (hidden?.length ? [] : items.slice(0, 1)).map(({ id }) => [
            id,
            { x: 0, y: 0, z: 0, w: 64, h: 64 },
          ]),
        ),
        affordances: [],
      }),
    });
    const s = desktop({ minimize: 'icon', controls: ['zoom'] }, [
      { id: 'hidden', placement: { icon: true } },
      { id: 'shade', placement: { minimized: true } },
    ]);
    const shade = asNodeId('shade');
    s.hideNode(asNodeId('hidden'));
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    expect(host.layout().placements.get(shade)?.h).toBe(28);
    host.dispatchAffordance({ affordanceId: 'desktop:zoom:shade', kind: 'click', payload: {} });
    expect(host.layout().placements.get(shade)).toMatchObject(CONTAINER);
    expect(s.getPlacement(shade).minimized).toBeUndefined();
    host.destroy();
  });

  it('can restore a shaded window that could not reserve an icon slot', () => {
    const { strategy, layoutOf, affordance } = harness(gridStrategy as Inner);
    const options = { minimize: 'icon', controls: ['minimize'], inner: { maxItems: 1, cols: 1 } };
    const s = desktop(options, [
      { id: 'icon', placement: { icon: true } },
      { id: 'a', placement: { minimized: true } },
    ]);
    const id = 'desktop:minimize:a';
    expect(layoutOf(s).placements.get('a')?.h).toBe(28);
    expect(affordance(s, id).label).toBe('restore');
    dispatchStrategyAffordance(strategy, {
      event: { affordanceId: id, kind: 'click', payload: {} },
      affordance: affordance(s, id),
      store: s,
      parentId: Z,
      container: CONTAINER,
      options,
      items: s.getChildren(Z).map((node) => nodeToLayoutItem(node)),
    });
    expect(layoutOf(s).placements.get('a')?.h).toBe(80);
  });

  it('forwards the mirrored pointer to the inner layout', () => {
    const seen: unknown[] = [];
    const strategy = desktopStrategy({
      name: 'pointer',
      layout: ({ pointer }) => {
        seen.push(pointer);
        return { placements: new Map(), affordances: [] };
      },
    });
    const items: LayoutItem[] = [{ id: 'icon', placement: { icon: true } }];
    const options = { iconFrom: 'top-right' };
    const input = { items, options, container: CONTAINER, pointer: { x: 20, y: 42 } };
    strategy.layout({ ...input, state: strategy.initialState(items, options) });
    expect(seen).toEqual([{ x: 380, y: 42 }]);
  });

  it('skips hidden windows and reverses the reveal direction of a mirrored icon', () => {
    const strategy = desktopStrategy(stripStrategy);
    const items: LayoutItem[] = [
      { id: 'icon', placement: { icon: true }, natural: { w: 64, h: 64 } },
    ];
    const options = {
      iconFrom: 'top-right',
      inner: { axis: 'x', resizeMode: 'neighbor', overshoot: 'hide' },
    };
    const r = strategy.layout({
      items,
      options,
      state: strategy.initialState(items, options),
      container: CONTAINER,
      hidden: [
        { id: 'disk', before: 0, placement: { icon: true } },
        { id: 'window', before: 0 },
      ],
    });
    expect(r.affordances.filter((handle) => handle.reveal).map(({ reveal }) => reveal)).toEqual([
      { id: 'disk', direction: -1, threshold: 24 },
    ]);
  });

  it('reflects a horizontal drag reveal only when the icon layer mirrors X', () => {
    const aff: Affordance = {
      id: 'hidden',
      kind: 'drag-x',
      rect: { x: 0, y: 0, z: 0, w: 20, h: 20 },
      reveal: { id: 'hidden', direction: 1, threshold: 24 },
    };
    expect(
      carryAffordance(aff, outward(mirrorFrame({ iconFrom: 'top-right' }, CONTAINER))).reveal
        ?.direction,
    ).toBe(-1);
    expect(
      carryAffordance(aff, outward(mirrorFrame({ iconFrom: 'bottom-left' }, CONTAINER))).reveal
        ?.direction,
    ).toBe(1);
  });

  it("keeps an icon's placement flags, without its window size, and its own meta", () => {
    const { icons } = layers(
      [
        {
          id: 'w',
          placement: { minimized: true, size: { w: 500, h: 300 }, category: 'work' },
          meta: { title: 'Mail' },
        },
      ],
      { minimize: 'icon' },
      true,
    );
    expect(icons[0]?.placement).toEqual({ minimized: true, category: 'work' });
    expect(icons[0]?.meta).toEqual({ title: 'Mail' });
  });

  it('stores grid-track edits under the nested icon options', () => {
    const { drag } = harness(gridStrategy as Inner);
    const options = { inner: { resizable: true, tracks: { cols: [100, 100] } } };
    const s = desktop(options, [
      { id: 'one', placement: { icon: true } },
      { id: 'two', placement: { icon: true } },
    ]);
    drag(s, 'track-x-0', -8, 0);
    expect(s.getContainerView(Z)?.config).toEqual({
      inner: { resizable: true, tracks: { cols: [92, 100] } },
    });
  });

  it('suppresses Zoom added by the nested desktop for a projected icon', () => {
    const { layoutOf } = harness(desktopStrategy() as Inner);
    const s = desktop({ minimize: 'icon', inner: { controls: ['zoom'] } }, [
      { id: 'a', placement: { minimized: true } },
    ]);
    expect(layoutOf(s).affordances.map(({ id }) => id)).not.toContain('inner:desktop:zoom:a');
  });

  it('preserves hide locks and withholds resize handles over minimized windows', () => {
    const inner: Inner = {
      name: 'icons',
      layout: ({ items }) => {
        const icon = items[0]!;
        expect(icon.lock?.hide).toBe(true);
        const rect = { x: 0, y: 0, z: 0, w: 64, h: 64 };
        return {
          placements: new Map([[icon.id, rect]]),
          affordances: [{ id: 'icon:resize', kind: 'resize-x', rect, affects: [icon.id] }],
        };
      },
    };
    const { layoutOf } = harness(inner);
    const s = desktop({ minimize: 'icon' }, [{ id: 'a', placement: { minimized: true } }]);
    s.setLock(asNodeId('a'), { hide: true });
    expect(layoutOf(s).affordances).toEqual([]);
  });
});

describe('desktop iconFrom', () => {
  const icon = (id: string): LayoutItem => ({
    id,
    placement: { icon: true },
    hints: { preferredSize: { w: 64, h: 64 } },
  });
  const icons = (n: number) => Array.from({ length: n }, (_, i) => icon(`i${i + 1}`));
  function run(
    items: LayoutItem[],
    options: Record<string, unknown>,
    inner: Inner = shelfStrategy as Inner,
    container: Size = CONTAINER,
  ) {
    const s = desktopStrategy(inner);
    return s.layout({ items, container, state: s.initialState(items, options), options });
  }
  const at = (r: ReturnType<typeof run>, id: string) => {
    const p = r.placements.get(id);
    return p && { x: p.x, y: p.y };
  };

  it('lines icons up from the top-left by default', () => {
    const r = run(icons(2), {});
    expect([at(r, 'i1'), at(r, 'i2')]).toEqual([
      { x: 0, y: 0 },
      { x: 64, y: 0 },
    ]);
  });

  it('fills from the bottom-left with rows going up, as Windows 3.1 does', () => {
    const r = run(icons(7), { iconFrom: 'bottom-left' });
    expect(at(r, 'i1')).toEqual({ x: 0, y: 236 });
    expect(at(r, 'i6')).toEqual({ x: 320, y: 236 });
    expect(at(r, 'i7')).toEqual({ x: 0, y: 172 });
  });

  it('runs right to left from the top-right', () => {
    const r = run(icons(2), { iconFrom: 'top-right' });
    expect([at(r, 'i1'), at(r, 'i2')]).toEqual([
      { x: 336, y: 0 },
      { x: 272, y: 0 },
    ]);
  });

  it('starts in the bottom-right corner', () => {
    expect(at(run(icons(1), { iconFrom: 'bottom-right' }), 'i1')).toEqual({ x: 336, y: 236 });
  });

  it('reports rows past the top as overflow above, not below', () => {
    const r = run(icons(7), { iconFrom: 'bottom-left' }, undefined, { w: 400, h: 100 });
    expect(at(r, 'i7')).toEqual({ x: 0, y: -28 });
    expect(r.overflow).toEqual({ w: 0, h: 0, top: 28 });
  });

  it('leaves windows where they are', () => {
    const win: LayoutItem = {
      id: 'w',
      placement: { x: 10, y: 20 },
      hints: { preferredSize: { w: 50, h: 40 } },
    };
    const r = run([win, icon('i1')], { iconFrom: 'bottom-right' });
    expect(r.placements.get('w')).toEqual({ x: 10, y: 20, z: 1, w: 50, h: 40 });
  });

  it('puts the restore toggle over an iconified window where it now shows', () => {
    const win: LayoutItem = {
      id: 'w',
      placement: { minimized: true },
      hints: { preferredSize: { w: 50, h: 40 } },
    };
    const r = run([win], { iconFrom: 'bottom-left', minimize: 'icon', minimizable: true });
    const toggle = r.affordances.find((a) => a.id === 'desktop:minimize:w');
    expect(toggle?.rect).toMatchObject({ x: 0, y: 236, w: 64, h: 64 });
  });

  it('moves sticky items and seams to the mirrored edge', () => {
    const r = run(
      [icon('i1')],
      { iconFrom: 'bottom-left' },
      {
        name: 'sticky',
        layout: () => ({
          placements: new Map([['i1', { x: 0, y: 0, z: 0, w: 40, h: 20 }]]),
          affordances: [
            {
              id: 'sticky:seam',
              kind: 'resize-x',
              rect: { x: 40, y: 0, z: 0, w: 1, h: 20 },
              sticky: { y: 4 },
            },
          ],
          sticky: new Map([['i1', { y: 4 }]]),
        }),
      },
    );
    expect(r.sticky?.get('i1')).toEqual({ y: 4, trailingY: true });
    expect(r.affordances[0]?.sticky).toEqual({ y: 4, trailingY: true });
    expect(
      stuckRect(r.placements.get('i1')!, r.sticky?.get('i1'), { x: 0, y: -50, ...CONTAINER }).y,
    ).toBe(226);
  });

  describe('with an inner seam that reports a value', () => {
    const bounds = (orientation: 'horizontal' | 'vertical') => ({
      orientation,
      valueNow: 30,
      valueMin: 10,
      valueMax: 90,
      atMin: false,
      atMax: false,
    });
    const seen: unknown[] = [];
    const seamy = (orientation: 'horizontal' | 'vertical'): Inner => ({
      name: 'seamy',
      layout: ({ items }) => ({
        placements: new Map(items.map((i) => [i.id, { x: 0, y: 0, z: 0, w: 10, h: 10 }])),
        affordances: [
          {
            id: 'seamy:seam',
            kind: 'resize-x',
            rect: { x: 0, y: 0, z: 0, w: 4, h: 20 },
            bounds: bounds(orientation),
            bury: { threshold: 24, atMin: 'left', atMax: 'right' },
          },
        ],
      }),
      dispatchAffordance: ({ affordance }) => {
        seen.push(affordance.bounds);
      },
    });
    const seamOf = (orientation: 'horizontal' | 'vertical', iconFrom: string) =>
      run([icon('i1')], { iconFrom }, seamy(orientation)).affordances[0]?.bounds;

    it('reads it from the mirrored side on the axis the mirror flips', () => {
      expect(seamOf('horizontal', 'top-right')).toMatchObject({ valueNow: 70 });
      expect(seamOf('vertical', 'bottom-left')).toMatchObject({ valueNow: 70 });
    });

    it('swaps bury targets when screen travel reverses', () => {
      const r = run([icon('i1')], { iconFrom: 'top-right' }, seamy('horizontal'));
      expect(r.affordances[0]?.bury).toEqual({ threshold: 24, atMin: 'right', atMax: 'left' });
    });

    it('leaves it alone on the axis the mirror keeps', () => {
      expect(seamOf('horizontal', 'bottom-left')).toMatchObject({ valueNow: 30 });
      expect(seamOf('vertical', 'top-right')).toMatchObject({ valueNow: 30 });
    });

    it('swaps atMin and atMax with it', () => {
      const pinned: Inner = {
        ...seamy('horizontal'),
        layout: (input) => {
          const r = seamy('horizontal').layout(input);
          r.affordances[0]!.bounds = { ...bounds('horizontal'), valueNow: 10, atMin: true };
          return r;
        },
      };
      expect(
        run([icon('i1')], { iconFrom: 'top-right' }, pinned).affordances[0]?.bounds,
      ).toMatchObject({ valueNow: 90, atMin: false, atMax: true });
    });

    it('hands the inner strategy its own value back', () => {
      seen.length = 0;
      const options = { iconFrom: 'top-right' };
      const s = desktopStrategy(seamy('horizontal'));
      const items = [icon('i1')];
      const shown = run(items, options, seamy('horizontal')).affordances[0]!;
      dispatchStrategyAffordance(s, {
        event: { affordanceId: 'seamy:seam', kind: 'drag', payload: { dx: 8 } },
        affordance: shown,
        store: desktop(options, []),
        parentId: Z,
        container: CONTAINER,
        options,
        items,
      });
      expect(seen).toEqual([bounds('horizontal')]);
    });
  });

  describe('with an inner strategy that emits and hears gestures', () => {
    const seen: Record<string, unknown>[] = [];
    const spy: Inner = {
      name: 'spy',
      layout: ({ items, preview }) => {
        if (preview) seen.push({ cursor: preview.cursor });
        return {
          placements: new Map(items.map((i) => [i.id, { x: 0, y: 0, z: 0, w: 10, h: 10 }])),
          affordances: [
            { id: 'spy:seam', kind: 'drag-xy', rect: { x: 0, y: 0, z: 0, w: 10, h: 20 } },
          ],
        };
      },
      reduce: (state, event) => {
        seen.push({ reduce: event.payload });
        return state;
      },
      dispatchAffordance: ({ event, affordance }) => {
        seen.push({ dispatch: event.payload, rect: affordance.rect });
      },
      navigate: ({ direction }) => {
        seen.push({ direction });
        return undefined;
      },
    };
    const options = { iconFrom: 'bottom-right' };
    const s = desktopStrategy(spy);
    const items = [icon('i1')];

    it('mirrors the inner affordances onto the icons', () => {
      const r = s.layout({
        items,
        container: CONTAINER,
        state: s.initialState(items, options),
        options,
      });
      expect(r.affordances[0]?.rect).toEqual({ x: 390, y: 280, z: 0, w: 10, h: 20 });
    });

    it('hands the inner strategy its own frame: the rect, the deltas and the point', () => {
      seen.length = 0;
      const event = {
        affordanceId: 'spy:seam',
        kind: 'drag' as const,
        payload: { dx: 5, dy: -3, point: { x: 395, y: 290 } },
      };
      const store = desktop(options, []);
      dispatchStrategyAffordance(s, {
        event,
        affordance: {
          id: 'spy:seam',
          kind: 'drag-xy',
          rect: { x: 390, y: 280, z: 0, w: 10, h: 20 },
        },
        store,
        parentId: Z,
        container: CONTAINER,
        options,
        items,
      });
      s.reduce?.(s.initialState(items, options), event, { container: CONTAINER, options, items });
      const flipped = { dx: -5, dy: 3, point: { x: 5, y: 10 } };
      expect(seen).toEqual([
        { dispatch: flipped, rect: { x: 0, y: 0, z: 0, w: 10, h: 20 } },
        { reduce: flipped },
      ]);
    });

    it('mirrors a preview cursor and a navigation direction', () => {
      seen.length = 0;
      s.layout({
        items,
        container: CONTAINER,
        state: s.initialState(items, options),
        options,
        preview: { reorder: true, insertId: 'i1', cursor: { x: 390, y: 10 } },
      });
      s.navigate?.({ items, from: 'i1', direction: 'left', options });
      s.navigate?.({ items, from: 'i1', direction: 'up', options });
      expect(seen).toEqual([
        { cursor: { x: 10, y: 290 } },
        { direction: 'right' },
        { direction: 'down' },
      ]);
    });
  });

  it('declares iconFrom in its config spec', () => {
    expect(desktopStrategy().configSpec).toMatchObject({
      iconFrom: ['top-left', 'bottom-left', 'top-right', 'bottom-right'],
    });
  });
});

describe('desktop wrap', () => {
  const unplacedWins = (n: number, w = 100, h = 80): LayoutItem[] =>
    Array.from({ length: n }, (_, i) => ({ id: `w${i + 1}`, hints: { preferredSize: { w, h } } }));
  function run(items: LayoutItem[], options: Record<string, unknown>) {
    const s = desktopStrategy();
    return s.layout({
      items,
      container: CONTAINER,
      state: s.initialState(items, options),
      options,
    });
  }
  const at = (r: ReturnType<typeof run>, id: string) => {
    const p = r.placements.get(id);
    return p && { x: p.x, y: p.y };
  };

  it('cascades on past the edge without wrap', () => {
    const r = run(unplacedWins(11), {});
    expect(at(r, 'w11')).toEqual({ x: 240, y: 240 });
  });

  it('restarts at the top-left once the next window would leave the container', () => {
    const r = run(unplacedWins(12), { wrap: true });
    // w10 ends at y 216 + 80 = 296, inside; w11 at 240 would end at 320.
    expect(at(r, 'w10')).toEqual({ x: 216, y: 216 });
    expect(at(r, 'w11')).toEqual({ x: 0, y: 0 });
    expect(at(r, 'w12')).toEqual({ x: 24, y: 24 });
  });

  it('wraps on whichever axis runs out first', () => {
    const r = run(unplacedWins(3, 350, 40), { wrap: true, cascade: 30 });
    expect(at(r, 'w2')).toEqual({ x: 30, y: 30 });
    expect(at(r, 'w3')).toEqual({ x: 0, y: 0 });
  });

  it('leaves a window too big for the container at the top-left rather than looping', () => {
    const r = run(unplacedWins(2, 500, 400), { wrap: true });
    expect(at(r, 'w1')).toEqual({ x: 0, y: 0 });
    expect(at(r, 'w2')).toEqual({ x: 0, y: 0 });
  });

  it('counts a shaded window at its shaded height', () => {
    const items = unplacedWins(11);
    items[10] = { ...items[10], id: 'w11', placement: { minimized: true } } as LayoutItem;
    const r = run(items, { wrap: true });
    expect(at(r, 'w11')).toEqual({ x: 240, y: 240 });
  });

  it('declares wrap in its config spec', () => {
    expect(desktopStrategy().configSpec).toMatchObject({ wrap: 'boolean' });
  });
});

describe('desktop resize and icon frame regressions', () => {
  it('resizes and restores from the cascade slot following a shaded fallback icon', () => {
    const { strategy } = harness(stripStrategy as Inner);
    const store = desktop(
      { minimize: 'icon', resizable: true, controls: ['zoom', 'minimize'], maxItems: 1 },
      [
        { id: 'icon', placement: { icon: true, size: { w: 40, h: 40 } } },
        { id: 'shade', placement: { minimized: true } },
        { id: 'window' },
      ],
    );
    const host = new ContainerHost(store, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const window = asNodeId('window');
    expect(host.layout().placements.get(window)).toMatchObject({ x: 24, y: 24, w: 100 });
    const zoom = { affordanceId: 'desktop:zoom:window', kind: 'click', payload: {} } as const;
    host.dispatchAffordance(zoom);
    host.dispatchAffordance(zoom);
    expect(host.layout().placements.get(window)).toMatchObject({ x: 24, y: 24, w: 100 });
    // Keep testing the implicit position so resize must read the same cascade.
    store.patchPlacement(window, { x: undefined, y: undefined });
    host.dispatchAffordance({
      affordanceId: 'desktop:resize:w:window',
      kind: 'drag',
      payload: { dx: 10, dy: 0 },
    });
    expect(host.layout().placements.get(window)).toMatchObject({ x: 34, y: 24, w: 90 });
    host.destroy();
  });

  it('anchors the wrapped cascade position when shrinking from the east', () => {
    const { layoutOf, drag } = harness();
    const store = desktop({ wrap: true, resizable: true }, [
      { id: 'a', w: 260 },
      { id: 'b', w: 290 },
    ]);
    const viewport = { w: 300, h: 300 };
    expect(layoutOf(store, viewport).placements.get('b')).toMatchObject({ x: 0, y: 0, w: 290 });
    drag(store, 'desktop:resize:e:b', -20, 0, viewport);
    expect(layoutOf(store, viewport).placements.get('b')).toMatchObject({ x: 0, y: 0, w: 270 });
  });

  it('keeps both move-locked windows in place while resizing a wrapped cascade slot', () => {
    const { layoutOf, drag } = harness();
    const s = desktop({ wrap: true, resizable: true }, [
      { id: 'a', w: 100 },
      { id: 'b', w: 290 },
      { id: 'c', w: 100 },
    ]);
    s.setLock(asNodeId('b'), { move: true });
    s.setLock(asNodeId('c'), { move: true });
    const viewport = { w: 300, h: 300 };
    const before = layoutOf(s, viewport).placements;
    expect(before.get('b')).toMatchObject({ x: 0, y: 0, w: 290 });
    expect(before.get('c')).toMatchObject({ x: 24, y: 24 });
    drag(s, 'desktop:resize:e:b', -20, 0, viewport);
    const after = layoutOf(s, viewport).placements;
    expect(after.get('b')).toMatchObject({ x: 0, y: 0, w: 270 });
    expect(after.get('c')).toEqual(before.get('c'));
  });

  it('leaves the clamped source coordinates of a move-locked window unchanged', () => {
    const { layoutOf, drag } = harness();
    const store = desktop({ clamp: 'all', resizable: true }, [
      { id: 'a', placement: { x: 400, y: 25 } },
    ]);
    store.setLock(asNodeId('a'), { move: true });
    expect(layoutOf(store).placements.get('a')).toMatchObject({ x: 300, h: 80 });
    drag(store, 'desktop:resize:s:a', 0, 20);
    expect(placementOf(store, 'a')).toMatchObject({ x: 400, y: 25, size: { h: 100 } });
    expect(layoutOf(store, { w: 600, h: 300 }).placements.get('a')).toMatchObject({
      x: 400,
      h: 100,
    });
  });

  it('holds the west handle when an oversized window cannot move in from its clamp', () => {
    const { layoutOf, affordance, drag } = harness();
    const store = desktop({ clamp: 'all', resizable: true }, [{ id: 'a', w: 400 }]);
    const viewport = { w: 300, h: 300 };
    const id = 'desktop:resize:w:a';
    expect(affordance(store, id, viewport).bounds).toMatchObject({ valueNow: 0, valueMax: 0 });
    drag(store, id, 20, 0, viewport);
    expect(layoutOf(store, viewport).placements.get('a')).toMatchObject({ x: 0, w: 400 });
    expect(placementOf(store, 'a').size).toBeUndefined();
  });

  it('bounds a north resize at the title clamp without moving the south edge', () => {
    const { layoutOf, affordance, drag } = harness();
    const store = desktop({ clamp: 'bar', resizable: true, handleSize: 22 }, [
      { id: 'a', h: 100, placement: { x: 10, y: 270 } },
    ]);
    const id = 'desktop:resize:n:a';
    expect(affordance(store, id).bounds).toMatchObject({ valueNow: 270, valueMax: 278 });
    drag(store, id, 0, 30);
    expect(layoutOf(store).placements.get('a')).toMatchObject({ y: 278, h: 92 });
  });

  it('shrinks a move-locked bar-clamped window without moving its title', () => {
    const { layoutOf, affordance, drag } = harness();
    const store = desktop({ clamp: 'bar', resizable: true, handleSize: 22 }, [
      { id: 'a', h: 100, placement: { x: 10, y: 290 } },
    ]);
    store.setLock(asNodeId('a'), { move: true });
    const id = 'desktop:resize:s:a';
    expect(layoutOf(store).placements.get('a')).toMatchObject({ y: 278, h: 100 });
    expect(affordance(store, id).bounds).toMatchObject({ valueNow: 378, valueMin: 300 });
    drag(store, id, 0, -20);
    expect(layoutOf(store).placements.get('a')).toMatchObject({ y: 278, h: 80 });
    expect(placementOf(store, 'a')).toEqual({ x: 10, y: 290, size: { h: 80 } });
  });

  it('gives a minimized icon and its restore control visible width in the default strip', () => {
    const { layoutOf } = harness(stripStrategy as Inner);
    const store = desktop({ minimize: 'icon', controls: ['minimize'] }, [
      { id: 'a', placement: { minimized: true } },
    ]);
    const result = layoutOf(store);
    expect(result.placements.get('a')?.w).toBe(64);
    expect(result.affordances.find((a) => a.id === 'desktop:minimize:a')?.rect.w).toBe(64);
  });

  it('hit-tests and places a minimized icon using its icon-layer cell and single-cell span', () => {
    const { strategy } = harness(gridStrategy as Inner);
    const options = { minimize: 'icon', cols: 3 };
    const container = { w: 300, h: 100 };
    const items = [{ id: 'held', placement: { icon: true, cell: { col: 1, row: 0 } } }];
    const insertItem = { id: 'moving', placement: { minimized: true, span: { cols: 2 } } };
    const target = strategy.cellAt?.({
      items,
      container,
      options,
      point: { x: 50, y: 50 },
      insertItem,
    });
    expect(target).toEqual({ col: 0, row: 0 });
    const landed = [
      ...items,
      { ...insertItem, placement: { ...insertItem.placement, cell: { col: 2, row: 0 } } },
    ];
    const result = strategy.layout({
      items: landed,
      container,
      options,
      state: strategy.initialState(landed, options),
    });
    expect(result.placements.get('moving')).toMatchObject({ x: 200, w: 100 });
  });

  it('mirrors a seam grab as a vector and the hover pointer as a position', () => {
    const mirror = outward(mirrorFrame({ iconFrom: 'bottom-right' }, CONTAINER));
    expect(
      carryEvent(
        {
          affordanceId: 'resize-x-a',
          kind: 'drag',
          layoutPointer: { x: 33, y: 56 },
          payload: { dx: 2, dy: 3, point: { x: 196, y: 72 }, grabOffset: { x: 5, y: -2 } },
        },
        mirror,
      ),
    ).toMatchObject({
      layoutPointer: { x: 367, y: 244 },
      payload: { dx: -2, dy: -3, point: { x: 204, y: 228 }, grabOffset: { x: -5, y: 2 } },
    });
  });

  it('mirrors the bury victims with the horizontal seam', () => {
    const seam: Affordance = {
      id: 'seam',
      kind: 'resize-x',
      rect: { x: 30, y: 0, z: 0, w: 6, h: 100 },
      bounds: {
        valueMin: 10,
        valueNow: 30,
        valueMax: 90,
        orientation: 'horizontal',
        atMin: false,
        atMax: false,
      },
      bury: { atMin: 'left', atMax: 'right', threshold: 8 },
    };
    const mirrored = carryAffordance(
      seam,
      outward(mirrorFrame({ iconFrom: 'top-right' }, CONTAINER)),
    );
    expect(mirrored.bury).toEqual({ atMin: 'right', atMax: 'left', threshold: 8 });
  });

  it('mirrors both shared and withheld stack tab geometry', () => {
    const strategy = desktopStrategy(stackStrategy);
    const items = ['active', 'inactive'].map((id) => ({ id, placement: { icon: true } }));
    const options = { iconFrom: 'bottom-left', tabs: 'stacked', tabSize: 15, headerSize: 30 };
    const result = strategy.layout({
      items,
      container: CONTAINER,
      options,
      state: strategy.initialState(items, options),
    });
    expect(result.placements.get('active')).toMatchObject({ y: 0, h: 270 });
    expect(result.channels?.get('active')).toMatchObject({ bandY: 270, bandH: 30, tabY: 285 });
    expect(result.channels?.get('inactive')).toMatchObject({ bandY: 270, bandH: 30, tabY: 270 });
  });

  it('warps a stack band in the same frame as its body', () => {
    const strategy = warp(stackStrategy, [tilt({ tilt: 1 })]);
    const input = {
      items: [{ id: 'active' }],
      container: CONTAINER,
      options: { headerSize: 30 },
      state: undefined,
    };
    const result = strategy.layout(input);
    const body = result.placements.get('active')!;
    const band = result.channels?.get('active');
    expect(band).toMatchObject({ bandX: body.x, bandW: body.w });
    expect(band?.bandH).toBeGreaterThan(0);
    expect(Number(band?.bandY) + Number(band?.bandH)).toBeCloseTo(body.y);
  });
});

describe('desktop icon and resize projections', () => {
  it.each([false, true])(
    'preserves a locked window when the leading icon starts minimized: %s',
    (minimized) => {
      const { click, layoutOf } = harness(shelfStrategy as Inner);
      const s = desktop({ minimize: 'icon', controls: ['minimize'] }, [
        { id: 'toggle', placement: { minimized } },
        { id: 'held' },
        { id: 'following' },
      ]);
      s.setLock(asNodeId('held'), { move: true });
      const before = layoutOf(s).placements.get('held')!;
      click(s, 'desktop:minimize:toggle');
      expect(layoutOf(s).placements.get('held')).toMatchObject({ x: before.x, y: before.y });
    },
  );

  it('emits only one projected restore affordance from nested desktops', () => {
    const { layoutOf } = harness(desktopStrategy() as Inner);
    const s = desktop(
      { minimize: 'icon', controls: ['minimize'], inner: { controls: ['minimize'] } },
      [{ id: 'icon', placement: { minimized: true } }],
    );
    expect(
      layoutOf(s)
        .affordances.filter((a) => a.label === 'restore')
        .map(({ id }) => id),
    ).toEqual(['desktop:minimize:icon']);
  });

  it('puts foreground windows above the restore affordance hit layer', () => {
    const { layoutOf } = harness(shelfStrategy as Inner);
    const s = desktop({ minimize: 'icon', controls: ['minimize'] }, [
      { id: 'icon', placement: { minimized: true } },
      { id: 'front' },
    ]);
    const layout = layoutOf(s);
    const restore = layout.affordances.find(({ id }) => id === 'desktop:minimize:icon')!;
    expect(layout.placements.get('front')!.z).toBeGreaterThan(Math.max(1, restore.rect.z));
  });

  it('keeps the other edge fixed against reclamping when move is locked', () => {
    const { affordance, drag, layoutOf } = harness();
    const s = desktop({ clamp: 'all', resizable: true }, [
      { id: 'bound', placement: { x: 400, y: 300 } },
    ]);
    s.setLock(asNodeId('bound'), { move: true });
    const before = layoutOf(s).placements.get('bound');
    const east = affordance(s, 'desktop:resize:e:bound');
    const south = affordance(s, 'desktop:resize:s:bound');
    expect(east.bounds).toMatchObject({ valueMin: 400, valueMax: 400 });
    expect(south.bounds).toMatchObject({ valueMin: 300, valueMax: 300 });
    drag(s, east.id, -50, 0);
    drag(s, south.id, 0, -50);
    expect(layoutOf(s).placements.get('bound')).toEqual(before);
  });

  it('keeps all straight edges on small windows and lets a default floor yield to a cap', () => {
    const { affordance, drag, layoutOf } = harness();
    const s = desktop({ resizable: true }, [
      { id: 'tiny', w: 24, h: 24, maxSize: { w: 10, h: 24 } },
    ]);
    for (const side of ['n', 's', 'w', 'e']) {
      const { rect } = affordance(s, `desktop:resize:${side}:tiny`);
      expect(rect.w).toBeGreaterThan(0);
      expect(rect.h).toBeGreaterThan(0);
    }
    drag(s, 'desktop:resize:e:tiny', -22, 0);
    expect(layoutOf(s).placements.get('tiny')?.w).toBe(10);
  });

  it('mirrors slice ordering, overshoot travel and grid row bands', () => {
    const seam: GridSeam = {
      id: 'seam',
      kind: 'resize-x',
      rect: { x: 30, y: 10, z: 2, w: 5, h: 80 },
      seamSlice: { index: 0, count: 2 },
      bounds: {
        orientation: 'horizontal',
        valueNow: 10,
        valueMin: 0,
        valueMax: 20,
        atMin: false,
        atMax: false,
      },
      buryTravel: { min: 10, max: 30 },
      [GRID_SEAM_BANDS]: [
        { x: 30, y: 10, z: 2, w: 5, h: 35 },
        { x: 32, y: 55, z: 2, w: 5, h: 20 },
      ],
    };
    const mirror = outward(mirrorFrame({ iconFrom: 'bottom-right' }, CONTAINER));
    const shown: GridSeam = carryAffordance(seam, mirror);
    expect(shown.seamSlice).toEqual({ index: 1, count: 2 });
    expect(shown.buryTravel).toEqual({ min: 30, max: 10 });
    expect(shown[GRID_SEAM_BANDS]).toEqual([
      { x: 365, y: 255, z: 2, w: 5, h: 35 },
      { x: 363, y: 225, z: 2, w: 5, h: 20 },
    ]);
    expect(carryAffordance(shown, mirror)).toEqual(seam);
  });

  it('mirrors a scoped corner hit edge without changing the dispatch id', () => {
    const edge: Affordance = {
      id: 'inner:desktop:resize:nw:icon',
      kind: 'resize-xy',
      rect: { x: 0, y: 0, z: 1, w: 8, h: 8 },
    };
    const mirror = outward(mirrorFrame({ iconFrom: 'top-right' }, CONTAINER));
    const shown = carryAffordance(edge, mirror);
    expect(shown).toMatchObject({ id: edge.id, hitEdge: 'ne' });
    expect(carryAffordance(shown, mirror)).toEqual(edge);
  });

  it('carries an empty container collapse extent into the icon layer', () => {
    const item = { id: 'empty', placement: { minimized: true }, collapse: { extent: 24 } };
    const strategy = desktopStrategy(stripStrategy);
    const items = [item];
    const options = { minimize: 'icon' };
    const state = strategy.initialState(items, options);
    expect(
      strategy.layout({ items, options, state, container: CONTAINER }).placements.get(item.id),
    ).toMatchObject({ w: 24, collapsed: true });
  });
});

describe('desktop title controls at layout boundaries', () => {
  it.each([
    { x: 0, y: 0 },
    { x: 0, y: 0, size: { w: 100, h: 80 } },
  ])('treats a partial zoom rectangle %j as inactive', (wrote) => {
    const { affordance, click } = harness();
    const s = desktop({ controls: ['zoom'] }, [
      { id: 'a', placement: { x: 0, y: 0, size: { w: 100, h: 80 }, zoomRecord: { wrote } } },
    ]);
    expect(affordance(s, 'desktop:zoom:a').label).toMatch(/^zoom/i);
    expect(() => click(s, 'desktop:zoom:a')).not.toThrow();
  });

  it.each(['resize', 'move'] as const)('filters only zoom when the pane is %s locked', (lock) => {
    const { strategy, affordance } = harness();
    const s = desktop({ controls: ['close', 'zoom'] }, [{ id: 'a' }]);
    expect(affordance(s, 'desktop:zoom:a').affects).toEqual(['a']);
    s.setLock(asNodeId('a'), { [lock]: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const ids = host.layout().affordances.map(({ id }) => id);
    expect(ids).toContain('desktop:close:a');
    expect(ids).not.toContain('desktop:zoom:a');
  });

  it('keeps a restore control in view when a clipped desktop shrinks', () => {
    const { affordance, click, layoutOf } = harness();
    const s = desktop({ controls: ['zoom'], overflowMode: 'clip' }, [
      { id: 'a', placement: { x: 20, y: 30 }, maxSize: { w: 500, h: 400 } },
    ]);
    click(s, 'desktop:zoom:a');

    const smaller = { w: 200, h: 180 };
    expect(layoutOf(s, smaller).placements.get('a')).toMatchObject({ x: 0, y: 0, ...smaller });
    const restore = affordance(s, 'desktop:zoom:a', smaller);
    expect(restore.label).toBe('restore size');
    expect(restore.rect.x + restore.rect.w).toBeLessThanOrEqual(smaller.w);
    expect(layoutOf(s, { w: 700, h: 600 }).placements.get('a')).toMatchObject({ w: 500, h: 400 });

    click(s, 'desktop:zoom:a');
    expect(layoutOf(s, smaller).placements.get('a')).toMatchObject({ x: 20, y: 30, w: 100, h: 80 });
  });

  it('keeps the north resize handle reachable on a short title band', () => {
    const { affordance } = harness();
    const s = desktop(
      { controls: ['close', 'zoom'], drag: false, resizable: ['n'], edgeSize: 10, handleSize: 10 },
      [{ id: 'a', w: 20, h: 40 }],
    );
    const north = affordance(s, 'desktop:resize:n:a').rect;
    let covered = 0;
    for (const control of ['close', 'zoom']) {
      const rect = affordance(s, `desktop:${control}:a`).rect;
      expect(rect.y).toBe(north.y);
      expect(rect.y + rect.h).toBeLessThanOrEqual(north.y + north.h);
      covered += rect.w;
    }
    expect(covered).toBeLessThan(north.w);
  });

  it('makes room for close between two resize edges at the minimum width', () => {
    const { affordance } = harness();
    const s = desktop({ controls: ['close'], resizable: ['w', 'e'], edgeSize: 20 }, [
      { id: 'a', w: 40 },
    ]);
    expect(affordance(s, 'desktop:resize:w:a').rect.w).toBe(10);
    expect(affordance(s, 'desktop:resize:e:a').rect.w).toBe(10);
    expect(affordance(s, 'desktop:close:a').rect.w).toBeGreaterThan(0);
  });
});

it('ignores inherited channel coordinates on incomplete rectangles', () => {
  const values = { x: 3, y: 5, h: 7 };
  const transform = vi.fn((rect) => ({ ...rect, x: 0 }));
  const channels = mapChannelRects(
    {
      affordances: [],
      placements: new Map(),
      channels: new Map([['a', values]]),
      channelRects: [{ x: 'x', y: 'y', w: 'constructor', h: 'h' }],
    },
    transform,
  );
  expect(transform).not.toHaveBeenCalled();
  expect(channels?.get('a')).toBe(values);
});

it('traces the channel shared by two icon rectangles when mirroring them', () => {
  const trace = captureTrace('layout');
  const channels = mapChannelRects(
    {
      affordances: [],
      placements: new Map(),
      channels: new Map([
        ['a', { x: 0, firstY: 0, firstW: 20, firstH: 10, secondY: 0, secondW: 60, secondH: 10 }],
      ]),
      channelRects: [
        { x: 'x', y: 'firstY', w: 'firstW', h: 'firstH' },
        { x: 'x', y: 'secondY', w: 'secondW', h: 'secondH' },
      ],
    },
    (rect) => ({ ...rect, x: 200 - rect.x - rect.w }),
  );
  expect(channels?.get('a')?.x).toBe(140);
  expect(trace.matching(/channelRects reuse keys: x/)).toHaveLength(1);
});

it.each([
  [{ move: true }, ['close', 'depth']],
  [{ resize: true }, ['close', 'depth']],
  [{ hide: true }, ['depth', 'zoom']],
  [{ destroy: true }, ['depth', 'zoom']],
  [true, ['depth']],
] as const)('filters window-specific controls under lock %j', (lock, expected) => {
  const { layoutOf } = harness();
  const s = desktop({ controls: ['minimize'] }, [
    { id: 'a', placement: { controls: ['close', 'depth', 'zoom'] } },
  ]);
  s.setLock(asNodeId('a'), lock);
  expect(layoutOf(s).affordances.map(({ id }) => id)).toEqual(
    expected.map((control) => `desktop:${control}:a`),
  );
});

it('restores the depth control when a pane is unpinned', () => {
  const { layoutOf } = harness();
  const s = desktop({ controls: ['depth'] }, [{ id: 'a' }, { id: 'b' }]);
  const id = asNodeId('a');
  s.setAllowsPinning(Z, true);
  s.setPinned(id, 0);
  const controls = () => layoutOf(s).affordances.map(({ id }) => id);
  expect(controls()).toEqual(['desktop:depth:b']);
  s.unpin(id);
  expect(controls()).toContain('desktop:depth:a');
});

it.each([false, true])(
  'includes a direct arrival with minimized=%s in the preview',
  (minimized) => {
    const strategy = desktopStrategy(gridStrategy);
    const options = { minimize: 'icon', minimizable: true };
    const insertItem = { id: 'a', natural: { w: 100, h: 80 }, placement: { minimized } };
    const preview = { insertId: 'a', insertItem, cursor: { x: 20, y: 20 }, reorder: false };
    const state = strategy.initialState([], options);
    const input = { options, state, container: CONTAINER, preview };
    const direct = strategy.layout({ ...input, items: [] });
    expect(direct).toEqual(strategy.layout({ ...input, items: [insertItem] }));
    expect(direct.placements.has('a')).toBe(true);
    expect(direct.isPreview).toBe(true);
    if (minimized) {
      expect(direct.affordances.some(({ label }) => label === 'restore')).toBe(true);
    }
  },
);

it.each([false, true])('requires a size for incoming windows with icon layer=%s', (inner) => {
  const strategy = desktopStrategy(inner ? gridStrategy : undefined);
  const items = [{ id: 'a' }];
  expect(strategy.canAccept?.(items, {}, { sourceId: 'a' })).toBe(false);
  expect(strategy.canAccept?.(items, {}, { sourceId: 'a', reorder: true })).toBe(true);
});

it.each(['assigned', 'flowed'])('keeps inactive %s icon pages out of the shade layer', (mode) => {
  const strategy = desktopStrategy(pageStrategy(gridStrategy));
  const options = { minimize: 'icon', inner: { mode, inner: { maxItems: 1 } } };
  const items = [0, 1].map((page) => ({
    id: String(page),
    natural: { w: 100, h: 80 },
    placement: { minimized: true, page },
  }));
  const state = strategy.initialState(items, options);
  for (const page of [0, 1]) {
    const result = strategy.layout({
      items,
      options,
      state: { inner: { ...state.inner!, page } },
      container: CONTAINER,
    });
    expect([...result.placements.keys()]).toEqual([String(page)]);
    expect(result.unplaced).toEqual([String(1 - page)]);
  }
});

it('sends a clamped minimize to the placement controller', () => {
  const { strategy } = harness();
  const s = desktop({ clamp: 'all', controls: ['minimize'] }, [
    { id: 'a', h: 100, placement: { x: 12, y: 270 } },
  ]);
  const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
  host.setViewport(CONTAINER);
  const commit = vi.fn();
  host.registerPlacementControl(asNodeId('a'), commit);
  host.layout();
  host.dispatchAffordance({ kind: 'click', affordanceId: 'desktop:minimize:a', payload: {} });
  expect(commit).toHaveBeenCalledTimes(1);
  expect(commit.mock.calls[0]?.[0]).toMatchObject({ minimized: true, y: 200 });
  host.destroy();
});

it('suppresses a window-specific nested Zoom control on a projected icon', () => {
  const { layoutOf } = harness(desktopStrategy() as Inner);
  const s = desktop({ minimize: 'icon' }, [
    { id: 'a', placement: { minimized: true, controls: ['zoom'] } },
  ]);
  expect(layoutOf(s).affordances.map(({ id }) => id)).not.toContain('inner:desktop:zoom:a');
});

it('toggles nested icon depth with the projected size', () => {
  const { click } = harness(desktopStrategy() as Inner);
  const s = desktop({ minimize: 'icon', inner: { controls: ['depth'] } }, [
    { id: 'a', placement: { minimized: true, size: { w: 0 } } },
    { id: 'b', placement: { minimized: true } },
  ]);
  click(s, 'inner:desktop:depth:a');
  expect(placementOf(s, 'a').rank).toEqual(expect.any(Number));
  expect(placementOf(s, 'a').size).toEqual({ w: 0 });
});

it('sizes a strip icon independently of the window fill flag', () => {
  const { layoutOf } = harness(stripStrategy as Inner);
  const s = desktop({ minimize: 'icon', iconWidth: 40 }, [
    { id: 'a', placement: { minimized: true, fill: true } },
  ]);
  expect(layoutOf(s).placements.get('a')?.w).toBe(40);
});

it('keeps a desktop resize anchored as the headless handle thins', () => {
  const { strategy, affordance, layoutOf } = harness();
  const options = { drag: true, resizable: ['e'] };
  const s = desktop(options, [{ id: 'a', w: 24, minSize: { w: 1, h: 1 } }]);
  const id = 'desktop:resize:e:a';
  const anchor = desktopResizeAnchor(desktopResizeEdge(id)!, affordance(s, id).rect);
  const edgeGrabOffset = { x: 21 - anchor.x, y: 0 };
  for (const x of [13, 12]) {
    dispatchStrategyAffordance(strategy, {
      event: {
        affordanceId: id,
        kind: 'drag',
        payload: { point: { x, y: anchor.y }, edgeGrabOffset },
      },
      affordance: affordance(s, id),
      store: s,
      parentId: Z,
      container: CONTAINER,
      options,
      items: s.getChildren(Z).map((node) => nodeToLayoutItem(node)),
    });
  }
  expect(layoutOf(s).placements.get('a')?.w).toBe(15);
});

it('preserves the pressed title fraction on successive moves after unzooming', () => {
  const { strategy, layoutOf, affordance, click } = harness();
  const options = { controls: ['zoom'], drag: true };
  const s = desktop(options, [{ id: 'a', w: 150, h: 12 }]);
  click(s, 'desktop:zoom:a');
  const id = 'desktop:drag:a';
  for (const y of [50, 51]) {
    dispatchStrategyAffordance(strategy, {
      event: {
        affordanceId: id,
        kind: 'drag',
        payload: {
          point: { x: 100, y },
          grabOffset: { x: -100, y: 7 },
          grabRatio: { x: 0.25, y: 0.06 },
          handleGrabRatioY: 18 / 22,
        },
      },
      affordance: affordance(s, id),
      store: s,
      parentId: Z,
      container: CONTAINER,
      options,
      items: s.getChildren(Z).map((node) => nodeToLayoutItem(node)),
    });
    const rect = layoutOf(s).placements.get('a');
    expect(rect?.x).toBeCloseTo(100 - 150 / 4);
    expect(rect?.y).toBeCloseTo(y - 12 * (18 / 22));
  }
});

it('restores the grip using content measured before zoom', () => {
  const s = desktop({}, [{ id: 'a', placement: { size: { w: 150 }, x: 0, y: 0 } }]);
  const id = asNodeId('a');
  const rect = { x: 0, y: 0, w: 150, h: 48, z: 1 };
  const proposals = dispatchControl(s, 'desktop:zoom:a', () => rect, CONTAINER, undefined, {
    w: 150,
    h: 48,
  });
  s.patchPlacement(id, proposals![0]!.patch);
  const item = { id, placement: placementOf(s, 'a'), natural: { w: 400, h: 16 } };
  const restored = unzoomForDrag(
    s,
    item,
    { ...rect, w: 400, h: 32 },
    { x: 0, y: 60 },
    32,
    undefined,
    { y: { point: 60, start: 16 } },
    0.5,
  );
  expect(restored).toMatchObject({
    at: { y: 44 },
    size: { w: 150, h: 48 },
    patch: { size: { w: 150 } },
  });
  s.patchPlacement(id, { ...restored!.patch, ...restored!.at });
  const strategy = desktopStrategy();
  const items = [{ ...item, placement: placementOf(s, 'a'), natural: { w: 150, h: 48 } }];
  const result = strategy.layout({
    items,
    options: {},
    container: CONTAINER,
    state: strategy.initialState(items),
  });
  expect(result.placements.get(id)).toMatchObject({ y: 44, h: 48 });
});

it('previews a resident fallback shade during a reorder', () => {
  const strategy = desktopStrategy(gridStrategy);
  const options = { minimize: 'icon', inner: { maxItems: 1 } };
  const icon = { id: 'icon', placement: { icon: true } };
  const open = { id: 'open', natural: { w: 100, h: 80 } };
  const shade = { ...open, id: 'shade', placement: { minimized: true } };
  const preview = { reorder: true, insertId: shade.id, cursor: { x: 0, y: 0 }, insertIndex: 1 };
  const state = strategy.initialState([icon, open, shade], options);
  const input = { container: CONTAINER, options, state };
  expect(strategy.layout({ ...input, items: [icon, shade, open], preview }).isPreview).toBe(true);
});

it('accepts reordering a fallback shade and refuses arrival when the icon layer is full', () => {
  const strategy = desktopStrategy(gridStrategy);
  const options = { minimize: 'icon', inner: { maxItems: 1 } };
  const icon = { id: 'icon', placement: { icon: true } };
  const open = { id: 'open', natural: { w: 100, h: 80 } };
  const shade = { ...open, id: 'shade', placement: { minimized: true } };
  expect(
    strategy.canAccept?.([icon, shade, open], options, { sourceId: shade.id, reorder: true }),
  ).toBe(true);
  expect(
    strategy.canAccept?.([icon, shade, open], options, { sourceId: shade.id, reorder: false }),
  ).toBe(false);
});

it('omits a refused projected arrival from the desktop preview', () => {
  const strategy = desktopStrategy(gridStrategy);
  const options = { minimize: 'icon', inner: { maxItems: 1 } };
  const icon = { id: 'icon', placement: { icon: true } };
  const open = { id: 'open', natural: { w: 100, h: 80 } };
  const shade = { ...open, id: 'shade', placement: { minimized: true } };
  const preview = { insertId: shade.id, cursor: { x: 0, y: 0 }, insertIndex: 1 };
  const state = strategy.initialState([icon, open, shade], options);
  const input = { container: CONTAINER, options, state };
  const baseline = strategy.layout({ ...input, items: [icon, open] });
  for (const spliced of [false, true]) {
    const result = strategy.layout({
      ...input,
      items: spliced ? [icon, shade, open] : [icon, open],
      preview: { ...preview, reorder: false, ...(spliced ? {} : { insertItem: shade }) },
    });
    expect(result.isPreview).toBeFalsy();
    expect(result.placements).toEqual(baseline.placements);
    expect(result.unplaced).toEqual(baseline.unplaced);
  }
  const other = { ...open, id: 'other' };
  const residents = [icon, open, other];
  const pinned = strategy.layout({
    ...input,
    items: residents,
    preview: {
      ...preview,
      reorder: false,
      insertItem: shade,
      insertOrder: [icon.id, shade.id, other.id, open.id],
    },
  });
  expect(pinned.placements).toEqual(strategy.layout({ ...input, items: residents }).placements);
});

it.each([
  { options: { clamp: 'all' }, height: 300, placement: {} },
  { options: { wrap: true }, height: 290, placement: {} },
  { options: { wrap: true }, height: 290, placement: { x: 17 } },
])(
  'restores the cascade after shading a move-locked window with $options',
  ({ options, height, placement }) => {
    const { strategy } = harness();
    const s = desktop({ ...options, controls: ['minimize'] }, [
      { id: 'first' },
      { id: 'a', h: height, placement },
      { id: 'last' },
    ]);
    s.setLock(asNodeId('a'), { move: true });
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport({ w: 300, h: 300 });
    const toggle = () =>
      host.dispatchAffordance({ kind: 'click', affordanceId: 'desktop:minimize:a', payload: {} });
    const before = host.layout().placements.get(asNodeId('a'));
    toggle();
    expect(host.layout().placements.get(asNodeId('a'))).toMatchObject({
      x: before?.x,
      y: before?.y,
    });
    toggle();
    expect(placementOf(s, 'a').x).toBe(placement.x);
    expect(placementOf(s, 'a').y).toBeUndefined();
    host.setViewport({ w: 300, h: 400 });
    expect(host.layout().placements.get(asNodeId('a'))).toMatchObject({ x: 24, y: 24 });
    expect(host.layout().placements.get(asNodeId('last'))).toMatchObject({ x: 48, y: 48 });
    host.destroy();
  },
);

it('restores an authored shade without saving its drawn position', () => {
  const { click, layoutOf } = harness();
  const s = desktop({ clamp: 'all', controls: ['minimize'] }, [
    { id: 'a', h: 100, placement: { x: 0, y: 290, minimized: true } },
  ]);
  expect(layoutOf(s).placements.get('a')?.y).toBe(272);
  click(s, 'desktop:minimize:a');
  expect(placementOf(s, 'a').y).toBe(290);
});

it.each(['x', 'y'] as const)('restores the untouched shade coordinate after an %s drag', (axis) => {
  const { click, drag } = harness();
  const s = desktop({ clamp: 'all', drag: axis, controls: ['minimize'] }, [
    { id: 'a', w: 100, h: 100, placement: { x: 370, y: 270 } },
  ]);
  click(s, 'desktop:minimize:a');
  drag(s, 'desktop:drag:a', -20, -20);
  click(s, 'desktop:minimize:a');
  expect(placementOf(s, 'a')).toMatchObject(axis === 'x' ? { x: 280, y: 270 } : { x: 370, y: 180 });
});

it.each(['button', 'restore then button', 'drag', 'locked resize drag'])(
  'keeps the original zoom size through a shade hold and %s',
  (action) => {
    const { strategy } = harness();
    const s = desktop({ clamp: 'all', drag: true, controls: ['zoom', 'minimize'] }, [
      {
        id: 'a',
        h: 80,
        maxSize: { w: 200, h: 100 },
        placement: { x: 0, y: 0, size: { w: 100, h: 80 } },
      },
    ]);
    const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
    host.setViewport(CONTAINER);
    const click = (control: string) =>
      host.dispatchAffordance({ kind: 'click', affordanceId: `desktop:${control}:a`, payload: {} });
    click('zoom');
    s.setLock(asNodeId('a'), { resize: true });
    host.dispatchAffordance({ kind: 'drag', affordanceId: 'desktop:drag:a', payload: { dy: 200 } });
    s.setLock(asNodeId('a'), { resize: false });
    host.setViewport({ w: 400, h: 180 });
    click('minimize');
    expect(host.layout().affordances.find(({ id }) => id === 'desktop:zoom:a')?.label).toBe(
      'restore size',
    );
    if (action === 'restore then button') click('minimize');
    const drag = (dx: number, dy: number) =>
      host.dispatchAffordance({
        kind: 'drag',
        affordanceId: 'desktop:drag:a',
        payload: { dx, dy },
      });
    if (action === 'drag') {
      drag(20, 0);
      expect(placementOf(s, 'a').shadePosition).toMatchObject({ wrote: { y: 80 } });
      click('minimize');
    } else {
      if (action === 'locked resize drag') {
        const id = asNodeId('a');
        s.setLock(id, { resize: true });
        s.patchPlacement(id, { drag: 'x' });
        drag(20, 0);
        expect(placementOf(s, 'a').shadePosition).toBeDefined();
        s.patchPlacement(id, { drag: 'y' });
        drag(0, 20);
        drag(0, -20);
        s.setLock(id, { resize: false });
        expect(host.layout().affordances.find(({ id }) => id === 'desktop:zoom:a')?.label).toBe(
          'restore size',
        );
      }
      click('zoom');
    }
    expect(placementOf(s, 'a').size).toEqual({ w: 100, h: 80 });
    expect(placementOf(s, 'a').shadePosition).toBeUndefined();
    host.destroy();
  },
);

it('delivers a controlled resize when the same proposal holds the wrapped corner', () => {
  const { strategy } = harness();
  const s = desktop({ wrap: true, resizable: true }, [{ id: 'a' }, { id: 'b', w: 290 }]);
  const id = asNodeId('b');
  s.setLock(id, { move: true });
  const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
  host.setViewport({ w: 300, h: 300 });
  const propose = vi.fn();
  host.registerPlacementControl(id, propose);
  host.dispatchAffordance({
    affordanceId: 'desktop:resize:e:b',
    kind: 'drag',
    payload: { dx: -20 },
  });
  expect(propose.mock.calls[0]?.[0]).toMatchObject({
    desktopCascade: { w: 290, h: 80 },
    size: { w: 270 },
  });
  host.destroy();
});

it('keeps the saved vertical position when a horizontal title drag unzooms', () => {
  const { strategy } = harness();
  const id = asNodeId('a');
  const s = desktop({ clamp: 'all', drag: true, controls: ['zoom'] }, [
    { id, h: 100, maxSize: { w: 200, h: 200 }, placement: { x: 0, y: 0 } },
  ]);
  const host = new ContainerHost(s, Z, new Map([['desktop', strategy as Inner]]));
  host.setViewport({ w: 400, h: 400 });
  host.dispatchAffordance({ kind: 'click', affordanceId: 'desktop:zoom:a', payload: {} });
  s.setLock(id, { resize: true });
  host.dispatchAffordance({ kind: 'drag', affordanceId: 'desktop:drag:a', payload: { dy: 180 } });
  s.setLock(id, { resize: false });
  s.patchPlacement(id, { drag: 'x' });
  host.setViewport(CONTAINER);
  expect(host.layout().placements.get(id)?.y).toBe(100);
  host.dispatchAffordance({ kind: 'drag', affordanceId: 'desktop:drag:a', payload: { dx: 20 } });
  expect(host.layout().placements.get(id)).toMatchObject({ x: 20, y: 180, h: 100 });
  host.destroy();
});

it.each([desktopStrategy(), pageStrategy(desktopStrategy())] as const)(
  'uses the prospective pinned order for an arrival through $name',
  (strategy) => {
    const items = ['a', 'p', 'b'].map((id) => ({ id, natural: { w: 100, h: 80 } }));
    const options = {};
    const input = {
      items,
      options,
      container: CONTAINER,
      state: strategy.initialState(items, options),
      preview: {
        reorder: false,
        insertId: 'x',
        insertItem: { id: 'x', natural: { w: 100, h: 80 } },
        insertIndex: 0,
        insertOrder: ['x', 'p', 'a', 'b'],
        cursor: { x: 0, y: 0 },
      },
    };
    const result = (strategy as Inner).layout(input);
    expect(result.placements.get('p')?.x).toBe(24);
    expect(result.placements.get('a')?.x).toBe(48);
  },
);

it('uses window navigation for a fallback shade and the inner veto for an icon', () => {
  const strategy = desktopStrategy({ ...gridStrategy, navigate: () => null });
  const items = [
    { id: 'icon', placement: { icon: true } },
    { id: 'shade', placement: { minimized: true }, natural: { w: 100, h: 80 } },
    { id: 'window', natural: { w: 100, h: 80 } },
  ];
  const input = {
    items,
    options: { minimize: 'icon', inner: { maxItems: 1 } },
    container: CONTAINER,
    direction: 'right' as const,
  };
  expect(strategy.navigate?.({ ...input, from: 'shade' })).toBeUndefined();
  expect(strategy.navigate?.({ ...input, from: 'icon' })).toBeNull();
});

it('passes the node kind to the icon layer for both authored and projected icons', () => {
  const layout = vi.fn(gridStrategy.layout);
  const strategy = desktopStrategy({ ...gridStrategy, layout });
  const items = [
    { id: 'authored', kind: 'mail', placement: { icon: true } },
    { id: 'projected', kind: 'mail', placement: { minimized: true } },
  ];
  const options = { minimize: 'icon' };
  strategy.layout({
    items,
    options,
    container: CONTAINER,
    state: strategy.initialState(items, options),
  });
  expect(layout.mock.calls[0]?.[0].items.map(({ kind }) => kind)).toEqual(['mail', 'mail']);
});

it.each([
  { edge: 'e', placement: { x: -100, y: 0 }, dx: -150, dy: 0, expected: { x: -100, w: 50 } },
  { edge: 's', placement: { x: 0, y: -100 }, dx: 0, dy: -150, expected: { y: -100, h: 50 } },
  { edge: 'w', placement: { x: 300, y: 0 }, dx: 150, dy: 0, expected: { x: 450, w: 50 } },
  { edge: 'n', placement: { x: 0, y: 200 }, dx: 0, dy: 150, expected: { y: 350, h: 50 } },
])(
  'lets the $edge edge shrink past the viewport while keeping the opposite edge fixed',
  ({ edge, placement, dx, dy, expected }) => {
    const { drag, layoutOf } = harness();
    const s = desktop({ resizable: true }, [{ id: 'a', w: 200, h: 200, placement }]);
    drag(s, `desktop:resize:${edge}:a`, dx, dy);
    expect(layoutOf(s).placements.get('a')).toMatchObject(expected);
  },
);

it.each(['shade', 'icon'])(
  'retains the unshaded content height when zooming from a %s fallback',
  (minimize) => {
    const { strategy } = harness(gridStrategy);
    const options = {
      minimize,
      inner: { maxItems: 1 },
      drag: true,
      controls: ['zoom', 'minimize'],
    };
    const id = asNodeId('a');
    const s = desktop(options, [
      { id: 'icon', placement: { icon: true } },
      { id, placement: { x: 0, y: 0, size: { w: 150 }, minimized: true } },
    ]);
    const item = () => ({
      ...nodeToLayoutItem(s.getNode(id)!),
      hints: { sizing: { h: 'content' as const } },
      natural: { w: 150, h: 48 },
    });
    const items = [nodeToLayoutItem(s.getNode(asNodeId('icon'))!), item()];
    const result = strategy.layout({
      items,
      options,
      container: CONTAINER,
      state: strategy.initialState(items, options),
    });
    dispatchStrategyAffordance(strategy, {
      store: s,
      parentId: Z,
      items,
      options,
      container: CONTAINER,
      affordance: result.affordances.find(({ id }) => id === 'desktop:zoom:a')!,
      event: { kind: 'click', affordanceId: 'desktop:zoom:a', payload: {} },
    });
    const restored = unzoomForDrag(
      s,
      { ...item(), natural: { w: 400, h: 16 } },
      { x: 0, y: 0, w: 400, h: 32, z: 0 },
      { x: 0, y: 60 },
      32,
      undefined,
      { y: { point: 60, start: 16 } },
      0.5,
    );
    expect(restored).toMatchObject({ at: { y: 44 }, size: { w: 150, h: 48 } });
  },
);

it.each([undefined, 'all'] as const)(
  'anchors unzoom to the current intrinsic width with clamp %s',
  (clamp) => {
    const { strategy } = harness();
    const id = asNodeId('a');
    const options = { drag: true, controls: ['zoom'], ...(clamp ? { clamp } : {}) };
    const s = desktop(options, [{ id, placement: { x: 0, y: 0 } }]);
    const dispatch = (
      width: number,
      event: Parameters<typeof dispatchStrategyAffordance>[1]['event'],
    ) => {
      const items = [
        {
          ...nodeToLayoutItem(s.getNode(id)!),
          hints: { sizing: { w: 'content' as const } },
          natural: { w: width, h: 80 },
        },
      ];
      const input = { items, options, container: CONTAINER };
      const result = strategy.layout({ ...input, state: strategy.initialState(items, options) });
      dispatchStrategyAffordance(strategy, {
        ...input,
        store: s,
        parentId: Z,
        event,
        affordance: result.affordances.find(({ id }) => id === event.affordanceId)!,
      });
    };
    dispatch(160, { kind: 'click', affordanceId: 'desktop:zoom:a', payload: {} });
    for (const x of [210, 211]) {
      dispatch(240, {
        kind: 'drag',
        affordanceId: 'desktop:drag:a',
        payload: { point: { x, y: 16 }, grabOffset: { x: 0, y: 0 }, grabRatio: { x: 0.5, y: 0.5 } },
      });
      expect(placementOf(s, 'a').x).toBe(x - 120);
    }
  },
);

it.each([desktopStrategy, pageStrategy] as const)(
  'remaps hidden slots in a pinned arrival order through %s',
  (wrap) => {
    const layout = vi.fn(gridStrategy.layout);
    const strategy = wrap({ ...gridStrategy, layout }) as Inner;
    const icon = (id: string) => ({ id, placement: { icon: true } });
    const items = [icon('a'), icon('p'), icon('b')];
    const options = {};
    strategy.layout({
      items,
      options,
      container: CONTAINER,
      state: strategy.initialState?.(items, options),
      hidden: [{ id: 'hidden', before: 1, placement: { icon: true } }],
      preview: {
        reorder: false,
        insertId: 'x',
        insertItem: icon('x'),
        insertIndex: 0,
        insertOrder: ['x', 'p', 'a', 'hidden', 'b'],
        cursor: { x: 0, y: 0 },
      },
    });
    expect(layout.mock.calls.at(-1)?.[0].hidden).toMatchObject([{ id: 'hidden', before: 3 }]);
  },
);

it.each([
  { options: { clamp: 'all' }, height: 300, x: 24 },
  { options: { wrap: true }, height: 290, x: 0 },
])('keeps a moved cascade shade in its new position with $options', ({ options, height, x }) => {
  const { click, drag } = harness();
  const s = desktop({ ...options, drag: 'x', controls: ['minimize'] }, [
    { id: 'first' },
    { id: 'a', h: height },
  ]);
  click(s, 'desktop:minimize:a');
  drag(s, 'desktop:drag:a', 40, 0);
  click(s, 'desktop:minimize:a');
  expect(placementOf(s, 'a')).toMatchObject({ x: x + 40, y: 0 });
});
