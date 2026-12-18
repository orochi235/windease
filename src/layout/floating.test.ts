import { describe, expect, it } from 'vitest';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { nodeToLayoutItem } from '../layout-node-adapter.js';
import type { LayoutItem, LayoutStrategy, Rect } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import {
  anchorOrigin,
  containerTarget,
  cornerOrigin,
  eligibleCorners,
  FLOATING_CORNERS,
  floatingStrategy,
  isFloating,
  rectOf,
  resolveOrigin,
  snapCorner,
} from './floating.js';
import { stackStrategy } from './stack.js';
import { stripStrategy } from './strip/index.js';

const container = { w: 400, h: 300 };
const size = { w: 100, h: 80 };
const whole = containerTarget(container);
const only = (target: { rect: Rect }) => [{ id: null, rect: target.rect }];

describe('cornerOrigin', () => {
  it('insets from the named corner', () => {
    expect(cornerOrigin('top-left', size, whole.rect, 12)).toEqual({ x: 12, y: 12 });
    expect(cornerOrigin('top-right', size, whole.rect, 12)).toEqual({ x: 288, y: 12 });
    expect(cornerOrigin('bottom-left', size, whole.rect, 12)).toEqual({ x: 12, y: 208 });
    expect(cornerOrigin('bottom-right', size, whole.rect, 12)).toEqual({ x: 288, y: 208 });
  });

  it('insets from a pane corner in container coordinates', () => {
    const pane = { x: 200, y: 150, z: 0, w: 200, h: 150 };
    expect(cornerOrigin('top-left', size, pane, 12)).toEqual({ x: 212, y: 162 });
    expect(cornerOrigin('bottom-right', size, pane, 12)).toEqual({ x: 288, y: 208 });
  });
});

describe('snapCorner', () => {
  const eligible = FLOATING_CORNERS;

  it('captures a position resting exactly on the corner origin', () => {
    expect(snapCorner({ x: 12, y: 12 }, size, [whole], 12, 12, eligible)).toEqual({
      corner: 'top-left',
      to: null,
    });
  });

  it('captures the shoved-into-the-corner case that a radius metric rejects', () => {
    // (0,0) is 12 on each axis from the (12,12) origin, but 16.97 away by radius.
    expect(snapCorner({ x: 0, y: 0 }, size, [whole], 12, 12, eligible)?.corner).toBe('top-left');
  });

  it('rejects a position past the threshold on one axis only', () => {
    expect(snapCorner({ x: 12, y: 25 }, size, [whole], 12, 12, eligible)).toBeNull();
  });

  it('never captures a corner outside the eligible set', () => {
    expect(snapCorner({ x: 0, y: 0 }, size, [whole], 12, 12, ['bottom-right'])).toBeNull();
  });

  it('picks the closer corner when two are in range', () => {
    const tiny = { w: 10, h: 10 };
    const narrow = only(containerTarget({ w: 40, h: 300 }));
    // origins are x=12 (left) and x=18 (right); a position at x=17 is nearer the right.
    expect(
      snapCorner({ x: 17, y: 12 }, tiny, narrow, 12, 12, ['top-left', 'top-right'])?.corner,
    ).toBe('top-right');
  });

  it('names the pane it captured, and prefers the nearer of pane and container', () => {
    const pane = { id: 'p1', rect: { x: 200, y: 150, z: 0, w: 200, h: 150 } };
    // The pane's bottom-right origin coincides with the container's, so a hit
    // there is ambiguous — this one sits on the pane's top-left instead.
    expect(snapCorner({ x: 212, y: 162 }, size, [whole, pane], 12, 12, FLOATING_CORNERS)).toEqual({
      corner: 'top-left',
      to: 'p1',
    });
    expect(snapCorner({ x: 12, y: 12 }, size, [whole, pane], 12, 12, FLOATING_CORNERS)).toEqual({
      corner: 'top-left',
      to: null,
    });
  });
});

describe('isFloating', () => {
  it('is true only for an item whose placement bag sets floating', () => {
    expect(isFloating({ id: 'a', placement: { floating: true } })).toBe(true);
    expect(isFloating({ id: 'a', placement: { floating: false } })).toBe(false);
    expect(isFloating({ id: 'a' })).toBe(false);
  });
});

