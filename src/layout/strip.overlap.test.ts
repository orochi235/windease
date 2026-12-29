import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { stripStrategy } from './strip/index.js';

/** A hand's worth of room: wide enough for four cards, never for seven. */
const CONTAINER = { w: 500, h: 200 };

const run = (items: LayoutItem[], options: Record<string, unknown> = {}) =>
  stripStrategy.layout({
    items,
    container: CONTAINER,
    state: undefined as void,
    options: { axis: 'x', overflowMode: 'overlap', ...options },
  });

/** `n` cards each asking for 120 wide. */
const hand = (n: number, w = 120): LayoutItem[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `c${i + 1}`,
    placement: { size: { w } },
  })) as unknown as LayoutItem[];

const xs = (r: ReturnType<typeof run>) => [...r.placements.values()].map((p) => p.x);
const ws = (r: ReturnType<typeof run>) => [...r.placements.values()].map((p) => p.w);
/** The distance between each card's leading edge and the next one's. */
const steps = (r: ReturnType<typeof run>) => {
  const x = xs(r);
  return x.slice(1).map((v, i) => v - x[i]!);
};

describe('strip overflowMode: overlap', () => {
  it('redistributes the full end-aligned row when its seam is dragged left', () => {
    const items = hand(2, 250);
    const options = { overflowMode: 'overlap', justify: 'end' };
    const affordance = run(items, options).affordances[0]!;
    expect(affordance.bounds?.valueMin).toBe(0);
    const writes = stripStrategy.dispatchAffordance!({
      event: { affordanceId: affordance.id, kind: 'drag', payload: { dx: -50 } },
      affordance,
      store: new Store(),
      parentId: asNodeId('root'),
      items,
      options,
      container: CONTAINER,
      state: undefined,
    });
    expect(writes).toEqual([
      { id: 'c1', patch: { size: { w: 200 } } },
      { id: 'c2', patch: { size: { w: 300 } } },
    ]);
  });

  it('spends the gap before letting panes overlap', () => {
    const result = run(hand(2, 245), { gap: 20 });
    expect(xs(result)).toEqual([0, 255]);
    expect(result.overflow).toBeUndefined();
  });

  it('leaves a row that fits exactly as it was', () => {
    const fits = run(hand(4), { gap: 0 });
    const plain = run(hand(4), { gap: 0, overflowMode: undefined });
    expect(xs(fits)).toEqual(xs(plain));
    expect(fits.overflow).toBeUndefined();
  });

  it('keeps every card at full size and shortens the step instead', () => {
    const r = run(hand(6));
    for (const w of ws(r)) expect(w).toBe(120);
    for (const step of steps(r)) expect(step).toBeLessThan(120);
  });

  it('fills the container exactly once it overlaps', () => {
    const r = run(hand(6));
    const last = [...r.placements.values()].at(-1)!;
    expect(last.x + last.w).toBeCloseTo(CONTAINER.w, 6);
    expect(r.overflow).toBeUndefined();
  });

  it('tightens as the hand grows', () => {
    const five = steps(run(hand(5)))[0]!;
    const nine = steps(run(hand(9)))[0]!;
    expect(nine).toBeLessThan(five);
  });

  it('steps uniformly, so no card is more covered than another', () => {
    const s = steps(run(hand(7)));
    for (const step of s) expect(step).toBeCloseTo(s[0]!, 6);
  });

  it('leaves the last card wholly visible', () => {
    const r = run(hand(8));
    const places = [...r.placements.values()];
    const last = places.at(-1)!;
    const covered = places.slice(0, -1).some((p) => p.x + p.w > last.x + last.w);
    expect(covered).toBe(false);
  });

  it('floors the step at peek and reports what the floor will not absorb', () => {
    const r = run(hand(12), { peek: 40 });
    for (const step of steps(r)) expect(step).toBeCloseTo(40, 6);
    expect(r.overflow?.w).toBeGreaterThan(0);
  });

  it('defaults peek to 24', () => {
    const r = run(hand(40));
    for (const step of steps(r)) expect(step).toBeCloseTo(24, 6);
  });

  it.each([
    ['zero', 0],
    ['negative', -10],
    ['not finite', Number.NaN],
  ])('reads a peek that is %s as absent', (_name, peek) => {
    const r = run(hand(40), { peek });
    for (const step of steps(r)) expect(step).toBeCloseTo(24, 6);
  });

  it('cannot overlap a lone card', () => {
    const r = run(hand(1, 900));
    expect(ws(r)).toEqual([900]);
    expect(r.overflow?.w).toBeCloseTo(400, 6);
  });

  it('caps by count first, then overlaps what is left', () => {
    const r = run(hand(12), { maxItems: 6 });
    expect(r.placements.size).toBe(6);
    expect(r.unplaced).toHaveLength(6);
    for (const w of ws(r)) expect(w).toBe(120);
  });

  it('overlaps on the y axis too', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      id: `c${i + 1}`,
      placement: { size: { h: 80 } },
    })) as unknown as LayoutItem[];
    const r = stripStrategy.layout({
      items,
      container: { w: 200, h: 200 },
      state: undefined as void,
      options: { axis: 'y', overflowMode: 'overlap' },
    });
    const ys = [...r.placements.values()].map((p) => p.y);
    for (const p of r.placements.values()) expect(p.h).toBe(80);
    expect(ys[1]! - ys[0]!).toBeLessThan(80);
  });

  it('honors padding, overlapping into the padded extent only', () => {
    const r = run(hand(6), { padding: 20 });
    const places = [...r.placements.values()];
    expect(places[0]!.x).toBeCloseTo(20, 6);
    const last = places.at(-1)!;
    expect(last.x + last.w).toBeCloseTo(CONTAINER.w - 20, 6);
  });

  it('does not squeeze, unlike the mode it replaces', () => {
    const squeezed = run(hand(6), { overflowMode: 'squeeze' });
    const overlapped = run(hand(6));
    expect(Math.max(...ws(squeezed))).toBeLessThan(120);
    expect(Math.min(...ws(overlapped))).toBe(120);
  });

  it('leaves both panes alone when a stepped seam has nowhere to go', () => {
    const pane = (id: string, w: number, min = 0): LayoutItem => ({
      id,
      placement: { size: { w } },
      hints: { minSize: { w: min, h: 0 } },
    });
    const items = [pane('a', 100), pane('b', 185, 185), pane('c', 40, 25)];
    const options = { axis: 'x', overflowMode: 'overlap', resizeMode: 'neighbor', step: 10 };
    const context = { items, options, container: { w: 230, h: 200 }, state: undefined };
    const affordance = stripStrategy
      .layout(context)
      .affordances.find(({ childId }) => childId === 'b')!;
    expect(affordance.bounds).toMatchObject({ valueMin: 230, valueMax: 230 });
    const writes = stripStrategy.dispatchAffordance!({
      ...context,
      event: { affordanceId: affordance.id, kind: 'drag', payload: { dx: 10 } },
      affordance,
      store: new Store(),
      parentId: asNodeId('root'),
    });
    expect(writes).toBeUndefined();
  });
});

