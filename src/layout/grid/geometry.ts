import type { LayoutItem, Size } from '../../layout-types.js';
import type { ReservedCell } from '../cell-packer.js';
import {
  type Axis,
  activeGaps,
  heldAxis,
  heldSpanGaps,
  heldTracks,
  justifyColumns,
  listedAxis,
  uniformAxis,
  usedCols,
} from './axis.js';
import type { GridConfig } from './config.js';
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
  excessW: number;
  excessH: number;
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
  const unplaced = items.filter((it) => !cells.has(it.id)).map((it) => it.id);

  const usableW = container.w - 2 * padding;
  const usableH = container.h - 2 * padding;
  const mode = cfg.overflowMode ?? 'squeeze';
  const floor = (axis: 'w' | 'h', included = cells) => {
    let size = 0;
    if (mode !== 'squeeze') {
      for (const item of items) {
        const rail = item.collapse?.extent;
        if (included.has(item.id) && !(rail !== undefined && Number.isFinite(rail) && rail >= 0)) {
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
      unplaced.push(id);
    }
  };

  const listedRows = listedTracks(cfg, 'rows');
  const declaredRows = listedRows ? resolveTracks(listedRows, rows, fixed.h, 'rows') : undefined;
  const measureRows = (count: number, included: Map<string, ReservedCell>) => {
    const tracks = count === rows ? declaredRows : declaredRows?.slice(0, count);
    const held = heldTracks(items, included, 'rows', count, gap);
    const minimum = floor('h', included);
    const draw = (origin: number, extra: number, fixedGaps?: ReadonlySet<number>) =>
      held
        ? heldAxis(held, tracks, fixed.h, usableH, gap, minimum, origin, extra, fixedGaps)
        : tracks
          ? listedAxis(trackSizes(tracks, usableH, gap, minimum), gap, origin, extra)
          : uniformAxis(
              count,
              fixed.h ?? Math.max((usableH - gap * (count - 1)) / count, minimum),
              gap,
              origin,
              extra,
            );
    return { tracks, held, minimum, draw, axis: draw(padding, 0) };
  };
  const measurePrefix = (count: number) => {
    const included = new Map([...cells].filter(([, cell]) => cell.row + cell.rows <= count));
    return measureRows(count, included);
  };
  const rowsFit = (axis: Axis) => axis.length(0, axis.count) <= usableH;
  let rowsUsed = rows;
  let measuredRows = measureRows(rows, cells);
  if (mode === 'unplaced' && rows > 1 && !rowsFit(measuredRows.axis)) {
    if (gap < 0 || items.some((item) => item.collapse !== undefined)) {
      // A spanning open pane can free a held rail, and negative gaps can
      // overlap tracks. Either can make a longer prefix smaller.
      do {
        rowsUsed--;
        measuredRows = measurePrefix(rowsUsed);
      } while (rowsUsed > 1 && !rowsFit(measuredRows.axis));
    } else {
      // Without collapse, each added row can only increase the required
      // extent. Find the last fitting prefix using only its own floors.
      let best = 1;
      let lo = 2;
      let hi = rows - 1;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (rowsFit(measurePrefix(mid).axis)) {
          best = mid;
          lo = mid + 1;
        } else hi = mid - 1;
      }
      rowsUsed = best;
      measuredRows = measurePrefix(best);
    }
    dropRowsFrom(rowsUsed);
  }
  const { held: heldRows, minimum: floorH, tracks: rowTracks } = measuredRows;
  let y = measuredRows.axis;
  const fixedRowGaps = heldSpanGaps(items, cells, 'rows', heldRows);
  const rise = justifyColumns(
    cfg.align,
    usableH - y.length(0, y.count),
    y.count,
    activeGaps(y.count, heldRows, fixedRowGaps),
  );
  if (rise.offset !== 0 || rise.extra !== 0)
    y = measuredRows.draw(padding + rise.offset, rise.extra, fixedRowGaps);
  const minH = fixed.h ?? floorH;
  const pixelRowCap =
    mode === 'unplaced' && (rowsUsed < rows || (y.uniform && minH + gap > 0))
      ? rowsUsed < rows
        ? rowsUsed
        : Math.max(1, Math.floor((usableH + gap) / (minH + gap)))
      : undefined;
  const spanRowCap = rowCap === undefined ? pixelRowCap : Math.min(rowCap, pixelRowCap ?? rowCap);

  const listedCols = listedTracks(cfg, 'cols');
  const floorW = floor('w');
  const colTracks = listedCols ? resolveTracks(listedCols, cols, fixed.w, 'cols') : undefined;
  const colSizes = colTracks ? trackSizes(colTracks, usableW, gap, floorW) : undefined;
  const cellW = fixed.w ?? Math.max((usableW - gap * (cols - 1)) / cols, floorW);
  const heldCols = heldTracks(items, cells, 'cols', cols, gap);
  const fixedColGaps = heldSpanGaps(items, cells, 'cols', heldCols);
  const axisX = (origin: number, extra: number) =>
    heldCols
      ? heldAxis(heldCols, colTracks, fixed.w, usableW, gap, floorW, origin, extra, fixedColGaps)
      : colSizes
        ? listedAxis(colSizes, gap, origin, extra)
        : uniformAxis(cols, cellW, gap, origin, extra);
  const plain = axisX(padding, 0);
  const used = usedCols(cells);
  const spread = justifyColumns(
    cfg.justify,
    usableW - plain.length(0, used),
    used,
    activeGaps(used, heldCols, fixedColGaps),
  );
  const x =
    spread.offset === 0 && spread.extra === 0
      ? plain
      : axisX(padding + spread.offset, spread.extra);

  return {
    cols,
    rowCap,
    itemCap,
    cells,
    unplaced,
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
    excessW: Math.max(0, plain.length(0, cols) - usableW),
    excessH: Math.max(0, y.length(0, y.count) - usableH),
  };
}
