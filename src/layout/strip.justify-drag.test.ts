import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import { stripStrategy } from './strip/index.js';

const W = 600;

function run(items: LayoutItem[], options: Record<string, unknown>) {
  return stripStrategy.layout({
    items,
    container: { w: W, h: 50 },
    state: undefined as void,
    options,
  });
}

/** Drags the seam after `childId` by `dx`, stores what the strategy writes, and
 *  lays the row out again. */
function dragSeam(
  items: LayoutItem[],
  childId: string,
  dx: number,
  options: Record<string, unknown>,
) {
  const before = run(items, options);
  const seam = before.affordances.find((a) => a.id === `resize-x-${childId}`)!;
  const next = items.map((it) => ({ ...it, placement: { ...it.placement } }));
  const placementOf = (id: string) => next.find((it) => it.id === id)!.placement;
  const store = {
    getNode: (id: string) => ({ membership: { placement: placementOf(id) } }),
    patchPlacement: (id: string, patch: Record<string, unknown>) => {
      Object.assign(placementOf(id), patch);
    },
  };
  dispatchStrategyAffordance(stripStrategy, {
    event: { affordanceId: seam.id, kind: 'drag', payload: { dx, dy: 0 } },
    affordance: seam,
    store: store as never,
    parentId: 'root' as never,
    container: { w: W, h: 50 },
    options,
    items,
  });
  const after = run(next, options);
  const moved = after.affordances.find((a) => a.id === seam.id)!;
  return {
    travel: moved.rect.x - seam.rect.x,
    widths: Object.fromEntries([...after.placements].map(([id, r]) => [id, r.w])),
    starts: Object.fromEntries([...after.placements].map(([id, r]) => [id, r.x])),
    seam,
    moved,
    items: next,
  };
}

const sized = (id: string, w: number, hints?: LayoutItem['hints']): LayoutItem => ({
  id,
  placement: { size: { w } },
  ...(hints ? { hints } : {}),
});
const pref = (id: string, w: number): LayoutItem => ({ id, hints: { preferredSize: { w, h: 0 } } });

const two = () => [sized('a', 100), sized('b', 100)];

