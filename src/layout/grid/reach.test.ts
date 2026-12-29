import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../../layout-types.js';
import { prng } from '../../nuts/invariants.js';
import { spanReach } from './reach.js';

// The non-compact `spanReach` as it stood before probes rolled back instead of
// cloning, frozen with the packing it depends on. It is the oracle the
// differential test holds the live one to. Its occupancy is a flat array, not a
// Set, because it is cloned once per probe.
function wholeSpan(v: number | undefined, limit: number | undefined): number {
  if (v === undefined) return 1;
  if (!Number.isFinite(v)) return v === Number.POSITIVE_INFINITY && limit !== undefined ? limit : 1;
  const n = Math.max(1, Math.floor(v));
  return limit !== undefined ? Math.min(n, limit) : n;
}

function clampSpan(item: LayoutItem, cols: number, rowCap: number | undefined) {
  const span = item.placement?.span;
  return { cols: wholeSpan(span?.cols, cols), rows: wholeSpan(span?.rows, rowCap) };
}

function explicitCell(item: LayoutItem): { col: number; row: number } | undefined {
  const cell = item.placement?.cell;
  if (!cell) return undefined;
  const { col, row } = cell;
  if (!Number.isFinite(col) || !Number.isFinite(row) || col < 0 || row < 0) return undefined;
  return { col: Math.floor(col), row: Math.floor(row) };
}

class CellPacker {
  readonly cols: number;
  readonly rowCap: number | undefined;
  private taken: boolean[] = [];
  private cursor = 0;

  constructor(cols: number, rowCap: number | undefined) {
    this.cols = cols;
    this.rowCap = rowCap;
  }

  clone(): CellPacker {
    const copy = new CellPacker(this.cols, this.rowCap);
    copy.taken = this.taken.slice();
    copy.cursor = this.cursor;
    return copy;
  }

  place(cSpan: number, rSpan: number): { col: number; row: number } | undefined {
    const { cols, rowCap, taken } = this;
    let col = this.cursor % cols;
    for (
      let row = Math.floor(this.cursor / cols);
      rowCap === undefined || row + rSpan <= rowCap;
      row++
    ) {
      while (col + cSpan <= cols) {
        const blocked = this.blockedAt(col, row, cSpan, rSpan);
        if (blocked < 0) {
          for (let dr = 0; dr < rSpan; dr++) {
            for (let dc = 0; dc < cSpan; dc++) taken[(row + dr) * cols + col + dc] = true;
          }
          while (taken[this.cursor]) this.cursor++;
          return { col, row };
        }
        col = blocked + 1;
      }
      col = 0;
    }
    return undefined;
  }

  reserve(col: number, row: number, cSpan: number, rSpan: number): boolean {
    if (this.blockedAt(col, row, cSpan, rSpan) >= 0) return false;
    for (let dr = 0; dr < rSpan; dr++) {
      for (let dc = 0; dc < cSpan; dc++) {
        this.taken[(row + dr) * this.cols + col + dc] = true;
      }
    }
    while (this.taken[this.cursor]) this.cursor++;
    return true;
  }

  private blockedAt(col: number, row: number, cSpan: number, rSpan: number): number {
    for (let dr = 0; dr < rSpan; dr++) {
      const base = (row + dr) * this.cols + col;
      for (let dc = cSpan - 1; dc >= 0; dc--) if (this.taken[base + dc]) return col + dc;
    }
    return -1;
  }
}

function reserveExplicit(
  packer: CellPacker,
  item: LayoutItem,
  at: { col: number; row: number },
  placed: Map<string, unknown>,
): boolean {
  const { cols, rowCap } = packer;
  if (at.col >= cols || (rowCap !== undefined && at.row >= rowCap)) return false;
  const span = clampSpan(item, cols - at.col, rowCap === undefined ? undefined : rowCap - at.row);
  if (!packer.reserve(at.col, at.row, span.cols, span.rows)) return false;
  placed.set(item.id, { ...at, ...span });
  return true;
}

function placedCount(
  order: LayoutItem[],
  cols: number,
  rowCap: number | undefined,
  itemCap: number,
): number {
  const packer = new CellPacker(cols, rowCap);
  const placed = new Map<string, unknown>();
  for (const item of order) {
    if (placed.size >= itemCap) break;
    const at = explicitCell(item);
    if (at) reserveExplicit(packer, item, at, placed);
  }
  for (const item of order) {
    if (placed.size >= itemCap) break;
    if (explicitCell(item)) continue;
    const span = clampSpan(item, cols, rowCap);
    const at = packer.place(span.cols, span.rows);
    if (at) placed.set(item.id, { ...at, ...span });
  }
  return placed.size;
}

