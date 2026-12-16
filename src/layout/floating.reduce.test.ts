import { describe, expect, it } from 'vitest';
import type { LayoutEvent, LayoutItem } from '../layout-types.js';
import { type FloatingState, floatingStrategy } from './floating.js';

const container = { w: 400, h: 300 };
const panel: LayoutItem = {
  id: 'legend',
  placement: { floating: true },
  natural: { w: 100, h: 80 },
};
const context = { container, options: {}, items: [panel] };

const drag = (dx: number, dy: number): LayoutEvent => ({
  affordanceId: 'floating:drag:legend',
  kind: 'drag',
  payload: { dx, dy },
});

/** State with the panel free at (x, y). */
const at = (x: number, y: number): FloatingState<undefined> => ({
  at: { legend: { x, y, anchor: null } },
  inner: undefined,
});

describe('floatingStrategy.reduce', () => {
  const s = floatingStrategy();

  it('moves the panel by the drag delta', () => {
    expect(s.reduce?.(at(200, 100), drag(10, 20), context).at.legend).toEqual({
      x: 210,
      y: 120,
      anchor: null,
    });
  });

  it('offers and applies movement only when the move lock allows it', () => {
    const before = at(200, 100);
    const locked = { ...context, items: [{ ...panel, lock: { move: true } }] };
    expect(s.layout({ ...locked, state: before }).affordances).toEqual([]);
    expect(s.reduce?.(before, drag(10, 0), locked)).toBe(before);
    const resizeLocked = { ...context, items: [{ ...panel, lock: { resize: true } }] };
    const [handle] = s.layout({ ...resizeLocked, state: before }).affordances;
    expect(handle).toMatchObject({ id: 'floating:drag:legend', kind: 'drag-xy' });
    expect(handle?.affects).toBeUndefined();
    expect(s.reduce?.(before, drag(10, 0), resizeLocked).at.legend?.x).toBe(210);
  });

  it('snaps to the clamped corner where the pane actually appears', () => {
    const small = {
      container: { w: 100, h: 100 },
      options: { inset: 20, snapThreshold: 5 },
      items: [
        {
          ...panel,
          natural: { w: 90, h: 90 },
          placement: { floating: true, snapCorners: ['top-left'] },
        },
      ],
    };
    const next = s.reduce?.(at(0, 0), drag(10, 10), small);
    expect(next?.at.legend).toMatchObject({ anchor: 'top-left', anchoredAt: { x: 10, y: 10 } });
    expect(
      s.layout({ ...small, state: next!, container: { w: 200, h: 200 } }).placements.get('legend'),
    ).toMatchObject({ x: 20, y: 20 });
  });

  it('accumulates across events', () => {
    const first = s.reduce?.(at(200, 100), drag(10, 20), context);
    expect(s.reduce?.(first!, drag(-4, 0), context).at.legend).toMatchObject({ x: 206, y: 120 });
  });

  it('snaps when the accumulated position lands within threshold of a corner', () => {
    // 30 - 18 = 12 on each axis: exactly the top-left resting origin.
    expect(s.reduce?.(at(30, 30), drag(-18, -18), context).at.legend?.anchor).toBe('top-left');
  });

  it('keeps accumulating past the corner while snapped, so a slow drag can escape', () => {
    let st = s.reduce?.(at(16, 12), drag(-4, 0), context) as FloatingState<undefined>;
    expect(st.at.legend?.anchor).toBe('top-left');
    for (let i = 0; i < 5; i++) {
      st = s.reduce?.(st, drag(4, 0), context) as FloatingState<undefined>;
    }
    // 20px of travel is past the 12px threshold, so the anchor has let go.
    expect(st.at.legend?.x).toBe(32);
    expect(st.at.legend?.anchor).toBeNull();
  });

  it('clamps the position inside the container', () => {
    expect(s.reduce?.(at(0, 0), drag(-50, -50), context).at.legend).toMatchObject({ x: 0, y: 0 });
  });

  it('never snaps to a corner the item excludes', () => {
    const only = [{ ...panel, placement: { floating: true, snapCorners: ['bottom-right'] } }];
    const next = s.reduce?.(at(30, 30), drag(-18, -18), { ...context, items: only });
    expect(next?.at.legend?.anchor).toBeNull();
  });

  it('holds nothing per-gesture, so state survives a snapshot round trip', () => {
    const next = s.reduce?.(at(200, 100), drag(10, 20), context);
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
    expect(Object.keys(next?.at.legend ?? {}).sort()).toEqual(['anchor', 'x', 'y']);
  });

  it('ignores an event that moves nothing', () => {
    const before = at(200, 100);
    expect(s.reduce?.(before, drag(0, 0), context)).toBe(before);
  });

  it('leaves state alone for an affordance it does not own', () => {
    const before = at(200, 100);
    expect(s.reduce?.(before, { ...drag(1, 1), affordanceId: 'other' }, context)).toBe(before);
  });

  it('delegates an unowned affordance to the inner strategy', () => {
    const calls: string[] = [];
    const spy = {
      name: 'spy',
      initialState: () => 0,
      layout: () => ({ placements: new Map(), affordances: [] }),
      reduce: (inner: number) => {
        calls.push('reduced');
        return inner + 1;
      },
    };
    const wrapped = floatingStrategy(spy);
    const next = wrapped.reduce?.(
      { at: {}, inner: 1 },
      { affordanceId: 'spy:seam', kind: 'drag', payload: { dx: 5 } },
      context,
    );
    expect(calls).toEqual(['reduced']);
    expect(next?.inner).toBe(2);
  });
});

