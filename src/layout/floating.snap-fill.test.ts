import { describe, expect, it } from 'vitest';
import type { LayoutEvent, LayoutItem, LayoutStrategy, Size } from '../layout-types.js';
import { checkStrategyConfig } from './config-check.js';
import { type FloatingPlacement, type FloatingState, floatingStrategy } from './floating.js';
import { stuckRect } from './sticky.js';

/** Two zones side by side, each half the container, at whatever width it is. */
const halves: LayoutStrategy<void, string> = {
  name: 'halves',
  layout: ({ items, container }) => ({
    placements: new Map(
      items.map(
        (item, i) =>
          [
            item.id,
            { x: (i * container.w) / 2, y: 0, z: 0, w: container.w / 2, h: container.h },
          ] as const,
      ),
    ),
    affordances: [],
  }),
};

const container: Size = { w: 400, h: 300 };
const win: LayoutItem = { id: 'win', placement: { floating: true }, natural: { w: 100, h: 80 } };
const zones: LayoutItem[] = [
  { id: 'left', placement: {} },
  { id: 'right', placement: {} },
];
const items = [...zones, win];
const fill = { snap: 'fill' };
const s = floatingStrategy(halves);

const state = (place: FloatingPlacement): FloatingState<undefined> => ({
  at: { win: place },
  inner: undefined,
});
const drag = (dx: number, dy: number, point?: { x: number; y: number }): LayoutEvent => ({
  affordanceId: 'floating:drag:win',
  kind: 'drag',
  payload: point ? { dx, dy, point } : { dx, dy },
});
const reduce = (st: FloatingState<undefined>, e: LayoutEvent, options = fill, c = container) =>
  s.reduce?.(st, e, { container: c, options, items }) as FloatingState<undefined>;
const layout = (
  st: FloatingState<undefined>,
  options: Record<string, unknown> = fill,
  c = container,
) => s.layout({ items, container: c, state: st, options });

