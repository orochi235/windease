import { MIN_NAVIGABLE_PX } from '../../focus/minimum-extent.js';
import type {
  LayoutCell,
  LayoutDropCell,
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  Size,
} from '../../layout-types.js';
import type { ReservedCell } from '../cell-packer.js';
import { listOfAny } from '../config-check.js';
import { type GeometryHooks, GRID_CELLS, GRID_TRACK_PROPOSAL } from '../geometry-hooks.js';
import { CELL_DROP_ORDER, type CellDropOrder, withPreviewCell } from '../preview-items.js';
import { fitsCapacity, fitsCellDrop } from './admission.js';
import { gridCellHeld, heldTracks, listedAxis, trackAt } from './axis.js';
import { cellPriority, clampSpan, explicitCell } from './cells.js';
import type { GridConfig } from './config.js';
import { fixedCell, gridUsesViewportForColumns } from './dims.js';
import { projectGridDrop } from './drop.js';
import { gridGeometry } from './geometry.js';
import { layoutGrid } from './layout.js';
import { dispatchGrid, gridTrackProposal } from './resize.js';
import { resolveTiling } from './tiling.js';
import { listedTracks, resolveTracks } from './tracks.js';

function declaredSmallAxis(
  cfg: GridConfig,
  axis: 'cols' | 'rows',
  count: number,
  collapsed: boolean,
) {
  const fixed = fixedCell(cfg)[axis === 'cols' ? 'w' : 'h'];
  const list = listedTracks(cfg, axis);
  if (!list && fixed === undefined) return undefined;
  const tracks = resolveTracks(list ?? [], count, fixed, axis);
  const gap = cfg.gap ?? 0;
  const alignment = axis === 'cols' ? cfg.justify : cfg.align;
  const canSpread = alignment === 'between' || alignment === 'evenly';
  const geometry = listedAxis(
    tracks.map((track) => ('px' in track ? track.px : 0)),
    gap,
    0,
    0,
  );
  return (start: number, span: number) => {
    if (span > 1 && (canSpread || (gap < 0 && collapsed))) return false;
    for (let i = start; i < start + span; i++) {
      const track = tracks[i];
      if (!track || 'share' in track) return false;
    }
    return geometry.length(start, span) < MIN_NAVIGABLE_PX;
  };
}

function declaredSmall(cfg: GridConfig, cols: number, rows: number, collapsed: boolean) {
  const smallX = declaredSmallAxis(cfg, 'cols', cols, collapsed);
  const smallY = declaredSmallAxis(cfg, 'rows', rows, collapsed);
  return (cell: ReservedCell) => smallX?.(cell.col, cell.cols) || smallY?.(cell.row, cell.rows);
}

