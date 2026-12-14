import type { LayoutItem, Size } from '../../layout-types.js';
import type { ReservedCell } from '../cell-packer.js';
import {
  type Axis,
  activeGaps,
  heldAxis,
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
  const floor = (axis: 'w' | 'h') => {
    let size = 0;
    if (mode !== 'squeeze') {
      for (const item of items)
        if (cells.has(item.id)) size = Math.max(size, item.hints?.minSize?.[axis] ?? 0);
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
  let rowsUsed = rows;
  let rowTracks = listedRows ? resolveTracks(listedRows, rows, fixed.h, 'rows') : undefined;
  let heldRows = heldTracks(items, cells, 'rows', rows, gap);
  let floorH = floor('h');
  const axisY = (origin: number, extra: number) =>
    heldRows
      ? heldAxis(heldRows, rowTracks, fixed.h, usableH, gap, floorH, origin, extra)
      : rowTracks
        ? listedAxis(trackSizes(rowTracks, usableH, gap, floorH), gap, origin, extra)
        : uniformAxis(
            rowsUsed,
            fixed.h ?? Math.max((usableH - gap * (rowsUsed - 1)) / rowsUsed, floorH),
            gap,
            origin,
            extra,
          );
  let y = axisY(padding, 0);
  while (mode === 'unplaced' && rowsUsed > 1 && y.length(0, rowsUsed) > usableH) {
    // Size collapsed tracks before filtering at the bottom edge. Keep at
    // least one row's geometry, then remove every pane crossing the cutoff.
    let fit = 0;
    while (fit < rowsUsed - 1 && y.length(0, fit + 1) <= usableH) fit++;
    rowsUsed = Math.max(1, fit);
    dropRowsFrom(rowsUsed);
    rowTracks = rowTracks?.slice(0, rowsUsed);
    heldRows = heldTracks(items, cells, 'rows', rowsUsed, gap);
    floorH = floor('h');
    y = axisY(padding, 0);
  }
  const rise = justifyColumns(
    cfg.align,
    usableH - y.length(0, y.count),
    y.count,
    activeGaps(y.count, heldRows),
  );
  if (rise.offset !== 0 || rise.extra !== 0) y = axisY(padding + rise.offset, rise.extra);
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
  const axisX = (origin: number, extra: number) =>
    heldCols
      ? heldAxis(heldCols, colTracks, fixed.w, usableW, gap, floorW, origin, extra)
      : colSizes
        ? listedAxis(colSizes, gap, origin, extra)
        : uniformAxis(cols, cellW, gap, origin, extra);
  const plain = axisX(padding, 0);
  const used = usedCols(cells);
  const spread = justifyColumns(
    cfg.justify,
    usableW - plain.length(0, used),
    used,
    activeGaps(used, heldCols),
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
