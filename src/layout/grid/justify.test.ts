import { describe, expect, it } from 'vitest';
import { createNode } from '../../constructors.js';
import type { LayoutItem } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { Store } from '../../store/index.js';
import { dispatchStrategyAffordance } from '../../test-utils/dispatch-strategy-affordance.js';
import { checkStrategyConfig } from '../config-check.js';
import { trackAt } from './axis.js';
import { gridGeometry } from './geometry.js';
import { gridStrategy } from './index.js';

const ids = (n: number): LayoutItem[] => Array.from({ length: n }, (_, i) => ({ id: `i${i}` }));

const run = (items: LayoutItem[], options: Record<string, unknown>, w = 400, h = 400) =>
  gridStrategy.layout({ items, container: { w, h }, state: undefined as void, options });

const xs = (items: LayoutItem[], options: Record<string, unknown>, w = 400) => {
  const r = run(items, options, w);
  return items.map((it) => r.placements.get(it.id)?.x);
};

/** Four 64px cells and three 8px gaps take 280 of 400px, leaving 120. */
const DOCK = { cell: { w: 64, h: 48 }, gap: 8, cols: 4 };

it('fills the available width when distributing space between overlapping columns', () => {
  const result = gridStrategy.layout({
    items: [{ id: 'one' }, { id: 'two' }],
    options: { tracks: { cols: [100, 30] }, gap: -60, justify: 'between' },
    container: { w: 130, h: 100 },
    state: undefined,
  });
  expect(result.placements.get('two')?.x).toBeCloseTo(100);
  expect(result.placements.get('two')?.w).toBe(30);
});