function previewLayout(
  items: LayoutItem[],
  fallback: LayoutItem[],
  container: Size,
  cfg: GridConfig,
  preview: Pick<
    LayoutPreview,
    'insertId' | 'insertIndex' | 'insertOrder' | 'insertItem' | 'cell' | 'reorder' | 'split'
  >,
) {
  const projected = projectGridDrop(items, preview);
  const reorders = preview.reorder ?? items.some(({ id }) => id === preview.insertId);
  const fits = reorders || fitsCapacity(cfg, projected, preview.insertId);
  if (fits) {
    const geometry = preview.cell ? gridGeometry(projected, container, cfg) : undefined;
    const arrival = geometry && projected.find(({ id }) => id === preview.insertId);

    const result = layoutGrid(projected, container, cfg, true, geometry);
    if (
      preview.split ||
      (geometry && arrival
        ? fitsCellDrop(
            cfg,
            arrival,
            geometry,
            gridGeometry(fallback, container, cfg).cells,
            fallback,
          )
        : result.placements.has(preview.insertId))
    ) {
      return { ...result, accepted: true };
    }
  }
  return { ...layoutGrid(fallback, container, cfg, true), accepted: false };
}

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
export const gridStrategy: LayoutStrategy<void, string> & GeometryHooks<void> = {
  [GRID_CELLS]({ items, container, options }) {
    const { x, y } = gridGeometry(items, container, options as GridConfig);
    return {
      cols: x.count,
      rows: y.count,
      at: (col, row) => ({
        x: x.start(col),
        y: y.start(row),
        w: x.size(col),
        h: y.size(row),
        z: 0,
      }),
    };
  },
  name: 'grid',
  arranges: 'grid',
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
    cell: { w: 'number > 0', h: 'number > 0' },
    justify: ['start', 'center', 'end', 'between', 'evenly'],
    align: ['start', 'center', 'end', 'between', 'evenly'],
    tracks: { cols: listOfAny(), rows: listOfAny() },
    compact: ['up'],
  },
  configConflicts: [
    { kind: 'exclusive', keys: ['maxItems', 'maxCols'] },
    { kind: 'exclusive', keys: ['maxItems', 'maxRows'] },
    { kind: 'ignored', key: 'rows', when: ['cols'] },
    { kind: 'ignored', key: 'maxCols', when: ['cols', 'tracks.cols'] },
    { kind: 'ignored', key: 'maxRows', when: ['rows'] },
    { kind: 'ignored', key: 'orientation', when: ['cols', 'rows', 'tracks.cols', 'cell.w'] },
  ],
  canAccept(items, options, context): boolean {
    return fitsCapacity(options as GridConfig, items, context?.sourceId, context?.reorder);
  },
  shownChildren({ items, options, container }) {
    const cfg = options as GridConfig;
    const collapsed = items.some((item) => item.collapse !== undefined);
    if (
      !container &&
      gridUsesViewportForColumns(cfg) &&
      (cfg.rows !== undefined ||
        cfg.maxRows !== undefined ||
        collapsed ||
        items.some((item) => explicitCell(item) !== undefined))
    )
      return undefined;
    if (!container && cfg.overflowMode === 'unplaced') return undefined;
    if (!container) {
      const { cells, cols, rows } = resolveTiling(items, cfg);
      const small = declaredSmall(cfg, cols, rows, collapsed);
      const heldCols = collapsed
        ? heldTracks(items, cells, 'cols', cols, cfg.gap ?? 0)?.sizes
        : undefined;
      const heldRows = collapsed
        ? heldTracks(items, cells, 'rows', rows, cfg.gap ?? 0)?.sizes
        : undefined;
      const byId = heldCols || heldRows ? new Map(items.map((item) => [item.id, item])) : undefined;
      return [...cells]
        .filter(
          ([id, cell]) =>
            !small(cell) && (!byId || !gridCellHeld(byId.get(id)!, cell, heldCols, heldRows)),
        )
        .map(([id]) => id);
    }
    if (cfg.overflowMode !== 'unplaced' && !collapsed) {
      return [...resolveTiling(items, cfg, container).cells.keys()];
    }
    const { cells, heldCols, heldRows } = gridGeometry(items, container, cfg);
    if (!heldCols && !heldRows) return [...cells.keys()];
    const byId = new Map(items.map((item) => [item.id, item]));
    return [...cells]
      .filter(([id, cell]) => !gridCellHeld(byId.get(id)!, cell, heldCols, heldRows))
      .map(([id]) => id);
  },
  layout({ items, container, options, preview }): LayoutResult<string> {
    const cfg = options as GridConfig;
    if (!preview) return layoutGrid(items, container, cfg, false);
    if (preview.landed) {
      const result = layoutGrid(items, container, cfg, true);
      return { ...result, isPreview: result.placements.has(preview.insertId) };
    }
    const { originalCell } = preview;
    const fallback =
      preview.reorder === false
        ? items.filter((item) => item.id !== preview.insertId)
        : preview.cell && originalCell !== undefined
          ? items.map((item) =>
              item.id === preview.insertId ? withPreviewCell(item, originalCell) : item,
            )
          : items;
    const { accepted, ...result } = previewLayout(items, fallback, container, cfg, preview);
    return { ...result, isPreview: accepted };
  },

  cellAt(input) {
    const { items, container, options, point, sourceId, insertItem } = input;
    // Tracks come from the grid on screen; only occupancy forgets the source,
    // so it can drop onto a cell of its own.
    const cfg = options as GridConfig;
    const geom = gridGeometry(items, container, cfg);
    const col = trackAt(geom.x, point.x);
    const row = trackAt(geom.y, point.y);
    if (col === undefined || row === undefined) return undefined;
    const compact = cfg.compact === 'up';
    const resident = items.find((item) => item.id === sourceId);
    const source = resident ?? insertItem;
    // A compacted pane keeps its span as gravity picks its actual row.
    const availableRows = compact || geom.rowCap === undefined ? geom.rowCap : geom.rowCap - row;
    const span = source ? clampSpan(source, geom.cols - col, availableRows) : { cols: 1, rows: 1 };
    if (!source && !compact && geom.spanRowCap !== undefined && row >= geom.spanRowCap)
      return undefined;
    const strict = Boolean(source && cfg.drop?.fit === 'refuse');
    const cell: LayoutCell = { col, row };
    const overlaps = (c: { col: number; row: number; cols: number; rows: number }) =>
      col < c.col + c.cols &&
      c.col < col + (compact ? 1 : span.cols) &&
      row < c.row + c.rows &&
      c.row < row + (compact ? 1 : span.rows);
    const trialAt = (candidate: LayoutItem, target: LayoutDropCell = cell) =>
      gridGeometry(
        projectGridDrop(
          items,
          { insertId: candidate.id, insertItem: candidate, cell: target },
          (input as CellDropOrder)[CELL_DROP_ORDER],
        ),
        container,
        cfg,
      );
    const fitsTrial = (candidate: LayoutItem, trial: ReturnType<typeof gridGeometry>) =>
      fitsCellDrop(cfg, candidate, trial, geom.cells, items);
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
        const settled = resident
          ? resolveTiling(
              items.filter(({ id }) => id !== sourceId),
              cfg,
              container,
              geom.cols,
            ).cells.get(occupant.id)
          : placed;
        if (!settled) return undefined;
        const stated = explicitCell(occupant);
        cell.row = stated?.row ?? placed.row;
        const candidate = source ?? (sourceId === undefined ? undefined : { id: sourceId });
        if (!stated) {
          const target = { col, row: placed.row, flowBefore: occupant.id };
          if (!candidate) return target;
          const trial = trialAt(candidate, target);
          const landed = trial.cells.get(candidate.id);
          return fitsTrial(candidate, trial) &&
            landed?.row === settled.row &&
            landed.col === settled.col
            ? target
            : undefined;
        }
        if (!candidate) return cell;
        const landsAtTarget = () => {
          const trial = trialAt(candidate);
          const landed = trial.cells.get(candidate.id);
          if (!fitsTrial(candidate, trial)) return false;
          // Clicking inside a spanning block takes that block's leading row.
          return landed?.row === settled.row && landed.col === col;
        };
        if (landsAtTarget()) return cell;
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
    if (source && (strict || unplaced || boundedCompact || (compact && !displace))) {
      if (!fitsTrial(source, trialAt(source))) return undefined;
    }
    return cell;
  },

  [GRID_TRACK_PROPOSAL]: gridTrackProposal,
  dispatchAffordance: dispatchGrid,
};
