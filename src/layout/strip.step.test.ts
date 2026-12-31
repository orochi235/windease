import { describe, expect, it } from 'vitest';
import type { Affordance, LayoutItem } from '../layout-types.js';
import { dispatchStrategyAffordance } from '../test-utils/dispatch-strategy-affordance.js';
import { stripStrategy } from './strip/index.js';

const W = 305;
const run = (items: LayoutItem[], options: Record<string, unknown>, w = W) =>
  stripStrategy.layout({ items, container: { w, h: 50 }, state: undefined, options });
const widths = (items: LayoutItem[], options: Record<string, unknown>, w = W) =>
  Object.fromEntries([...run(items, options, w).placements].map(([id, r]) => [id, r.w]));
const seam = (items: LayoutItem[], options: Record<string, unknown>, after: string, w = W) =>
  run(items, options, w).affordances.find((a) => a.childId === after) as Affordance;

/** A store that records what a drag writes and serves it back. */
function recordingStore(items: LayoutItem[]) {
  const placement = new Map<string, Record<string, unknown>>(
    items.map((it) => [it.id, { ...(it.placement ?? {}) }]),
  );
  return {
    placement,
    getNode: (id: string) => ({ membership: { placement: placement.get(id) ?? {} } }),
    patchPlacement: (id: string, patch: Record<string, unknown>) => {
      placement.set(id, { ...placement.get(id), ...patch });
    },
  };
}

function drag(
  items: LayoutItem[],
  options: Record<string, unknown>,
  after: string,
  payload: { dx?: number; point?: { x: number; y: number } },
  w = W,
): LayoutItem[] {
  const store = recordingStore(items);
  dispatchStrategyAffordance(stripStrategy, {
    event: { affordanceId: `resize-x-${after}`, kind: 'drag', payload: { dy: 0, ...payload } },
    affordance: seam(items, options, after, w),
    store: store as never,
    parentId: 'root' as never,
    container: { w, h: 50 },
    options,
    items,
  });
  return items.map((it) => ({
    ...it,
    placement: store.placement.get(it.id) as NonNullable<LayoutItem['placement']>,
  }));
}

const sized = (id: string, w: number, min?: number): LayoutItem => ({
  id,
  placement: { size: { w } },
  ...(min !== undefined ? { hints: { minSize: { w: min, h: 0 } } } : {}),
});

