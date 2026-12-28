import { describe, expect, it } from 'vitest';
import { DragEngine } from '../dnd/DragEngine/index.js';
import type {
  LayoutEvent,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  Size,
} from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import {
  dropped,
  malformedRects,
  outOfBounds,
  overlaps,
  prng,
  runScenario,
} from '../nuts/invariants.js';
import {
  FANCYZONES,
  FLOATING_PATHOLOGY,
  OVERLAP_STRATEGIES,
  PHOTOSHOP_PANELS,
  PRESETS,
} from '../nuts/overlap-scenarios/index.js';
import { type Preset, presetScenario, presetToStore } from '../nuts/preset.js';
import { runStrategyForContainer } from '../run-strategy.js';
import type { Store } from '../store/index.js';
import { type FloatingState, floatingStrategy } from './floating.js';
import { gridStrategy } from './grid/index.js';

type State = FloatingState<unknown>;

/** Pins the inner state type to `unknown`, so one `State` serves every wrapped strategy. */
const floatingOver = (inner?: LayoutStrategy<unknown, string, unknown>) =>
  floatingStrategy<unknown>(inner);

const FLOATING_PRESETS = PRESETS.filter((p) => p.mechanics.strategy?.startsWith('floating'));

const drag = (id: string, dx: number, dy: number): LayoutEvent => ({
  affordanceId: `floating:drag:${id}`,
  kind: 'drag',
  payload: { dx, dy },
});

/** Replays `moves` from the supplied state or the strategy's default seed. */
function dragged(
  strategy: ReturnType<typeof floatingOver>,
  items: LayoutItem[],
  container: Size,
  options: Record<string, unknown>,
  moves: LayoutEvent[],
  initialState?: unknown,
): State {
  let state = (initialState ?? strategy.initialState(items, options)) as State;
  for (const e of moves) state = strategy.reduce!(state, e, { items, container, options }) as State;
  return state;
}

function layoutStore(store: Store, parent: string, viewport: Size) {
  const id = asNodeId(parent) as NodeId;
  const node = store.getNode(id)!;
  const strategy = OVERLAP_STRATEGIES[node.container!.strategyId]!;
  const items = presetLikeItems(store, parent);
  const state = strategy.initialState?.(items, node.container!.config as Record<string, unknown>);
  return runStrategyForContainer(
    store,
    id,
    viewport,
    strategy,
    state,
  ) as unknown as LayoutResult<string>;
}

function presetLikeItems(store: Store, parent: string): LayoutItem[] {
  return store.getChildren(asNodeId(parent) as NodeId).map((n) => ({
    id: n.id,
    placement: { ...(n.membership?.placement ?? {}) },
  }));
}

describe('floating presets: generic invariants', () => {
  it.each(FLOATING_PRESETS.map((p) => [p.id, p] as const))(
    '%s: no malformed rects, no silent drops, deterministic, floating items inside',
    (_, preset: Preset) => {
      const s = presetScenario(preset);
      const strategy = OVERLAP_STRATEGIES[preset.mechanics.strategy!]!;
      const r = runScenario(strategy, s);
      expect(malformedRects(r.placements)).toEqual([]);
      expect(dropped(s.items, r)).toEqual([]);
      expect(runScenario(strategy, s)).toEqual(r);
      const floatingIds = s.items.filter((i) => i.placement?.floating === true).map((i) => i.id);
      const floatingRects = new Map(floatingIds.map((id) => [id, r.placements.get(id)!]));
      expect(outOfBounds(floatingRects, s.container)).toEqual([]);
    },
  );

  it('draws floating items a layer above the tiles under them', () => {
    const s = presetScenario(FANCYZONES);
    const r = runScenario(OVERLAP_STRATEGIES['floating-grid']!, s);
    const window = r.placements.get('fz-edge')!;
    const tile = r.placements.get('fz-zone-left')!;
    expect(window.z).toBe(1);
    expect(tile.z).toBe(0);
    // Flatten the two layers to check their footprint independently of depth.
    expect(
      overlaps(
        new Map([
          ['window', { ...window, z: tile.z }],
          ['tile', tile],
        ]),
      ),
    ).toEqual(['window/tile']);
  });
});