function oracleReach(
  items: LayoutItem[],
  id: string,
  cols: number,
  rowCap: number | undefined,
  itemCap: number,
): { cols: number; rows: number } {
  const celled = items.some((it) => explicitCell(it) !== undefined);
  if (rowCap === undefined && !celled) {
    const item = items.find((it) => it.id === id);
    return { cols, rows: Math.max(items.length, item ? clampSpan(item, cols, rowCap).rows : 1) };
  }

  const at = items.findIndex((it) => it.id === id);
  if (at < 0) return { cols: 1, rows: 1 };
  const item = items[at] as LayoutItem;
  const ownCell = explicitCell(item);

  const prefix = new CellPacker(cols, rowCap);
  const prefixPlaced = new Map<string, unknown>();
  if (celled) {
    for (const other of items) {
      if (prefixPlaced.size >= itemCap) break;
      const cell = other.id === id ? undefined : explicitCell(other);
      if (cell) reserveExplicit(prefix, other, cell, prefixPlaced);
    }
  }
  let before = prefixPlaced.size;
  const rest: LayoutItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const other = items[i] as LayoutItem;
    if (i === at || (celled && explicitCell(other))) continue;
    if (ownCell || i > at) {
      rest.push(other);
    } else if (before < itemCap) {
      const span = clampSpan(other, cols, rowCap);
      if (prefix.place(span.cols, span.rows)) before++;
    }
  }
  const baseline = placedCount(items, cols, rowCap, itemCap);
  const own = ownCell
    ? clampSpan(item, cols - ownCell.col, rowCap === undefined ? undefined : rowCap - ownCell.row)
    : clampSpan(item, cols, rowCap);

  const fits = (axis: 'cols' | 'rows', value: number): boolean => {
    const packer = prefix.clone();
    let placed = before;
    if (placed < itemCap) {
      const span = { ...own, [axis]: value };
      if (ownCell) {
        const inBounds =
          ownCell.col + span.cols <= cols &&
          (rowCap === undefined || ownCell.row + span.rows <= rowCap);
        if (!inBounds || !packer.reserve(ownCell.col, ownCell.row, span.cols, span.rows)) {
          return false;
        }
        placed++;
      } else if (packer.place(span.cols, span.rows)) {
        placed++;
      }
    }
    for (let i = 0; i < rest.length && placed < itemCap; i++) {
      const span = clampSpan(rest[i] as LayoutItem, cols, rowCap);
      if (packer.place(span.cols, span.rows)) placed++;
      else if (placed + rest.length - 1 - i < baseline) return false;
    }
    return placed >= baseline;
  };
  const reachOn = (axis: 'cols' | 'rows', cap: number): number => {
    let best = 1;
    for (let v = 1; v <= cap; v++) if (fits(axis, v)) best = v;
    return best;
  };
  return {
    cols: reachOn('cols', cols),
    rows: reachOn('rows', rowCap ?? Math.max(items.length, own.rows)),
  };
}

interface Layout {
  items: LayoutItem[];
  cols: number;
  rowCap: number | undefined;
  itemCap: number;
}

/** A random grid whose share of celled items is `celledPct` percent. */
function randomLayout(seed: number, celledPct: number): Layout {
  const rand = prng(seed);
  const cols = rand(1, 8);
  const rowCap = rand(0, 3) === 0 ? undefined : rand(1, 10);
  const count = rand(1, 14);
  const itemCap = rand(0, 3) === 0 ? rand(1, count) : Number.POSITIVE_INFINITY;
  const spanOf = (limit: number): number | undefined => {
    const roll = rand(0, 9);
    if (roll === 0) return undefined;
    if (roll === 1) return Number.POSITIVE_INFINITY;
    return rand(1, limit);
  };
  const items: LayoutItem[] = [];
  for (let i = 0; i < count; i++) {
    const span: { cols?: number; rows?: number } = {};
    const sc = spanOf(cols);
    const sr = spanOf(4);
    if (sc !== undefined) span.cols = sc;
    if (sr !== undefined) span.rows = sr;
    const cell =
      rand(1, 100) <= celledPct
        ? { col: rand(0, cols), row: rand(0, (rowCap ?? 8) + 1) }
        : undefined;
    items.push({ id: `i${i}`, placement: cell ? { cell, span } : { span } });
  }
  return { items, cols, rowCap, itemCap };
}

