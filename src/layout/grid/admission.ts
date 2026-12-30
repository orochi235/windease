import type { LayoutItem } from '../../layout-types.js';
import { placementOf } from '../placement-of.js';
import { explicitCell, wholeSpan } from './cells.js';
import type { GridConfig } from './config.js';
import { readDims, requestedArea } from './dims.js';
import type { GridGeometry } from './geometry.js';
import { resolveTiling } from './tiling.js';

/** A packing probe admits an arrival only when existing placements survive. */
function fitsPackedArrival(cfg: GridConfig, items: LayoutItem[], sourceId: string): boolean {
  const placed = resolveTiling(items, cfg).cells;
  if (!placed.has(sourceId)) return false;
  if (placed.size === items.length) return true;
  const residents = items.filter(({ id }) => id !== sourceId);
  for (const id of resolveTiling(residents, cfg).cells.keys()) {
    if (!placed.has(id)) return false;
  }
  return true;
}

/** With no count overflow, compact unit cells fill a column from its top. */
function fitsCompactColumns(items: LayoutItem[], cols: number, rows: number | undefined): boolean {
  if (rows === undefined) return items.every((item) => (explicitCell(item)?.col ?? 0) < cols);
  let columnLoads: Map<number, number> | undefined;
  for (const item of items) {
    if (placementOf(item).span) return false;
    const cell = explicitCell(item);
    if (!cell) continue;
    if (cell.col >= cols) return false;
    columnLoads ??= new Map();
    const load = (columnLoads.get(cell.col) ?? 0) + 1;
    if (load > rows) return false;
    columnLoads.set(cell.col, load);
  }
  return true;
}

function fitsPackedSource(
  cfg: GridConfig,
  items: LayoutItem[],
  sourceId: string,
  reorder: boolean | undefined,
): boolean {
  return reorder
    ? resolveTiling(items, cfg).cells.has(sourceId)
    : fitsPackedArrival(cfg, items, sourceId);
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
  const source = sourceId === undefined ? undefined : items.find(({ id }) => id === sourceId);
  if (source) {
    if (
      !overCap &&
      cfg.compact === 'up' &&
      dims.cols !== undefined &&
      (rowCap === undefined || items.length <= dims.cols * rowCap)
    )
      return (
        fitsCompactColumns(items, dims.cols, rowCap) ||
        fitsPackedSource(cfg, items, source.id, reorder)
      );
    let hasCells = false;
    const units =
      !overCap &&
      items.every((item) => {
        if (placementOf(item).span) return false;
        if (explicitCell(item)) hasCells = true;
        return true;
      });
    if (units && !hasCells) {
      if (colLimit === undefined || rowCap === undefined || items.length <= colLimit * rowCap)
        return true;
      if (!reorder) return false;
    }
    // With fixed columns and no gravity, distinct in-bounds unit cells all
    // reserve. Any remaining units can use the spare cells in either flow order.
    if (
      units &&
      hasCells &&
      cfg.compact !== 'up' &&
      dims.cols !== undefined &&
      rowCap !== undefined &&
      items.length <= dims.cols * rowCap &&
      requestedArea(items, dims.cols, rowCap, true) === items.length
    )
      return true;
    return fitsPackedSource(cfg, items, source.id, reorder);
  }
  // Source-free queries, including a wrap that replaces its source, have no
  // pane whose placement can be checked.
  if (colLimit === undefined || rowCap === undefined) return true;
  const mode = cfg.compact === 'up' ? 'compact' : true;
  return requestedArea(items, colLimit, rowCap, mode) <= colLimit * rowCap;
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
