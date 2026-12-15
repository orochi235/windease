import type { LayoutItem } from '../../layout-types.js';
import { CellPacker, type ReservedCell } from '../cell-packer.js';
import { withPlacement } from '../placement-of.js';
import { cellsNeeded, clampSpan, explicitCell, reserveCells, reserveExplicit } from './cells.js';
import { createGridFillCache, type GridRoom, gridRoom } from './room.js';

type Reach = { cols: number; rows: number };

/**
 * The largest span `id` can take on each axis without pushing any sibling out
 * of the grid. A grid packs rather than pairing, so growing an item costs
 * whoever no longer fits — the honest ceiling is the last span at which
 * everyone is still placed.
 */
export function spanReach(
  items: LayoutItem[],
  id: string,
  cols: number,
  rowCap: number | undefined,
  itemCap: number,
  compact = false,
): Reach {
  return spanReacher(items, cols, rowCap, itemCap, compact)(id);
}

/**
 * `spanReach` for any item of one layout. What packs the same whatever span
 * the item takes — the baseline count and the celled items' blocks — is
 * packed once and shared by every call.
 */
export function spanReacher(
  items: LayoutItem[],
  cols: number,
  rowCap: number | undefined,
  itemCap: number,
  compact: boolean,
  shownRows = 0,
): (id: string) => Reach {
  if (compact) return (id) => compactReach(items, id, cols, rowCap, itemCap);
  const cellOf = items.map(explicitCell);
  const flow = items.filter((_, i) => !cellOf[i]);
  const celled = flow.length < items.length;
  // An unbounded grid grows a row rather than dropping anyone, so every span
  // fits: the ceiling is the grid's width, and — since nothing can usefully
  // span more rows than there are items — the item count. Cells break this:
  // they don't move out of the way.
  if (rowCap === undefined && !celled) {
    const rows = new Map(items.map((item) => [item.id, clampSpan(item, cols, rowCap).rows]));
    return (id) => ({ cols, rows: Math.max(items.length, shownRows, rows.get(id) ?? 1) });
  }

  const baseline = reserveCells(items, cols, rowCap, itemCap).size;
  const cellPacker = new CellPacker(cols, rowCap);
  const cellsPlaced = new Map<string, ReservedCell>();
  let lastRefused = -1;
  for (let i = 0; i < items.length && cellsPlaced.size < itemCap; i++) {
    const cell = cellOf[i];
    if (cell && !reserveExplicit(cellPacker, items[i] as LayoutItem, cell, cellsPlaced)) {
      lastRefused = i;
    }
  }
  const capped = cellsPlaced.size >= itemCap;
  const indexOf = new Map<string, number>();
  const fillFor = createGridFillCache();
  for (let i = items.length - 1; i >= 0; i--) indexOf.set((items[i] as LayoutItem).id, i);

  return (id) => {
    const at = indexOf.get(id);
    if (at === undefined) return { cols: 1, rows: 1 };
    const item = items[at] as LayoutItem;
    const ownCell = cellOf[at];

    if (!ownCell) {
      // Cells reserve first, then the flow items before `id`; each probe
      // repacks only `id` and the flow after it.
      return cellPacker.trial((prefix) => {
        let before = cellsPlaced.size;
        const rest: LayoutItem[] = [];
        for (let i = 0; i < items.length; i++) {
          const other = items[i] as LayoutItem;
          if (i === at || cellOf[i]) continue;
          if (i > at) {
            rest.push(other);
          } else if (before < itemCap) {
            const span = clampSpan(other, cols, rowCap);
            if (prefix.place(span.cols, span.rows)) before++;
          }
        }
        return probeReach(prefix, before, undefined, clampSpan(item, cols, rowCap), rest);
      });
    }

    // A celled `id` reserves ahead of all flow, so each probe repacks every
    // flow item, over every cell but its own.
    const rest = flow;
    const own = clampSpan(
      item,
      cols - ownCell.col,
      rowCap === undefined ? undefined : rowCap - ownCell.row,
    );
    // Leaving out a cell the shared pass refused changes nothing. Leaving out
    // one it reserved frees that block and nothing else, unless a later cell
    // collided with it or the cap now admits one more.
    const shared = cellsPlaced.get(id);
    if (!shared) return probeReach(cellPacker, cellsPlaced.size, ownCell, own, rest);
    if (!capped && lastRefused < at) {
      return cellPacker.without(shared, (prefix) =>
        probeReach(prefix, cellsPlaced.size - 1, ownCell, own, rest),
      );
    }
    const prefix = new CellPacker(cols, rowCap);
    const prefixPlaced = new Map<string, ReservedCell>();
    for (const other of items) {
      if (prefixPlaced.size >= itemCap) break;
      const cell = other.id === id ? undefined : explicitCell(other);
      if (cell) reserveExplicit(prefix, other, cell, prefixPlaced);
    }
    return probeReach(prefix, prefixPlaced.size, ownCell, own, rest);
  };

  /**
   * The largest span on each axis at which `id` — celled at `ownCell`, or
   * flowed — and then `rest` still place `baseline` items over `prefix`,
   * which already holds `before`.
   */
  function probeReach(
    prefix: CellPacker,
    before: number,
    ownCell: { col: number; row: number } | undefined,
    own: Reach,
    rest: LayoutItem[],
  ): Reach {
    const packRest = (packer: CellPacker, placed: number): boolean => {
      for (let i = 0; i < rest.length && placed < itemCap; i++) {
        const span = clampSpan(rest[i] as LayoutItem, cols, rowCap);
        if (packer.place(span.cols, span.rows)) placed++;
        else if (placed + rest.length - 1 - i < baseline) return false;
      }
      return placed >= baseline;
    };
    // The fewest cells the rest must still cover for a probe to fit.
    const need = cellsNeeded(rest, baseline - before - 1, cols, rowCap);
    // Built from `prefix` alone, so before any probe takes a cell, and only
    // under a row cap: without one the rest always has room below.
    let room: GridRoom | undefined;
    const roomFor = (): GridRoom => {
      room ??=
        rowCap === undefined
          ? { admits: () => true }
          : gridRoom(
              (col, row) => prefix.free(col, row, 1, 1),
              cols,
              rowCap,
              rest.map((it) => clampSpan(it, cols, rowCap)),
              prefix.occupiedRows,
              fillFor,
            );
      return room;
    };
    // A celled block that collides or leaves the grid at one span does so at
    // every larger span, and each span adds one strip to the block before it,
    // so the probe checks only that strip and stops at the first taken cell.
    const cellReach = (at: { col: number; row: number }, axis: 'cols' | 'rows', cap: number) => {
      let best = 1;
      for (let v = 1; v <= cap; v++) {
        const span = { ...own, [axis]: v };
        if (at.col + span.cols > cols || (rowCap !== undefined && at.row + span.rows > rowCap)) {
          break;
        }
        const strip =
          v === 1
            ? prefix.free(at.col, at.row, span.cols, span.rows)
            : axis === 'cols'
              ? prefix.free(at.col + v - 1, at.row, 1, span.rows)
              : prefix.free(at.col, at.row + v - 1, span.cols, 1);
        if (!strip) break;
        const fits =
          rest.length === 0
            ? before + 1 >= baseline
            : roomFor().admits(at.col, at.row, span.cols, span.rows, need) &&
              prefix.trial((packer) => {
                packer.reserve(at.col, at.row, span.cols, span.rows);
                return packRest(packer, before + 1);
              });
        if (fits) best = v;
      }
      return best;
    };
    const reachOn = (axis: 'cols' | 'rows', cap: number): number => {
      if (ownCell && before < itemCap) return cellReach(ownCell, axis, cap);
      const restFits = () => prefix.trial((packer) => packRest(packer, before));
      // Past the cap `id` places nowhere, whatever its span.
      if (ownCell || before >= itemCap) return restFits() ? cap : 1;
      const spanAt = (v: number): Reach => ({ ...own, [axis]: v });
      const places = (v: number) => {
        const span = spanAt(v);
        return prefix.trial((packer) => packer.place(span.cols, span.rows) !== undefined);
      };
      // Packing is not monotone in span, so every span below the stop is a
      // candidate; scanning down from the stop, the first that fits is the reach.
      const largestFit = (top: number): number => {
        if (top > 1) roomFor();
        for (let v = top; v > 1; v--) {
          const span = spanAt(v);
          const fits = prefix.trial((packer) => {
            const at = packer.place(span.cols, span.rows);
            if (at && !roomFor().admits(at.col, at.row, span.cols, span.rows, need)) return false;
            return packRest(packer, before + 1);
          });
          if (fits) return v;
        }
        return 1;
      };
      const room =
        rowCap === undefined ? Number.POSITIVE_INFINITY : cols * rowCap - prefix.takenCount;
      const across = axis === 'cols' ? own.rows : own.cols;
      // From `starved` on, `id` either places and starves the rest or places nowhere.
      const starved = Math.min(cap + 1, Math.max(1, Math.floor((room - need) / across) + 1));
      // A block that fits nowhere at one span fits nowhere at a larger one, and
      // with `id` unplaced the rest pack the same at every span from there.
      let lo = 1;
      let hi = starved;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (places(mid)) lo = mid + 1;
        else hi = mid;
      }
      const homeless = lo;
      if (homeless < starved) return restFits() ? cap : largestFit(homeless - 1);
      if (starved > cap) return largestFit(cap);
      if (restFits() && !places(cap)) return cap;
      return largestFit(starved - 1);
    };
    return {
      cols: reachOn('cols', cols),
      rows: reachOn(
        'rows',
        rowCap ?? Math.max(items.length, own.rows, shownRows - (ownCell?.row ?? 0)),
      ),
    };
  }
}