describe('strip step: pane sizes', () => {
  it('keeps the pane ceiling when its minimum exceeds that ceiling', () => {
    const items = [
      { id: 'a', hints: { minSize: { w: 100, h: 0 }, maxSize: { w: 75, h: 100 } } },
      { id: 'b' },
    ];
    expect(widths(items, { step: 10, fill: true }, 200)).toEqual({ a: 75, b: 125 });
  });

  it('keeps an explicit zero closed when siblings leave rounding drift', () => {
    expect(widths([sized('a', 100), sized('b', 100), sized('c', 0)], { step: 10 }, 185)).toEqual({
      a: 90,
      b: 95,
      c: 0,
    });
  });

  it('gives rounding drift to a fill pane beside an off-step stored size', () => {
    expect(widths([sized('a', 104), { id: 'b' }], { step: 10 }, 156)).toEqual({ a: 100, b: 56 });
  });
  it('gives the full rounding remainder to a pane that can absorb it', () => {
    const items = [
      { id: 'a' },
      { id: 'b', hints: { minSize: { w: 26, h: 0 } } },
      { id: 'c', hints: { minSize: { w: 26, h: 0 } } },
    ];
    expect(widths(items, { step: 10, fill: true }, 81)).toEqual({ a: 21, b: 30, c: 30 });
  });

  it('spreads the rounding remainder across panes without breaking their caps', () => {
    const items = ['a', 'b'].map((id) => ({ id, hints: { maxSize: { w: 48, h: 50 } } }));
    expect(widths(items, { step: 20, fill: true }, 95)).toEqual({ a: 47, b: 48 });
  });

  it('rounds fill panes to the step and gives the last fill pane the remainder', () => {
    expect(widths([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { step: 10, fill: true })).toEqual({
      a: 100,
      b: 100,
      c: 105,
    });
  });

  it('gives the remainder to the last fill pane, not the last pane', () => {
    const w = widths([{ id: 'a' }, { id: 'b' }, sized('c', 60)], { step: 10, fill: true });
    expect(w.c).toBe(60);
    expect(w.a).toBe(120);
    expect(w.b).toBe(125);
  });

  it('gives the remainder to the last pane when every pane states pixels', () => {
    expect(widths([sized('a', 101), sized('b', 101), sized('c', 103)], { step: 10 })).toEqual({
      a: 100,
      b: 100,
      c: 105,
    });
  });

  it('still fills the row exactly', () => {
    const r = run([{ id: 'a' }, { id: 'b' }, { id: 'c' }], {
      step: 8,
      fill: true,
      gap: 3,
      padding: 5,
    });
    const rects = [...r.placements.values()];
    const last = rects[rects.length - 1]!;
    expect(last.x + last.w).toBeCloseTo(W - 5, 9);
    expect(r.overflow).toBeUndefined();
  });

  it('rounds a pane up to a step at or above its floor rather than under it', () => {
    const w = widths([sized('a', 22, 22), { id: 'b' }], { step: 10, fill: true });
    expect(w.a).toBe(30);
  });

  it('keeps a pane stored under its floor where it was put', () => {
    expect(widths([sized('a', 12, 40), { id: 'b' }], { step: 10, fill: true }).a).toBe(10);
  });

  it('ignores a step that is not a positive number', () => {
    for (const step of [0, -5, Number.NaN]) {
      expect(widths([sized('a', 101), { id: 'b' }], { step, fill: true }).a).toBe(101);
    }
  });

  it('changes nothing without a step', () => {
    expect(widths([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { fill: true }).a).toBeCloseTo(
      305 / 3,
      9,
    );
  });
});

describe('strip step: seam bounds', () => {
  it('advertises the step as the keyboard increment', () => {
    const s = seam([{ id: 'a' }, { id: 'b' }], { step: 10, fill: true }, 'a', 300);
    expect(s.bounds?.step).toBe(10);
  });

  it('snaps the range inward to whole steps', () => {
    const items = [sized('a', 150, 25), sized('b', 150, 33)];
    const s = seam(items, { step: 10, resizeMode: 'neighbor' }, 'a', 300);
    expect(s.bounds).toMatchObject({ valueNow: 150, valueMin: 30, valueMax: 260 });
  });

  it('reports the snapped end as reached', () => {
    const items = [sized('a', 260, 25), sized('b', 40, 33)];
    const s = seam(items, { step: 10, resizeMode: 'neighbor' }, 'a', 300);
    expect(s.bounds).toMatchObject({ valueMax: 260, atMax: true });
  });
});

describe('strip step: seam drags', () => {
  const pair = () => [sized('a', 150, 20), sized('b', 150, 20)];
  const neighbor = { step: 10, resizeMode: 'neighbor' };

  it('lets a headless pointer target drive a step without deltas', () => {
    const out = drag(
      [sized('a', 100), sized('b', 100)],
      neighbor,
      'a',
      { point: { x: 130, y: 20 } },
      200,
    );
    expect(widths(out, neighbor, 200)).toEqual({ a: 130, b: 70 });
  });

  it('snaps a pointer drag to the step nearest the pointer', () => {
    const out = drag(pair(), neighbor, 'a', { dx: 1, point: { x: 173, y: 10 } }, 300);
    expect(widths(out, neighbor, 300)).toEqual({ a: 170, b: 130 });
  });

  it('resolves against the pointer, so small moves accumulate', () => {
    let rows = pair();
    for (const x of [151, 153, 155, 157]) {
      rows = drag(rows, neighbor, 'a', { dx: 2, point: { x, y: 10 } }, 300);
    }
    expect(widths(rows, neighbor, 300).a).toBe(160);
  });

  it('measures the pointer from where the pane starts', () => {
    const cfg = { ...neighbor, padding: 10, gap: 10 };
    const rows = [sized('a', 80), sized('b', 80), sized('c', 80)];
    // b starts at 10 + 80 + 10 = 100.
    const out = drag(rows, cfg, 'b', { dx: 1, point: { x: 201, y: 10 } }, 300);
    expect(widths(out, cfg, 300)).toMatchObject({ a: 80, b: 100, c: 60 });
  });

  it('keeps the remainder on the pane resized by its neighbor', () => {
    const rows = [sized('a', 50), { id: 'b' }, sized('c', 50)];
    expect(widths(rows, neighbor, 154)).toEqual({ a: 50, b: 54, c: 50 });
    const out = drag(rows, neighbor, 'a', { dx: 10 }, 154);
    expect(widths(out, neighbor, 154)).toEqual({ a: 60, b: 44, c: 50 });
  });

  it('moves a keyboard step by exactly one step', () => {
    const out = drag(pair(), neighbor, 'a', { dx: 10 }, 300);
    expect(widths(out, neighbor, 300)).toEqual({ a: 160, b: 140 });
  });

  it('stops at the last whole step before the neighbor floor', () => {
    const rows = [sized('a', 150, 20), sized('b', 150, 45)];
    const out = drag(rows, neighbor, 'a', { dx: 500, point: { x: 400, y: 10 } }, 300);
    expect(widths(out, neighbor, 300)).toEqual({ a: 250, b: 50 });
  });

  it('snaps a redistribute drag and lets the fill panes absorb it', () => {
    const cfg = { step: 10, fill: true };
    const rows: LayoutItem[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const out = drag(rows, cfg, 'a', { dx: 1, point: { x: 128, y: 10 } }, 300);
    const w = widths(out, cfg, 300);
    expect(w.a).toBe(130);
    expect((w.b ?? 0) + (w.c ?? 0)).toBe(170);
    expect((w.b ?? 0) % 10).toBe(0);
  });
});

describe('strip step: an end-aligned seam', () => {
  it('stops a drag and Home at the same admitted pane width', () => {
    // b is withheld. It would fit again once a is narrower than 59.
    const items = [sized('a', 104), sized('b', 245), sized('c', 200)];
    const options = { justify: 'end', overflowMode: 'unplaced', step: 10 };
    const { valueMin, valueNow } = seam(items, options, 'a', 304).bounds!;
    expect(valueMin).toBe(60);
    for (const dx of [valueMin - valueNow, -300]) {
      const out = drag(items, options, 'a', { dx }, 304);
      expect(widths(out, options, 304)).toEqual({ a: 60, c: 244 });
    }
  });
});

describe('strip step: limits that fall between steps', () => {
  const capped = (id: string): LayoutItem => ({
    id,
    placement: { size: { w: 100 } },
    hints: { maxSize: { w: 105, h: 50 } },
  });

  it('advertises no travel the panes after the seam would round away', () => {
    const caps = [sized('a', 100), capped('b'), capped('c')];
    const end = { justify: 'end', step: 10 };
    expect(seam(caps, end, 'a', 300).bounds).toMatchObject({ valueMin: 100, atMin: true });
    expect(drag(caps, end, 'a', { dx: -10 }, 300)).toEqual(caps);

    const floors = [sized('a', 100), sized('b', 100, 95), sized('c', 100, 95)];
    expect(seam(floors, { step: 10 }, 'a', 300).bounds).toMatchObject({
      valueMax: 100,
      atMax: true,
    });
  });

  it('spreads a step over panes too small to take it alone', () => {
    const items = [
      sized('a', 100),
      ...['b', 'c', 'd'].map((id) => ({
        ...capped(id),
        placement: { size: { w: 30 } },
        hints: { maxSize: { w: 40, h: 50 } },
      })),
    ];
    const options = { justify: 'end', step: 10 };
    const out = drag(items, options, 'a', { dx: -20 }, 190);
    const after = widths(out, options, 190);
    expect(after.a).toBe(80);
    expect(after.b! + after.c! + after.d!).toBe(110);
  });
});

describe("strip step: 'unplaced' panes stored between steps", () => {
  it.each([
    ['a full row', 200, [104, 96], {}, { a: 110, b: 90 }],
    ['a row with room', 210, [96, 104], {}, { a: 110, b: 100 }],
    ['a neighbor drag', 300, [96, 96, 108], { resizeMode: 'neighbor' }, { a: 110, b: 90, c: 100 }],
  ])('%s resizes without withholding a pane', (_, w, stored, extra, expected) => {
    const items = stored.map((size, i) => sized('abc'[i]!, size));
    const options = { overflowMode: 'unplaced', step: 10, ...extra };
    expect(widths(drag(items, options, 'a', { dx: 10 }, w), options, w)).toEqual(expected);
  });
});

describe('strip step remainder', () => {
  it('gives whole spare cells to flexible panes whose extent was rounded down', () => {
    const items = [
      { id: 'a', placement: { share: 20 } },
      { id: 'b', placement: { share: 23 } },
      { id: 'c', placement: { share: 27 } },
    ];
    expect(widths(items, { step: 10, fill: true }, 70)).toEqual({ a: 20, b: 30, c: 20 });
  });

  it('reports no overflow for the float noise the remainder leaves in a filled row', () => {
    const items = Array.from({ length: 40 }, (_, i) => ({
      id: `p${i}`,
      hints: { minSize: { w: 8, h: 0 } },
    }));
    const r = run(items, { axis: 'x', gap: 8, step: 8, fill: true }, 1366);
    expect([...r.placements.values()].map((pane) => Math.round(pane.w * 1e9) / 1e9)).toEqual([
      ...Array<number>(11).fill(32),
      ...Array<number>(28).fill(24),
      30,
    ]);
    const end = Math.max(...[...r.placements.values()].map((p) => p.x + p.w));
    expect(end).toBeCloseTo(1366, 6);
    expect(r.overflow).toBeUndefined();
  });
});

it.each(['squeeze', 'unplaced'])(
  'preserves locked sizes when stepping a %s row',
  (overflowMode) => {
    const items = [56, 46].map((w, i) => ({
      id: String(i),
      placement: { size: { w } },
      lock: { resize: true },
    }));
    for (const row of [
      items,
      [items[0]!, { ...items[1]!, lock: { resize: false } }],
      [items[0]!, { id: '1', placement: { fill: true }, lock: { resize: true } }],
    ]) {
      const placed = stripStrategy.layout({
        items: row,
        container: { w: 102, h: 100 },
        state: undefined,
        options: { overflowMode, step: 10 },
      });
      expect([...placed.placements.values()].map(({ w }) => w)).toEqual([56, 46]);
    }
  },
);

it.each([
  {
    label: 'end plateau before movement',
    w: 300,
    row: [sized('a', 200), sized('b', 40)],
    after: 'a',
    delta: -20,
    options: { justify: 'end', gap: -80 },
    stored: 100,
    pane: 1,
    at: 280,
  },
  {
    label: 'end plateau after movement',
    w: 200,
    row: [sized('a', 100), sized('b', 100)],
    after: 'a',
    delta: 20,
    options: { justify: 'end', gap: -80 },
    stored: 80,
    pane: 1,
    at: 200,
  },
  {
    label: 'earlier fill',
    w: 300,
    row: [
      { id: 'fill', placement: { fill: true }, hints: { maxSize: { w: 150, h: 50 } } },
      sized('a', 100),
      sized('b', 100),
    ],
    after: 'a',
    delta: -20,
    options: { overflowMode: 'overlap' },
    stored: 30,
    pane: 1,
    at: 180,
  },
  {
    label: 'centered overlap',
    w: 200,
    row: [sized('a', 120), sized('b', 20), sized('c', 50)],
    after: 'b',
    delta: 4,
    options: { justify: 'center', gap: -40 },
    stored: 24,
    pane: 1,
    at: 144,
  },
])(
  'lands on the measured seam for $label',
  ({ w, row, options, after, delta, stored, pane, at }) => {
    for (const config of [options, { ...options, step: Math.abs(delta) === 4 ? 2 : 10 }]) {
      const result = drag(row, config, after, { dx: delta }, w);
      expect((result[pane]?.placement?.size as { w: number } | undefined)?.w).toBeCloseTo(stored);
      expect(seam(result, config, after, w).bounds?.valueNow).toBeCloseTo(at);
      const bounds = seam(row, config, after, w).bounds!;
      const end = delta < 0 ? bounds.valueMin! : bounds.valueMax!;
      const endpoint = drag(row, config, after, { dx: end - bounds.valueNow! }, w);
      expect(seam(endpoint, config, after, w).bounds?.valueNow).toBeCloseTo(end);
      if (end === at)
        expect((endpoint[pane]?.placement?.size as { w: number } | undefined)?.w).toBeCloseTo(
          stored,
        );
    }
  },
);

it('lets two followers absorb rounding drift when the leading pane is at its floor', () => {
  const row = [sized('a', 100, 110), sized('b', 100, 95), sized('c', 100, 95)];
  const options = { step: 10 };
  expect(seam(row, options, 'a', 300).bounds?.valueMax).toBe(110);
  expect(widths(drag(row, options, 'a', { dx: 10 }, 300), options, 300)).toEqual({
    a: 110,
    b: 95,
    c: 95,
  });
});