describe('FancyZones: a window released over a zone fills it', () => {
  const s = presetScenario(FANCYZONES);
  const strategy = floatingOver(gridStrategy as never);
  const first = runScenario(strategy, s).placements;
  const center = first.get('fz-zone-center')!;
  const edge = first.get('fz-edge')!;
  /** Drags fz-edge by its bar so the pointer ends at `to`. */
  const dragTo = (to: { x: number; y: number }): LayoutEvent => {
    const from = { x: edge.x + 20, y: edge.y + 10 };
    return {
      affordanceId: 'floating:drag:fz-edge',
      kind: 'drag',
      payload: { dx: to.x - from.x, dy: to.y - from.y, point: to },
    };
  };
  const layoutWith = (state: State) =>
    strategy.layout({ items: s.items, container: s.container, state, options: s.options });

  it('gives the priority grid a wider center zone', () => {
    expect(center.w).toBeGreaterThan(first.get('fz-zone-left')!.w);
    expect(center.w).toBeGreaterThan(first.get('fz-zone-right')!.w);
  });

  it('starts both windows with unobstructed drag handles', () => {
    const code = first.get('fz-code')!;
    const handleSize = FANCYZONES.mechanics.config!.handleSize as number;
    expect(
      overlaps(
        new Map([
          ['edge handle', { ...edge, h: handleSize, z: code.z }],
          ['code', code],
        ]),
      ),
    ).toEqual([]);
    expect(
      overlaps(
        new Map([
          ['code handle', { ...code, h: handleSize, z: edge.z }],
          ['edge', edge],
        ]),
      ),
    ).toEqual([]);
  });

  it("fills the zone under the pointer, at the zone's own rect", () => {
    const over = { x: center.x + center.w / 2, y: center.y + center.h / 2 };
    const state = dragged(strategy, s.items, s.container, s.options, [dragTo(over)], s.state);
    expect(state.at['fz-edge']?.fill).toBe('fz-zone-center');
    expect(layoutWith(state).placements.get('fz-edge')).toMatchObject({
      x: center.x,
      y: center.y,
      w: center.w,
      h: center.h,
    });
  });

  it('takes its own size back when dragged off the zones', () => {
    const over = { x: center.x + center.w / 2, y: center.y + center.h / 2 };
    const off = { x: center.x + center.w / 2, y: 2 };
    const state = dragged(
      strategy,
      s.items,
      s.container,
      s.options,
      [dragTo(over), dragTo(off)],
      s.state,
    );
    // y 2 is in the desktop's 8px padding, over no zone.
    expect(state.at['fz-edge']?.fill).toBeUndefined();
    const r = layoutWith(state).placements.get('fz-edge')!;
    expect({ w: r.w, h: r.h }).toEqual({ w: edge.w, h: edge.h });
  });
});

/** The same zones as corner targets, under `snapToPanes` rather than the preset's `snap: 'fill'`.
 *  Fill mode reads neither a snap distance nor corner restrictions, so the preset no longer
 *  carries them (nuts.overlap-pack D5); corner mode sets its own. */