describe("floating snap: 'fill'", () => {
  it('targets the displayed row when dragging off a scrolled sticky pane', () => {
    const floating = floatingStrategy<undefined>({
      name: 'sticky-rows',
      layout: () => ({
        placements: new Map([
          ['sticky', { x: 0, y: 0, w: 200, h: 50, z: 2 }],
          ['offscreen', { x: 0, y: 50, w: 200, h: 50, z: 0 }],
          ['behind', { x: 0, y: 100, w: 200, h: 50, z: 0 }],
          ['next', { x: 0, y: 150, w: 200, h: 50, z: 0 }],
        ]),
        sticky: new Map([['sticky', { y: 0 }]]),
        affordances: [],
      }),
    });
    const st = state({ x: 0, y: 0, anchor: null, fill: 'sticky' });
    const move = (y: number) => ({
      ...drag(0, 10, { x: 50, y: y - 100 }),
      layoutViewport: { x: 0, y: 100, ...container },
      payload: { dy: 10, point: { x: 50, y: y - 100 }, rawPoint: { x: 50, y } },
    });
    const stickyItems = [
      ...zones,
      ...['sticky', 'offscreen', 'behind', 'next'].map((id) => ({ id, placement: {} })),
      win,
    ];
    const reduceAt = (st: FloatingState<undefined>, y: number) =>
      floating.reduce?.(st, move(y), { items: stickyItems, container, options: fill });

    const stillSticky = reduceAt(st, 140);
    expect(stillSticky?.at.win?.fill).toBe('sticky');
    const filledNext = reduceAt(stillSticky!, 160);
    expect(filledNext?.at.win?.fill).toBe('next');
    const free = state({ x: 40, y: 70, anchor: null });
    expect(reduceAt(free, 120)?.at.win?.fill).toBe('sticky');
    const nudge = { ...drag(0, 5), layoutViewport: { x: 0, y: 100, ...container } };
    for (const start of [free, st]) {
      expect(
        floating.reduce?.(start, nudge, { items: stickyItems, container, options: fill })?.at.win
          ?.fill,
      ).toBe('sticky');
    }
  });

  it.each([false, true])('snaps to offscreen sticky corners (pointer %s)', (pointer) => {
    const floating = floatingStrategy({
      ...halves,
      layout: () => ({
        placements: new Map([['left', { x: 100, y: 150, w: 180, h: 100, z: 1 }]]),
        sticky: new Map([['left', { y: 0 }]]),
        overflow: { w: 0, h: 500 },
        affordances: [],
      }),
    });
    const options = { snapToPanes: true, inset: 0, snapThreshold: 8 };
    const input = { items, container, options };
    const layoutViewport = { x: 0, y: 350, ...container };
    const before = state({ x: 90, y: 345, anchor: null });
    const move = (dx: number, dy: number) => ({
      ...drag(dx, dy, pointer ? { x: 100 + dx, y: 350 + dy } : undefined),
      layoutViewport,
    });
    const snapped = floating.reduce!(before, move(10, 5), input);
    expect(snapped.at.win).toMatchObject({ anchorTo: 'left', anchoredAt: { x: 100, y: 350 } });
    const result = floating.layout({ ...input, state: snapped });
    expect(
      stuckRect(result.placements.get('win')!, result.sticky?.get('win'), layoutViewport),
    ).toMatchObject({ x: 100, y: 350 });
    const detached = floating.reduce!(snapped, move(30, 30), input);
    expect(floating.layout({ ...input, state: detached }).placements.get('win')).toMatchObject({
      x: 130,
      y: 380,
    });
  });

  it('keeps a detached float at its grab point below the viewport', () => {
    const floating = floatingStrategy<undefined>({
      name: 'scrolling-rows',
      layout: () => ({
        placements: new Map([
          ['left', { x: 0, y: 300, z: 0, w: 160, h: 40 }],
          ['right', { x: 0, y: 420, z: 0, w: 160, h: 40 }],
        ]),
        overflow: { w: 0, h: 300 },
        affordances: [],
      }),
    });
    const box = { w: 200, h: 200 };
    const event = {
      ...drag(0, 50, { x: 50, y: 350 }),
      layoutViewport: { x: 0, y: 300, ...box },
      payload: { dx: 0, dy: 50, point: { x: 50, y: 350 }, grabRatio: { x: 0, y: 0 } },
    };
    const before = state({ x: 0, y: 300, anchor: null, fill: 'left' });
    const next = floating.reduce!(before, event, { items, container: box, options: fill });
    expect(next?.at.win).toEqual({ x: 50, y: 350, anchor: null });
    expect(
      floating.layout({ items, container: box, options: fill, state: next! }).placements.get('win'),
    ).toMatchObject({ x: 50, y: 350, w: 100, h: 80 });
  });

  it('uses the default corner before a new float fills its first pane', () => {
    const options = { ...fill, defaultAnchor: 'bottom-right' };
    const result = s.layout({ items, container, state: s.initialState(items, options), options });
    expect(result.placements.get('win')).toMatchObject({ x: 288, y: 208 });
  });

  it('detaches when keyboard nudges leave a filled pane', () => {
    let next = state({ x: 200, y: 0, anchor: null, fill: 'right' });
    for (let n = 0; n < 9; n++) {
      next = reduce(next, drag(10, 0));
      expect(next.at.win?.fill).toBe('right');
    }
    next = reduce(next, drag(10, 0));
    expect(next.at.win).toEqual({ x: 300, y: 110, anchor: null });
  });

  it('uses free coordinates after switching from a saved corner', () => {
    const st = state({ x: 23, y: 37, anchor: 'bottom-right' });
    const larger = { w: 600, h: 500 };
    expect(layout(st, { snap: 'corner' }, larger).placements.get('win')).toMatchObject({
      x: 488,
      y: 408,
    });
    expect(layout(st, fill, larger).placements.get('win')).toMatchObject({ x: 23, y: 37 });
  });

  it('picks the topmost inner pane and keeps floats above the inner placements', () => {
    const overlap: LayoutStrategy<void, string> = {
      name: 'overlap',
      layout: () => ({
        placements: new Map([
          ['behind', { x: 0, y: 0, z: 1, w: 200, h: 150 }],
          ['front', { x: 40, y: 10, z: 4, w: 100, h: 100 }],
        ]),
        affordances: [],
      }),
    };
    const floating = floatingStrategy(overlap);
    const items = [{ id: 'behind' }, { id: 'front' }, win];
    const next = floating.reduce?.(
      state({ x: 20, y: 20, anchor: null }),
      drag(25, 0, { x: 65, y: 40 }),
      { items, container, options: fill },
    );
    expect(next?.at.win?.fill).toBe('front');
    expect(
      floating.layout({ items, container, options: fill, state: next! }).placements.get('win'),
    ).toMatchObject({ x: 40, y: 10, w: 100, h: 100, z: 5 });
  });

  it.each([
    [1.4, 'left'],
    [1.1, 'right'],
  ])('picks the painted pane at depth %s', (depth, expected) => {
    const floating = floatingStrategy({
      ...halves,
      layout: () => ({
        placements: new Map([
          ['right', { x: 0, y: 0, z: 1.1, w: 200, h: 150 }],
          ['left', { x: 0, y: 0, z: depth, w: 200, h: 150 }],
        ]),
        affordances: [],
      }),
    });
    const next = floating.reduce?.(
      state({ x: 20, y: 20, anchor: null }),
      drag(25, 0, { x: 65, y: 40 }),
      { items, container, options: fill },
    );
    expect(next?.at.win?.fill).toBe(expected);
  });

  it('moves resize-locked floats at their current size', () => {
    const lockedItems = [...zones, { ...win, lock: { resize: true } }];
    const move = (place: FloatingPlacement) =>
      s.reduce!(state(place), drag(20, 0, { x: 70, y: 50 }), {
        items: lockedItems,
        container,
        options: fill,
      });
    const free = move({ x: 20, y: 20, anchor: null });
    expect(free.at.win).toEqual({ x: 40, y: 20, anchor: null });
    const detached = move({ x: 20, y: 20, anchor: null, fill: 'left' });
    expect(detached.at.win?.fill).toBeUndefined();
    expect(
      s
        .layout({ items: lockedItems, container, options: fill, state: detached })
        .placements.get('win'),
    ).toMatchObject({ x: 20, w: 200, h: 300 });
  });

  it('uses the original grab fraction after several moves within a filled pane', () => {
    const first = state({ x: 20, y: 20, anchor: null, fill: 'left' });
    const move = (dx: number, x: number): LayoutEvent => ({
      ...drag(dx, 0, { x, y: 30 }),
      payload: { dx, dy: 0, point: { x, y: 30 }, grabRatio: { x: 0.1, y: 0.1 } },
    });
    const stillFilled = reduce(first, move(120, 140));
    const other = reduce(stillFilled, move(100, 240));
    expect(other.at.win).toMatchObject({ x: 230, y: 22, fill: 'right' });
  });

  it('starts a keyboard nudge at the displayed center and accumulates progress', () => {
    const point = { x: 201, y: 60 };
    const first = reduce(state({ x: 12, y: 12, anchor: null }), {
      ...drag(40, 0, point),
      payload: { dx: 40, dy: 0, point, grabRatio: { x: 0.9, y: 0.5 } },
    });
    expect(first.at.win).toMatchObject({ x: 111, fill: 'right' });
    const right = reduce(first, drag(8, 0));
    expect(right.at.win?.fill).toBe('right');
    const middle = reduce(right, drag(-70, 0));
    expect(middle.at.win?.fill).toBe('right');
    const left = reduce(middle, drag(-40, 0));
    expect(left.at.win?.fill).toBe('left');
  });

  it('keeps a filled pane and its handle at the same sticky position', () => {
    const floating = floatingStrategy({
      name: 'sticky-pane',
      layout: () => ({
        placements: new Map([['left', { x: 0, y: 10, z: 1, w: 200, h: 80 }]]),
        sticky: new Map([['left', { y: 10 }]]),
        affordances: [],
      }),
    });
    const result = floating.layout({
      items,
      container,
      options: { ...fill, handleSize: 20 },
      state: state({ x: 12, y: 12, anchor: null, fill: 'left' }),
    });
    const panel = result.placements.get('win')!;
    const handle = result.affordances.find((a) => a.childId === 'win')!;
    const visible = { x: 0, y: 75, ...container };
    expect(stuckRect(panel, result.sticky?.get('win'), visible).y).toBe(85);
    expect(stuckRect(handle.rect, handle.sticky, visible).y).toBe(85);
  });

  it('uses the free size when corner snapping retains an earlier fill in state', () => {
    const r = layout(state({ x: 20, y: 20, anchor: null, fill: 'left' }), {
      snap: 'corner',
      snapToPanes: true,
    });
    expect(r.placements.get('win')).toMatchObject({ x: 20, y: 20, w: 100, h: 80 });
  });
  it('binds the item to the zone the pointer is over', () => {
    const next = reduce(state({ x: 20, y: 20, anchor: null }), drag(250, 0, { x: 320, y: 40 }));
    expect(next.at.win?.fill).toBe('right');
  });

  it('lays a bound item out as its zone', () => {
    const r = layout(state({ x: 270, y: 20, anchor: null, fill: 'right' }));
    expect(r.placements.get('win')).toEqual({ x: 200, y: 0, z: 1, w: 200, h: 300 });
  });

  it('follows its zone when the layout changes', () => {
    const r = layout(state({ x: 270, y: 20, anchor: null, fill: 'right' }), fill, {
      w: 800,
      h: 300,
    });
    expect(r.placements.get('win')).toEqual({ x: 400, y: 0, z: 1, w: 400, h: 300 });
  });

  it('keeps its free position and size while bound, to return to', () => {
    const next = reduce(state({ x: 20, y: 20, anchor: null }), drag(250, 0, { x: 320, y: 40 }));
    expect(next.at.win).toMatchObject({ x: 270, y: 20, anchor: null });
  });

  it('frees the item at its own size once dragged off every zone', () => {
    const outside: LayoutStrategy<void, string> = {
      name: 'one',
      layout: () => ({
        placements: new Map([['left', { x: 0, y: 0, z: 0, w: 200, h: 150 }]]),
        affordances: [],
      }),
    };
    const one = floatingStrategy(outside);
    const bound = state({ x: 20, y: 20, anchor: null, fill: 'left' });
    // Grabbed at the zone's title band (10, 5) and dragged down out of it.
    const next = one.reduce?.(bound, drag(0, 200, { x: 10, y: 205 }), {
      container,
      options: fill,
      items,
    }) as FloatingState<undefined>;
    expect(next.at.win?.fill).toBeUndefined();
    const r = one.layout({ items, container, state: next, options: fill });
    expect(r.placements.get('win')).toMatchObject({ w: 100, h: 80 });
  });

  it('keeps the grab point under the pointer, in proportion, as a bound item shrinks back', () => {
    // Bound to 'left' (200×300); grabbed at its middle, (100, 150).
    const bound = state({ x: 20, y: 20, anchor: null, fill: 'left' });
    const next = reduce(bound, drag(4, 0, { x: 104, y: 150 }));
    // Half of 100×80 is (50, 40), so the free rect sits at (54, 110).
    expect(next.at.win).toMatchObject({ x: 54, y: 110, fill: 'left' });
  });

  it('moves a free item by the drag delta, as corner mode does', () => {
    const next = reduce(state({ x: 150, y: 100, anchor: null }), drag(10, 5, { x: 170, y: 110 }));
    expect(next.at.win).toMatchObject({ x: 160, y: 105 });
  });

  it("hit-tests the item's center when the event carries no pointer", () => {
    // Center moves from (200, 140) to (230, 140): into 'right'.
    const next = reduce(state({ x: 150, y: 100, anchor: null }), drag(30, 0));
    expect(next.at.win).toMatchObject({ x: 180, fill: 'right' });
  });

  it('never snaps to a corner', () => {
    const next = reduce(state({ x: 30, y: 30, anchor: null }), drag(-18, -18));
    expect(next.at.win?.anchor).toBeNull();
  });

  it('falls back to the free position when its zone goes away', () => {
    const st = state({ x: 40, y: 60, anchor: null, fill: 'gone' });
    expect(layout(st).placements.get('win')).toEqual({ x: 40, y: 60, z: 1, w: 100, h: 80 });
  });

  it("ignores the binding under snap: 'corner'", () => {
    const st = state({ x: 40, y: 60, anchor: null, fill: 'right' });
    expect(layout(st, { snap: 'corner' }).placements.get('win')).toMatchObject({ w: 100 });
  });

  it('survives a snapshot round trip', () => {
    const next = reduce(state({ x: 20, y: 20, anchor: null }), drag(250, 0, { x: 320, y: 40 }));
    expect(JSON.parse(JSON.stringify(next))).toEqual(next);
  });

  it('drops the binding when the item is floated afresh', () => {
    const placed = s.float?.place({
      id: 'win',
      at: { x: 5, y: 5 },
      state: state({ x: 0, y: 0, anchor: null, fill: 'left' }),
      options: fill,
    });
    expect(placed?.state?.at.win).toEqual({ x: 5, y: 5, anchor: null });
  });

  it('declares snap in its configSpec', () => {
    expect(checkStrategyConfig('floating', { snap: 'fill' }, s.configSpec!)).toEqual([]);
    expect(checkStrategyConfig('floating', { snap: 'zone' }, s.configSpec!)).toHaveLength(1);
  });
});