/**
 * `spanReach` under `compact`, where growing pushes whatever is below down
 * rather than being stopped by it. With no row cap nobody is ever pushed out,
 * so the ceiling is the room past the item's column and, as without compact,
 * the item count in rows. Under a cap each probe repacks the whole grid.
 */
function compactReach(
  items: LayoutItem[],
  id: string,
  cols: number,
  rowCap: number | undefined,
  itemCap: number,
): { cols: number; rows: number } {
  const item = items.find((it) => it.id === id);
  if (!item) return { cols: 1, rows: 1 };
  const room = cols - (explicitCell(item)?.col ?? 0);
  const own = clampSpan(item, room, rowCap);
  if (rowCap === undefined) return { cols: room, rows: Math.max(items.length, own.rows) };

  const baseline = reserveCells(items, cols, rowCap, itemCap, true).size;
  const fits = (axis: 'cols' | 'rows', value: number): boolean => {
    const span = { ...own, [axis]: value };
    const probe = items.map((it) => (it === item ? withPlacement(it, { span }) : it));
    return reserveCells(probe, cols, rowCap, itemCap, true).size >= baseline;
  };
  const reachOn = (axis: 'cols' | 'rows', cap: number): number => {
    let best = 1;
    for (let v = 1; v <= cap; v++) if (fits(axis, v)) best = v;
    return best;
  };
  return { cols: reachOn('cols', room), rows: reachOn('rows', rowCap) };
}
