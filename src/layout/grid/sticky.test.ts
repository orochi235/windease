import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../../layout-types.js';
import { clipUnderBand, frozenBands, stuckRect } from '../sticky.js';
import { splitGridSeams } from '../warp/map-result.js';
import { tilt, warp } from '../warp.js';
import { gridStrategy } from './index.js';
import { GRID_SEAM_BANDS, type GridSeam } from './seams.js';

/** A 4x4 sheet of 50px cells with a 1px gap and 2px padding: row 0 holds the
 *  column headings, column 0 the row numbers, and cell 0 the corner. */
function sheet(extra: Record<string, unknown> = {}) {
  const items: LayoutItem[] = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const sticky = r === 0 && c === 0 ? true : r === 0 ? 'y' : c === 0 ? 'x' : undefined;
      items.push({ id: `r${r}c${c}`, ...(sticky === undefined ? {} : { placement: { sticky } }) });
    }
  }
  return gridStrategy.layout({
    items,
    container: { w: 120, h: 120 },
    state: undefined,
    options: { cols: 4, gap: 1, padding: 2, cell: { w: 50, h: 50 }, ...extra },
  });
}

describe('gridStrategy placement.sticky', () => {
  it('holds a heading cell at the top edge, and a row number at the left', () => {
    const r = sheet();
    expect(r.sticky?.get('r0c2')).toEqual({ y: 2 });
    expect(r.sticky?.get('r2c0')).toEqual({ x: 2 });
    expect(r.sticky?.get('r0c0')).toEqual({ x: 2, y: 2 });
    expect(r.sticky?.has('r2c2')).toBe(false);
  });

  it('draws the corner above the headings, and the headings above the body', () => {
    const r = sheet();
    expect(r.placements.get('r0c0')?.z).toBe(4);
    expect(r.placements.get('r0c2')?.z).toBe(2);
    expect(r.placements.get('r2c0')?.z).toBe(2);
    expect(r.placements.get('r2c2')?.z).toBe(0);
  });

  it('stacks sticky rows in order, each after the ones before it', () => {
    const items: LayoutItem[] = [0, 1, 2].map((row) => ({
      id: `h${row}`,
      ...(row < 2 ? { placement: { sticky: 'y' } } : {}),
    }));
    const r = gridStrategy.layout({
      items,
      container: { w: 50, h: 60 },
      state: undefined,
      options: { cols: 1, gap: 1, padding: 2, cell: { w: 50, h: 30 } },
    });
    expect(r.sticky?.get('h0')).toEqual({ y: 2 });
    expect(r.sticky?.get('h1')).toEqual({ y: 33 });
  });

  it('keeps the stuck cell in view through stuckRect as the sheet scrolls', () => {
    const r = sheet();
    const heading = r.placements.get('r0c2')!;
    const at = stuckRect(heading, r.sticky?.get('r0c2'), { x: 40, y: 100, w: 100, h: 100 });
    expect(at.y).toBe(102);
    expect(at.x).toBe(heading.x);
  });

  it('stacks every row of a sticky span and moves its pane handle with it', () => {
    const out = gridStrategy.layout({
      items: [
        { id: 'wide', placement: { cell: { col: 0, row: 0 }, span: { rows: 2 }, sticky: 'y' } },
        { id: 'next', placement: { cell: { col: 0, row: 2 }, sticky: 'y' } },
      ],
      container: { w: 50, h: 120 },
      state: undefined,
      options: { cols: 1, cell: { h: 40 }, resizable: true, maxRows: 4 },
    });
    expect(out.sticky?.get('next')).toEqual({ y: 80 });
    expect(out.affordances.find((a) => a.id === 'resize-y-wide')?.sticky).toEqual({ y: 78 });
  });

  it('moves the seam of a sticky track with it', () => {
    const r = sheet({ tracks: { cols: [50, 50, 50, 50] }, resizable: true });
    const seam = r.affordances.find((a) => a.id === 'track-x-0');
    expect(seam?.sticky).toEqual({ x: 2 + 50 - 2 + 0.5 });
    expect(r.affordances.find((a) => a.id === 'track-x-1')?.sticky).toBeUndefined();
  });

  it('draws every seam above the headings it crosses and below the corner', () => {
    // A column seam crosses the heading row, where its width is dragged.
    const r = sheet({ tracks: { cols: [50, 50, 50, 50] }, resizable: true });
    const seams = r.affordances.filter((a) => /^track-[xy]-/.test(a.id));
    expect(seams.length).toBeGreaterThan(0);
    for (const a of seams) expect(a.rect.z, a.id).toBe(3);
  });

  it('clips a seam scrolled under the frozen column, and not under the heading row', () => {
    const r = sheet({
      tracks: { cols: [50, 50, 50, 50], rows: [50, 50, 50, 50] },
      resizable: true,
    });
    const seam = (id: string, scroll: { x: number; y: number }) => {
      const visible = { ...scroll, w: 100, h: 100 };
      const a = r.affordances.find((s) => s.id === id)!;
      const bands = frozenBands(r.placements, r.sticky!, visible);
      const across = id.startsWith('track-x') ? 'x' : 'y';
      return clipUnderBand(stuckRect(a.rect, a.sticky, visible), across, bands, a.sticky);
    };
    expect(seam('track-x-1', { x: 60, y: 0 }).h).toBe(0);
    expect(seam('track-y-1', { x: 0, y: 60 }).w).toBe(0);
    // Under the heading row a column seam stays whole: widths drag from there.
    const whole = r.affordances.find((s) => s.id === 'track-x-1')!.rect;
    expect(seam('track-x-1', { x: 0, y: 60 })).toEqual(whole);
    expect(seam('track-x-2', { x: 60, y: 0 })).toEqual(
      r.affordances.find((s) => s.id === 'track-x-2')!.rect,
    );
    // The frozen column's own seam rides with it, never beneath it.
    expect(seam('track-x-0', { x: 60, y: 0 }).h).toBeGreaterThan(0);
  });

  it('ignores a frozen pane with no width', () => {
    const empty = { x: 50, y: 0, z: 0, w: 0, h: 100 };
    const seam = { x: 48, y: 0, z: 0, w: 4, h: 100 };
    const bands = frozenBands(new Map([['collapsed', empty]]), new Map([['collapsed', { x: 0 }]]), {
      x: 50,
      y: 0,
      w: 100,
      h: 100,
    });
    expect(bands).toEqual({});
    expect(clipUnderBand(seam, 'x', { x: empty }, undefined)).toBe(seam);
  });

  it('reports nothing when no cell is sticky', () => {
    const r = gridStrategy.layout({
      items: [{ id: 'a' }],
      container: { w: 50, h: 50 },
      state: undefined,
      options: {},
    });
    expect(r.sticky).toBeUndefined();
  });

  it("ignores a value it does not know, as strip's sticky does", () => {
    const r = gridStrategy.layout({
      items: [{ id: 'a', placement: { sticky: 'z' } }],
      container: { w: 50, h: 50 },
      state: undefined,
      options: {},
    });
    expect(r.sticky).toBeUndefined();
  });
});