describe('FancyZones zones as corner targets (snapToPanes)', () => {
  const base = presetScenario(FANCYZONES);
  const s = {
    ...base,
    items: base.items.map((i) =>
      i.id === 'fz-code'
        ? { ...i, placement: { ...i.placement, snapCorners: ['top-left', 'top-right'] } }
        : i,
    ),
    options: { ...base.options, snap: 'corner', snapToPanes: true, snapThreshold: 24 },
  };
  const strategy = floatingOver(gridStrategy as never);
  const zones = runScenario(strategy, s).placements;
  const center = zones.get('fz-zone-center')!;
  const seeded = runScenario(strategy, s).placements.get('fz-edge')!;

  /** Moves `id` so its origin lands `off` px past `target`, in one drag. */
  const moveTo = (
    id: string,
    from: { x: number; y: number },
    target: { x: number; y: number },
    off = 0,
  ) => drag(id, target.x + off - from.x, target.y + off - from.y);

  it('snaps a window dropped near a zone corner into that zone, inset', () => {
    const state = dragged(
      strategy,
      s.items,
      s.container,
      s.options,
      [moveTo('fz-edge', seeded, { x: center.x + 12, y: center.y + 12 }, 18)],
      s.state,
    );
    expect(state.at['fz-edge']).toMatchObject({ anchor: 'top-left', anchorTo: 'fz-zone-center' });
    const r = strategy.layout({
      items: s.items,
      container: s.container,
      state,
      options: s.options,
    });
    expect(r.placements.get('fz-edge')).toMatchObject({ x: center.x + 12, y: center.y + 12 });
  });

  it('follows the zone when the monitor changes resolution', () => {
    const state = dragged(
      strategy,
      s.items,
      s.container,
      s.options,
      [moveTo('fz-edge', seeded, { x: center.x + 12, y: center.y + 12 }, 4)],
      s.state,
    );
    const wide = { w: 1920, h: 1080 };
    const r = strategy.layout({ items: s.items, container: wide, state, options: s.options });
    const wideCenter = r.placements.get('fz-zone-center')!;
    expect(wideCenter.x).not.toBe(center.x);
    expect(r.placements.get('fz-edge')).toMatchObject({
      x: wideCenter.x + 12,
      y: wideCenter.y + 12,
    });
  });

  it('refuses a corner the window excludes, even inside the threshold', () => {
    const code = runScenario(strategy, s).placements.get('fz-code')!;
    const bottomLeft = { x: center.x + 12, y: center.y + center.h - code.h - 12 };
    const state = dragged(
      strategy,
      s.items,
      s.container,
      s.options,
      [moveTo('fz-code', code, bottomLeft, 2)],
      s.state,
    );
    expect(state.at['fz-code']?.anchor).toBeNull();
  });

  it('keeps a zone-anchored window where it was drawn when the zone disappears', () => {
    const state = dragged(
      strategy,
      s.items,
      s.container,
      s.options,
      [moveTo('fz-edge', seeded, { x: center.x + 12, y: center.y + 12 }, 4)],
      s.state,
    );
    const layout = (items: typeof s.items) =>
      strategy.layout({ items, container: s.container, state, options: s.options });
    const drawn = layout(s.items).placements.get('fz-edge')!;
    expect(drawn).toMatchObject({ x: center.x + 12, y: center.y + 12 });
    // Not the free point the drag released at, 4px off the corner (layout.floating-gridcells D51).
    const without = s.items.filter((i) => i.id !== 'fz-zone-center');
    expect(layout(without).placements.get('fz-edge')).toMatchObject({ x: drawn.x, y: drawn.y });
  });

  it('keeps every window inside the desktop across 400 seeded random drags', () => {
    const rand = prng(3111);
    const moves = Array.from({ length: 400 }, () =>
      drag(rand(0, 1) ? 'fz-edge' : 'fz-code', rand(-300, 300), rand(-300, 300)),
    );
    let state = (s.state ?? strategy.initialState(s.items, s.options)) as State;
    for (const [k, e] of moves.entries()) {
      state = strategy.reduce!(state, e, {
        items: s.items,
        container: s.container,
        options: s.options,
      }) as State;
      const r = strategy.layout({
        items: s.items,
        container: s.container,
        state,
        options: s.options,
      });
      const rects = new Map(
        [...r.placements].filter(([id]) => id === 'fz-edge' || id === 'fz-code'),
      );
      expect(malformedRects(rects), `move ${k}`).toEqual([]);
      expect(outOfBounds(rects, s.container), `move ${k}`).toEqual([]);
    }
  });
});

describe('Photoshop: a tab torn out of a docked panel group', () => {
  const tearOut = (withSize: boolean) => {
    const store = presetToStore(PHOTOSHOP_PANELS);
    const id = asNodeId('ps-layers');
    store.moveNode(id, asNodeId('ps-workspace'));
    store.patchPlacement(id, { floating: true });
    if (withSize) store.setHints(id, { preferredSize: { w: 240, h: 300 } });
    return store;
  };

  it('seeds the torn-out palette at defaultAnchor', () => {
    const r = layoutStore(tearOut(true), 'ps-workspace', PHOTOSHOP_PANELS.viewport);
    expect(r.placements.get('ps-layers')).toMatchObject({
      x: 12,
      y: 12,
    });
  });

  it('withholds a torn-out tab that nothing has sized, rather than drawing it at 0×0', () => {
    const r = layoutStore(tearOut(false), 'ps-workspace', PHOTOSHOP_PANELS.viewport);
    expect(r.unplaced).toContain('ps-layers');
    expect(r.placements.has('ps-layers')).toBe(false);
  });

  it('seeds every new palette on the same corner, one over the other', () => {
    const r = layoutStore(tearOut(true), 'ps-workspace', PHOTOSHOP_PANELS.viewport);
    const a = r.placements.get('ps-layers')!;
    const b = r.placements.get('ps-color')!;
    expect({ x: a.x, y: a.y }).toEqual({ x: b.x, y: b.y });
  });

  it('leaves the docked strip tiling the canvas and dock as before', () => {
    const before = layoutStore(
      presetToStore(PHOTOSHOP_PANELS),
      'ps-workspace',
      PHOTOSHOP_PANELS.viewport,
    );
    const after = layoutStore(tearOut(true), 'ps-workspace', PHOTOSHOP_PANELS.viewport);
    expect(after.placements.get('ps-canvas')).toEqual(before.placements.get('ps-canvas'));
    expect(after.placements.get('ps-dock')).toEqual(before.placements.get('ps-dock'));
  });

  it('the group it left falls back to its next tab', () => {
    const store = tearOut(true);
    const r = layoutStore(store, 'ps-group-layers', { w: 280, h: 359 });
    expect([...r.placements.keys()]).toEqual(['ps-channels']);
  });
});