describe('gridStrategy — justify', () => {
  it('spreads the open occupied columns once even with a trailing shut rail', () => {
    const out = run(
      [{ id: 'a' }, { id: 'b' }, { id: 'rail', collapse: { extent: 0 } }],
      { tracks: { cols: [50, 50, 50, 50] }, gap: 10, justify: 'between' },
      300,
    );
    expect(out.placements.get('a')).toMatchObject({ x: 0, w: 50 });
    expect(out.placements.get('b')).toMatchObject({ x: 250, w: 50 });
    expect(out.placements.get('rail')).toMatchObject({ x: 300, w: 0 });
    expect(out.overflow).toBeUndefined();
  });

  it.each(['center', 'end'])(
    'corrects an exact-fit overlapping column origin under %s',
    (justify) => {
      const out = run(ids(2), { tracks: { cols: [30, 100] }, gap: -60, justify }, 100);
      expect(out.placements.get('i0')).toMatchObject({ x: 30, w: 30 });
      expect(out.placements.get('i1')).toMatchObject({ x: 0, w: 100 });
      expect(out.overflow).toBeUndefined();
    },
  );

  it('start (the default) keeps the columns at the left', () => {
    expect(xs(ids(4), DOCK)).toEqual([0, 72, 144, 216]);
    expect(xs(ids(4), { ...DOCK, justify: 'start' })).toEqual([0, 72, 144, 216]);
  });

  it('center splits the leftover either side', () => {
    expect(xs(ids(4), { ...DOCK, justify: 'center' })).toEqual([60, 132, 204, 276]);
  });

  it('end puts the leftover before the first column', () => {
    expect(xs(ids(4), { ...DOCK, justify: 'end' })).toEqual([120, 192, 264, 336]);
  });

  it('does not report overflow for empty trailing fixed-width columns', () => {
    const out = run(ids(1), { cols: 4, cell: { w: 80 }, justify: 'end' }, 200);
    expect(out.placements.get('i0')).toMatchObject({ x: 120, w: 80 });
    expect(out.overflow).toBeUndefined();
  });

  it('between spreads it between columns, flush with both edges', () => {
    expect(xs(ids(4), { ...DOCK, justify: 'between' })).toEqual([0, 112, 224, 336]);
  });

  it('evenly makes every space the same, edges included', () => {
    expect(xs(ids(4), { ...DOCK, justify: 'evenly' })).toEqual([24, 120, 216, 312]);
  });

  it('measures from inside the padding', () => {
    // 320px usable, 280 occupied: 40 left, 20 each side.
    expect(xs(ids(4), { ...DOCK, padding: 40, justify: 'center' }, 400)).toEqual([
      60, 132, 204, 276,
    ]);
  });

  it('moves whole columns, so a short last row stays aligned under the first', () => {
    const r = run(ids(6), { ...DOCK, justify: 'evenly' });
    expect(r.placements.get('i4')?.x).toBe(r.placements.get('i0')?.x);
    expect(r.placements.get('i5')?.x).toBe(r.placements.get('i1')?.x);
  });

  it('counts only the columns items reach: trailing empty ones are leftover', () => {
    // cols 4 with two items: 100px cells, two of them empty.
    expect(xs(ids(2), { cols: 4, justify: 'end' })).toEqual([200, 300]);
  });

  it('spreads the occupied columns of a fill: false grid', () => {
    // A 6-wide page holding 4: 100px cells, 200px of empty columns.
    const options = { maxCols: 6, maxRows: 1, fill: false, justify: 'center' };
    expect(xs(ids(4), options, 600)).toEqual([100, 200, 300, 400]);
  });

  it('does nothing when the columns already fill the container', () => {
    expect(xs(ids(4), { justify: 'evenly' })).toEqual([0, 200, 0, 200]);
  });

  it('counts a cell past the flow as occupying its column', () => {
    const items: LayoutItem[] = [{ id: 'a' }, { id: 'b', placement: { cell: { col: 3, row: 0 } } }];
    expect(xs(items, { ...DOCK, justify: 'center' })).toEqual([60, 276]);
  });

  it('between with one column leaves it at the start', () => {
    expect(xs(ids(1), { ...DOCK, justify: 'between' })).toEqual([0]);
  });

  it('leaves content that overflows the container at the start', () => {
    const r = run(ids(8), { ...DOCK, cols: 8, justify: 'center' });
    expect(r.placements.get('i0')?.x).toBe(0);
    expect(r.overflow?.w).toBe(168);
  });

  it('widens a span by the extra space between the columns it covers', () => {
    const items: LayoutItem[] = [{ id: 'a', placement: { span: { cols: 2 } } }, ...ids(2)];
    const r = run(items, { ...DOCK, justify: 'between' });
    expect(r.placements.get('a')).toMatchObject({ x: 0, w: 64 + 8 + 40 + 64 });
    expect(r.placements.get('i1')?.x).toBe(336);
  });

  it('leaves the vertical axis alone', () => {
    const r = run(ids(4), { ...DOCK, justify: 'evenly' });
    expect(r.placements.get('i0')?.y).toBe(0);
  });

  it('resolves a seam drag against the justified columns', () => {
    const opts = { ...DOCK, justify: 'between', resizable: true, maxRows: 1 };
    const items = ids(2);
    const s = new Store();
    const z = asNodeId('z');
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: opts }, id: z }),
    );
    for (const it of items) {
      s.registerNode(createNode({ kind: 'panel', id: asNodeId(it.id), parentId: z }));
    }
    // Two items occupy two columns: 128 + 8 of 400, so 264 extra between them.
    const affordance = run(items, opts).affordances.find((a) => a.id === 'resize-x-i0');
    if (!affordance) throw new Error('no seam');
    dispatchStrategyAffordance(gridStrategy, {
      event: { affordanceId: affordance.id, kind: 'drag', payload: { point: { x: 230, y: 10 } } },
      affordance,
      store: s,
      parentId: z,
      container: { w: 400, h: 400 },
      options: opts,
      items,
    });
    // The two-column pane ends at 232px after distributing the new gaps.
    expect(s.getPlacement(asNodeId('i0')).span).toEqual({ cols: 2 });
  });

  it('is a declared config key with a closed set of values', () => {
    const spec = gridStrategy.configSpec;
    if (!spec) throw new Error('no spec');
    expect(checkStrategyConfig('grid', { justify: 'evenly' }, spec)).toEqual([]);
    expect(checkStrategyConfig('grid', { justify: 'around' }, spec)).toHaveLength(1);
  });
});

/** Two 48px rows and one 8px gap take 104 of 400px, leaving 296. */
const ys = (items: LayoutItem[], options: Record<string, unknown>) => {
  const r = run(items, options);
  return items.map((it) => r.placements.get(it.id)?.y);
};
const SHEET = { cell: { w: 64, h: 48 }, gap: 8, cols: 1 };