it('carries the frozen heading inset into the tilted column seam band', () => {
  const tilted = warp(gridStrategy, [tilt({ tilt: 1 })]);
  const result = tilted.layout({
    items: [
      { id: 'heading-a', placement: { sticky: 'y' } },
      { id: 'heading-b', placement: { sticky: 'y' } },
      { id: 'body-a' },
      { id: 'body-b' },
    ],
    container: { w: 180, h: 80 },
    options: {
      tracks: { cols: [100, 100], rows: [50, 50] },
      resizable: true,
      overflowMode: 'scroll',
    },
    state: undefined,
  });
  const top = result.affordances.find(({ id }) => id === 'track-x-0:row-0');
  const lower = result.affordances.find(({ id }) => id === 'track-x-0:row-1');
  expect(top?.sticky?.y).toBeDefined();
  expect(lower?.sticky?.y).toBeUndefined();
});

it('gives split row seams the insets of their own row and column', () => {
  const result = gridStrategy.layout({
    items: [
      { id: 'corner', placement: { sticky: 'both' } },
      { id: 'heading', placement: { sticky: 'y' } },
      { id: 'rail', placement: { sticky: 'x' } },
      { id: 'body' },
    ],
    container: { w: 150, h: 80 },
    options: {
      tracks: { cols: [100, 100], rows: [50, 50] },
      resizable: true,
      overflowMode: 'scroll',
    },
    state: undefined,
  });
  const bands = splitGridSeams(result, 'y').affordances;
  expect(bands.find(({ id }) => id === 'track-y-0:col-0')?.sticky).toMatchObject({ x: 0, y: 48 });
  expect(bands.find(({ id }) => id === 'track-y-1:col-0')?.sticky).toEqual({ x: 0 });
  expect(bands.find(({ id }) => id === 'track-y-1:col-1')?.sticky).toBeUndefined();
});