describe('Photoshop: tearing a panel out and docking it by its config', () => {
  const WORKSPACE = asNodeId('ps-workspace');
  const LAYERS = asNodeId('ps-group-layers');
  const PROPS = asNodeId('ps-group-props');

  /** The preset under a drag engine, with the dock's two groups stacked at the right edge. */
  const setup = () => {
    const store = presetToStore(PHOTOSHOP_PANELS);
    const e = new DragEngine(store, { getStrategy: (sid) => OVERLAP_STRATEGIES[sid] });
    e.addDropTarget(WORKSPACE, { bounds: () => ({ x: 0, y: 0, z: 0, w: 800, h: 520 }) });
    e.addDropTarget(LAYERS, {
      bounds: () => ({ x: 520, y: 0, z: 0, w: 280, h: 259 }),
      depth: () => 2,
      getInsertionIndex: () => 0,
    });
    e.addDropTarget(PROPS, {
      bounds: () => ({ x: 520, y: 261, z: 0, w: 280, h: 259 }),
      depth: () => 2,
      getInsertionIndex: () => 0,
    });
    return { store, e };
  };

  it('a tab dropped on the canvas floats there at the tearSize, and its group shows the next', () => {
    const { store, e } = setup();
    e.tryBegin(asNodeId('ps-layers'));
    e.updateHoverByPoint(100, 80);
    expect(e.state()?.hover).toEqual({ targetId: WORKSPACE, accepted: true, tear: true });
    e.drop();

    expect(store.getParent(asNodeId('ps-layers'))?.id).toBe(WORKSPACE);
    expect(store.getNode(asNodeId('ps-layers'))?.hints?.preferredSize).toEqual({ w: 240, h: 260 });
    expect(store.getPlacement(asNodeId('ps-layers')).floating).toBe(true);
    expect((store.getContainerState(WORKSPACE) as State).at['ps-layers']).toMatchObject({
      x: 100,
      y: 80,
    });
    const group = layoutStore(store, 'ps-group-layers', { w: 280, h: 259 });
    expect([...group.placements.keys()]).toEqual(['ps-channels']);
  });

  it('a floating panel dropped on a group docks there as a tab, no longer floating', () => {
    const { store, e } = setup();
    e.tryBegin(asNodeId('ps-color'));
    e.updateHoverByPoint(600, 300);
    expect(e.state()?.hover).toMatchObject({ targetId: PROPS, accepted: true });
    e.drop();

    expect(store.getParent(asNodeId('ps-color'))?.id).toBe(PROPS);
    expect(store.getPlacement(asNodeId('ps-color')).floating).toBeUndefined();
  });

  it('the workspace takes only tear-outs: the floating panel is not dropped back onto it', () => {
    const { e } = setup();
    e.tryBegin(asNodeId('ps-color'));
    e.updateHoverByPoint(100, 300);
    expect(e.state()?.hover).toMatchObject({ targetId: WORKSPACE, accepted: false });
  });
});

