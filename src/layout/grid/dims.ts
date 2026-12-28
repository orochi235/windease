import { WindeaseError } from '../../errors.js';
import type { LayoutItem, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { readCount, selectByCapacity } from '../capacity.js';
import type { ReservedCell } from '../cell-packer.js';
import { PACK_EPSILON } from '../pack.js';
import { placementOf } from '../placement-of.js';
import {
  byCapacityPriority,
  explicitCell,
  explicitReach,
  reserveCells,
  wholeSpan,
} from './cells.js';
import type { GridConfig } from './config.js';

/** The positive, finite axes of `cfg.cell`, which are the ones that are fixed. */
export function fixedCell(cfg: GridConfig): { w: number | undefined; h: number | undefined } {
  const read = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
  return { w: read(cfg.cell?.w), h: read(cfg.cell?.h) };
}

/** Whether a grid can choose a different column count once its viewport is known. */
export function gridUsesViewportForColumns(cfg: GridConfig): boolean {
  if (readCount(cfg.cols) !== undefined || listedColumns(cfg) !== undefined) return false;
  if (fixedCell(cfg).w !== undefined) return true;
  return (
    cfg.orientation === 'fit' &&
    readCount(cfg.rows) === undefined &&
    (cfg.fill !== false || readCount(cfg.maxCols) === undefined)
  );
}

function listedColumns(cfg: GridConfig): number | undefined {
  const listed = cfg.tracks?.cols;
  return Array.isArray(listed) && listed.length > 0 ? listed.length : undefined;
}

/**
 * The column count a fixed cell width fits across the container, capped by
 * `maxCols`. Undefined when columns are not derived from the width: `cols` is
 * set, the width isn't fixed, or there is no container to fit into.
 */
export function fitCols(
  cfg: GridConfig,
  dims: GridDims,
  container: Size | undefined,
): number | undefined {
  if (dims.cols !== undefined) return undefined;
  const w = fixedCell(cfg).w;
  if (w === undefined) return undefined;
  if (!container) {
    trace('layout', 'grid: cell.w without cols needs a container to fit columns; auto-balancing');
    return undefined;
  }
  const gap = cfg.gap ?? 0;
  const usableW = container.w - 2 * (cfg.padding ?? 0);
  const stride = w + gap;
  // With full overlap, fitting to width cannot determine a column count.
  const fit = stride > 0 ? Math.max(1, Math.floor((usableW + gap + PACK_EPSILON) / stride)) : 1;
  return dims.maxCols !== undefined ? Math.min(fit, dims.maxCols) : fit;
}

/** The numeric keys grid reads, each a whole count of at least 1 — or
 *  undefined when absent or not finite, so a NaN or Infinity reads as unset. */
interface GridDims {
  cols: number | undefined;
  rows: number | undefined;
  maxCols: number | undefined;
  maxRows: number | undefined;
  maxItems: number | undefined;
}

/** The dimensions a config states, without the caps an explicit dimension overrides. */
function statedDims(cfg: GridConfig): GridDims {
  const read = (key: keyof GridDims): number | undefined => {
    const v = cfg[key];
    const n = readCount(v);
    if (n === undefined && v !== undefined) trace('layout', `grid: config ${key} is ${v}, ignored`);
    return n;
  };
  const cols = read('cols');
  const rows = read('rows');
  const dims: GridDims = {
    cols: cols ?? listedColumns(cfg),
    rows: cols === undefined ? rows : undefined,
    maxCols: read('maxCols'),
    maxRows: read('maxRows'),
    maxItems: read('maxItems'),
  };
  if (dims.cols !== undefined) dims.maxCols = undefined;
  if (dims.rows !== undefined) dims.maxRows = undefined;
  return dims;
}

/** The caps that limit this grid. `maxItems` cannot join either of the others. */
export function activeCaps(cfg: GridConfig): ('maxCols' | 'maxRows')[] {
  const dims = statedDims(cfg);
  return (['maxCols', 'maxRows'] as const).filter((key) => dims[key] !== undefined);
}

export function readDims(cfg: GridConfig): GridDims {
  const dims = statedDims(cfg);
  if (dims.maxItems !== undefined && (dims.maxCols !== undefined || dims.maxRows !== undefined)) {
    throw new WindeaseError(
      'invalid-grid-config',
      'gridStrategy: maxItems is mutually exclusive with maxCols/maxRows',
    );
  }
  return dims;
}

/** Cells `items` ask for, with spans clamped to whichever bounds are known. */
export function requestedArea(
  items: LayoutItem[],
  colLimit: number | undefined,
  rowCap: number | undefined,
  clipCells: boolean | 'compact' = false,
): number {
  let sum = 0;
  const capacity =
    clipCells && colLimit !== undefined && rowCap !== undefined ? colLimit * rowCap : Infinity;
  const claimed =
    clipCells === true
      ? { spans: [] as ReservedCell[], units: new Map<number, Set<number>>() }
      : undefined;
  for (const item of items) {
    const span = placementOf(item).span;
    const at = clipCells ? explicitCell(item) : undefined;
    const width = colLimit === undefined ? undefined : Math.max(0, colLimit - (at?.col ?? 0));
    const height =
      rowCap === undefined
        ? undefined
        : Math.max(0, rowCap - (clipCells === 'compact' ? 0 : (at?.row ?? 0)));
    if (width === 0 || height === 0) continue;
    const cols = wholeSpan(span?.cols, width, item.id, 'cols');
    const rows = wholeSpan(span?.rows, height, item.id, 'rows');
    if (claimed && at) {
      const right = at.col + cols;
      const bottom = at.row + rows;
      const spansOverlap = claimed.spans.some(
        (cell) =>
          at.col < cell.col + cell.cols &&
          cell.col < right &&
          at.row < cell.row + cell.rows &&
          cell.row < bottom,
      );
      if (spansOverlap) continue;
      if (cols === 1 && rows === 1) {
        const row = claimed.units.get(at.row) ?? new Set<number>();
        if (row.has(at.col)) continue;
        row.add(at.col);
        claimed.units.set(at.row, row);
      } else {
        // Visit only previously claimed units, however tall or wide this span is.
        let unitsOverlap = false;
        for (const [y, row] of claimed.units) {
          if (y < at.row || y >= bottom) continue;
          for (const x of row) {
            if (x >= at.col && x < right) {
              unitsOverlap = true;
              break;
            }
          }
          if (unitsOverlap) break;
        }
        if (unitsOverlap) continue;
        claimed.spans.push({ ...at, cols, rows });
      }
    }
    sum += cols * rows;
    if (sum > capacity) return sum;
  }
  return sum;
}

/**
 * The column count that makes the biggest square cell for `container`, which
 * is what `orientation: 'fit'` asks for.
 *
 * The score is a cell's shorter side rather than its area: a 10x1 cell has the
 * area of a 3x3 one and holds nothing. Strictly greater, so the fewest columns
 * that reach the best cell win — a tie between 3x4 and 4x3 in a square
 * container takes the narrower grid rather than letting the last pass decide.
 */
export function drawnRows(used: number, retained: number | undefined): number {
  return Math.max(used, retained ?? 0);
}

function fittedCols(
  items: LayoutItem[],
  container: Size,
  gap: number,
  padding: number,
  colLimit: number,
  cfg: GridConfig,
  retainedRows: number | undefined,
): number {
  const usableW = container.w - 2 * padding;
  const usableH = container.h - 2 * padding;
  const fixedHeight = fixedCell(cfg).h;
  const explicitWidth = explicitReach(items, undefined);
  const hasSpans = items.some((item) => placementOf(item).span !== undefined);
  const first = Math.max(1, Math.min(explicitWidth, colLimit));
  const flowWidth = items.reduce(
    (width, item) =>
      width +
      (explicitCell(item)
        ? 0
        : wholeSpan(placementOf(item).span?.cols, undefined, item.id, 'cols')),
    0,
  );
  const last = Math.max(first, Math.min(explicitWidth + flowWidth, colLimit));
  let best = first;
  let bestSide = -Infinity;
  let bestDifference = Infinity;
  for (let cols = first; cols <= last; cols++) {
    const width = (usableW - gap * (cols - 1)) / cols;
    // When width per column only decreases, no later candidate can improve this score.
    if (usableW + gap >= 0 && (fixedHeight === undefined ? width <= bestSide : width < bestSide))
      break;
    // A fixed row height scores the drawn cell without probing the row count.
    // On a tie, the narrower cell usually gets closer to square.
    if (fixedHeight !== undefined) {
      const side = Math.min(width, fixedHeight);
      const difference = Math.abs(width - fixedHeight);
      if (side > bestSide || (side === bestSide && difference < bestDifference)) {
        best = cols;
        bestSide = side;
        bestDifference = difference;
      }
      continue;
    }
    let rows = Math.ceil(items.length / cols);
    if (hasSpans || explicitWidth > 0 || cfg.flow === 'column') {
      const cells = reserveCells(
        items,
        cols,
        undefined,
        items.length,
        cfg.compact === 'up',
        items,
        cfg.flow === 'column',
        cfg.drop?.cell === 'displace',
      );
      rows = 1;
      for (const cell of cells.values()) rows = Math.max(rows, cell.row + cell.rows);
    }
    rows = drawnRows(rows, retainedRows);
    const side = Math.min(width, (usableH - gap * (rows - 1)) / rows);
    if (side > bestSide) {
      bestSide = side;
      best = cols;
    }
  }
  return best;
}

/**
 * The column count a layout starts from, the most it may grow to, and the row
 * cap. `colLimit` is Infinity when nothing caps the columns — a fixed `rows`
 * or a lone `maxRows` — so a grid whose rows are full grows sideways instead
 * of dropping items.
 */
export function resolveDims(
  items: LayoutItem[],
  dims: GridDims,
  fill: boolean,
  orientation: 'wide' | 'tall' | 'fit',
  cfg: GridConfig,
  container: Size | undefined,
): { cols: number; rowCap: number | undefined; colLimit: number } {
  const rowCap = dims.rows ?? dims.maxRows;
  if (dims.cols !== undefined) {
    return { cols: dims.cols, rowCap, colLimit: dims.cols };
  }
  const colLimit = dims.maxCols ?? Number.POSITIVE_INFINITY;
  // fill=false with max dimensions: lock to the full max grid.
  if (!fill && dims.maxCols !== undefined) return { cols: dims.maxCols, rowCap, colLimit };
  const eligible =
    rowCap === undefined || cfg.compact === 'up'
      ? items
      : items.filter((item) => (explicitCell(item)?.row ?? 0) < rowCap);
  const compact = cfg.compact === 'up';
  const countCapped =
    dims.maxItems !== undefined && eligible.length > dims.maxItems
      ? selectByCapacity(eligible, dims.maxItems).placed
      : eligible;
  let admitted = countCapped;
  if (((orientation === 'fit' && container) || rowCap !== undefined) && eligible.some(explicitCell)) {
    // Probe at a width that can fit every flow span beside the explicit
    // reservations, subject to the configured column limit.
    const flowing = eligible.filter((item) => !explicitCell(item));
    const width = Math.min(
      colLimit,
      explicitReach(eligible, compact ? undefined : rowCap) + requestedArea(flowing, undefined, 1),
    );
    const placed = reserveCells(
      byCapacityPriority(eligible),
      width,
      rowCap,
      dims.maxItems ?? Infinity,
      compact,
      eligible,
      cfg.flow === 'column',
      cfg.drop?.cell === 'displace',
    );
    admitted = eligible.filter(({ id }) => placed.has(id));
  }
  let cols = 1;
  if (dims.rows === undefined) {
    const count = admitted.length;
    const fitting = orientation === 'fit' && container !== undefined && count > 0;
    if (orientation === 'fit' && container === undefined) {
      trace('layout', "grid: orientation 'fit' needs a container; auto-balancing wide");
    }
    if (fitting) {
      cols = fittedCols(
        admitted,
        container,
        cfg.gap ?? 0,
        cfg.padding ?? 0,
        colLimit,
        cfg,
        fill ? undefined : rowCap,
      );
      trace('layout', `grid: fitted ${count} items to ${cols} cols`, {
        container,
      });
    } else {
      const root = Math.sqrt(countCapped.length);
      cols = orientation === 'tall' ? Math.floor(root) || 1 : Math.ceil(root);
    }
  }
  if (rowCap !== undefined) {
    const area = requestedArea(
      admitted,
      dims.maxCols,
      rowCap,
      compact ? 'compact' : true,
    );
    cols = Math.max(cols, Math.ceil(area / rowCap));
  }
  return { cols: Math.max(1, Math.min(colLimit, cols)), rowCap, colLimit };
}