describe('eligibleCorners', () => {
  it('defaults to every corner', () => {
    expect(eligibleCorners({ id: 'a' })).toEqual(FLOATING_CORNERS);
  });

  it('honors a valid subset', () => {
    expect(eligibleCorners({ id: 'a', placement: { snapCorners: ['top-right'] } })).toEqual([
      'top-right',
    ]);
  });

  it('falls back to every corner when the subset names nothing real', () => {
    expect(eligibleCorners({ id: 'a', placement: { snapCorners: ['middle'] } })).toEqual(
      FLOATING_CORNERS,
    );
  });
});

describe('rectOf', () => {
  const item: LayoutItem = { id: 'a', placement: { floating: true }, natural: { w: 100, h: 80 } };

  it('resolves an anchored item against the corner, ignoring stored coordinates', () => {
    const rect = rectOf(item, { x: 999, y: 999, anchor: 'bottom-right' }, container, 12);
    expect(rect).toEqual({ x: 288, y: 208, z: 1, w: 100, h: 80 });
  });

  it('clamps a free item inside the container', () => {
    expect(rectOf(item, { x: -50, y: 999, anchor: null }, container, 12)).toEqual({
      x: 0,
      y: 220,
      z: 1,
      w: 100,
      h: 80,
    });
  });

  it('falls back to preferredSize when nothing has measured the item yet', () => {
    const unmeasured: LayoutItem = {
      id: 'a',
      placement: { floating: true },
      hints: { preferredSize: { w: 40, h: 20 } },
    };
    expect(rectOf(unmeasured, { x: 0, y: 0, anchor: null }, container, 12).w).toBe(40);
  });
});

const panel: LayoutItem = {
  id: 'legend',
  placement: { floating: true },
  natural: { w: 100, h: 80 },
};
const pane: LayoutItem = { id: 'main' };