describe('stripStrategy seam drag in a row with room to spare', () => {
  it.each(['start', 'center', 'end'] as const)('%s: the seam travels the drag', (justify) => {
    for (const make of [two, () => [pref('a', 100), pref('b', 100)]]) {
      expect(dragSeam(make(), 'a', 40, { justify }).travel).toBeCloseTo(40, 9);
      expect(dragSeam(make(), 'a', -40, { justify }).travel).toBeCloseTo(-40, 9);
    }
  });

  it.each([
    ['stored', (n: number) => ['a', 'b', 'c', 'd'].slice(0, n).map((id) => sized(id, 100))],
    ['preferred', (n: number) => ['a', 'b', 'c', 'd'].slice(0, n).map((id) => pref(id, 100))],
  ] as const)('between: every seam travels the drag (%s sizes)', (_, make) => {
    for (const n of [3, 4]) {
      for (const id of ['a', 'b', 'c'].slice(0, n - 1)) {
        for (const dx of [30, -30]) {
          expect(dragSeam(make(n), id, dx, { justify: 'between' }).travel).toBeCloseTo(dx, 9);
        }
      }
    }
  });

  it('between: the pane grows by the drag over its share of the gaps after it', () => {
    // b's seam sits after one of two gaps, so half of b's growth comes back as
    // narrower gaps before it.
    const r = dragSeam([sized('a', 100), sized('b', 100), sized('c', 100)], 'b', 40, {
      justify: 'between',
    });
    expect(r.widths).toEqual({ a: 100, b: 180, c: 100 });
    expect(r.starts).toEqual({ a: 0, b: 210, c: 500 });
  });

  it('between: growth past the free space goes one for one', () => {
    // 150 free and b's seam keeps half of it: the first 75 of travel takes it
    // all, and the last 25 comes out of c.
    const r = dragSeam([sized('a', 150), sized('b', 150), sized('c', 150)], 'b', 100, {
      justify: 'between',
    });
    expect(r.travel).toBeCloseTo(100, 9);
    expect(r.widths).toEqual({ a: 150, b: 325, c: 125 });
  });

  it("between: stops at the pane's floor", () => {
    const floored = [
      sized('a', 100),
      sized('b', 100, { minSize: { w: 80, h: 0 } }),
      sized('c', 100),
    ];
    const r = dragSeam(floored, 'b', -30, { justify: 'between' });
    expect(r.widths.b).toBe(80);
    expect(r.travel).toBeCloseTo(-10, 9);
  });

  it.each(['center', 'between'] as const)(
    '%s: shrinking a pane in a full row still travels the drag',
    (justify) => {
      const full = () => [sized('a', 200), sized('b', 200), sized('c', 200)];
      for (const id of ['a', 'b']) {
        expect(dragSeam(full(), id, -30, { justify }).travel).toBeCloseTo(-30, 9);
      }
    },
  );

  it('between: a full row whose other panes fill what is given up resizes one for one', () => {
    const shared = (id: string): LayoutItem => ({ id, placement: { share: 1 } });
    const r = dragSeam([sized('a', 200), sized('b', 200), shared('c')], 'b', -30, {
      justify: 'between',
    });
    expect(r.travel).toBeCloseTo(-30, 9);
    expect(r.widths.b).toBe(170);
  });

  it('start: a pane sized by preferredSize holds when its neighbor is dragged', () => {
    const r = dragSeam([pref('a', 100), pref('b', 100)], 'a', 40, {});
    expect(r.widths).toEqual({ a: 140, b: 100 });
  });

  it('center: the pane grows on both sides while the row has room', () => {
    const r = dragSeam(two(), 'a', 40, { justify: 'center' });
    expect(r.widths).toEqual({ a: 180, b: 100 });
    expect(r.starts).toEqual({ a: 160, b: 340 });
  });

  it('center: growth past the free space goes one for one', () => {
    // 100px free: the first 50 of travel costs 100 of growth, the rest 1:1.
    const r = dragSeam([sized('a', 250), sized('b', 250)], 'a', 80, { justify: 'center' });
    expect(r.travel).toBeCloseTo(80, 9);
    expect(r.widths.a).toBeCloseTo(380, 9);
  });

  it('start: growth past the free space comes out of the pane after', () => {
    const r = dragSeam([sized('a', 250), sized('b', 250)], 'a', 130, {});
    expect(r.travel).toBeCloseTo(130, 9);
    expect(r.widths).toEqual({ a: 380, b: 220 });
  });

  it("center: stops at the pane's cap", () => {
    const capped = [sized('a', 100, { maxSize: { w: 120, h: 0 } }), sized('b', 100)];
    expect(dragSeam(capped, 'a', 40, { justify: 'center' }).widths.a).toBe(120);
  });

  it('end: the seam resizes the pane after it', () => {
    const r = dragSeam(two(), 'a', 40, { justify: 'end' });
    expect(r.widths).toEqual({ a: 100, b: 60 });
    expect(r.starts).toEqual({ a: 440, b: 540 });
    expect(r.seam.affects).toEqual(['b']);
  });

  it("end: stops at the following pane's floor", () => {
    const floored = [sized('a', 100), sized('b', 100, { minSize: { w: 80, h: 0 } })];
    const r = dragSeam(floored, 'a', 40, { justify: 'end' });
    expect(r.widths.b).toBe(80);
    expect(r.travel).toBeCloseTo(20, 9);
  });

  it('end: trades pane widths after taking up the free space', () => {
    const r = dragSeam([sized('a', 250), sized('b', 250)], 'a', -160, { justify: 'end' });
    expect(r.widths).toEqual({ a: 190, b: 410 });
    expect(r.travel).toBeCloseTo(-160, 9);
  });

  it('end: an overlap row nothing overlaps in trades widths in the same drag', () => {
    const options = { justify: 'end', overflowMode: 'overlap' };
    const { widths, travel, seam } = dragSeam(
      [sized('a', 250), sized('b', 250)],
      'a',
      -160,
      options,
    );
    expect(widths).toEqual({ a: 190, b: 410 });
    expect(travel).toBeCloseTo(-160, 9);
    expect(seam.bounds).toMatchObject({ valueNow: 350, valueMin: 0 });
  });

  it("end: the seam's bounds are its offset along the row, so a delta of one moves it one", () => {
    const floored = [sized('a', 100), sized('b', 100, { minSize: { w: 80, h: 0 } })];
    const { seam } = dragSeam(floored, 'a', 0, { justify: 'end' });
    expect(seam.bounds).toMatchObject({ valueNow: 500, valueMin: 0, valueMax: 520 });
    const home = seam.bounds!.valueMin - seam.bounds!.valueNow;
    expect(dragSeam(floored, 'a', home, { justify: 'end' }).moved.bounds?.valueNow).toBe(0);
  });

  it('end: a full row shrinks the following pane on a rightward drag', () => {
    const full = [sized('a', 300, { maxSize: { w: 300, h: 50 } }), sized('b', 300)];
    const { seam, widths, travel } = dragSeam(full, 'a', 20, { justify: 'end' });
    expect(seam.affects).toEqual(['a', 'b']);
    expect(seam.bounds?.valueNow).toBe(300);
    expect(widths).toEqual({ a: 300, b: 280 });
    expect(travel).toBe(20);
  });

  it("end: 'neighbor' still trades between the two panes", () => {
    const r = dragSeam(two(), 'a', 40, { justify: 'end', resizeMode: 'neighbor' });
    expect(r.widths).toEqual({ a: 140, b: 60 });
    expect(r.travel).toBeCloseTo(40, 9);
  });

  it('end: lands on whole steps', () => {
    const r = dragSeam(two(), 'a', 37, { justify: 'end', step: 20 });
    expect(r.widths.b).toBe(60);
  });
});

