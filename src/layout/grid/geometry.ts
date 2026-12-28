import type { LayoutItem, Size } from '../../layout-types.js';
import type { ReservedCell } from '../cell-packer.js';
import { fitsWithin, PACK_EPSILON } from '../pack.js';
import {
  type Axis,
  activeGaps,
  gridCellHeld,
  heldAxis,
  heldSpanGaps,
  heldTracks,
  justifyColumns,
  listedAxis,
  uniformAxis,
  usedCols,
} from './axis.js';
import type { GridConfig, GridJustify } from './config.js';
import { fixedCell } from './dims.js';
import { resolveTiling } from './tiling.js';
import { listedTracks, resolveTracks, type Track, trackSizes } from './tracks.js';

/** A laid-out grid: the tiling, the cells that survived the overflow mode, and
 *  each axis in pixels. */
export interface GridGeometry {
  cols: number;
  rowCap: number | undefined;
  itemCap: number;
  cells: Map<string, ReservedCell>;
  unplaced: string[];
  pixelCulled: ReadonlySet<string>;
  x: Axis;
  y: Axis;
  /** Present on a tracked axis. */
  colTracks: Track[] | undefined;
  rowTracks: Track[] | undefined;
  /** Present on an axis with a track every child of which is collapsed. */
  heldCols: (number | undefined)[] | undefined;
  heldRows: (number | undefined)[] | undefined;
  usableW: number;
  usableH: number;
  floorW: number;
  floorH: number;
  spanRowCap: number | undefined;
  fixedPixelRowCap: number | undefined;
  excessW: number;
  excessH: number;
  /** Lay out changed tracks against the same occupied cells and collapse rails. */
  projectTracks(axis: 'cols' | 'rows', tracks: Track[], cross?: (columns: Axis) => void): Axis;
}

function alignment(
  justify: GridJustify | undefined,
  plain: Axis,
  usable: number,
  count: number,
  padding: number,
  fixedGaps: ReadonlySet<number> | undefined,
) {
  const { start, end } = plain.bounds(0, count);
  const right = end - padding;
  const left = start - padding;
  const gaps = activeGaps(count, undefined, fixedGaps, plain.shut);
  const leftover = usable - (right - left);
  if (count > 0 && (justify === 'center' || justify === 'end')) {
    return {
      offset:
        leftover >= -PACK_EPSILON
          ? Math.max(0, leftover) / (justify === 'center' ? 2 : 1) - left
          : 0,
      extra: 0,
    };
  }
  if ((justify === 'evenly' || justify === 'between') && plain.gap < 0 && count > 0) {
    if (leftover < -PACK_EPSILON) return { offset: 0, extra: 0 };
    const margins = justify === 'evenly' ? 2 : 0;
    if ((gaps === 0 && margins === 0) || (margins > 0 && leftover <= 0)) {
      return { offset: -left, extra: 0 };
    }
    const boundsAt = (extra: number) => {
      if (plain.uniform) {
        const last = (count - 1) * (plain.uniform.stride + extra);
        return { from: Math.min(0, last), to: Math.max(0, last) + plain.uniform.size };
      }
      let before = 0;
      let from = Infinity;
      let to = -Infinity;
      for (let i = 0; i < count; i++) {
        const start = plain.start(i) - padding + before * extra;
        from = Math.min(from, start);
        to = Math.max(to, start + plain.size(i));
        if (before < gaps && !plain.shut?.[i] && !fixedGaps?.has(i)) before++;
      }
      return { from, to };
    };
    // Moving the gaps can change which tracks define either outer edge.
    // The occupied span plus the outer margins is convex in the extra gap.
    let lo = 0;
    let hi = margins > 0 ? usable / 2 : usable - plain.gap;
    for (let i = 0; i < 48; i++) {
      const extra = (lo + hi) / 2;
      const { from, to } = boundsAt(extra);
      if (to - from + margins * extra <= usable) lo = extra;
      else hi = extra;
    }
    return { offset: (margins * lo) / 2 - boundsAt(lo).from, extra: lo };
  }
  return justifyColumns(justify, usable - right, count, gaps);
}

/**
 * The tiling plus the pixel geometry the container divides it into.
 * `dispatchAffordance` must agree with the pass that drew the affordance — the
 * two computing cells differently is the whole class of bug `placedOf` closes
 * for strip — so `layout` reads its geometry here too.
 */