describe('floatingStrategy.layout', () => {
  it('places a floating item at its default anchor with no inner strategy', () => {
    const s = floatingStrategy();
    const state = s.initialState([panel], {});
    const r = s.layout({ items: [panel], container, state, options: {} });
    expect(r.placements.get('legend')).toEqual({ x: 12, y: 208, z: 1, w: 100, h: 80 });
  });

  it('uses preferred height when natural content has a zero measurement', () => {
    const item = {
      ...panel,
      natural: { w: 140, h: 0 },
      hints: { preferredSize: { w: 160, h: 100 } },
    };
    const s = floatingStrategy();
    const result = s.layout({
      items: [item],
      container,
      state: s.initialState([item]),
      options: {},
    });
    expect(result.placements.get(item.id)).toMatchObject({ w: 140, h: 100 });
  });

  it('falls back to the snapped origin after losing the anchoring pane', () => {
    const place = {
      x: 105,
      y: 20,
      anchor: 'top-left' as const,
      anchorTo: 'gone',
      anchoredAt: { x: 112, y: 22 },
    };
    expect(resolveOrigin(place, size, container, 12, new Map())).toEqual({ x: 112, y: 22 });
  });

  it('floats an unmarked item too when there is no inner strategy', () => {
    const s = floatingStrategy();
    const plain: LayoutItem = { id: 'plain', natural: { w: 100, h: 80 } };
    const r = s.layout({
      items: [plain],
      container,
      state: s.initialState([plain], {}),
      options: {},
    });
    expect(r.placements.get('plain')).toEqual({ x: 12, y: 208, z: 1, w: 100, h: 80 });
    expect(r.affordances.map((a) => a.id)).toEqual(['floating:drag:plain']);
  });

  it('honors defaultAnchor when seeding state', () => {
    const s = floatingStrategy();
    const state = s.initialState([panel], { defaultAnchor: 'top-right' });
    const r = s.layout({
      items: [panel],
      container,
      state,
      options: { defaultAnchor: 'top-right' },
    });
    expect(r.placements.get('legend')).toEqual({ x: 288, y: 12, z: 1, w: 100, h: 80 });
  });

  it('gives the inner strategy the full container, unreduced by the panel', () => {
    const s = floatingStrategy(stackStrategy);
    const state = s.initialState([panel, pane], {});
    const r = s.layout({ items: [panel, pane], container, state, options: { activeId: 'main' } });
    expect(r.placements.get('main')).toEqual({ x: 0, y: 0, z: 0, w: 400, h: 300 });
  });

  it('never shows a floating item to the inner strategy', () => {
    const seen: string[][] = [];
    const spy = {
      name: 'spy',
      layout: ({ items }: { items: LayoutItem[] }) => {
        seen.push(items.map((i) => i.id));
        return { placements: new Map(), affordances: [] };
      },
    };
    const s = floatingStrategy(spy);
    s.layout({
      items: [panel, pane],
      container,
      state: s.initialState([panel, pane], {}),
      options: {},
    });
    expect(seen).toEqual([['main']]);
  });

  it('emits one namespaced drag-xy affordance per floating item', () => {
    const s = floatingStrategy();
    const r = s.layout({
      items: [panel],
      container,
      state: s.initialState([panel], {}),
      options: {},
    });
    expect(r.affordances).toHaveLength(1);
    expect(r.affordances[0]).toMatchObject({
      id: 'floating:drag:legend',
      kind: 'drag-xy',
      childId: 'legend',
      cursor: 'grab',
      rect: { x: 12, y: 208, z: 1, w: 100, h: 80 },
    });
  });

  it('confines the handle to a band at the top of the item when handleSize is set', () => {
    const s = floatingStrategy();
    const r = s.layout({
      items: [panel],
      container,
      state: s.initialState([panel], {}),
      options: { handleSize: 20 },
    });
    expect(r.affordances[0]?.rect).toEqual({ x: 12, y: 208, z: 1, w: 100, h: 20 });
  });

  it('withholds an item nothing has sized yet rather than placing it at 0x0', () => {
    const s = floatingStrategy();
    const unsized: LayoutItem = { id: 'ghost', placement: { floating: true } };
    const r = s.layout({
      items: [unsized],
      container,
      state: s.initialState([unsized], {}),
      options: {},
    });
    expect(r.placements.has('ghost')).toBe(false);
    expect(r.unplaced).toEqual(['ghost']);
    expect(r.affordances).toEqual([]);
  });

  it('never writes into the map the inner strategy returned', () => {
    const innerMap = new Map<string, Rect>();
    const spy = { name: 'spy', layout: () => ({ placements: innerMap, affordances: [] }) };
    const s = floatingStrategy(spy);
    const r = s.layout({
      items: [panel],
      container,
      state: s.initialState([panel], {}),
      options: {},
    });
    expect(innerMap.size).toBe(0);
    expect(r.placements.has('legend')).toBe(true);
  });

  it('carries the inner strategy unplaced through', () => {
    const s = floatingStrategy(stackStrategy);
    const items = [panel, pane, { id: 'other' }];
    const r = s.layout({
      items,
      container,
      state: s.initialState(items, {}),
      options: { activeId: 'main' },
    });
    expect(r.unplaced).toEqual(['other']);
  });

  it('reports the overflow of an oversized floating item', () => {
    const strategy = floatingStrategy();
    const items = [{ id: 'oversized', hints: { preferredSize: { w: 600, h: 200 } } }];
    const result = strategy.layout({
      items,
      options: {},
      container,
      state: strategy.initialState(items),
    });
    expect(result.placements.get('oversized')).toMatchObject({ x: 0, w: 600 });
    expect(result.overflow).toEqual({ w: 200, h: 0 });
  });

  it('places a floating item that state has never seen, at the default anchor', () => {
    const s = floatingStrategy();
    const r = s.layout({
      items: [panel],
      container,
      state: { at: {}, inner: undefined },
      options: {},
    });
    expect(r.placements.get('legend')).toEqual({ x: 12, y: 208, z: 1, w: 100, h: 80 });
  });

  it('declares every config key it reads', () => {
    expect(Object.keys(floatingStrategy().configSpec ?? {}).sort()).toEqual([
      'defaultAnchor',
      'handleSize',
      'inset',
      'raise',
      'snap',
      'snapThreshold',
      'snapToPanes',
    ]);
  });

  it('unions the inner strategy config keys into its own', () => {
    const keys = Object.keys(floatingStrategy(stackStrategy).configSpec ?? {});
    expect(keys).toContain('activeId');
    expect(keys).toContain('inset');
  });

  it('names itself after the strategy it wraps', () => {
    expect(floatingStrategy(stackStrategy).name).toBe('floating(stack)');
    expect(floatingStrategy().name).toBe('floating');
  });
});

