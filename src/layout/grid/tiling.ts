import type { LayoutItem, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { isPinned } from '../capacity.js';
import type { ReservedCell } from '../cell-packer.js';
import { placementOf } from '../placement-of.js';
import { clampSpan, explicitCell, reserveCells, wholeSpan } from './cells.js';
import type { GridConfig } from './config.js';
import { fitCols, readDims, requestedArea, resolveDims } from './dims.js';

/** Pinned items win the capacity race, in childOrder; unpinned fill what's
 *  left, also in childOrder. Mirrors `selectByCapacity`'s priority, but
 *  drives cell reservation instead of a flat count. */
function byCapacityPriority(items: LayoutItem[]): LayoutItem[] {
  const pinned = items.filter(isPinned);
  if (pinned.length === 0) return items;
  const unpinned = items.filter((it) => !isPinned(it));
  return [...pinned, ...unpinned];
}

/** One past the rightmost column the explicit cells reach, spans included. */
function explicitReach(items: LayoutItem[], rowCap: number | undefined): number {
  let reach = 0;
  for (const item of items) {
    const at = explicitCell(item);
    if (at && (rowCap === undefined || at.row < rowCap))
      reach = Math.max(
        reach,
        at.col + wholeSpan(placementOf(item).span?.cols, undefined, item.id, 'cols'),
      );
  }
  return reach;
}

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
): {
  cols: number;
  rows: number;
  rowCap: number | undefined;
  itemCap: number;
  cells: Map<string, ReservedCell>;
} {
  const dims = readDims(cfg);
  const fill = cfg.fill ?? true;
  const fit = fitCols(cfg, dims, container);
  const resolved =
    fit !== undefined
      ? { cols: fit, rowCap: dims.rows ?? dims.maxRows, colLimit: fit }
      : resolveDims(items, dims, fill, cfg.orientation ?? 'wide', cfg, container);
  const { rowCap, colLimit } = resolved;
  const compact = cfg.compact === 'up';
  const displace = cfg.drop?.cell === 'displace';
  const explicitCols = explicitReach(items, compact ? undefined : rowCap);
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
  const want = Math.min(items.length - lost, itemCap);
  if (rowCap !== undefined && priorityPlaced.size < want && cols < colLimit) {
    const flowing = items.filter((item) => !explicitCell(item));
    const widths = explicitCols + requestedArea(flowing, dims.maxCols, 1);
    const ceiling = Math.min(colLimit, Math.max(cols, widths));
    const from = cols;
    while (priorityPlaced.size < want && cols < ceiling) {
      let short = want - priorityPlaced.size;
      let missing = 0;
      for (const item of order) {
        if (short === 0) break;
        if (priorityPlaced.has(item.id) || explicitCell(item)) continue;
        const span = clampSpan(item, cols, rowCap);
        missing += span.cols * span.rows;
        short--;
      }
      cols = Math.min(ceiling, cols + Math.max(1, Math.ceil(missing / rowCap)));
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
  const rows = !fill && rowCap !== undefined ? rowCap : usedRows;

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