describe('stripStrategy seam drag in a full row', () => {
  const full = () => [sized('a', 200), sized('b', 200), sized('c', 200)];
  const shared = (id: string): LayoutItem => ({ id, placement: { share: 1 } });
  const flanked = {
    shares: () => [shared('a'), sized('b', 200), shared('c')],
    'fill panes': () => [{ id: 'a' }, sized('b', 200), { id: 'c' }],
  };
  const JUSTIFY = ['start', 'center', 'end', 'between'] as const;

  it('end: shrinking a pane travels the drag, and the panes after it take the space', () => {
    for (const id of ['a', 'b']) {
      const r = dragSeam(full(), id, -30, { justify: 'end' });
      expect(r.travel).toBeCloseTo(-30, 9);
      expect(r.starts.a).toBe(0);
    }
    expect(dragSeam(full(), 'b', -30, { justify: 'end' }).widths).toEqual({
      a: 200,
      b: 170,
      c: 230,
    });
  });

  it.each(Object.entries(flanked))(
    'a pane sized to fill before the dragged pane holds (%s)',
    (_, make) => {
      for (const justify of JUSTIFY) {
        for (const dx of [30, -30]) {
          const r = dragSeam(make(), 'b', dx, { justify });
          expect(r.travel, `${justify} ${dx}`).toBeCloseTo(dx, 9);
          expect(r.widths.a, `${justify} ${dx}`).toBeCloseTo(200, 9);
        }
      }
    },
  );

  it("'neighbor' tracks the pointer in both", () => {
    for (const make of [full, ...Object.values(flanked)]) {
      for (const justify of JUSTIFY) {
        for (const dx of [30, -30]) {
          const r = dragSeam(make(), 'b', dx, {
            justify,
            resizeMode: 'neighbor',
          });
          expect(r.travel, `${justify} ${dx}`).toBeCloseTo(dx, 9);
          expect(r.widths.a).toBeCloseTo(200, 9);
          expect(r.widths.c).toBeCloseTo(200 - dx, 9);
        }
      }
    }
  });
});

it('identifies an end-aligned seam by the same panes as its row fills and overflows', () => {
  const seamAt = (b: number) =>
    stripStrategy.layout({
      items: [
        { id: 'a', placement: { size: { w: 100 } } },
        { id: 'b', placement: { size: { w: b } } },
      ],
      container: { w: 220, h: 100 },
      state: undefined,
      options: { justify: 'end', overflowMode: 'scroll' },
    }).affordances[0]!;
  const seams = [100, 120, 140].map(seamAt);
  expect(seams.map((seam) => seam.affects)).toEqual([['b'], ['a', 'b'], ['a']]);
  for (const seam of seams) expect(seam.resizeParticipants).toEqual(['a', 'b']);
});