describe('floatingStrategy delegation', () => {
  const inner = {
    name: 'picky',
    layout: () => ({ placements: new Map(), affordances: [] }),
    canAccept: (items: LayoutItem[]) => items.length < 3,
    navigate: () => 'from-inner' as const,
  };

  it('asks the inner strategy about a drop, without counting floating items', () => {
    const s = floatingStrategy(inner);
    // Two items, one of them floating: the inner strategy sees one, so it accepts.
    expect(s.canAccept?.([panel, pane], {})).toBe(true);
    expect(s.canAccept?.([pane, { id: 'third' }], {})).toBe(true);
    expect(s.canAccept?.([pane, { id: 'third' }, { id: 'fourth' }], {})).toBe(false);
  });

  it('applies float admission with or without a tiler admission hook', () => {
    const withoutAcceptance = { name: 'unbounded', layout: inner.layout };
    for (const strategy of [
      floatingStrategy(),
      floatingStrategy(inner),
      floatingStrategy(withoutAcceptance),
    ]) {
      const unsized = { id: 'incoming', placement: { floating: true } };
      const options = {};
      const context = { sourceId: 'incoming' };
      expect(strategy.canAccept?.([unsized], options, context)).toBe(false);
      expect(strategy.canAccept?.([{ ...unsized, natural: size }], options, context)).toBe(true);
    }
  });

  it('lets the inner strategy answer navigation', () => {
    const s = floatingStrategy(inner);
    expect(s.navigate?.({ items: [pane], from: 'main', direction: 'left', options: {} })).toBe(
      'from-inner',
    );
  });
});