it('keeps floating handles above tiled paint depth', () => {
  const floating = floatingStrategy({
    ...halves,
    layout: (input) => ({
      ...halves.layout(input),
      affordances: [
        {
          id: 'tiler',
          kind: 'drag-x',
          rect: { x: 0, y: 0, z: 0, w: 200, h: 300 },
          paintDepth: 9.5,
        },
      ],
    }),
  });
  const result = floating.layout({
    items,
    container,
    options: fill,
    state: floating.initialState(items),
  });
  expect(result.placements.get('win')?.z).toBe(11);
  expect(result.affordances.find(({ childId }) => childId === 'win')?.rect.z).toBe(11);
});

it('only lets the tiler veto navigation from its own panes', () => {
  const floating = floatingStrategy({ ...halves, navigate: () => null });
  const input = { items, options: fill, direction: 'right' as const };
  expect(floating.navigate?.({ ...input, from: 'left' })).toBeNull();
  expect(floating.navigate?.({ ...input, from: 'win' })).toBeUndefined();
});

it.each(['constructor', '__proto__'])('seeds a renamed float with ID %s', (to) => {
  const renamed = s.renameChild?.({
    from: win.id,
    to,
    items,
    state: { at: {}, inner: undefined },
    options: { defaultAnchor: 'bottom-right' },
  });
  expect(Object.hasOwn(renamed!.state!.at, to)).toBe(true);
  expect(renamed!.state!.at[to]?.anchor).toBe('bottom-right');
});

