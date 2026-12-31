import type { Affordance, LayoutItem, LayoutResult, PlacedRect, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { placementOf } from '../placement-of.js';
import { gridCellHeld } from './axis.js';
import { explicitCell } from './cells.js';
import type { GridConfig } from './config.js';
import { readDims } from './dims.js';
import { type GridGeometry, gridGeometry } from './geometry.js';
import { spanLimits } from './resize.js';
import { trackSeams } from './seams.js';
import { stickCells } from './sticky.js';

/** Resolved flow of a placed grid, kept with the placements it describes. */
export const placedGridFlow = new WeakMap<
  ReadonlyMap<string, PlacedRect>,
  { preferred: 'x' | 'y'; tracks: number; gap: number; cells: GridGeometry['cells'] }
>();

/** Says why an explicit cell was ignored or went unplaced. Off the hot path:
 *  each branch only runs for an item holding a cell. */
function traceCells(
  items: LayoutItem[],
  { cells, cols, rowCap, pixelCulled }: GridGeometry,
  compact: boolean,
): void {
  for (const item of items) {
    const raw = placementOf(item).cell;
    if (!raw) continue;
    const at = explicitCell(item);
    if (!at) {
      trace(
        'layout',
        `grid: ${item.id} cell ${JSON.stringify(raw)} is not two non-negative numbers, ignored`,
      );
      continue;
    }
    if (cells.has(item.id)) continue;
    const where = `grid: ${item.id} cell (${at.col}, ${at.row})`;
    if (pixelCulled.has(item.id)) {
      trace('layout', `${where} exceeds the available height; unplaced`);
    } else if (at.col >= cols || (!compact && rowCap !== undefined && at.row >= rowCap)) {
      trace('layout', `${where} is outside the ${cols}×${rowCap ?? '∞'} grid; unplaced`);
    } else {
      trace('layout', `${where} collides with a cell already taken, or the grid is full; unplaced`);
    }
  }
}

/** Lay `items` out in the grid; a preview draws no resize handles. */
export function layoutGrid(
  items: LayoutItem[],
  container: Size,
  cfg: GridConfig,
  previewing: boolean,
  geometry?: GridGeometry,
): LayoutResult<string> {
  const placements = new Map<string, PlacedRect>();
  if (items.length === 0) {
    readDims(cfg);
    const empty: LayoutResult<string> = { placements, affordances: [] };
    return empty;
  }

  const geom = geometry ?? gridGeometry(items, container, cfg);
  const { cells, unplaced, x, y } = geom;
  traceCells(items, geom, cfg.compact === 'up');

  let left = 0;
  let top = 0;
  for (const item of items) {
    const cell = cells.get(item.id);
    if (!cell) continue;
    const columns = x.bounds(cell.col, cell.cols);
    const rows = y.bounds(cell.row, cell.rows);
    const rect: PlacedRect = {
      x: columns.start,
      y: rows.start,
      z: 0,
      w: x.uniform ? x.length(cell.col, cell.cols) : columns.end - columns.start,
      h: y.uniform ? y.length(cell.row, cell.rows) : rows.end - rows.start,
    };
    if (gridCellHeld(item, cell, geom.heldCols, geom.heldRows)) rect.collapsed = true;
    placements.set(item.id, rect);
    left = Math.max(left, -rect.x);
    top = Math.max(top, -rect.y);
  }

  const affordances: Affordance[] = [];
  if (cfg.resizable && !previewing) {
    if (geom.colTracks) affordances.push(...trackSeams(geom, 'cols', cfg));
    if (geom.rowTracks) affordances.push(...trackSeams(geom, 'rows', cfg));
    const limits = spanLimits(items, container, cfg, geom);
    for (const item of items) {
      const cell = cells.get(item.id);
      const rect = placements.get(item.id);
      if (!cell || !rect) continue;
      const colReach =
        !geom.colTracks && !geom.heldCols ? limits.max(item, 'cols', cell) : cell.cols;
      const rowReach =
        !geom.rowTracks && !geom.heldRows ? limits.max(item, 'rows', cell) : cell.rows;
      const colFloor =
        !geom.colTracks && !geom.heldCols ? limits.min(item, 'cols', cell) : cell.cols;
      const rowFloor =
        !geom.rowTracks && !geom.heldRows ? limits.min(item, 'rows', cell) : cell.rows;
      // Emit when the span can move at all, in either direction. Keying on
      // "a cell follows this one" instead would drop the handle from an item
      // spanning to the edge, leaving it grown with no way back.
      if (colReach > cell.cols || colFloor < cell.cols) {
        affordances.push({
          id: `resize-x-${item.id}`,
          kind: 'resize-x',
          rect: { x: rect.x + rect.w - 2, y: rect.y, z: 0, w: 4, h: rect.h },
          cursor: 'ew-resize',
          childId: item.id,
          affects: [item.id],
          bounds: {
            orientation: 'horizontal',
            valueNow: cell.cols,
            valueMin: colFloor,
            valueMax: colReach,
            atMin: cell.cols <= colFloor,
            atMax: cell.cols >= colReach,
            step: 1,
            pointerStep: Math.abs(x.uniform!.stride) || x.uniform!.size,
          },
        });
      }
      if (rowReach > cell.rows || rowFloor < cell.rows) {
        affordances.push({
          id: `resize-y-${item.id}`,
          kind: 'resize-y',
          rect: { x: rect.x, y: rect.y + rect.h - 2, z: 0, w: rect.w, h: 4 },
          cursor: 'ns-resize',
          childId: item.id,
          affects: [item.id],
          bounds: {
            orientation: 'vertical',
            valueNow: cell.rows,
            valueMin: rowFloor,
            valueMax: rowReach,
            atMin: cell.rows <= rowFloor,
            atMax: cell.rows >= rowReach,
            step: 1,
            pointerStep: Math.abs(y.uniform!.stride) || y.uniform!.size,
          },
        });
      }
    }
  }

  const columns = cfg.flow === 'column';
  placedGridFlow.set(placements, {
    preferred: columns ? 'y' : 'x',
    tracks: columns ? y.count : x.count,
    gap: cfg.gap ?? 0,
    cells,
  });
  const result: LayoutResult<string> = { placements, affordances };
  const sticky = stickCells(items, geom, placements, affordances);
  if (sticky.size > 0) result.sticky = sticky;
  if (geom.excessW > 0 || geom.excessH > 0 || left > 0 || top > 0) {
    result.overflow = {
      w: geom.excessW,
      h: geom.excessH,
      ...(left > 0 ? { left } : {}),
      ...(top > 0 ? { top } : {}),
    };
  }
  if (unplaced.length > 0) result.unplaced = unplaced;
  return result;
}