describe('gridStrategy — align', () => {
  it('start (the default) keeps the rows at the top', () => {
    expect(ys(ids(2), SHEET)).toEqual([0, 56]);
  });

  it('center, end, between, and evenly hand out the leftover height as justify does width', () => {
    expect(ys(ids(2), { ...SHEET, align: 'center' })).toEqual([148, 204]);
    expect(ys(ids(2), { ...SHEET, align: 'end' })).toEqual([296, 352]);
    expect(ys(ids(2), { ...SHEET, align: 'between' })).toEqual([0, 352]);
    expect(ys(ids(2), { ...SHEET, align: 'evenly' })).toEqual([
      296 / 3,
      296 / 3 + 48 + 8 + 296 / 3,
    ]);
  });

  it('applies to pixel row tracks', () => {
    const options = { cols: 1, tracks: { rows: [100, 100] }, align: 'end' };
    expect(ys(ids(2), options)).toEqual([200, 300]);
  });

  it('does nothing when the rows already fill the height', () => {
    expect(ys(ids(2), { cols: 1, align: 'end' })).toEqual([0, 200]);
  });

  it('is a checked config key', () => {
    const spec = gridStrategy.configSpec;
    if (!spec) throw new Error('grid has no configSpec');
    expect(checkStrategyConfig('grid', { align: 'center' }, spec)).toEqual([]);
    expect(checkStrategyConfig('grid', { align: 'middle' }, spec)).toHaveLength(1);
  });
});

describe('grid alignment with tracks that overlap', () => {
  it.each([
    { justify: 'center', widths: [30, 100], viewport: 200, margin: 50 },
    { justify: 'evenly', widths: [100, 30], viewport: 130, margin: 15 },
  ])('uses the full union when aligning $justify', ({ justify, widths, viewport, margin }) => {
    const out = run(ids(2), { tracks: { cols: widths }, gap: -60, justify }, viewport);
    const rects = [...out.placements.values()];
    expect(Math.min(...rects.map(({ x }) => x))).toBeCloseTo(margin);
    expect(Math.max(...rects.map(({ x, w }) => x + w))).toBeCloseTo(viewport - margin);
  });
});

it.each([
  [4, 400, 400],
  [8, 800, 400],
])('scores retained rows for %i panes', (count, width, cellWidth) => {
  const result = run(ids(count), { orientation: 'fit', maxRows: 4, fill: false }, width, 200);
  expect(result.placements.get('i0')).toMatchObject({ w: cellWidth, h: 50 });
});

it.each([100, 400])('keeps the share gap beyond an occupied shut rail at width %i', (width) => {
  const items = [{ id: 'a' }, { id: 'rail', collapse: { extent: 0 } }];
  const options = { cols: 3, gap: 10 };
  const geom = gridGeometry(items, { w: width, h: 100 }, options);
  expect(geom.x.start(2)).toBe((width + 10) / 2);
  expect(trackAt(geom.x, width / 2)).toBe(0);
  expect(geom.projectTracks('cols', [{ share: 1 }, { share: 1 }, { share: 1 }]).start(2)).toBe(
    (width + 10) / 2,
  );
});

it.each([
  { tracks: [10, 40], gap: -20, align: 'evenly', starts: [10, 0] },
  { tracks: [10, 40, 100], gap: -50, align: 'between', starts: [30, 0, 0] },
])('fits the entire overlapping interval under $align', ({ tracks, gap, align, starts }) => {
  const items = ids(tracks.length);
  const size = Math.max(...tracks);
  const rows = run(
    items,
    { cols: 1, tracks: { rows: tracks }, gap, align, overflowMode: 'unplaced' },
    100,
    size,
  );
  const columns = xs(items, { tracks: { cols: tracks }, gap, justify: align }, size);
  starts.forEach((start, index) => {
    expect(rows.placements.get(items[index]!.id)?.y).toBeCloseTo(start);
    expect(columns[index]).toBeCloseTo(start);
  });
});

it('fits the replacement for a colliding pane at the item cap', () => {
  const cell = { col: 0, row: 0 };
  const result = run(
    [{ id: 'a', placement: { cell } }, { id: 'collision', placement: { cell } }, { id: 'flow' }],
    { orientation: 'fit', maxItems: 2 },
    400,
    200,
  );
  expect(result.placements.get('flow')).toMatchObject({ x: 200, y: 0, w: 200, h: 200 });
});