describe('floatingStrategy layer', () => {
  const float = (id: string, placement: Record<string, unknown> = {}): LayoutItem => ({
    id,
    placement: { floating: true, ...placement },
    natural: { w: 100, h: 80 },
  });
  const zs = (items: LayoutItem[], ids: string[]) => {
    const s = floatingStrategy(stackStrategy);
    const r = s.layout({ items, container, state: s.initialState(items, {}), options: {} });
    return ids.map((id) => r.placements.get(id)?.z);
  };

  it('lifts a top-layer item above the floating items, which sit above the tiles', () => {
    const items = [float('palette', { layer: 'top' }), float('legend'), pane];
    expect(zs(items, ['palette', 'legend', 'main'])).toEqual([2, 1, 0]);
  });

  it('places the first floating pane above the inner resize handles', () => {
    const strategy = floatingStrategy(stripStrategy);
    const items = [pane, { id: 'other' }, float('window')];
    const options = { inner: { axis: 'x', fill: true } };
    const result = strategy.layout({
      items,
      container,
      state: strategy.initialState(items, options),
      options,
    });
    const seam = result.affordances.find(({ kind }) => kind === 'resize-x');
    expect(seam?.rect.z).toBe(0);
    expect(result.placements.get('window')?.z).toBe(2);
  });

  it('keeps child order within the top layer', () => {
    const items = [float('b', { layer: 'top' }), float('a', { layer: 'top' })];
    expect(zs(items, ['b', 'a'])).toEqual([2, 3]);
  });

  it('stacks ordinary windows and their handles in window order', () => {
    const s = floatingStrategy();
    const items = [float('front-palette', { layer: 'top' }), float('back'), float('front')];
    const result = s.layout({ items, container, state: s.initialState(items, {}), options: {} });
    expect([...result.placements.values()].map((rect) => rect.z)).toEqual([3, 1, 2]);
    expect(result.affordances.map((affordance) => affordance.rect.z)).toEqual([3, 1, 2]);
  });

  it("stacks a top-layer item's drag band at its z", () => {
    const s = floatingStrategy();
    const items = [float('palette', { layer: 'top' })];
    const r = s.layout({ items, container, state: s.initialState(items, {}), options: {} });
    expect(r.affordances[0]?.rect.z).toBe(2);
  });

  it('keeps a raised item under the top layer', () => {
    const Z = asNodeId('z');
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', id: Z, container: { strategyId: 'floating', config: {} } }),
    );
    for (const [id, placement] of [
      ['legend', {}],
      ['palette', { layer: 'top' }],
      ['notes', {}],
    ] as const) {
      store.registerNode(
        createNode({
          kind: 'panel',
          id: asNodeId(id),
          parentId: Z,
          placement: { floating: true, ...placement },
          hints: { preferredSize: { w: 100, h: 80 } },
        }),
      );
      store.showNode(asNodeId(id));
    }
    store.raise(asNodeId('legend'));
    const items = store.getChildren(Z).map((n) => nodeToLayoutItem(n));
    expect(items.map((i) => i.id)).toEqual(['palette', 'notes', 'legend']);
    const s = floatingStrategy();
    const r = s.layout({ items, container, state: s.initialState(items, {}), options: {} });
    expect(r.placements.get('palette')?.z).toBeGreaterThan(r.placements.get('legend')?.z ?? 0);
  });

  it('keeps a move-locked tile tiled when another tile raises past it', () => {
    const root = asNodeId('z');
    const front = asNodeId('raise');
    const locked = asNodeId('locked');
    const store = new Store();
    store.registerNode(
      createNode({ kind: 'zone', id: root, container: { strategyId: 'floating', config: {} } }),
    );
    for (const id of [front, locked]) {
      store.registerNode(
        createNode({ kind: 'panel', id, parentId: root, placement: { size: { w: 100 } } }),
      );
      store.showNode(id);
    }
    store.setLock(locked, { move: true });
    const strategy = floatingStrategy(stripStrategy);
    const host = new ContainerHost(
      store,
      root,
      new Map([['floating', strategy as LayoutStrategy<unknown, string, unknown>]]),
    );
    host.setViewport(container);
    expect(host.layout().placements.get(locked)?.x).toBe(100);

    store.raise(front);

    expect(store.truth.getNode(root)?.container?.childOrder).toEqual([locked, front]);
    expect(host.layout().placements.get(locked)?.x).toBe(0);
    expect(store.getPlacement(locked).floating).toBeUndefined();
    host.destroy();
  });
});

describe('anchorOrigin', () => {
  it('is cornerOrigin at every corner', () => {
    for (const c of FLOATING_CORNERS) {
      expect(anchorOrigin(c, size, whole.rect, 12)).toEqual(cornerOrigin(c, size, whole.rect, 12));
    }
  });

  it('centers on the target and ignores the inset', () => {
    expect(anchorOrigin('center', size, whole.rect, 12)).toEqual({ x: 150, y: 110 });
  });

  it('centers on a target away from the origin', () => {
    const within = { x: 50, y: 20, z: 0, w: 200, h: 100 };
    expect(anchorOrigin('center', size, within, 0)).toEqual({ x: 100, y: 30 });
  });
});

it('asks its inner strategy which panes show with the pointer it lays them out with', () => {
  const under = (items: LayoutItem[], pointer?: { x: number }) =>
    items.filter((_, i) => i === (pointer && pointer.x >= 50 ? 1 : 0));
  const strategy = floatingStrategy({
    name: 'half',
    shownChildren: ({ items, pointer }) => under(items, pointer).map(({ id }) => id),
    layout: ({ items, pointer }) => ({
      placements: new Map(
        under(items, pointer).map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
      ),
      affordances: [],
    }),
  });
  const input = {
    items: [{ id: 'a' }, { id: 'b' }],
    container: { w: 100, h: 100 },
    state: { at: {}, inner: undefined },
    options: {},
    pointer: { x: 80, y: 10 },
  };
  expect([...strategy.layout(input).placements.keys()]).toEqual(['b']);
  expect(strategy.shownChildren?.(input)).toEqual(['b']);
});
