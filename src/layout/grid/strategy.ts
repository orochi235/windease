import type { LayoutCell, LayoutResult, LayoutStrategy } from '../../layout-types.js';
import { placementOf } from '../placement-of.js';
import { withPreviewItem } from '../preview-items.js';
import { gridCellHeld, trackAt } from './axis.js';
import { cellPriority, clampSpan, explicitCell, wholeSpan } from './cells.js';
import type { GridConfig } from './config.js';
import { fitsCapacity } from './dims.js';
import { projectGridDrop } from './drop.js';
import { gridGeometry } from './geometry.js';
import { layoutGrid } from './layout.js';
import { dispatchGrid } from './resize.js';
import { resolveTiling } from './tiling.js';

/**
 * Lays children out in a grid, filling rows left to right by default. Config
 * takes `cols` / `rows`, `gap` and `padding`; capping either dimension makes
 * the overflow `unplaced` rather than shrinking cells.
 *
 * Reads `placement.span` for children that should cover several cells, and
 * `placement.cell` for children that sit at a given cell rather than where
 * the flow puts them. Celled children reserve their cells first; the rest
 * flow into the free cells in order. A cell that collides with one already
 * taken, or lies outside a capped grid, goes to `unplaced`.
 * @group Strategies
 */
export const gridStrategy: LayoutStrategy<void, string> = {
  name: 'grid',
  configSpec: {
    cols: 'number',
    rows: 'number',
    maxCols: 'number',
    maxRows: 'number',
    maxItems: 'number',
    fill: 'boolean',
    orientation: ['wide', 'tall', 'fit'],
    flow: ['row', 'column'],
    gap: 'number',
    padding: 'number',
    resizable: 'boolean',
    overflowMode: ['squeeze', 'scroll', 'unplaced'],
    cell: 'object',
    justify: ['start', 'center', 'end', 'between', 'evenly'],
    align: ['start', 'center', 'end', 'between', 'evenly'],
    tracks: 'object',
    compact: ['up'],
  },
  configConflicts: [
    { kind: 'exclusive', keys: ['maxItems', 'maxCols'] },
    { kind: 'exclusive', keys: ['maxItems', 'maxRows'] },
    { kind: 'ignored', key: 'rows', when: ['cols'] },
    { kind: 'ignored', key: 'maxCols', when: ['cols'] },
    { kind: 'ignored', key: 'maxRows', when: ['rows'] },
    { kind: 'ignored', key: 'orientation', when: ['cols', 'rows'] },
  ],
  canAccept(items, options): boolean {
    return fitsCapacity(options as GridConfig, items);
  },
  shownChildren({ items, options, container }) {
    const cfg = options as GridConfig;
    if (cfg.overflowMode !== 'unplaced' && !items.some((item) => item.collapse !== undefined)) {
      return [...resolveTiling(items, cfg, container).cells.keys()];
    }
    if (!container) {
      return cfg.overflowMode === 'unplaced'
        ? undefined
        : [...resolveTiling(items, cfg).cells.keys()];
    }
    const { cells, heldCols, heldRows } = gridGeometry(items, container, cfg);
    if (!heldCols && !heldRows) return [...cells.keys()];
    const byId = new Map(items.map((item) => [item.id, item]));
    return [...cells]
      .filter(([id, cell]) => !gridCellHeld(byId.get(id)!, cell, heldCols, heldRows))
      .map(([id]) => id);
  },
  getDropPreview({ items, container, options, insertIndex, insertId, insertItem, reorder, cell }) {
    const cfg = options as GridConfig;
    const spliced = withPreviewItem(items, {
      insertId,
      ...(insertIndex !== undefined ? { insertIndex } : {}),
      ...(insertItem ? { insertItem } : {}),
      ...(cell ? { cell } : {}),
    });
    const projected = projectGridDrop(spliced, { insertId, ...(cell ? { cell } : {}) });
    // A rejected drop still lays out the current grid, so the host can show
    // the rejection overlay against it.
    const accepted =
      (!cell && (reorder ?? items.some((item) => item.id === insertId))) ||
      fitsCapacity(cfg, projected);
    return { ...layoutGrid(accepted ? projected : items, container, cfg, true), accepted };
  },
  layout({ items, container, options, preview }): LayoutResult<string> {
    const cfg = options as GridConfig;
    const laid = preview ? projectGridDrop(items, preview) : items;
    const rejected = preview?.reorder === false && !fitsCapacity(cfg, laid);
    const rendered = rejected ? items.filter((item) => item.id !== preview.insertId) : laid;
    const result = layoutGrid(rendered, container, cfg, preview !== undefined);
    if (preview) result.isPreview = !rejected;
    return result;
  },

  cellAt({ items, container, options, point, sourceId, insertItem }) {
    // Tracks come from the grid on screen; only occupancy forgets the source,
    // so it can drop onto a cell of its own.
    const cfg = options as GridConfig;
    const geom = gridGeometry(items, container, cfg);
    const col = trackAt(geom.x, point.x);
    const row = trackAt(geom.y, point.y);
    if (col === undefined || row === undefined) return undefined;
    const compact = cfg.compact === 'up';
    const source = items.find((item) => item.id === sourceId) ?? insertItem;
    // A compacted pane keeps its span as gravity picks its actual row.
    const availableRows = compact || geom.rowCap === undefined ? geom.rowCap : geom.rowCap - row;
    const span = source ? clampSpan(source, geom.cols - col, availableRows) : { cols: 1, rows: 1 };
    if (!compact && geom.spanRowCap !== undefined && row + span.rows > geom.spanRowCap)
      return undefined;
    if (source && cfg.drop?.fit === 'refuse') {
      const requested = placementOf(source).span;
      const cols = wholeSpan(
        requested?.cols,
        requested?.cols === Infinity ? geom.cols : undefined,
        source.id,
        'cols',
      );
      const rows = wholeSpan(
        requested?.rows,
        requested?.rows === Infinity ? geom.rowCap : undefined,
        source.id,
        'rows',
      );
      if (span.cols < cols || span.rows < rows) return undefined;
    }
    const cell: LayoutCell = { col, row };
    const overlaps = (c: { col: number; row: number; cols: number; rows: number }) =>
      col < c.col + c.cols &&
      c.col < col + span.cols &&
      row < c.row + c.rows &&
      c.row < row + span.rows;
    const displace = compact && cfg.drop?.cell === 'displace';
    if (displace) {
      const priority = items.reduce((highest, item) => Math.max(highest, cellPriority(item)), 0);
      cell.priority = priority + 1;
      const occupant = items.find((item) => {
        if (item.id === sourceId) return false;
        const placed = geom.cells.get(item.id);
        return (
          placed &&
          col >= placed.col &&
          col < placed.col + placed.cols &&
          row >= placed.row &&
          row < placed.row + placed.rows
        );
      });
      const placed = occupant && geom.cells.get(occupant.id);
      if (occupant && placed) {
        const stated = explicitCell(occupant);
        cell.row = stated?.row ?? placed.row;
        const candidate = source ?? (sourceId === undefined ? undefined : { id: sourceId });
        if (!candidate) return cell;
        const landsAtTarget = () => {
          const projected = projectGridDrop(items, {
            insertId: candidate.id,
            insertItem: candidate,
            cell,
          });
          const landed = gridGeometry(projected, container, cfg).cells.get(candidate.id);
          // Clicking inside a spanning block takes that block's leading row.
          return landed?.row === placed.row && landed.col === col;
        };
        if (landsAtTarget()) return cell;
        if (!stated) return undefined;
        cell.before = occupant.id;
        return landsAtTarget() ? cell : undefined;
      }
    } else {
      for (const [id, c] of geom.cells) {
        if (id !== sourceId && overlaps(c)) return undefined;
      }
    }
    if (compact && !displace && source) {
      // Gravity orders panes by their stored row. Place the candidate after
      // earlier panes that share its columns, even if they have moved up.
      for (const item of items) {
        if (item.id === sourceId) continue;
        const placed = geom.cells.get(item.id);
        const stated = explicitCell(item);
        if (
          placed &&
          stated &&
          placed.row < row &&
          col < placed.col + placed.cols &&
          placed.col < col + span.cols
        ) {
          cell.row = Math.max(cell.row, stated.row + 1);
        }
      }
    }
    // Trial a bounded compact drop at the row gravity assigns. Also account
    // for tracks the current geometry has not drawn yet.
    const unplaced = cfg.overflowMode === 'unplaced';
    const boundedCompact = compact && (geom.rowCap !== undefined || unplaced);
    const createsTrackedRows = unplaced && geom.rowTracks && row + span.rows > geom.y.count;
    if (source && (boundedCompact || createsTrackedRows || (compact && !displace))) {
      const projected = projectGridDrop(items, { insertId: source.id, insertItem: source, cell });
      const trial = gridGeometry(projected, container, cfg);
      const landed = trial.cells.get(source.id);
      if (boundedCompact ? !landed : trial.pixelCulled.has(source.id)) return undefined;
      if (compact && !displace && landed?.row !== row) {
        for (const [id, c] of trial.cells) {
          if (id !== sourceId && overlaps(c)) return undefined;
        }
      }
    }
    return cell;
  },

  dispatchAffordance: dispatchGrid,
};