it('holds a corner drag at the edge until the original grab returns', () => {
  const options = { snap: 'corner' };
  const move = (x: number, dx: number): LayoutEvent => ({
    ...drag(dx, 0, { x, y: 140 }),
    payload: { dx, point: { x, y: 140 }, grabRatio: { x: 0.5, y: 0.5 } },
  });
  const first = reduce(state({ x: 130, y: 100, anchor: null }), move(330, 150), options);
  const reverse = reduce(first, move(329, -1), options);
  expect(first.at.win?.x).toBe(280);
  expect(reverse.at.win?.x).toBe(279);
  const held = reduce(reverse, move(360, 31), options);
  expect(reduce(held, move(359, -1), options).at.win?.x).toBe(300);
});

it('detaches a corner float from the displayed sticky origin', () => {
  const floating = floatingStrategy<undefined>({
    name: 'sticky-column',
    layout: () => ({
      placements: new Map([['left', { x: 0, y: 60, w: 100, h: 100, z: 0 }]]),
      sticky: new Map([['left', { x: 0 }]]),
      affordances: [],
      overflow: { w: 40, h: 0 },
    }),
  });
  const items = [zones[0]!, { ...win, natural: { w: 330, h: 80 } }];
  const container = { w: 320, h: 300 };
  const options = { snapToPanes: true, inset: 0, snapThreshold: 8 };
  const next = floating.reduce!(
    state({ x: 0, y: 60, anchor: 'top-left', anchorTo: 'left', anchoredAt: { x: 0, y: 60 } }),
    { ...drag(-16, 0), layoutViewport: { x: 40, y: 0, ...container } },
    { items, container, options },
  );
  expect(next.at.win).toMatchObject({ x: 24, y: 60, anchor: null });
});

