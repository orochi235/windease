import type { LayoutItem } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { isPinned } from '../capacity.js';
import { CellPacker, type ReservedCell } from '../cell-packer.js';
import { placementOf } from '../placement-of.js';

/** An item's `placement.cell`, floored — or undefined when it has none, or
 *  one that isn't two finite, non-negative numbers. */
export function explicitCell(item: LayoutItem): { col: number; row: number } | undefined {
  const cell = placementOf(item).cell;
  if (!cell) return undefined;
  const { col, row } = cell;
  if (!Number.isFinite(col) || !Number.isFinite(row) || col < 0 || row < 0) return undefined;
  return { col: Math.floor(col), row: Math.floor(row) };
}

export function cellPriority(item: LayoutItem): number {
  const priority = placementOf(item).cell?.priority ?? 0;
  return Number.isFinite(priority) ? priority : 0;
}

/** One past the rightmost column the explicit cells reach, spans included. */
export function explicitReach(items: LayoutItem[], rowCap: number | undefined): number {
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

/** One span axis as a whole cell count: at least 1, at most `limit`. An
 *  infinite span fills a bounded axis; any other non-finite value reads as 1. */
export function wholeSpan(
  v: number | undefined,
  limit: number | undefined,
  id: string,
  axis: 'cols' | 'rows',
): number {
  if (v === undefined) return 1;
  if (!Number.isFinite(v)) {
    const clamped = v === Number.POSITIVE_INFINITY && limit !== undefined ? limit : 1;
    trace('layout', `grid: ${id} span.${axis} is ${v}, clamped to ${clamped}`);
    return clamped;
  }
  const n = Math.max(1, Math.floor(v));
  return limit !== undefined ? Math.min(n, limit) : n;
}

/** An item's span clamped so it never exceeds the grid's own dimensions. */
export function clampSpan(
  item: LayoutItem,
  cols: number,
  rowCap: number | undefined,
): { cols: number; rows: number } {
  const span = placementOf(item).span;
  return {
    cols: wholeSpan(span?.cols, cols, item.id, 'cols'),
    rows: wholeSpan(span?.rows, rowCap, item.id, 'rows'),
  };
}

/**
 * Reserves an explicitly celled item's block, its span clamped to the room
 * past its cell. False when the cell is outside the grid or collides.
 */
export function reserveExplicit(
  packer: CellPacker,
  item: LayoutItem,
  at: { col: number; row: number },
  placed: Map<string, ReservedCell>,
): boolean {
  const { cols, rowCap } = packer;
  if (at.col >= cols || (rowCap !== undefined && at.row >= rowCap)) return false;
  const span = clampSpan(item, cols - at.col, rowCap === undefined ? undefined : rowCap - at.row);
  if (!packer.reserve(at.col, at.row, span.cols, span.rows)) return false;
  placed.set(item.id, { ...at, ...span });
  return true;
}

/**
 * Walks `order` twice: first reserving each explicitly celled item's block,
 * then giving every other item the first free block its (clamped) span fits.
 * Items beyond `itemCap`, cells that collide or fall outside the grid, and
 * spans that can't fit before `rowCap` runs out are omitted. Under `compact`
 * the cells float up instead of holding their rows, and a collision pushes the
 * lower cell down rather than omitting it.
 */
export function reserveCells(
  order: LayoutItem[],
  cols: number,
  rowCap: number | undefined,
  itemCap: number,
  compact = false,
  childOrder = order,
  columnMajor = false,
  displace = false,
): Map<string, ReservedCell> {
  const packer = new CellPacker(cols, rowCap, columnMajor);
  const placed = new Map<string, ReservedCell>();
  const deferred: { item: LayoutItem; block: ReservedCell }[] = [];
  const placeFlow = (item: LayoutItem) => {
    if (explicitCell(item)) return;
    const span = clampSpan(item, cols, rowCap);
    const at = packer.place(span.cols, span.rows);
    if (at) placed.set(item.id, { ...at, ...span });
  };
  if (compact) {
    const prioritizePins = childOrder !== order && itemCap < order.length;
    const pins = prioritizePins
      ? order.filter((item) => {
          const cell = explicitCell(item);
          return isPinned(item) && (!cell || cell.col < cols);
        })
      : [];
    const selectedPins = pins.slice(0, itemCap);
    const selected = new Set(selectedPins.map(({ id }) => id));
    const flowSlots = selectedPins.filter((item) => !explicitCell(item)).length;
    const eligible =
      selectedPins.length < pins.length
        ? childOrder.filter((item) => !isPinned(item) || selected.has(item.id))
        : childOrder;
    compactCells(packer, eligible, itemCap - flowSlots, placed, prioritizePins, displace);
    if (flowSlots > 0 || eligible !== childOrder) {
      const flowed = new Set<string>();
      for (const item of pins) {
        if (placed.size >= itemCap) break;
        if (placed.has(item.id)) continue;
        placeFlow(item);
        if (placed.has(item.id)) flowed.add(item.id);
      }
      // A flow pin can take cells below an open hole. Retry explicit panes
      // against occupied cells without making that pin part of their skyline.
      if (placed.size < itemCap) {
        compactCells(packer, childOrder, itemCap, placed, prioritizePins, displace, flowed);
      }
    }
  } else if (childOrder !== order) {
    // Settle ownership of explicit cells in child order. Among feasible pins,
    // reserve the count budget in order before giving anyone a physical slot.
    const reservations = new Map<string, ReservedCell>();
    const probe = new CellPacker(cols, rowCap);
    for (const item of childOrder) {
      const at = explicitCell(item);
      if (at) reserveExplicit(probe, item, at, reservations);
    }
    const pins = order.filter(
      (item) => isPinned(item) && (!explicitCell(item) || reservations.has(item.id)),
    );
    const selected = new Set(pins.slice(0, itemCap).map(({ id }) => id));
    const flowSlots = [...selected].filter((id) => !reservations.has(id)).length;
    const reserveBlock = (item: LayoutItem, block: ReservedCell) => {
      if (packer.reserve(block.col, block.row, block.cols, block.rows)) placed.set(item.id, block);
    };
    for (const item of order) {
      if (placed.size >= itemCap) break;
      const block = reservations.get(item.id);
      if (!block) continue;
      if (selected.has(item.id) || (!isPinned(item) && placed.size < itemCap - flowSlots)) {
        reserveBlock(item, block);
      } else if (!isPinned(item)) deferred.push({ item, block });
    }
    for (const item of pins) {
      if (placed.size >= itemCap) break;
      if (placed.has(item.id)) continue;
      const block = reservations.get(item.id);
      if (block) reserveBlock(item, block);
      else placeFlow(item);
    }
    for (const { item, block } of deferred) {
      if (placed.size >= itemCap) break;
      reserveBlock(item, block);
    }
  } else {
    for (const item of order) {
      if (placed.size >= itemCap) break;
      const at = explicitCell(item);
      if (at) reserveExplicit(packer, item, at, placed);
    }
  }
  for (const item of order) {
    if (placed.size >= itemCap) break;
    if (!placed.has(item.id)) placeFlow(item);
  }
  return placed;
}

/** The explicit reservation order shared by packing and compact admission. */
function orderedCompactCells(
  order: LayoutItem[],
  cols: number,
  prioritizePins: boolean,
  displace: boolean,
) {
  const celled: { item: LayoutItem; col: number; row: number; index: number }[] = [];
  for (let index = 0; index < order.length; index++) {
    const item = order[index] as LayoutItem;
    const at = explicitCell(item);
    if (at && at.col < cols) celled.push({ item, ...at, index });
  }
  celled.sort((a, b) => {
    const priority = prioritizePins ? Number(isPinned(b.item)) - Number(isPinned(a.item)) : 0;
    const drop = displace ? cellPriority(b.item) - cellPriority(a.item) : 0;
    return priority || a.row - b.row || drop || a.col - b.col || a.index - b.index;
  });
  if (displace) {
    // A pointer may target one of several occupants with the same stored
    // row and priority. Place the drop immediately before that occupant.
    const anchored = celled
      .filter(({ item }) => placementOf(item).cell?.before !== undefined)
      .sort((a, b) => cellPriority(a.item) - cellPriority(b.item));
    for (const entry of anchored) {
      const before = placementOf(entry.item).cell?.before;
      const target = celled.find(
        (other) =>
          other.item.id === before &&
          other.row === entry.row &&
          (!prioritizePins || isPinned(other.item) === isPinned(entry.item)),
      );
      if (!target || target === entry) continue;
      celled.splice(celled.indexOf(entry), 1);
      celled.splice(celled.indexOf(target), 0, entry);
    }
  }
  return celled;
}

/** Pinned items win capacity in child order, followed by the unpinned items. */
export function byCapacityPriority(items: LayoutItem[]): LayoutItem[] {
  const pinned = items.filter(isPinned);
  if (pinned.length === 0) return items;
  return [...pinned, ...items.filter((item) => !isPinned(item))];
}

/** Check whether the incoming pane has room after the preceding compact residents.
 * The skyline handles explicit spans without enumerating their covered rows. */
export function fitsCompactArrival(
  items: LayoutItem[],
  cols: number,
  rowCap: number,
  sourceId: string,
  displace: boolean,
): boolean {
  const skyline = new Map<number, number>();
  let space = cols * rowCap;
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
  for (const item of byCapacityPriority(items)) {
    if (explicitCell(item)) continue;
    const { cols: width, rows: height } = clampSpan(item, cols, rowCap);
    const area = width * height;
    if (item.id === sourceId) return area <= space;
    if (area <= space) space -= area;
  }
  return false;
}

/**
 * Gravity over the celled items: in order of their stated row, drop priority,
 * column, then `order`, each lands on the lowest row its columns leave free beneath
 * the items already landed — up into empty rows, or down below one that grew
 * into it. A skyline of each column's lowest landed edge answers that without
 * searching, and nothing landed later can sit above anything landed earlier
 * in the same column, so no two blocks overlap.
 */
function compactCells(
  packer: CellPacker,
  order: LayoutItem[],
  itemCap: number,
  placed: Map<string, ReservedCell>,
  prioritizePins: boolean,
  displace: boolean,
  flowed?: ReadonlySet<string>,
): void {
  const { cols, rowCap } = packer;
  const celled = orderedCompactCells(
    placed.size > 0 ? order.filter((item) => !placed.has(item.id)) : order,
    cols,
    prioritizePins,
    displace,
  );
  const skyline = new Array<number>(cols).fill(0);
  for (const [id, cell] of placed) {
    if (flowed?.has(id)) continue;
    for (let c = cell.col; c < cell.col + cell.cols; c++) {
      skyline[c] = Math.max(skyline[c]!, cell.row + cell.rows);
    }
  }
  let moved = 0;
  for (const { item, col, row } of celled) {
    if (placed.size >= itemCap) break;
    const span = clampSpan(item, cols - col, rowCap);
    let top = 0;
    for (let c = col; c < col + span.cols; c++) top = Math.max(top, skyline[c] as number);
    if (rowCap !== undefined && top + span.rows > rowCap) continue;
    const landed = flowed?.size
      ? packer.reserveDown(col, top, span.cols, span.rows)
      : packer.reserve(col, top, span.cols, span.rows)
        ? top
        : undefined;
    if (landed === undefined) continue;
    for (let c = col; c < col + span.cols; c++) skyline[c] = landed + span.rows;
    placed.set(item.id, { col, row: landed, ...span });
    if (landed !== row) moved++;
  }
  if (moved > 0) trace('layout', `grid: compact moved ${moved}/${celled.length} cells`);
}

/** The fewest cells any `count` of `items` cover, spans clamped as packing clamps them. */
export function cellsNeeded(
  items: LayoutItem[],
  count: number,
  cols: number,
  rowCap: number | undefined,
): number {
  if (count <= 0) return 0;
  const areas = items.map((it) => {
    const span = clampSpan(it, cols, rowCap);
    return span.cols * span.rows;
  });
  areas.sort((a, b) => a - b);
  let sum = 0;
  for (let i = 0; i < count && i < areas.length; i++) sum += areas[i] as number;
  return sum;
}
