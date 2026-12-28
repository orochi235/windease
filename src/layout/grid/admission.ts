import type { LayoutItem } from '../../layout-types.js';
import { placementOf } from '../placement-of.js';
import {
  byCapacityPriority,
  clampSpan,
  explicitCell,
  orderedCompactCells,
  wholeSpan,
} from './cells.js';
import type { GridConfig } from './config.js';
import { readDims, requestedArea } from './dims.js';
import type { GridGeometry } from './geometry.js';
import { resolveTiling } from './tiling.js';

/**
 * Whether the incoming pane has room after the compact residents ahead of it.
 * The skyline settles explicit cells exactly. Flowing panes are counted by area,
 * and one wider or taller than a cell may have no hole its shape fits, so a
 * refusal that rests on such a pane is settled by the packer.
 */
function fitsCompactArrival(
  cfg: GridConfig,
  items: LayoutItem[],
  cols: number,
  rowCap: number,
  sourceId: string,
): boolean | undefined {
  const skyline = new Map<number, number>();
  let space = cols * rowCap;
  const displace = cfg.drop?.cell === 'displace';
  for (const { item, col } of orderedCompactCells(items, cols, false, displace)) {
    const span = clampSpan(item, cols - col, rowCap);
    let top = 0;
    for (let x = col; x < col + span.cols; x++) top = Math.max(top, skyline.get(x) ?? 0);
    const bottom = top + span.rows;
    if (item.id === sourceId) return bottom <= rowCap;
    if (bottom > rowCap) continue;
    for (let x = col; x < col + span.cols; x++) skyline.set(x, bottom);
    space -= span.cols * span.rows;
  }
  // Cells charged to flowing spans, which may turn out not to be placed.
  let unsure = 0;
  for (const item of byCapacityPriority(items)) {
    if (explicitCell(item)) continue;
    const { cols: width, rows: height } = clampSpan(item, cols, rowCap);
    const area = width * height;
    if (item.id === sourceId) {
      if (area > space + unsure) return false;
      return area === 1 && area <= space ? true : undefined;
    }
    if (area > space) continue;
    space -= area;
    if (area > 1) unsure += area;
  }
  return false;
}

/** A packing probe admits an arrival only when existing placements survive. */
function fitsPackedArrival(cfg: GridConfig, items: LayoutItem[], sourceId: string): boolean {
  const placed = resolveTiling(items, cfg).cells;
  if (!placed.has(sourceId)) return false;
  const residents = items.filter(({ id }) => id !== sourceId);
  if (placed.size === items.length) return true;
  for (const id of resolveTiling(residents, cfg).cells.keys()) {
    if (!placed.has(id)) return false;
  }
  return true;
}

/** An explicit arrival must neither lose its reservation nor displace one. */
function fitsReservation(
  items: LayoutItem[],
  source: LayoutItem,
  cols: number | undefined,
  rows: number | undefined,
): boolean {
  const at = explicitCell(source);
  if (!at) return true;
  if ((cols !== undefined && at.col >= cols) || (rows !== undefined && at.row >= rows)) {
    return false;
  }
  const span = clampSpan(
    source,
    cols === undefined ? undefined : cols - at.col,
    rows === undefined ? undefined : rows - at.row,
  );
  for (const item of items) {
    if (item === source) continue;
    const other = explicitCell(item);
    if (
      !other ||
      (cols !== undefined && other.col >= cols) ||
      (rows !== undefined && other.row >= rows) ||
      other.col >= at.col + span.cols ||
      other.row >= at.row + span.rows
    )
      continue;
    const extent = clampSpan(
      item,
      cols === undefined ? undefined : cols - other.col,
      rows === undefined ? undefined : rows - other.row,
    );
    if (at.col < other.col + extent.cols && at.row < other.row + extent.rows) return false;
  }
  return true;
}

export function fitsCapacity(
  cfg: GridConfig,
  items: LayoutItem[],
  sourceId?: string,
  reorder?: boolean,
): boolean {
  const dims = readDims(cfg);
  const overCap = dims.maxItems !== undefined && items.length > dims.maxItems;
  if (overCap && (!reorder || sourceId === undefined)) return false;
  const colLimit = dims.cols ?? dims.maxCols;
  const rowCap = dims.rows ?? dims.maxRows;
  const compact = cfg.compact === 'up';
  const source = sourceId === undefined ? undefined : items.find(({ id }) => id === sourceId);
  if (reorder && source && overCap) return resolveTiling(items, cfg).cells.has(source.id);
  if (source && !reorder && !compact && !fitsReservation(items, source, colLimit, rowCap)) {
    return false;
  }
  // A same-parent wrap removes the source from the grid's prospective row.
  // Its replacement still has to fit the physical grid bounds.
  if (colLimit === undefined || rowCap === undefined) return true;
  if (source && compact && !reorder) {
    return (
      fitsCompactArrival(cfg, items, colLimit, rowCap, source.id) ??
      fitsPackedArrival(cfg, items, source.id)
    );
  }
  const fitsByArea =
    requestedArea(items, colLimit, rowCap, compact ? 'compact' : true) <= colLimit * rowCap;
  if (!source) return fitsByArea;
  if (reorder) return fitsByArea || resolveTiling(items, cfg).cells.has(source.id);
  const hasFlowSpan = (item: LayoutItem) => {
    if (explicitCell(item)) return false;
    const span = clampSpan(item, colLimit, rowCap);
    return span.cols > 1 || span.rows > 1;
  };
  // Source-free queries and ordinary unit arrivals can use the area estimate.
  if (fitsByArea ? hasFlowSpan(source) : items.some(hasFlowSpan)) {
    return fitsPackedArrival(cfg, items, source.id);
  }
  return fitsByArea;
}

/** Cell arrivals must land without clipping a strict span or evicting a visible resident. */
export function fitsCellDrop(
  cfg: GridConfig,
  candidate: LayoutItem,
  trial: GridGeometry,
  residents: GridGeometry['cells'],
  items: LayoutItem[],
): boolean {
  const placed = trial.cells.get(candidate.id);
  if (!placed) return false;
  if (cfg.drop?.fit === 'refuse') {
    const span = placementOf(candidate).span;
    if (
      !(
        placed.cols >=
          wholeSpan(
            span?.cols,
            span?.cols === Infinity ? trial.cols : undefined,
            candidate.id,
            'cols',
          ) &&
        placed.rows >=
          wholeSpan(
            span?.rows,
            span?.rows === Infinity ? trial.rowCap : undefined,
            candidate.id,
            'rows',
          )
      )
    )
      return false;
  }
  for (const id of residents.keys()) {
    if (!trial.cells.has(id)) return false;
  }
  if (cfg.compact === 'up' && cfg.drop?.cell !== 'displace') {
    for (const item of items) {
      if (item.id === candidate.id || !explicitCell(item)) continue;
      const current = residents.get(item.id);
      if (current && trial.cells.get(item.id)!.row > current.row) return false;
    }
  }
  return true;
}
