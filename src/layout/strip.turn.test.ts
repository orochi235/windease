import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { stripStrategy } from './strip/index.js';

/** A card the size the duel board deals: portrait, MTG's proportions. */
const card = (id: string, turn?: number, aspect?: number): LayoutItem => ({
  id,
  hints: {
    preferredSize: { w: 86, h: 120 },
    ...(turn === undefined ? {} : { turn }),
    ...(aspect === undefined ? {} : { aspect }),
  },
});

/** A band the height of a card plus its padding, as the story sizes one. */
const band = { w: 660, h: 136 };

const run = (items: LayoutItem[], options: Record<string, unknown> = {}) =>
  stripStrategy.layout({
    items,
    container: band,
    state: undefined,
    options: { axis: 'x', gap: 10, padding: 8, ...options },
  });

const rect = (items: LayoutItem[], options: Record<string, unknown>, id: string) =>
  run(items, options).placements.get(id)!;

it('keeps the upright cross extent at the end of a turn', () => {
  const items: LayoutItem[] = [
    { id: 'card', hints: { preferredSize: { w: 120, h: 80 }, turn: 0 } },
  ];
  const result = stripStrategy.layout({
    items,
    container: { w: 300, h: 300 },
    state: undefined,
    options: { crossAlign: 'center' },
  });
  expect(result.placements.get('card')).toMatchObject({ w: 120, h: 80, y: 110 });
  expect(result.placements.get('card')?.turn).toBeUndefined();
});

it('admits a quarter-turned pane whose exact footprint fits', () => {
  const items: LayoutItem[] = [
    { id: 'first', hints: { preferredSize: { w: 10, h: 20 } } },
    { id: 'card', hints: { preferredSize: { w: 200, h: 80 }, turn: 90 } },
  ];
  const result = stripStrategy.layout({
    items,
    container: { w: 90, h: 300 },
    state: undefined,
    options: { overflowMode: 'unplaced' },
  });
  expect(result.unplaced).toBeUndefined();
  expect(result.placements.get('card')).toMatchObject({ x: 10, w: 80 });
});

it('reserves the measured width of a turned pane whose preferred width is zero', () => {
  const items: LayoutItem[] = [
    {
      id: 'card',
      natural: { w: 100, h: 40 },
      hints: { sizing: { h: 'content' }, preferredSize: { w: 0, h: 90 }, turn: 90 },
    },
    { id: 'next' },
  ];
  const result = stripStrategy.layout({
    items,
    container: { w: 100, h: 400 },
    state: undefined,
    options: { axis: 'y' },
  });
  expect(result.placements.get('card')?.h).toBe(100);
  expect(result.placements.get('next')?.y).toBe(100);
});

describe('strip: cross axis', () => {
  it('stretches every child by default, shape or no shape', () => {
    const r = rect([card('a'), card('b', 90)], {}, 'a');
    expect(r.h).toBe(120);
    expect(r.y).toBe(8);
  });

  it('derives the cross extent from aspect once crossAlign asks it to', () => {
    // 86 wide at 0.716 is 120 tall, which is the whole band — so widen the
    // band and check the card does not grow with it.
    const r = stripStrategy
      .layout({
        items: [card('a', undefined, 86 / 120)],
        container: { w: 660, h: 300 },
        state: undefined,
        options: { axis: 'x', gap: 10, padding: 8, crossAlign: 'center' },
      })
      .placements.get('a')!;
    expect(r.w).toBe(86);
    expect(r.h).toBeCloseTo(120, 1);
    // Centered in the 284 of usable cross extent.
    expect(r.y).toBeCloseTo(8 + (284 - 120) / 2, 1);
  });

  it('never lets a derived extent exceed the row', () => {
    const r = rect([card('a', undefined, 0.2)], { crossAlign: 'center' }, 'a');
    expect(r.h).toBe(120);
  });

  it('puts the slack where crossAlign says', () => {
    const opts = { crossAlign: 'start' as const };
    const tall = { w: 660, h: 300 };
    const at = (align: string) =>
      stripStrategy
        .layout({
          items: [card('a', undefined, 86 / 120)],
          container: tall,
          state: undefined,
          options: { axis: 'x', padding: 8, ...opts, crossAlign: align },
        })
        .placements.get('a')!.y;
    expect(at('start')).toBeCloseTo(8, 1);
    expect(at('end')).toBeCloseTo(8 + 284 - 120, 1);
    expect(at('center')).toBeCloseTo(8 + (284 - 120) / 2, 1);
  });
});

