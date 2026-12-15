import type { LayoutItem } from '../../layout-types.js';
import type { ReservedCell } from '../cell-packer.js';
import type { GridJustify } from './config.js';
import { implicitTrack, type Track, trackSizes } from './tracks.js';

/**
 * Where the first column starts, past padding, and the extra space between
 * each pair of columns, for `justify` to hand out `leftover` px across `used`
 * columns. Overflowing content (`leftover <= 0`) stays at the start.
 */
export function justifyColumns(
  justify: GridJustify | undefined,
  leftover: number,
  used: number,
  gaps = used - 1,
): { offset: number; extra: number } {
  if (leftover <= 0 || used < 1) return { offset: 0, extra: 0 };
  switch (justify) {
    case 'center':
      return { offset: leftover / 2, extra: 0 };
    case 'end':
      return { offset: leftover, extra: 0 };
    case 'between':
      return gaps > 0 ? { offset: 0, extra: leftover / gaps } : { offset: 0, extra: 0 };
    case 'evenly': {
      const share = leftover / (gaps + 2);
      return { offset: share, extra: share };
    }
    default:
      return { offset: 0, extra: 0 };
  }
}

/** One past the rightmost column any placed cell reaches. */
export function usedCols(cells: Map<string, ReservedCell>): number {
  let used = 0;
  for (const cell of cells.values()) used = Math.max(used, cell.col + cell.cols);
  return used;
}

/**
 * One axis of a laid-out grid in pixels. `start` already includes padding and
 * the `justify` or `align` offset, and `gap` the space they add between tracks.
 */
export interface Axis {
  count: number;
  gap: number;
  /** Internal boundaries of collapsed spans, which retain their base gap. */
  fixedGaps?: ReadonlySet<number>;
  start(i: number): number;
  size(i: number): number;
  /** The length of `n` tracks from `i`, the gaps between them included. */
  length(i: number, n: number): number;
  /** Set on an untracked axis, whose cells are all one size. */
  uniform?: { size: number; stride: number };
}

export function uniformAxis(
  count: number,
  size: number,
  gap: number,
  origin: number,
  extra: number,
): Axis {
  const between = gap + extra;
  const stride = size + between;
  return {
    count,
    gap: between,
    start: (i) => origin + i * stride,
    size: () => size,
    length: (_i, n) => n * size + (n - 1) * between,
    uniform: { size, stride },
  };
}

/** `shut` marks tracks of no extent, which take no gap either. */
export function listedAxis(
  sizes: number[],
  gap: number,
  origin: number,
  extra: number,
  shut?: readonly boolean[],
  fixedGaps?: ReadonlySet<number>,
): Axis {
  const between = gap + extra;
  const starts = new Array<number>(sizes.length + 1);
  starts[0] = origin;
  for (let i = 0; i < sizes.length; i++) {
    const nextGap = shut?.[i] ? 0 : fixedGaps?.has(i) ? gap : between;
    starts[i + 1] = (starts[i] as number) + (sizes[i] as number) + nextGap;
  }
  const end = (i: number) => (starts[i] as number) + (sizes[i] as number);
  return {
    count: sizes.length,
    gap: between,
    ...(fixedGaps?.size ? { fixedGaps } : {}),
    start: (i) => starts[Math.min(i, sizes.length)] as number,
    size: (i) => sizes[i] as number,
    length: (i, n) => (n < 1 ? 0 : end(Math.min(i + n, sizes.length) - 1) - (starts[i] as number)),
  };
}

/**
 * The extent each track is held at because every child in it is collapsed, or
 * undefined for a track some open child still needs. A child spanning several
 * such tracks splits its extent across them.
 */
