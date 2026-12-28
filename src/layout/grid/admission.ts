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
    // Flowing unit panes fill every available cell. A reorder that
    // overflows still needs packing to identify which pane lost its slot.
    if (!overCap && items.every((item) => !explicitCell(item) && !placementOf(item).span)) {
      if (colLimit === undefined || rowCap === undefined || items.length <= colLimit * rowCap)
        return true;
      if (!reorder) return false;
    }
    return reorder
      ? resolveTiling(items, cfg).cells.has(source.id)
      : fitsPackedArrival(cfg, items, source.id);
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
  residents?: GridGeometry['cells'],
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
  if (residents) {
    for (const id of residents.keys()) {
      if (!trial.cells.has(id)) return false;
    }
  }
  return true;
}