// Each sweep runs as interleaved slices that together cover every seed, so one
// test's work stays far below the timeout on a loaded machine.
const SLICES = 4;
const slices = Array.from({ length: SLICES }, (_, i) => i + 1);

describe('grid spanReach', () => {
  it('never offers a vertical maximum below a flowed span in an uncapped grid', () => {
    const tall = { id: 'tall', placement: { span: { rows: 5 } } };
    expect(spanReach([tall], 'tall', 2, undefined, Number.POSITIVE_INFINITY)).toEqual({
      cols: 2,
      rows: 5,
    });
  });
  it.each(slices)(
    'reaches the same spans as the cloning oracle over 3000 random grids (slice %i)',
    (slice) => {
      let probes = 0;
      for (let seed = slice; seed <= 3000; seed += SLICES) {
        const { items, cols, rowCap, itemCap } = randomLayout(
          seed,
          [0, 30, 70, 100][seed % 4] as number,
        );
        for (const id of [...items.map((it) => it.id), 'missing']) {
          const want = oracleReach(items, id, cols, rowCap, itemCap);
          const got = spanReach(items, id, cols, rowCap, itemCap);
          if (got.cols !== want.cols || got.rows !== want.rows) {
            expect({ seed, id, got }).toEqual({ seed, id, got: want });
          }
          probes++;
        }
      }
      expect(probes).toBeGreaterThan(20000 / SLICES);
    },
  );

  // Flowed grids whose row cap leaves only a few spare rows, so most spans
  // starve the rest or place nowhere: the cases the reach search cuts short.
  it.each(slices)(
    'reaches the same spans as the oracle over 400 nearly full flowed grids (slice %i)',
    (slice) => {
      let probes = 0;
      for (let seed = slice; seed <= 400; seed += SLICES) {
        const rand = prng(seed * 7919);
        const cols = rand(2, 12);
        const count = rand(4, 30);
        const items: LayoutItem[] = [];
        let area = 0;
        for (let i = 0; i < count; i++) {
          const span = { cols: rand(1, Math.max(1, cols >> 1)), rows: rand(1, 4) };
          area += span.cols * span.rows;
          items.push({ id: `i${i}`, placement: { span } });
        }
        const rowCap = Math.ceil(area / cols) + rand(0, 4);
        const itemCap = rand(0, 5) === 0 ? rand(1, count) : Number.POSITIVE_INFINITY;
        for (const { id } of items) {
          const want = oracleReach(items, id, cols, rowCap, itemCap);
          const got = spanReach(items, id, cols, rowCap, itemCap);
          if (got.cols !== want.cols || got.rows !== want.rows) {
            expect({ seed, id, got }).toEqual({ seed, id, got: want });
          }
          probes++;
        }
      }
      expect(probes).toBeGreaterThan(5000 / SLICES);
    },
  );

  // Few distinct sizes that don't tile the width or the cap, so whole runs of
  // free cells are too narrow or too short for anything: the room bound prunes
  // most spans here, celled items included.
  it.each(slices)(
    'reaches the same spans as the oracle over 400 nearly full fragmented grids (slice %i)',
    (slice) => {
      let probes = 0;
      for (let seed = slice; seed <= 400; seed += SLICES) {
        const rand = prng(seed * 104729);
        const cols = rand(5, 13);
        const count = rand(4, 24);
        const widths = [rand(2, 5), rand(2, 5)];
        const heights = [rand(1, 4), rand(2, 5)];
        const items: LayoutItem[] = [];
        let area = 0;
        for (let i = 0; i < count; i++) {
          const span = { cols: widths[rand(0, 1)] as number, rows: heights[rand(0, 1)] as number };
          area += span.cols * span.rows;
          items.push({ id: `i${i}`, placement: { span } });
        }
        const rowCap = Math.ceil(area / cols) + rand(0, 6);
        for (const item of items) {
          if (rand(0, 5) === 0) {
            item.placement = {
              ...item.placement,
              cell: { col: rand(0, cols - 1), row: rand(0, rowCap - 1) },
            };
          }
        }
        const itemCap = rand(0, 5) === 0 ? rand(1, count) : Number.POSITIVE_INFINITY;
        for (const { id } of items) {
          const want = oracleReach(items, id, cols, rowCap, itemCap);
          const got = spanReach(items, id, cols, rowCap, itemCap);
          if (got.cols !== want.cols || got.rows !== want.rows) {
            expect({ seed, id, got }).toEqual({ seed, id, got: want });
          }
          probes++;
        }
      }
      expect(probes).toBeGreaterThan(4000 / SLICES);
    },
  );
});