export function heldTracks(
  items: LayoutItem[],
  cells: Map<string, ReservedCell>,
  axis: 'cols' | 'rows',
  count: number,
  gap: number,
): (number | undefined)[] | undefined {
  if (!items.some((it) => it.collapse !== undefined)) return undefined;
  const held = new Array<number | undefined>(count).fill(undefined);
  const open = new Array<boolean>(count).fill(false);
  for (const item of items) {
    const cell = cells.get(item.id);
    if (!cell) continue;
    const from = axis === 'cols' ? cell.col : cell.row;
    const n = axis === 'cols' ? cell.cols : cell.rows;
    const extent = item.collapse?.extent;
    const ok = typeof extent === 'number' && Number.isFinite(extent) && extent >= 0;
    for (let k = from; k < from + n && k < count; k++) {
      if (ok) {
        const space = extent - gap * (n - 1);
        // Where an extent cannot even hold its internal gaps, collapse the
        // preceding tracks completely rather than widening the requested rail.
        const share = space > 0 ? space / n : k === from + n - 1 ? extent : 0;
        held[k] = Math.max(held[k] ?? 0, share);
      } else open[k] = true;
    }
  }
  for (let k = 0; k < count; k++) if (open[k]) held[k] = undefined;
  return held.some((v) => v !== undefined) ? held : undefined;
}

/** Whether any track inside a pane’s span is held by its collapse policy. */
export function hasHeldTrack(
  held: (number | undefined)[] | undefined,
  from: number,
  n: number,
): boolean {
  return held?.slice(from, from + n).some((size) => size !== undefined) ?? false;
}

export function gridCellHeld(
  item: LayoutItem,
  cell: ReservedCell,
  heldCols: (number | undefined)[] | undefined,
  heldRows: (number | undefined)[] | undefined,
): boolean {
  return (
    item.collapse !== undefined &&
    (hasHeldTrack(heldCols, cell.col, cell.cols) || hasHeldTrack(heldRows, cell.row, cell.rows))
  );
}

/** Gaps inside a collapsed span keep their base size when the grid aligns. */
export function heldSpanGaps(
  items: LayoutItem[],
  cells: Map<string, ReservedCell>,
  axis: 'cols' | 'rows',
  held: (number | undefined)[] | undefined,
): ReadonlySet<number> | undefined {
  if (!held) return undefined;
  const fixed = new Set<number>();
  for (const item of items) {
    if (item.collapse === undefined) continue;
    const cell = cells.get(item.id);
    if (!cell) continue;
    const from = axis === 'cols' ? cell.col : cell.row;
    const n = axis === 'cols' ? cell.cols : cell.rows;
    if (!hasHeldTrack(held, from, n)) continue;
    for (let k = from; k < from + n - 1; k++) fixed.add(k);
  }
  return fixed.size > 0 ? fixed : undefined;
}

/** listedAxis draws a gap after each track that is open and not last. */
export function activeGaps(
  count: number,
  held?: readonly (number | undefined)[],
  fixed?: ReadonlySet<number>,
): number {
  let gaps = Math.max(0, count - 1);
  if (held || fixed) {
    for (let i = 0; i < count - 1; i++) if (held?.[i] === 0 || fixed?.has(i)) gaps--;
  }
  return gaps;
}

/** An axis whose `held` tracks sit at their extent and whose others split the
 *  room that leaves, as their own tracks say or evenly. */
export function heldAxis(
  held: (number | undefined)[],
  tracks: Track[] | undefined,
  fixed: number | undefined,
  usable: number,
  gap: number,
  floor: number,
  origin: number,
  extra: number,
  fixedGaps?: ReadonlySet<number>,
): Axis {
  const shut = held.map((v) => v === 0);
  const sized = held.map((v, i) =>
    v !== undefined ? { px: v } : (tracks?.[i] ?? implicitTrack(fixed)),
  );
  const gaps = activeGaps(held.length, held);
  return listedAxis(
    trackSizes(sized, usable, gap, floor, gaps),
    gap,
    origin,
    extra,
    shut,
    fixedGaps,
  );
}

/** The track `p` falls in, a gap counting as the track before it so a drop
 *  a few pixels off a cell still lands in one; undefined past either end. */
export function trackAt(axis: Axis, p: number): number | undefined {
  // Later tracks take precedence where they overlap, without hiding a
  // preceding track's edge after the overlapping track ends.
  for (let i = axis.count - 1; i >= 0; i--) {
    const start = axis.start(i);
    const edge = start + axis.size(i);
    const end = i < axis.count - 1 ? Math.max(axis.start(i + 1), edge) : edge;
    if (p >= start && p < end) return i;
  }
  return undefined;
}