it('keeps a locked fill size after changing to corner snapping', () => {
  const lockedItems = [...zones, { ...win, lock: { resize: true } }];
  const before = state({ x: 0, y: 0, anchor: null, fill: 'left' });
  const detached = s.reduce!(before, drag(20, 0), { items: lockedItems, container, options: fill });
  const options = { snap: 'corner' };
  const moved = s.reduce!(detached, drag(20, 0), { items: lockedItems, container, options });
  expect(
    s.layout({ items: lockedItems, container, options, state: moved }).placements.get(win.id),
  ).toMatchObject({ x: 40, w: 200, h: 300 });
});

it.each([false, true])('releases a filled float when resize lock is %s', (locked) => {
  const row = [...zones, { ...win, lock: { resize: locked } }];
  const before = state({ x: 40, y: 50, anchor: null, fill: 'right' });
  const context = { items: row, container, options: fill };
  const after = s.depart!('right', before, context);
  expect(after.at.win).toEqual(
    locked
      ? { x: 200, y: 0, anchor: null, detachedSize: { w: 200, h: 300 } }
      : { x: 40, y: 50, anchor: null },
  );
});

it.each([undefined, 'left'])(
  'keeps a locked drag at the edge while the pointer remains outside (%s)',
  (target) => {
    const row = [...zones, { ...win, lock: { resize: true } }];
    const start = state({ x: 0, y: 0, anchor: null, ...(target ? { fill: target } : {}) });
    const move = (st: FloatingState<void | undefined>, dx: number, x: number) =>
      s.reduce!(
        st,
        {
          ...drag(dx, 0),
          payload: { dx, dy: 0, point: { x, y: 30 }, grabRatio: { x: 0.1, y: 0.1 } },
        },
        { items: row, container, options: fill },
      );
    const outside = move(start, 480, 500);
    expect(move(outside, -50, 450).at.win?.x).toBe(target ? 200 : 300);
    expect(move(outside, -250, 250).at.win?.x).toBe(target ? 200 : 240);
  },
);