it('keeps frozen columns inside the viewport when the track advance is negative', () => {
  const result = gridStrategy.layout({
    items: [
      { id: 'a', placement: { sticky: 'x' } },
      { id: 'b', placement: { sticky: 'x' } },
      { id: 'c' },
    ],
    container: { w: 120, h: 100 },
    options: { tracks: { cols: [20, 100, 300] }, gap: -30, overflowMode: 'scroll' },
    state: undefined,
  });
  expect(result.sticky?.get('b')?.x).toBe(0);
});

it.each([
  ['x', 20, 100, -40],
  ['y', 20, 100, -40],
  ['x', 40, 40, -60],
  ['y', 40, 40, -60],
] as const)(
  'uses the pane translation for both sticky %s seams with tracks %i and %i',
  (axis, first, last, gap) => {
    const horizontal = axis === 'x';
    const result = gridStrategy.layout({
      items: [
        { id: 'span', placement: { sticky: axis, span: horizontal ? { cols: 2 } : { rows: 2 } } },
      ],
      container: { w: 120, h: 120 },
      options: {
        cols: horizontal ? 2 : 1,
        tracks: horizontal ? { cols: [first, last] } : { rows: [first, last] },
        resizable: true,
        gap,
        overflowMode: 'scroll',
      },
      state: undefined,
    });
    const pane = result.placements.get('span')!;
    const inset = result.sticky!.get('span')!;
    const seams = result.affordances.filter(({ id }) => id.startsWith(`track-${axis}-`));
    expect(seams).toHaveLength(2);
    for (const seam of seams) {
      expect(seam.sticky?.[axis]).toBe(seam.rect[axis] + inset[axis]! - pane[axis]);
    }
  },
);

it.each(['x', 'y'] as const)(
  'raises a sticky %s separator between two double-sticky panes',
  (axis) => {
    const horizontal = axis === 'x';
    const result = gridStrategy.layout({
      items: ['a', 'b'].map((id) => ({ id, placement: { sticky: true } })),
      container: { w: 240, h: 240 },
      options: {
        cols: horizontal ? 2 : 1,
        tracks: horizontal ? { cols: [80, 80] } : { rows: [80, 80] },
        resizable: true,
      },
      state: undefined,
    });
    expect(result.affordances.find(({ id }) => id === `track-${axis}-0`)?.rect.z).toBe(5);
  },
);

it.each(['x', 'y'] as const)('anchors overlapping sticky %s bands to the spanning pane', (axis) => {
  const horizontal = axis === 'x';
  const result = gridStrategy.layout({
    items: [
      { id: 'span', placement: { sticky: axis, span: horizontal ? { cols: 2 } : { rows: 2 } } },
    ],
    container: { w: 200, h: 200 },
    options: {
      tracks: horizontal ? { cols: [20, 100], rows: [80] } : { cols: [80], rows: [20, 100] },
      resizable: true,
      gap: -40,
      overflowMode: 'scroll',
    },
    state: undefined,
  });
  const seam = result.affordances.find(
    ({ id }) => id === `track-${horizontal ? 'y' : 'x'}-0`,
  ) as GridSeam;
  expect(seam[GRID_SEAM_BANDS]?.map((band) => band.sticky?.[axis])).toEqual([20, 0]);
});