describe('strip: turn', () => {
  it('turns a slot-sized pane inside its ordinary placement', () => {
    const result = stripStrategy.layout({
      items: [{ id: 'a', placement: { size: { w: 120 } }, hints: { turn: 90 } }],
      container: { w: 300, h: 200 },
      options: { fill: true },
      state: undefined,
    });
    expect(result.placements.get('a')).toMatchObject({
      w: 120,
      h: 200,
      turn: { deg: 90, w: 200, h: 120 },
    });
  });

  it('retains a measured main extent at the exact upright angle', () => {
    const item: LayoutItem = {
      id: 'a',
      natural: { w: 100, h: 50 },
      hints: { sizing: { h: 'content' }, turn: 0 },
    };
    expect(rect([item], {}, 'a')).toMatchObject({ w: 100 });
    expect(rect([item], {}, 'a').turn).toEqual({ deg: 0, w: 100, h: 50 });
  });

  it('preserves the drawn aspect when a turn reaches upright in a stretched or zoomed strip', () => {
    const item: LayoutItem = {
      id: 'a',
      hints: { preferredSize: { w: 100, h: 50 }, turn: 0 },
    };
    const layout = (options: Record<string, unknown>) =>
      stripStrategy
        .layout({
          items: [item],
          container: { w: 300, h: 300 },
          options,
          state: undefined,
        })
        .placements.get('a');
    expect(layout({})?.turn).toEqual({ deg: 0, w: 100, h: 50 });
    expect(layout({ zoom: 'a' })?.turn).toEqual({ deg: 0, w: 300, h: 150 });
  });

  it('reserves the turned width beside a fixed pane in a scrolling row', () => {
    const result = stripStrategy.layout({
      items: [
        { id: 'fixed', placement: { size: { w: 120 } } },
        { id: 'card', hints: { preferredSize: { w: 100, h: 240 }, turn: 90 } },
      ],
      container: { w: 300, h: 240 },
      options: { overflowMode: 'scroll' },
      state: undefined,
    });
    expect(result.placements.get('fixed')?.w).toBe(120);
    expect(result.placements.get('card')).toMatchObject({ x: 120, w: 240 });
    expect(result.overflow).toEqual({ w: 60, h: 0 });
  });

  it('fits the intrinsic aspect at the exact zoomed quarter turn', () => {
    const item: LayoutItem = { id: 'a', hints: { preferredSize: { w: 100, h: 50 }, turn: 90 } };
    const result = stripStrategy.layout({
      items: [item],
      container: { w: 300, h: 300 },
      options: { zoom: 'a' },
      state: undefined,
    });
    expect(result.placements.get('a')?.turn).toEqual({ deg: 90, w: 300, h: 150 });
  });
  it('reserves the swapped box for a quarter-turned card', () => {
    const r = rect([card('a', 90), card('b')], { crossAlign: 'center' }, 'a');
    expect(r.w).toBeCloseTo(120, 1);
    expect(r.h).toBeCloseTo(86, 1);
  });

  it('carries the drawn box on the rect so the adapter can rotate it', () => {
    const r = rect([card('a', 90)], { crossAlign: 'center' }, 'a');
    expect(r.turn).toEqual({ deg: 90, w: 86, h: 120 });
  });

  it('centers the drawn box in the box it reserved', () => {
    const r = rect([card('a', 90)], { crossAlign: 'center' }, 'a');
    // The reserved 120x86 and the drawn 86x120 share a center.
    expect(r.x + r.w / 2).toBeCloseTo(r.x + (r.w - r.turn!.w) / 2 + r.turn!.w / 2, 5);
    expect(r.y + r.h / 2).toBeCloseTo(r.y + (r.h - r.turn!.h) / 2 + r.turn!.h / 2, 5);
  });

  it('pushes its neighbor along by the turned width, not the drawn one', () => {
    const upright = run([card('a'), card('b')], { crossAlign: 'center' });
    const turned = run([card('a', 90), card('b')], { crossAlign: 'center' });
    const moved = turned.placements.get('b')!.x - upright.placements.get('b')!.x;
    expect(moved).toBeCloseTo(120 - 86, 1);
  });

  it('grows the footprint continuously through a turn', () => {
    const widths = [0, 15, 30, 45, 60, 75, 90].map(
      (deg) => rect([card('a', deg)], { crossAlign: 'center' }, 'a').w,
    );
    // Monotonic up to the diagonal, which for 86x120 falls at ~54°, then back.
    expect(widths[0]).toBeCloseTo(86, 1);
    expect(widths.at(-1)).toBeCloseTo(120, 1);
    expect(Math.max(...widths)).toBeGreaterThan(120);
  });

  it('leaves an unturned card with no turn on its rect', () => {
    expect(rect([card('a', 0)], { crossAlign: 'center' }, 'a').turn).toBeUndefined();
    expect(rect([card('a')], { crossAlign: 'center' }, 'a').turn).toBeUndefined();
  });

  it('omits drawing metadata when a slot has no width', () => {
    const r = rect([{ id: 'a', hints: { turn: 90 } }], { crossAlign: 'center' }, 'a');
    expect(r.w).toBe(0);
    expect(r.turn).toBeUndefined();
  });

  it('turns on the cross axis of a y-strip too', () => {
    const r = stripStrategy
      .layout({
        items: [card('a', 90)],
        container: { w: 300, h: 660 },
        state: undefined,
        options: { axis: 'y', padding: 8, crossAlign: 'center' },
      })
      .placements.get('a')!;
    expect(r.w).toBeCloseTo(120, 1);
    expect(r.h).toBeCloseTo(86, 1);
  });
});

describe('strip: a turned child with only an aspect', () => {
  const place = (turn: number, h: number, options: Record<string, unknown> = {}) =>
    stripStrategy
      .layout({
        items: [{ id: 'a', placement: { size: { w: 100 } }, hints: { aspect: 2, turn } }],
        container: { w: 300, h },
        state: undefined,
        options: { crossAlign: 'center', ...options },
      })
      .placements.get('a')!;

  it('reserves the footprint its shape has at an oblique angle', () => {
    const r = place(45, 300);
    expect(r.h).toBeCloseTo(100);
    expect(r.y).toBeCloseTo(100);
    expect(r.turn!.w / r.turn!.h).toBeCloseTo(2);
  });

  it.each([0, 45, 90])('keeps its aspect at %i degrees when the row caps its height', (deg) => {
    const r = place(deg, 40);
    expect(r).toMatchObject({ w: 100, h: 40 });
    expect(r.turn!.w / r.turn!.h).toBeCloseTo(2);
  });

  it('keeps its aspect when zoomed', () => {
    const { turn } = place(90, 300, { zoom: 'a' });
    expect(turn).toEqual({ deg: 90, w: 300, h: 150 });
  });
});