describe('strip overlap: a negative gap', () => {
  const place = (w: number, widths: number[], options: Record<string, unknown> = {}) =>
    stripStrategy.layout({
      items: widths.map((size, i) => ({ id: `p${i}`, placement: { size: { w: size } } })),
      container: { w, h: 100 },
      state: undefined,
      options: { overflowMode: 'overlap', gap: -25, peek: 24, ...options },
    });

  it('leaves the peek showing and reports what that overflows', () => {
    const result = place(120, [30, 100]);
    expect(xs(result)).toEqual([0, 24]);
    expect(result.overflow).toEqual({ w: 4, h: 0 });
  });

  it.each([
    ['start', [0, 24, 48]],
    ['center', [56, 80, 104]],
    ['end', [112, 136, 160]],
    ['between', [0, 80, 160]],
  ])('still places spare room by justify: %s', (justify, expected) => {
    expect(xs(place(200, [30, 30, 40], { justify }))).toEqual(expected);
  });

  it('still resizes the following pane from an end-aligned seam with room to spare', () => {
    expect(place(200, [30, 30, 40], { justify: 'end' }).affordances[0]?.affects).toEqual(['p1']);
  });
});

it('uses the furthest edge to derive the limits of a row with negative gaps', () => {
  const items = [100, 30].map((w, i) => ({
    id: String(i),
    hints: { minSize: { w, h: 0 }, maxSize: { w, h: 0 } },
  }));
  const options = { gap: -60 };
  const limits = stripStrategy.limits?.({ items, options });
  expect(limits).toEqual({ min: { w: 100 }, max: { w: 100 } });
  const row = stripStrategy.layout({
    items,
    options,
    container: { w: 100, h: 100 },
    state: undefined,
  });
  expect(row.overflow).toBeUndefined();
});

it.each(['overlap', 'scroll', 'squeeze', 'unplaced'])(
  'aligns an overlapping %s row without overshooting the viewport',
  (overflowMode) => {
    const items = [100, 30].map((w, i) => ({ id: String(i), placement: { size: { w } } }));
    for (const [justify, x] of [
      ['start', 0],
      ['center', 10],
      ['end', 20],
      ['between', 0],
    ] as const) {
      const row = stripStrategy.layout({
        items,
        options: { justify, overflowMode, gap: -60 },
        container: { w: 120, h: 100 },
        state: undefined,
      });
      expect(row.placements.get('0')).toMatchObject({ x, w: 100 });
      expect(row.unplaced ?? []).toEqual([]);
      expect(row.overflow).toBeUndefined();
    }
  },
);

it('centers negative-gap panes whose leading edge precedes the first pane', () => {
  const items = [30, 100].map((w, i) => ({ id: String(i), placement: { size: { w } } }));
  const row = stripStrategy.layout({
    items,
    options: { justify: 'center', overflowMode: 'unplaced', gap: -60 },
    container: { w: 120, h: 100 },
    state: undefined,
  });
  expect(row.placements.get('0')).toMatchObject({ x: 40, w: 30 });
  expect(row.placements.get('1')).toMatchObject({ x: 10, w: 100 });
  expect(row.unplaced ?? []).toEqual([]);
  expect(row.overflow).toBeUndefined();
});
