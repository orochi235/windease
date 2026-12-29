import type { LayoutItem, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import type { ReservedCell } from '../cell-packer.js';
import { byCapacityPriority, explicitCell, explicitReach, reserveCells } from './cells.js';
import type { GridConfig } from './config.js';
import { drawnRows, fitCols, readDims, requestedArea, resolveDims } from './dims.js';

/**
 * Cols, rows and cell reservations — the whole tiling, which grid derives from
 * the item count, their spans and the config alone. The container enters only
 * to count how many fixed-width cells fit across it, and under
 * `orientation: 'fit'` to choose the count that makes the cells biggest;
 * otherwise it just divides the result into cells. `layout`, `gridGeometry` and the
 * public `gridTiling` all resolve dimensions through this, so the three cannot
 * disagree about which item is in which cell.
 */
export function resolveTiling(
  items: LayoutItem[],
  cfg: GridConfig,
  container?: Size,
  settledCols?: number,
): {
  cols: number;
  rows: number;
  rowCap: number | undefined;
  itemCap: number;
  cells: Map<string, ReservedCell>;
} {
  const dims = readDims(cfg);
  const fill = cfg.fill ?? true;
  const fit = settledCols ?? fitCols(cfg, dims, container);
  const resolved =
    fit !== undefined
      ? { cols: fit, rowCap: dims.rows ?? dims.maxRows, colLimit: fit }
      : resolveDims(items, dims, fill, cfg.orientation ?? 'wide', cfg, container);
  const { rowCap, colLimit } = resolved;
  const compact = cfg.compact === 'up';
  const displace = cfg.drop?.cell === 'displace';
  const reachRowCap = compact ? undefined : rowCap;
  let explicitCols = explicitReach(items, reachRowCap);
  let cols = Math.min(colLimit, Math.max(resolved.cols, explicitCols));
  const itemCap = dims.maxItems ?? Number.POSITIVE_INFINITY;
  const columnMajor = cfg.flow === 'column';

  // Two passes: the first (priority order — pins win the capacity race)
  // decides *which* items survive; the second (childOrder) assigns actual
  // cells, so position among the survivors never depends on pin status.
  const order = byCapacityPriority(items);
  let priorityPlaced = reserveCells(
    order,
    cols,
    rowCap,
    itemCap,
    compact,
    items,
    columnMajor,
    displace,
  );

  // Area set the starting width; fragmentation can need more. Beyond the
  // rightmost explicit block there is room to lay every flowing item side by side.
  let lost = 0;
  for (const item of items) if (!priorityPlaced.has(item.id) && explicitCell(item)) lost++;
  // Preserve explicit panes' priority at admission, then discard width
  // requested by rejected panes if narrowing preserves that admission.
  if (lost > 0 && cols > resolved.cols) {
    const survivors = items.filter(({ id }) => priorityPlaced.has(id));
    const admittedReach = explicitReach(survivors, reachRowCap);
    const narrower = Math.max(resolved.cols, admittedReach);
    if (narrower < cols) {
      const placed = reserveCells(
        order,
        narrower,
        rowCap,
        itemCap,
        compact,
        items,
        columnMajor,
        displace,
      );
      if (placed.size === priorityPlaced.size && survivors.every(({ id }) => placed.has(id))) {
        cols = narrower;
        explicitCols = admittedReach;
        priorityPlaced = placed;
      }
    }
  }
  const want = Math.min(items.length - lost, itemCap);
  if (rowCap !== undefined && priorityPlaced.size < want && cols < colLimit) {
    const flowing = items.filter((item) => !explicitCell(item));
    const widths = explicitCols + requestedArea(flowing, dims.maxCols, 1);
    const ceiling = Math.min(colLimit, Math.max(cols, widths));
    const from = cols;
    while (priorityPlaced.size < want && cols < ceiling) {
      // A failed pane may reuse holes once a single column is added.
      cols++;
      priorityPlaced = reserveCells(
        order,
        cols,
        rowCap,
        itemCap,
        compact,
        items,
        columnMajor,
        displace,
      );
    }
    trace(
      'layout',
      `grid: grew ${from} → ${cols} cols to place ${priorityPlaced.size}/${want} in ${rowCap} rows`,
    );
  }

  const survivors = items.filter((it) => priorityPlaced.has(it.id));
  let cells = reserveCells(
    survivors,
    cols,
    rowCap,
    survivors.length,
    compact,
    survivors,
    columnMajor,
    displace,
  );
  // A big pin can fit only where pin-first order put it; never drop a survivor
  // for the sake of childOrder positions.
  if (cells.size < survivors.length) {
    trace(
      'layout',
      `grid: childOrder placed ${cells.size}/${survivors.length} survivors, keeping priority cells`,
    );
    cells = priorityPlaced;
  }

  let usedRows = 1;
  for (const cell of cells.values()) usedRows = Math.max(usedRows, cell.row + cell.rows);
  const rows = drawnRows(usedRows, fill ? undefined : rowCap);

  return { cols, rows, rowCap, itemCap, cells };
}

/**
 * The tiling `options` produces for `items`: how many columns and rows.
 * Pass `container` when a fixed `cell.w` determines the column count or
 * when `orientation: 'fit'` compares candidate cell sizes. Without a
 * container, those configurations fall back to auto-balancing. A host that sizes a grid from its content — rows
 * times a row height it chooses itself — reads the counts here instead of
 * laying out at a throwaway height and inverting the cell arithmetic to
 * recover them. Grid has no opinion about row height, so it reports counts
 * and not an extent.
 *
 * If you derive the viewport height from the row count with `orientation: 'fit'`,
 * pass the returned `cols` to the layout config to preserve the tiling. A fixed
 * `cell.w` determines columns from width alone.
 *
 * Empty `items` tiles to `0 x 0`, so a content-sized host gets a zero height
 * rather than one empty row.
 *
 * @group Strategies
 */
export function gridTiling(
  items: LayoutItem[],
  options: Record<string, unknown> = {},
  container?: Size,
): { cols: number; rows: number } {
  if (items.length === 0) {
    readDims(options as GridConfig);
    return { cols: 0, rows: 0 };
  }
  const { cols, rows } = resolveTiling(items, options as GridConfig, container);
  return { cols, rows };
}