export function gridGeometry(items: LayoutItem[], container: Size, cfg: GridConfig): GridGeometry {
  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const { cols, rows, rowCap, itemCap, cells } = resolveTiling(items, cfg, container);
  const fixed = fixedCell(cfg);
  const pixelCulled = new Set<string>();

  const usableW = container.w - 2 * padding;
  const usableH = container.h - 2 * padding;
  const mode = cfg.overflowMode ?? 'squeeze';
  const floor = (
    axis: 'w' | 'h',
    included: Map<string, ReservedCell>,
    heldCols: (number | undefined)[] | undefined,
    heldRows: (number | undefined)[] | undefined,
  ) => {
    let size = 0;
    if (mode !== 'squeeze') {
      for (const item of items) {
        const cell = included.get(item.id);
        if (cell && !gridCellHeld(item, cell, heldCols, heldRows)) {
          size = Math.max(size, item.hints?.minSize?.[axis] ?? 0);
        }
      }
    }
    return size;
  };

  const dropRowsFrom = (kept: number) => {
    for (const [id, cell] of [...cells]) {
      if (cell.row + cell.rows <= kept) continue;
      cells.delete(id);
      pixelCulled.add(id);
    }
  };

  // Pixel fitting filters a view of these reservations. Seam candidates start
  // from the same complete tiling, so a culled pane can fit again.
  const tiled = new Map(cells);
  const listedRows = listedTracks(cfg, 'rows');
  const declaredRows = listedRows ? resolveTracks(listedRows, rows, fixed.h, 'rows') : undefined;
  const measureRows = (
    count: number,
    included: Map<string, ReservedCell>,
    declared = declaredRows,
  ) => {
    const tracks = count === rows ? declared : declared?.slice(0, count);
    const held = heldTracks(items, included, 'rows', count, gap);
    const colHolds = heldTracks(items, included, 'cols', cols, gap);
    const minimum = floor('h', included, colHolds?.sizes, held?.sizes);
    const draw = (
      origin: number,
      extra: number,
      fixedGaps?: ReadonlySet<number>,
      drawnTracks = tracks,
    ) => {
      if (count === 0) return uniformAxis(0, 0, 0, origin, 0);
      return held
        ? heldAxis(held, drawnTracks, fixed.h, usableH, gap, minimum, origin, extra, fixedGaps)
        : drawnTracks
          ? listedAxis(trackSizes(drawnTracks, usableH, gap, minimum), gap, origin, extra)
          : uniformAxis(
              count,
              fixed.h ?? Math.max((usableH - gap * (count - 1)) / count, minimum),
              gap,
              origin,
              extra,
            );
    };
    const plain = draw(padding, 0);
    const fixedRowGaps = heldSpanGaps(items, included, 'rows', held?.sizes);
    const rise = alignment(cfg.align, plain, usableH, count, padding, fixedRowGaps);
    const axis =
      rise.offset === 0 && rise.extra === 0
        ? plain
        : draw(padding + rise.offset, rise.extra, fixedRowGaps);
    return { tracks, held, colHolds, minimum, axis, included };
  };
  const rowsEnd = (axis: Axis) => axis.bounds(0, axis.count).end - padding;
  const rowsFit = (axis: Axis) => {
    const { start, end } = axis.bounds(0, axis.count);
    return fitsWithin(padding, start) && fitsWithin(end - padding, usableH);
  };
  function fitRows(declared?: Track[]) {
    const measurePrefix = (count: number) => {
      const included = new Map([...tiled].filter(([, cell]) => cell.row + cell.rows <= count));
      return measureRows(count, included, declared);
    };
    const lastFittingPrefix = (from: number, to: number): number => {
      let best = from;
      while (from <= to) {
        const mid = Math.floor((from + to) / 2);
        if (rowsFit(measurePrefix(mid).axis)) {
          best = mid;
          from = mid + 1;
        } else to = mid - 1;
      }
      return best;
    };
    const full = measureRows(rows, tiled, declared);
    if (mode !== 'unplaced' || rowsFit(full.axis)) return full;
    if (gap < 0 && (fixed.h === undefined || declared)) {
      // Divided or declared tracks can change size as the prefix changes.
      // Fixed tracks preserve the earlier bounds between changes in span holds.
      for (let count = rows - 1; count > 0; count--) {
        const measured = measurePrefix(count);
        if (rowsFit(measured.axis)) return measured;
      }
      return measurePrefix(0);
    }
    if (items.some((item) => item.collapse !== undefined)) {
      // A single-row pane adds a row without changing any earlier row's
      // hold. Only a span across earlier rows can shrink an existing prefix.
      const breaks = new Set([0]);
      for (const cell of tiled.values()) {
        const bottom = cell.row + cell.rows;
        if (cell.rows > 1 && bottom < rows) breaks.add(bottom);
      }
      const boundaries = [...breaks].sort((a, b) => b - a);
      let end = rows - 1;
      for (const start of boundaries) {
        if (rowsFit(measurePrefix(start).axis)) return measurePrefix(lastFittingPrefix(start, end));
        end = start - 1;
      }
      return measurePrefix(0);
    }
    return measurePrefix(lastFittingPrefix(0, rows - 1));
  }
  const measuredRows = fitRows();
  const rowsUsed = measuredRows.axis.count;
  dropRowsFrom(rowsUsed);
  const { held: rowHolds, colHolds, minimum: floorH, tracks: rowTracks, axis: y } = measuredRows;
  const heldRows = rowHolds?.sizes;
  const heldCols = colHolds?.sizes;
  const minH = fixed.h ?? floorH;
  const pixelRowCap =
    mode === 'unplaced' && (rowsUsed < rows || (y.uniform && minH + gap > 0))
      ? rowsUsed < rows
        ? rowsUsed
        : Math.max(1, Math.floor((usableH + gap + PACK_EPSILON) / (minH + gap)))
      : undefined;
  const fixedPixelRowCap =
    mode === 'unplaced' &&
    fixed.h !== undefined &&
    y.uniform &&
    gap >= 0 &&
    !listedRows &&
    !items.some((item) => item.collapse !== undefined)
      ? Math.max(1, Math.floor((usableH + gap + PACK_EPSILON) / (fixed.h + gap)))
      : undefined;
  const spanRowCap = rowCap === undefined ? pixelRowCap : Math.min(rowCap, pixelRowCap ?? rowCap);

  const listedCols = listedTracks(cfg, 'cols');
  const floorW = floor('w', cells, heldCols, heldRows);
  const colTracks = listedCols ? resolveTracks(listedCols, cols, fixed.w, 'cols') : undefined;
  const used = usedCols(cells);
  const currentColGaps = heldSpanGaps(items, cells, 'cols', heldCols);
  const alignColumns = (
    drawnTracks: Track[] | undefined,
    included: Map<string, ReservedCell>,
    holds: typeof colHolds,
    minimum: number,
    occupied: number,
  ) => {
    const cellW = fixed.w ?? Math.max((usableW - gap * (cols - 1)) / cols, minimum);
    const fixedColGaps =
      included === cells ? currentColGaps : heldSpanGaps(items, included, 'cols', holds?.sizes);
    const sizes =
      drawnTracks && !holds ? trackSizes(drawnTracks, usableW, gap, minimum) : undefined;
    const draw = (origin: number, extra: number) =>
      holds
        ? heldAxis(
            holds,
            drawnTracks,
            fixed.w,
            usableW,
            gap,
            minimum,
            origin,
            extra,
            fixedColGaps,
            occupied,
          )
        : sizes
          ? listedAxis(sizes, gap, origin, extra)
          : uniformAxis(cols, cellW, gap, origin, extra);
    const plain = draw(padding, 0);
    const occupiedWidth = plain.bounds(0, occupied).end - padding;
    const spread = alignment(cfg.justify, plain, usableW, occupied, padding, fixedColGaps);
    return {
      axis:
        spread.offset === 0 && spread.extra === 0
          ? plain
          : draw(padding + spread.offset, spread.extra),
      occupiedWidth,
    };
  };
  const { axis: x, occupiedWidth } = alignColumns(colTracks, cells, colHolds, floorW, used);

  const projectRows = (tracks: Track[]) =>
    fitRows([...tracks, ...(declaredRows?.slice(tracks.length) ?? [])]);

  return {
    cols,
    rowCap,
    itemCap,
    cells,
    unplaced: items.filter((item) => !cells.has(item.id)).map((item) => item.id),
    pixelCulled,
    x,
    y,
    colTracks,
    rowTracks,
    heldCols,
    heldRows,
    usableW,
    usableH,
    floorW,
    floorH,
    spanRowCap,
    fixedPixelRowCap,
    excessW: used > 0 && !fitsWithin(occupiedWidth, usableW) ? occupiedWidth - usableW : 0,
    excessH: cells.size > 0 && !fitsWithin(rowsEnd(y), usableH) ? rowsEnd(y) - usableH : 0,
    projectTracks: (axis, tracks, cross) => {
      if (axis === 'cols') return alignColumns(tracks, cells, colHolds, floorW, used).axis;
      const next = projectRows(tracks);
      if (cross && next.axis.count !== rowsUsed) {
        const minimum = floor('w', next.included, next.colHolds?.sizes, next.held?.sizes);
        cross(
          alignColumns(colTracks, next.included, next.colHolds, minimum, usedCols(next.included))
            .axis,
        );
      }
      return next.axis;
    },
  };
}