describe('unplugged monitor: saved free positions outside the container', () => {
  const palette: LayoutItem = {
    id: 'inspector',
    placement: { floating: true },
    natural: { w: 300, h: 500 },
  };
  const strategy = floatingOver();
  const state: State = { at: { inspector: { x: 2300, y: 900, anchor: null } }, inner: undefined };
  const laptop = { w: 1280, h: 800 };

  it('clamps the palette onto the remaining display', () => {
    const r = strategy.layout({ items: [palette], container: laptop, state, options: {} });
    expect(r.placements.get('inspector')).toMatchObject({ x: 980, y: 300 });
  });

  it('returns to the saved position when the display comes back, because layout never writes state', () => {
    strategy.layout({ items: [palette], container: laptop, state, options: {} });
    const r = strategy.layout({
      items: [palette],
      container: { w: 3840, h: 1600 },
      state,
      options: {},
    });
    expect(r.placements.get('inspector')).toMatchObject({ x: 2300, y: 900 });
  });

  it('first drag after the unplug moves from where the palette shows, not the saved spot', () => {
    const next = strategy.reduce!(state, drag('inspector', -10, 0), {
      items: [palette],
      container: laptop,
      options: {},
    }) as State;
    expect(next.at.inspector).toMatchObject({ x: 970, y: 300 });
  });

  it('survives a snapshot round trip of container state', () => {
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });

  it('pins an anchored palette taller than its container to the top edge, drag band in reach', () => {
    const anchored: State = {
      at: { inspector: { x: 0, y: 0, anchor: 'bottom-left' } },
      inner: undefined,
    };
    const r = strategy.layout({
      items: [palette],
      container: { w: 1280, h: 400 },
      state: anchored,
      options: { handleSize: 24 },
    });
    expect(r.placements.get('inspector')).toMatchObject({ x: 12, y: 0 });
    const handles = new Map(r.affordances.map((a) => [a.id, a.rect]));
    expect(outOfBounds(handles, { w: 1280, h: 400 })).toEqual([]);
  });
});

describe('floating pathology', () => {
  const byId = Object.fromEntries(FLOATING_PATHOLOGY.map((s) => [s.id, s]));
  const strategy = floatingOver();

  it('withholds zero and negative sizes', () => {
    const r = runScenario(strategy, byId['floating-unmeasured']!);
    expect(r.unplaced).toEqual(expect.arrayContaining(['zero', 'negative']));
    expect(r.placements.has('ok')).toBe(true);
    expect(dropped(byId['floating-unmeasured']!.items, r)).toEqual([]);
  });

  it('withholds an item whose measured size is NaN', () => {
    const r = runScenario(strategy, byId['floating-unmeasured']!);
    expect(malformedRects(r.placements)).toEqual([]);
  });

  it('places a free item at the origin of a 0×0 container', () => {
    const s = byId['floating-container-0x0']!;
    const state: State = { at: { 'top-left': { x: 40, y: 40, anchor: null } }, inner: undefined };
    const r = strategy.layout({ items: s.items, container: s.container, state, options: {} });
    expect(r.placements.get('top-left')).toMatchObject({ x: 0, y: 0, w: 120, h: 80 });
  });

  it('resolves every corner anchor to finite coordinates in a 0×0 container', () => {
    const s = byId['floating-container-0x0']!;
    const state = s.state as State;
    const r = runScenario(OVERLAP_STRATEGIES.floating!, s);
    expect(Object.values(state?.at ?? {}).map(({ anchor }) => anchor)).toEqual([
      'top-left',
      'top-right',
      'bottom-left',
      'bottom-right',
    ]);
    expect([...r.placements.keys()]).toEqual(s.items.map(({ id }) => id));
    expect(malformedRects(r.placements)).toEqual([]);
  });

  it('ignores a NaN drag delta rather than saving it', () => {
    const items = byId['floating-unmeasured']!.items.filter((i) => i.id === 'ok');
    const container = { w: 800, h: 600 };
    const state = dragged(strategy, items, container, {}, [drag('ok', Number.NaN, 5)]);
    const r = strategy.layout({ items, container, state, options: {} });
    expect(malformedRects(r.placements)).toEqual([]);
  });

  it('ignores an infinite drag delta, as it does a NaN one', () => {
    const items = byId['floating-unmeasured']!.items.filter((i) => i.id === 'ok');
    const container = { w: 800, h: 600 };
    const state = dragged(strategy, items, container, {}, [
      drag('ok', Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY),
    ]);
    expect(state).toEqual(dragged(strategy, items, container, {}, []));
  });

  it('keeps the finite axis of a half-infinite drag delta', () => {
    const items = byId['floating-unmeasured']!.items.filter((i) => i.id === 'ok');
    const container = { w: 800, h: 600 };
    const before = dragged(strategy, items, container, {}, [drag('ok', 0, 5)]);
    const after = dragged(strategy, items, container, {}, [
      drag('ok', Number.POSITIVE_INFINITY, 5),
    ]);
    expect(after.at.ok).toEqual(before.at.ok);
  });
});