it('uses free geometry while a filled pane is collapsed', () => {
  const floating = floatingStrategy<undefined>({
    name: 'collapsible',
    layout: ({ container }) => ({
      placements: new Map([
        ['left', { x: 0, y: 0, w: container.w === 400 ? 0 : 200, h: 100, z: 0 }],
      ]),
      sticky: new Map([['left', { y: 0 }]]),
      affordances: [
        { id: 'seam', kind: 'drag-x', rect: { x: 0, y: 0, w: 8, h: 100, z: 0 }, affects: ['left'] },
      ],
    }),
  });
  const row = [zones[0]!, { ...win, lock: { resize: true } }];
  const start = state({ x: 40, y: 50, anchor: null, fill: 'left' });
  const context = { items: row, container, options: fill };
  const result = floating.layout({ ...context, state: start });
  expect(result.placements.get('win')).toMatchObject({ x: 40, y: 50, w: 100, h: 80 });
  expect(result.affordances.find(({ childId }) => childId === 'win')?.rect.w).toBe(100);
  expect(result.sticky?.has('win')).toBe(false);
  expect(result.affordances[0]?.affects).toEqual(['left', 'win']);
  expect(floating.reduce!(start, drag(20, 0), context).at.win).toEqual({
    x: 60,
    y: 50,
    anchor: null,
  });
  expect(floating.depart!('left', start, context).at.win).toEqual({ x: 40, y: 50, anchor: null });
  expect(
    floating
      .layout({ ...context, container: { w: 500, h: 300 }, state: start })
      .placements.get('win')?.w,
  ).toBe(200);
});

it.each([
  [
    { snapToPanes: false },
    { anchor: 'bottom-right', anchorTo: 'right', anchoredAt: { x: 40, y: 50 } },
  ],
  [{ snap: 'corner' }, { anchor: null, fill: 'right' }],
  [{ snap: 'fill' }, { anchor: 'bottom-right', anchorTo: 'right', anchoredAt: { x: 40, y: 50 } }],
] as const)(
  'releases a disabled pane attachment at its drawn position (%j)',
  (options, placement) => {
    const row = [...zones, { ...win, lock: { resize: true } }];
    const before = state({ x: 40, y: 50, ...placement });
    const context = { items: row, container, options };
    const after = s.depart!('right', before, context);
    expect(after.at.win?.detachedSize).toBeUndefined();
    expect(s.layout({ ...context, state: after }).placements.get('win')).toEqual(
      s.layout({ ...context, state: before }).placements.get('win'),
    );
  },
);

it('defers seam bounds through scoping and fill dependency updates', () => {
  let reads = 0;
  const bounds = {
    orientation: 'horizontal' as const,
    valueNow: 200,
    valueMin: 0,
    valueMax: 400,
    atMin: false,
    atMax: false,
  };
  const floating = floatingStrategy<undefined>({
    name: 'lazy-seam',
    layout: (input) => ({
      ...halves.layout(input),
      affordances: [
        {
          id: 'floating:drag:inner',
          kind: 'drag-x',
          rect: { x: 200, y: 0, w: 8, h: 300, z: 0 },
          affects: ['left'],
          get bounds() {
            reads++;
            return bounds;
          },
        },
      ],
    }),
  });
  const result = floating.layout({
    items,
    container,
    state: state({ x: 0, y: 0, anchor: null, fill: 'left' }),
    options: fill,
  });
  expect(reads).toBe(0);
  expect(result.affordances[0]?.affects).toEqual(['left', 'win']);
  expect(result.affordances[0]?.bounds).toEqual(bounds);
  expect(reads).toBe(1);
});
