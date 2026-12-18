import type { LayoutItem } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { byCapacityPriority, clampSpan, explicitCell, orderedCompactCells } from './cells.js';
import type { GridConfig } from './config.js';
import { readDims, requestedArea } from './dims.js';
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
): boolean {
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
      if (area <= space) return true;
      if (area > space + unsure) return false;
      const fits = resolveTiling(items, cfg).cells.has(sourceId);
      trace('layout', `grid: ${sourceId} is over by area; packing ${fits ? 'fits' : 'refuses'} it`);
      return fits;
    }
    if (area > space) continue;
    space -= area;
    if (area > 1) unsure += area;
  }
  return false;
}

export function fitsCapacity(cfg: GridConfig, items: LayoutItem[], sourceId?: string): boolean {
  const dims = readDims(cfg);
  if (dims.maxItems !== undefined && items.length > dims.maxItems) return false;
  const colLimit = dims.cols ?? dims.maxCols;
  const rowCap = dims.rows ?? dims.maxRows;
  if (colLimit === undefined || rowCap === undefined) return true;
  if (cfg.compact === 'up' && sourceId !== undefined && items.some(({ id }) => id === sourceId)) {
    return fitsCompactArrival(cfg, items, colLimit, rowCap, sourceId);
  }
  // Compare area without running the full packer on every hover.
  // Flow fragmentation is resolved by layout.
  return (
    requestedArea(items, colLimit, rowCap, cfg.compact === 'up' ? 'compact' : true) <=
    colLimit * rowCap
  );
}