describe('floatingStrategy.reduce re-bases a stale anchor', () => {
  const s = floatingStrategy();

  it('drags an item seeded at an anchor from where it renders', () => {
    // What `initialState` produces: an anchor, and coordinates that mean nothing.
    const seeded: FloatingState<undefined> = {
      at: { legend: { x: 0, y: 0, anchor: 'bottom-left' } },
      inner: undefined,
    };
    // The item renders at (12, 208); the drag starts there, not at (0, 0).
    expect(s.reduce?.(seeded, drag(30, 0), context).at.legend).toEqual({
      x: 42,
      y: 208,
      anchor: null,
    });
  });

  it('applies the first top-left drag to the displayed inset', () => {
    const ctx = { ...context, options: { defaultAnchor: 'top-left' } };
    const before = s.initialState(ctx.items, ctx.options);
    const moved = s.reduce?.(before, drag(13, 0), ctx);
    expect(moved?.at.legend).toMatchObject({ x: 25, y: 12, anchor: null });
  });

  it.each(['constructor', 'toString', '__proto__'])(
    'seeds and drags a late item named %s',
    (id) => {
      const incumbent = s.reduce?.(at(20, 20), drag(100, 0), context);
      if (!incumbent) throw new Error('Floating reducer returned no state');
      const ctx = { ...context, items: [...context.items, { ...panel, id }] };
      expect(s.layout({ ...ctx, state: incumbent }).placements.get(id)).toMatchObject({
        x: 12,
        y: 208,
      });
      const next = s.reduce?.(
        incumbent,
        { ...drag(25, 0), affordanceId: `floating:drag:${id}` },
        ctx,
      );
      expect(next?.at[id]).toMatchObject({ x: 37, y: 208, anchor: null });
      expect(Object.hasOwn(s.initialState(ctx.items).at, id)).toBe(true);
    },
  );

  it('drags an item anchored before a resize from its post-resize corner', () => {
    const anchored: FloatingState<undefined> = {
      at: { legend: { x: 288, y: 208, anchor: 'bottom-right' } },
      inner: undefined,
    };
    const grown = { ...context, container: { w: 600, h: 300 } };
    // The corner moved to x=488 with the container; the drag follows it.
    expect(s.reduce?.(anchored, drag(-40, 0), grown).at.legend).toMatchObject({ x: 448 });
  });
});

describe('floatingStrategy.reduce snapping to panes', () => {
  /** Two panes side by side, so their inner corners sit mid-container. */
  const split = {
    name: 'split',
    layout: ({ items }: { items: LayoutItem[] }) => ({
      placements: new Map(
        items.map((item, i) => [item.id, { x: i * 200, y: 0, z: 0, w: 200, h: 300 }] as const),
      ),
      affordances: [],
    }),
  };
  const tiled: LayoutItem = { id: 'pane-a', placement: {} };
  const withPanes = (options: Record<string, unknown>) => ({
    container,
    options,
    items: [panel, tiled],
  });

  it('ignores pane corners until snapToPanes says otherwise', () => {
    const s = floatingStrategy(split);
    const state = { at: { legend: { x: 130, y: 130, anchor: null } }, inner: undefined };
    // (88, 12) is pane-a's top-right resting origin; nothing captures it here.
    const next = s.reduce?.(state, drag(-42, -118), withPanes({}));
    expect(next?.at.legend?.anchor).toBeNull();
  });

  it('captures a pane corner and remembers which pane', () => {
    const s = floatingStrategy(split);
    const state = { at: { legend: { x: 130, y: 130, anchor: null } }, inner: undefined };
    const next = s.reduce?.(state, drag(-42, -118), withPanes({ snapToPanes: true }));
    expect(next?.at.legend).toMatchObject({ anchor: 'top-right', anchorTo: 'pane-a' });
  });

  it('places a pane-anchored item at that pane corner', () => {
    const s = floatingStrategy(split);
    const state = {
      at: { legend: { x: 0, y: 0, anchor: 'top-left' as const, anchorTo: 'pane-a' } },
      inner: undefined,
    };
    const r = s.layout({
      items: [panel, tiled],
      container,
      state,
      options: { snapToPanes: true },
    });
    expect(r.placements.get('legend')).toEqual({ x: 12, y: 12, z: 1, w: 100, h: 80 });
  });

  it('drops a pane-anchored item back to its free position when the pane is gone', () => {
    const s = floatingStrategy(split);
    const state = {
      at: { legend: { x: 40, y: 60, anchor: 'top-left' as const, anchorTo: 'ghost' } },
      inner: undefined,
    };
    const r = s.layout({
      items: [panel, tiled],
      container,
      state,
      options: { snapToPanes: true },
    });
    expect(r.placements.get('legend')).toEqual({ x: 40, y: 60, z: 1, w: 100, h: 80 });
  });
});
