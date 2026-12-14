import type {
  Affordance,
  LayoutEvent,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  PlacedRect,
  Size,
  StickyInset,
} from '../layout-types.js';
import { trace } from '../trace.js';
import { isPinned, readCount } from './capacity.js';
import type { ReservedCell } from './cell-packer.js';
import { clampSpan, explicitCell, reserveCells, wholeSpan } from './grid-cells.js';
import { projectGridDrop } from './grid-drop.js';
import { spanReacher } from './grid-reach.js';
import { placementOf, withPlacement } from './placement-of.js';
import { withPreviewItem } from './preview-items.js';

interface GridConfig {
  cols?: number;
  rows?: number;
  /**
   * Caps for the auto-balance pass. Ignored when the corresponding explicit
   * dimension (cols/rows) is set. When both maxCols and maxRows are set,
   * items beyond maxCols * maxRows go to `unplaced`. Mutually exclusive with
   * `maxItems` — setting both throws.
   */
  maxCols?: number;
  maxRows?: number;
  /**
   * Absolute cap on the number of items the zone accepts. Mutually exclusive
   * with `maxCols`/`maxRows`. Items beyond this count go to `unplaced` and
   * the default `canAccept` rejects drops that would overflow it.
   */
  maxItems?: number;
  /**
   * When true (default), cells expand to fill the container even when items
   * don't occupy every slot — e.g. 2 items in a maxCols=2/maxRows=2 grid use
   * a 2×1 layout, each filling half the container's width and the full
   * height. When false, the grid keeps the full configured (or max)
   * dimensions, leaving empty cells when underfilled. Has no effect when
   * neither cfg.cols/cfg.rows nor maxCols/maxRows is set.
   */
  fill?: boolean;
  /**
   * When neither cols nor rows is set, how the column count is chosen.
   *
   * 'wide' (default) and 'tall' auto-balance on the item count alone, keeping
   * the *grid* as square as possible: `ceil(sqrt(n))` columns for 'wide',
   * `floor(sqrt(n))` for 'tall'. They say nothing about the container they are
   * squaring inside, so a non-square one leaves cells smaller than they had to
   * be — ten items in a container half again as tall as it is wide take four
   * columns and three short rows.
   *
   * 'fit' chooses the count that makes the *cells* biggest and squarest for
   * the container it is given, which is the one to reach for whenever the
   * container is not roughly square or changes shape. It needs a container;
   * without one it falls back to 'wide'.
   */
  orientation?: 'wide' | 'tall' | 'fit';
  gap?: number;
  padding?: number;
  /**
   * When true, emit resize affordances on each placed item's trailing edges.
   * Dragging one writes `placement.span` — cell counts, not pixels, so the
   * extent moves a whole cell at a time. Default false: a grid is a tiling,
   * and a seam that only ever snaps is worth opting into.
   */
  resizable?: boolean;
  /**
   * What to do when the cells the container gives are smaller than the items'
   * `hints.minSize` floors. A grid derives its cells from the container, so
   * unlike a strip it only overflows once something states a floor.
   *
   * `'squeeze'` (default) ignores the floors and divides the container up
   * however small that makes the cells. This is what the strategy has always
   * done.
   *
   * `'scroll'` lays the cells out at their floors and reports the excess as
   * `overflow`, for a host that sizes a scrolling box to it.
   *
   * `'unplaced'` keeps the rows that fit at the floors and sends the rest to
   * `unplaced`, composing with the count caps above. A container too narrow
   * for the floors still reports width `overflow`, since dropping rows cannot
   * widen a cell.
   */
  overflowMode?: 'squeeze' | 'scroll' | 'unplaced';
  /**
   * Fixed cell size in pixels, per axis. A fixed axis keeps its cells that size
   * instead of dividing the container among them, and with a fixed `w` and no
   * `cols` the column count is however many cells fit across the container.
   * Rows past the container's height are `overflow`, or `unplaced` under
   * `overflowMode: 'unplaced'`; `hints.minSize` floors are not read.
   */
  cell?: { w?: number; h?: number };
  /**
   * Where leftover width goes when the occupied columns don't span the
   * container: fixed cells narrower than it, or trailing columns nothing sits
   * in (`fill: false`, or a set `cols` with few items). Columns move as whole
   * tracks, so every row stays aligned. Default `'start'`.
   */
  justify?: GridJustify;
  /**
   * `justify` for rows: where leftover height goes when the rows don't fill the
   * container, which takes fixed cell heights or pixel row tracks. Rows move as
   * whole tracks. Default `'start'`.
   */
  align?: GridJustify;
  /**
   * Per-track sizes, by index: a number of pixels, or `{ share }` of what the
   * pixel tracks and gaps leave, the way CSS `fr` splits it. A tracked axis has
   * uneven cells. `tracks.cols` sets the column count when `cols` is unset;
   * `tracks.rows` only sizes rows, which still come from the content. A track
   * past the list takes the fixed `cell` size on that axis, or `{ share: 1 }`.
   *
   * With `resizable`, a tracked axis gets a seam after each pixel track and
   * between two share tracks instead of per-item span seams. A seam drag
   * writes the new sizes back into this key through `updateContainerConfig`.
   */
  tracks?: { cols?: TrackSize[]; rows?: TrackSize[] };
  /**
   * `'up'` is gravity, as a Grafana dashboard has: celled items float up into
   * the free rows above them, in order of their stated row, and the rest flow
   * around them. Where two cells collide the lower one is pushed down beneath
   * the other instead of going to `unplaced`, so growing a celled item pushes
   * the items below it down. Layout-time only: `placement.cell` keeps the row
   * that was stated.
   */
  compact?: 'up';
}

/**
 * One grid track's size: pixels, or a share of the length the pixel tracks and
 * gaps leave.
 * @group Strategies
 */
export type TrackSize = number | { share: number };

type GridJustify = 'start' | 'center' | 'end' | 'between' | 'evenly';

/** The positive, finite axes of `cfg.cell`, which are the ones that are fixed. */
function fixedCell(cfg: GridConfig): { w: number | undefined; h: number | undefined } {
  const read = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
  return { w: read(cfg.cell?.w), h: read(cfg.cell?.h) };
}

/**
 * The column count a fixed cell width fits across the container, capped by
 * `maxCols`. Undefined when columns are not derived from the width: `cols` is
 * set, the width isn't fixed, or there is no container to fit into.
 */
function fitCols(cfg: GridConfig, dims: GridDims, container: Size | undefined): number | undefined {
  if (dims.cols !== undefined) return undefined;
  const w = fixedCell(cfg).w;
  if (w === undefined) return undefined;
  if (!container) {
    trace('layout', 'grid: cell.w without cols needs a container to fit columns; auto-balancing');
    return undefined;
  }
  const gap = cfg.gap ?? 0;
  const usableW = container.w - 2 * (cfg.padding ?? 0);
  const fit = Math.max(1, Math.floor((usableW + gap) / (w + gap)));
  return dims.maxCols !== undefined ? Math.min(fit, dims.maxCols) : fit;
}

/**
 * Where the first column starts, past padding, and the extra space between
 * each pair of columns, for `justify` to hand out `leftover` px across `used`
 * columns. Overflowing content (`leftover <= 0`) stays at the start.
 */
function justifyColumns(
  justify: GridJustify | undefined,
  leftover: number,
  used: number,
  gaps = used - 1,
): { offset: number; extra: number } {
  if (leftover <= 0 || used < 1) return { offset: 0, extra: 0 };
  switch (justify) {
    case 'center':
      return { offset: leftover / 2, extra: 0 };
    case 'end':
      return { offset: leftover, extra: 0 };
    case 'between':
      return gaps > 0 ? { offset: 0, extra: leftover / gaps } : { offset: 0, extra: 0 };
    case 'evenly': {
      const share = leftover / (gaps + 2);
      return { offset: share, extra: share };
    }
    default:
      return { offset: 0, extra: 0 };
  }
}

/** One past the rightmost column any placed cell reaches. */
function usedCols(cells: Map<string, ReservedCell>): number {
  let used = 0;
  for (const cell of cells.values()) used = Math.max(used, cell.col + cell.cols);
  return used;
}

/** The numeric keys grid reads, each a whole count of at least 1 — or
 *  undefined when absent or not finite, so a NaN or Infinity reads as unset. */
interface GridDims {
  cols: number | undefined;
  rows: number | undefined;
  maxCols: number | undefined;
  maxRows: number | undefined;
  maxItems: number | undefined;
}

function readDims(cfg: GridConfig): GridDims {
  const read = (key: keyof GridDims): number | undefined => {
    const v = cfg[key];
    const n = readCount(v);
    if (n === undefined && v !== undefined) trace('layout', `grid: config ${key} is ${v}, ignored`);
    return n;
  };
  const listed = cfg.tracks?.cols;
  const dims: GridDims = {
    cols: read('cols') ?? (Array.isArray(listed) && listed.length > 0 ? listed.length : undefined),
    rows: read('rows'),
    maxCols: read('maxCols'),
    maxRows: read('maxRows'),
    maxItems: read('maxItems'),
  };
  if (dims.maxItems !== undefined && (dims.maxCols !== undefined || dims.maxRows !== undefined)) {
    throw new Error('gridStrategy: maxItems is mutually exclusive with maxCols/maxRows');
  }
  return dims;
}

/** Cells `items` ask for, with spans clamped to whichever bounds are known. */
function requestedArea(
  items: LayoutItem[],
  colLimit: number | undefined,
  rowCap: number | undefined,
  clipCells = false,
): number {
  let sum = 0;
  for (const item of items) {
    const span = item.placement?.span;
    const at = clipCells ? explicitCell(item) : undefined;
    const width = colLimit === undefined ? undefined : Math.max(0, colLimit - (at?.col ?? 0));
    const height = rowCap === undefined ? undefined : Math.max(0, rowCap - (at?.row ?? 0));
    if (width === 0 || height === 0) continue;
    sum +=
      wholeSpan(span?.cols, width, item.id, 'cols') *
      wholeSpan(span?.rows, height, item.id, 'rows');
  }
  return sum;
}

/**
 * The column count that makes the biggest square cell for `container`, which
 * is what `orientation: 'fit'` asks for.
 *
 * The score is a cell's shorter side rather than its area: a 10x1 cell has the
 * area of a 3x3 one and holds nothing. Strictly greater, so the fewest columns
 * that reach the best cell win — a tie between 3x4 and 4x3 in a square
 * container takes the narrower grid rather than letting the last pass decide.
 */
function fittedCols(count: number, container: Size, gap: number, padding: number): number {
  const usableW = container.w - 2 * padding;
  const usableH = container.h - 2 * padding;
  let best = 1;
  let bestSide = -Infinity;
  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const side = Math.min((usableW - gap * (cols - 1)) / cols, (usableH - gap * (rows - 1)) / rows);
    if (side > bestSide) {
      bestSide = side;
      best = cols;
    }
  }
  return best;
}

/**
 * The column count a layout starts from, the most it may grow to, and the row
 * cap. `colLimit` is Infinity when nothing caps the columns — a fixed `rows`
 * or a lone `maxRows` — so a grid whose rows are full grows sideways instead
 * of dropping items.
 */
function resolveDims(
  items: LayoutItem[],
  dims: GridDims,
  fill: boolean,
  orientation: 'wide' | 'tall' | 'fit',
  cfg: GridConfig,
  container: Size | undefined,
): { cols: number; rowCap: number | undefined; colLimit: number } {
  if (dims.cols !== undefined) {
    return { cols: dims.cols, rowCap: dims.maxRows, colLimit: dims.cols };
  }
  const rowCap = dims.rows ?? dims.maxRows;
  const colLimit = dims.maxCols ?? Number.POSITIVE_INFINITY;
  // fill=false with max dimensions: lock to the full max grid.
  if (!fill && dims.maxCols !== undefined) return { cols: dims.maxCols, rowCap, colLimit };
  let cols = 1;
  if (dims.rows === undefined) {
    const fitting = orientation === 'fit' && container !== undefined && items.length > 0;
    if (orientation === 'fit' && container === undefined) {
      trace('layout', "grid: orientation 'fit' needs a container; auto-balancing wide");
    }
    if (fitting) {
      const count = Math.min(items.length, dims.maxItems ?? items.length);
      cols = fittedCols(count, container, cfg.gap ?? 0, cfg.padding ?? 0);
      trace('layout', `grid: fitted ${count} items to ${cols} cols`, {
        container,
      });
    } else {
      const root = Math.sqrt(items.length);
      cols = orientation === 'tall' ? Math.floor(root) || 1 : Math.ceil(root);
    }
  }
  if (rowCap !== undefined) {
    cols = Math.max(cols, Math.ceil(requestedArea(items, dims.maxCols, rowCap) / rowCap));
  }
  return { cols: Math.max(1, Math.min(colLimit, cols)), rowCap, colLimit };
}

function fitsCapacity(cfg: GridConfig, items: LayoutItem[]): boolean {
  const dims = readDims(cfg);
  if (dims.maxItems !== undefined) return items.length <= dims.maxItems;
  const colLimit = dims.cols ?? dims.maxCols;
  const rowCap = dims.cols !== undefined ? dims.maxRows : (dims.rows ?? dims.maxRows);
  if (colLimit === undefined || rowCap === undefined) return true;
  // O(n) approximation: sums requested cells against total grid capacity,
  // ignoring row-wrap fragmentation. `canAccept` runs on every drag
  // pointermove and can't afford a full reservation pack; `layout()` still
  // pushes anything that doesn't actually fit to `unplaced`.
  return requestedArea(items, colLimit, rowCap, true) <= colLimit * rowCap;
}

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
function explicitReach(items: LayoutItem[]): number {
  let reach = 0;
  for (const item of items) {
    const at = explicitCell(item);
    if (at)
      reach = Math.max(
        reach,
        at.col + wholeSpan(item.placement?.span?.cols, undefined, item.id, 'cols'),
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
function resolveTiling(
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
  let cols = Math.min(colLimit, Math.max(resolved.cols, explicitReach(items)));
  const itemCap = dims.maxItems ?? Number.POSITIVE_INFINITY;
  const compact = cfg.compact === 'up';

  // Two passes: the first (priority order — pins win the capacity race)
  // decides *which* items survive; the second (childOrder) assigns actual
  // cells, so position among the survivors never depends on pin status.
  const order = byCapacityPriority(items);
  let priorityPlaced = reserveCells(order, cols, rowCap, itemCap, compact, items);

  // Area set the starting width; fragmentation can need more. Beyond the
  // rightmost explicit block there is room to lay every flowing item side by side.
  let lost = 0;
  for (const item of items) if (!priorityPlaced.has(item.id) && explicitCell(item)) lost++;
  const want = Math.min(items.length - lost, itemCap);
  if (rowCap !== undefined && priorityPlaced.size < want && cols < colLimit) {
    const flowing = items.filter((item) => !explicitCell(item));
    const widths = explicitReach(items) + requestedArea(flowing, dims.maxCols, 1);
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
      priorityPlaced = reserveCells(order, cols, rowCap, itemCap, compact, items);
    }
    trace(
      'layout',
      `grid: grew ${from} → ${cols} cols to place ${priorityPlaced.size}/${want} in ${rowCap} rows`,
    );
  }

  const survivors = items.filter((it) => priorityPlaced.has(it.id));
  let cells = reserveCells(survivors, cols, rowCap, survivors.length, compact);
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
 * The tiling `options` produces for `items`: how many columns and rows. It
 * needs `container` only for a fixed `cell.w` with no `cols`, whose column
 * count is however many cells fit across; without one that config
 * auto-balances instead. A host that sizes a grid from its content — rows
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
  if (items.length === 0) return { cols: 0, rows: 0 };
  const { cols, rows } = resolveTiling(items, options as GridConfig, container);
  return { cols, rows };
}

/** A track as the layout reads it: fixed pixels, or a share of the rest. */
type Track = { px: number } | { share: number };

/** The smallest a seam drag leaves a track, in pixels. */
const MIN_TRACK = 8;

/** `tracks.cols` or `tracks.rows` when it is a non-empty array. */
function listedTracks(cfg: GridConfig, axis: 'cols' | 'rows'): unknown[] | undefined {
  const list = cfg.tracks?.[axis];
  return Array.isArray(list) && list.length > 0 ? list : undefined;
}

function readTrack(v: unknown, axis: 'cols' | 'rows', i: number): Track | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return { px: v };
  if (typeof v === 'object' && v !== null) {
    const share = (v as { share?: unknown }).share;
    if (typeof share === 'number' && Number.isFinite(share) && share > 0) return { share };
  }
  const shown = typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v);
  trace('layout', `grid: track ${axis}[${i}] is ${shown}, read as implicit`);
  return undefined;
}

/** The size a track takes when the list stops short of it or holds nothing
 *  readable: the fixed cell size on that axis, else one share. */
function implicitTrack(fixed: number | undefined): Track {
  return fixed !== undefined ? { px: fixed } : { share: 1 };
}

function resolveTracks(
  list: unknown[],
  count: number,
  fixed: number | undefined,
  axis: 'cols' | 'rows',
): Track[] {
  const out: Track[] = new Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = (i < list.length ? readTrack(list[i], axis, i) : undefined) ?? implicitTrack(fixed);
  }
  return out;
}

/** Pixel sizes for `tracks` along `available`: pixels as stated, shares
 *  splitting what the pixels and gaps leave, each held at `floor`. */
function trackSizes(
  tracks: Track[],
  available: number,
  gap: number,
  floor: number,
  gaps = tracks.length - 1,
): number[] {
  let px = 0;
  const weighted: number[] = [];
  for (const t of tracks) {
    if ('px' in t) px += t.px;
    else weighted.push(t.share);
  }
  let shares = weighted.reduce((sum, share) => sum + share, 0);
  let rest = Math.max(0, available - gap * gaps - px);
  if (floor > 0) {
    weighted.sort((a, b) => a - b);
    for (const share of weighted) {
      if ((rest * share) / shares >= floor) break;
      rest = Math.max(0, rest - floor);
      shares -= share;
    }
  }
  const unit = shares > 0 ? rest / shares : 0;
  return tracks.map((t) => ('px' in t ? t.px : Math.max(unit * t.share, floor)));
}

/**
 * One axis of a laid-out grid in pixels. `start` already includes padding and
 * the `justify` or `align` offset, and `gap` the space they add between tracks.
 */
interface Axis {
  count: number;
  gap: number;
  start(i: number): number;
  size(i: number): number;
  /** The length of `n` tracks from `i`, the gaps between them included. */
  length(i: number, n: number): number;
  /** Set on an untracked axis, whose cells are all one size. */
  uniform?: { size: number; stride: number };
}

function uniformAxis(
  count: number,
  size: number,
  gap: number,
  origin: number,
  extra: number,
): Axis {
  const between = gap + extra;
  const stride = size + between;
  return {
    count,
    gap: between,
    start: (i) => origin + i * stride,
    size: () => size,
    length: (_i, n) => n * size + (n - 1) * between,
    uniform: { size, stride },
  };
}

/** `shut` marks tracks of no extent, which take no gap either. */
function listedAxis(
  sizes: number[],
  gap: number,
  origin: number,
  extra: number,
  shut?: readonly boolean[],
): Axis {
  const between = gap + extra;
  const starts = new Array<number>(sizes.length + 1);
  starts[0] = origin;
  for (let i = 0; i < sizes.length; i++) {
    starts[i + 1] = (starts[i] as number) + (sizes[i] as number) + (shut?.[i] ? 0 : between);
  }
  const end = (i: number) => (starts[i] as number) + (sizes[i] as number);
  return {
    count: sizes.length,
    gap: between,
    start: (i) => starts[Math.min(i, sizes.length)] as number,
    size: (i) => sizes[i] as number,
    length: (i, n) => (n < 1 ? 0 : end(Math.min(i + n, sizes.length) - 1) - (starts[i] as number)),
  };
}

/**
 * The extent each track is held at because every child in it is collapsed, or
 * undefined for a track some open child still needs. A child spanning several
 * such tracks splits its extent across them.
 */
function heldTracks(
  items: LayoutItem[],
  cells: Map<string, ReservedCell>,
  axis: 'cols' | 'rows',
  count: number,
  gap: number,
): (number | undefined)[] | undefined {
  if (!items.some((it) => it.collapse !== undefined)) return undefined;
  const held = new Array<number | undefined>(count).fill(undefined);
  const open = new Array<boolean>(count).fill(false);
  for (const item of items) {
    const cell = cells.get(item.id);
    if (!cell) continue;
    const from = axis === 'cols' ? cell.col : cell.row;
    const n = axis === 'cols' ? cell.cols : cell.rows;
    const extent = item.collapse?.extent;
    const ok = typeof extent === 'number' && Number.isFinite(extent) && extent >= 0;
    for (let k = from; k < from + n && k < count; k++) {
      if (ok) {
        const space = extent - gap * (n - 1);
        // Where an extent cannot even hold its internal gaps, collapse the
        // preceding tracks completely rather than widening the requested rail.
        const share = space > 0 ? space / n : k === from + n - 1 ? extent : 0;
        held[k] = Math.max(held[k] ?? 0, share);
      } else open[k] = true;
    }
  }
  for (let k = 0; k < count; k++) if (open[k]) held[k] = undefined;
  return held.some((v) => v !== undefined) ? held : undefined;
}

/** listedAxis draws a gap after every track except a shut one or the last one. */
function activeGaps(count: number, held?: readonly (number | undefined)[]): number {
  let gaps = Math.max(0, count - 1);
  if (held) for (let i = 0; i < count - 1; i++) if (held[i] === 0) gaps--;
  return gaps;
}

/** An axis whose `held` tracks sit at their extent and whose others split the
 *  room that leaves, as their own tracks say or evenly. */
function heldAxis(
  held: (number | undefined)[],
  tracks: Track[] | undefined,
  fixed: number | undefined,
  usable: number,
  gap: number,
  floor: number,
  origin: number,
  extra: number,
): Axis {
  const shut = held.map((v) => v === 0);
  const sized = held.map((v, i) =>
    v !== undefined ? { px: v } : (tracks?.[i] ?? implicitTrack(fixed)),
  );
  const gaps = activeGaps(held.length, held);
  return listedAxis(trackSizes(sized, usable, gap, floor, gaps), gap, origin, extra, shut);
}

/** A laid-out grid: the tiling, the cells that survived the overflow mode, and
 *  each axis in pixels. */
interface GridGeometry {
  cols: number;
  rowCap: number | undefined;
  itemCap: number;
  cells: Map<string, ReservedCell>;
  unplaced: string[];
  x: Axis;
  y: Axis;
  /** Present on a tracked axis. */
  colTracks: Track[] | undefined;
  rowTracks: Track[] | undefined;
  /** Present on an axis with a track every child of which is collapsed. */
  heldCols: (number | undefined)[] | undefined;
  heldRows: (number | undefined)[] | undefined;
  usableW: number;
  usableH: number;
  floorW: number;
  floorH: number;
  spanRowCap: number | undefined;
  excessW: number;
  excessH: number;
}

/**
 * The tiling plus the pixel geometry the container divides it into.
 * `dispatchAffordance` must agree with the pass that drew the affordance — the
 * two computing cells differently is the whole class of bug `placedOf` closes
 * for strip — so `layout` reads its geometry here too.
 */
function gridGeometry(items: LayoutItem[], container: Size, cfg: GridConfig): GridGeometry {
  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const { cols, rows, rowCap, itemCap, cells } = resolveTiling(items, cfg, container);
  const fixed = fixedCell(cfg);
  const unplaced = items.filter((it) => !cells.has(it.id)).map((it) => it.id);

  const usableW = container.w - 2 * padding;
  const usableH = container.h - 2 * padding;
  const mode = cfg.overflowMode ?? 'squeeze';
  const floor = (axis: 'w' | 'h') => {
    let size = 0;
    if (mode !== 'squeeze') {
      for (const item of items)
        if (cells.has(item.id)) size = Math.max(size, item.hints?.minSize?.[axis] ?? 0);
    }
    return size;
  };

  const dropRowsFrom = (kept: number) => {
    for (const [id, cell] of [...cells]) {
      if (cell.row + cell.rows <= kept) continue;
      cells.delete(id);
      unplaced.push(id);
    }
  };

  const listedRows = listedTracks(cfg, 'rows');
  let rowsUsed = rows;
  let rowTracks = listedRows ? resolveTracks(listedRows, rows, fixed.h, 'rows') : undefined;
  let heldRows = heldTracks(items, cells, 'rows', rows, gap);
  let floorH = floor('h');
  const axisY = (origin: number, extra: number) =>
    heldRows
      ? heldAxis(heldRows, rowTracks, fixed.h, usableH, gap, floorH, origin, extra)
      : rowTracks
        ? listedAxis(trackSizes(rowTracks, usableH, gap, floorH), gap, origin, extra)
        : uniformAxis(
            rowsUsed,
            fixed.h ?? Math.max((usableH - gap * (rowsUsed - 1)) / rowsUsed, floorH),
            gap,
            origin,
            extra,
          );
  let y = axisY(padding, 0);
  while (mode === 'unplaced' && rowsUsed > 1 && y.length(0, rowsUsed) > usableH) {
    // Size collapsed tracks before filtering at the bottom edge. Keep at
    // least one row's geometry, then remove every pane crossing the cutoff.
    let fit = 0;
    while (fit < rowsUsed - 1 && y.length(0, fit + 1) <= usableH) fit++;
    rowsUsed = Math.max(1, fit);
    dropRowsFrom(rowsUsed);
    rowTracks = rowTracks?.slice(0, rowsUsed);
    heldRows = heldTracks(items, cells, 'rows', rowsUsed, gap);
    floorH = floor('h');
    y = axisY(padding, 0);
  }
  const rise = justifyColumns(
    cfg.align,
    usableH - y.length(0, y.count),
    y.count,
    activeGaps(y.count, heldRows),
  );
  if (rise.offset !== 0 || rise.extra !== 0) y = axisY(padding + rise.offset, rise.extra);
  const minH = fixed.h ?? floorH;
  const pixelRowCap =
    mode === 'unplaced' && (rowsUsed < rows || (y.uniform && minH + gap > 0))
      ? rowsUsed < rows
        ? rowsUsed
        : Math.max(1, Math.floor((usableH + gap) / (minH + gap)))
      : undefined;
  const spanRowCap = rowCap === undefined ? pixelRowCap : Math.min(rowCap, pixelRowCap ?? rowCap);

  const listedCols = listedTracks(cfg, 'cols');
  const floorW = floor('w');
  const colTracks = listedCols ? resolveTracks(listedCols, cols, fixed.w, 'cols') : undefined;
  const colSizes = colTracks ? trackSizes(colTracks, usableW, gap, floorW) : undefined;
  const cellW = fixed.w ?? Math.max((usableW - gap * (cols - 1)) / cols, floorW);
  const heldCols = heldTracks(items, cells, 'cols', cols, gap);
  const axisX = (origin: number, extra: number) =>
    heldCols
      ? heldAxis(heldCols, colTracks, fixed.w, usableW, gap, floorW, origin, extra)
      : colSizes
        ? listedAxis(colSizes, gap, origin, extra)
        : uniformAxis(cols, cellW, gap, origin, extra);
  const plain = axisX(padding, 0);
  const used = usedCols(cells);
  const spread = justifyColumns(
    cfg.justify,
    usableW - plain.length(0, used),
    used,
    activeGaps(used, heldCols),
  );
  const x =
    spread.offset === 0 && spread.extra === 0
      ? plain
      : axisX(padding + spread.offset, spread.extra);

  return {
    cols,
    rowCap,
    itemCap,
    cells,
    unplaced,
    x,
    y,
    colTracks,
    rowTracks,
    heldCols,
    heldRows,
    usableW,
    usableH,
    floorW,
    floorH,
    spanRowCap,
    excessW: Math.max(0, plain.length(0, cols) - usableW),
    excessH: Math.max(0, y.length(0, y.count) - usableH),
  };
}

/** Says why an explicit cell was ignored or went unplaced. Off the hot path:
 *  each branch only runs for an item holding a cell. */
function traceCells(
  items: LayoutItem[],
  cells: Map<string, ReservedCell>,
  cols: number,
  rowCap: number | undefined,
): void {
  for (const item of items) {
    const raw = item.placement?.cell;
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
    if (at.col >= cols || (rowCap !== undefined && at.row >= rowCap)) {
      trace('layout', `${where} is outside the ${cols}×${rowCap ?? '∞'} grid; unplaced`);
    } else {
      trace('layout', `${where} collides with a cell already taken, or the grid is full; unplaced`);
    }
  }
}

/**
 * What the seam after track `i` moves and how far. A pixel track resizes on
 * its own, the tracks past it shifting; a share track trades with a share
 * track after it. A share before a pixel track, or the last track when it is a
 * share, has no seam: nothing it could trade with keeps the seam under the
 * pointer. `pxTotal` is the sum of the axis's pixel tracks.
 */
function seamAt(
  geom: GridGeometry,
  axis: 'cols' | 'rows',
  i: number,
  pxTotal: number,
  cfg: GridConfig,
):
  | {
      pair: boolean;
      track: number;
      now: number;
      min: number;
      max: number;
      center: number;
      shift: number;
      slack: number;
    }
  | undefined {
  const tracks = axis === 'cols' ? geom.colTracks : geom.rowTracks;
  const along = axis === 'cols' ? geom.x : geom.y;
  const track = tracks?.[i];
  if (!tracks || !track) return undefined;
  const now = along.size(i);
  const end = along.start(i) + now;
  const center = i < along.count - 1 ? (end + along.start(i + 1)) / 2 : end;
  if ('px' in track) {
    const usable = axis === 'cols' ? geom.usableW : geom.usableH;
    const alignment = axis === 'cols' ? cfg.justify : cfg.align;
    const used = axis === 'cols' ? usedCols(geom.cells) : along.count;
    const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
    const baseGap = cfg.gap ?? 0;
    const gaps = activeGaps(used, held);
    const slack = Math.max(0, usable - along.length(0, used) + gaps * (along.gap - baseGap));
    const hasShares = tracks.some((size, index) => 'share' in size && held?.[index] === undefined);
    let changing = i;
    let shift = 0;
    if (alignment === 'end' && !hasShares) {
      // The leading edge moves with the width; the next track's far edge stays put.
      if (!(tracks[i + 1] && 'px' in (tracks[i + 1] as Track))) return undefined;
      changing = i + 1;
      shift = -1;
    } else if (alignment === 'center' && !hasShares) {
      shift = 0.5;
    } else if (!hasShares && (alignment === 'between' || alignment === 'evenly')) {
      const before = activeGaps(i + 1, held) + (i < along.count - 1 ? 0.5 : 0);
      shift = alignment === 'between' ? (gaps > 0 ? before / gaps : 0) : (1 + before) / (gaps + 2);
      if (shift >= 1 && slack > 0) return undefined;
    }
    const width = along.size(changing);
    const room =
      shift < 0
        ? width + slack
        : cfg.overflowMode === 'scroll'
          ? usable
          : usable - (pxTotal - width) - baseGap * activeGaps(tracks.length, held);
    return {
      pair: false,
      track: changing,
      now: width,
      min: Math.min(MIN_TRACK, width),
      max: Math.max(width, room),
      center,
      shift,
      slack,
    };
  }
  const next = tracks[i + 1];
  if (!next || !('share' in next)) return undefined;
  const combined = now + along.size(i + 1);
  const floor = Math.max(MIN_TRACK, axis === 'cols' ? geom.floorW : geom.floorH);
  return {
    pair: true,
    track: i,
    now,
    min: Math.min(floor, now),
    max: Math.max(now, combined - floor),
    center,
    shift: 0,
    slack: 0,
  };
}

function pixelTotal(tracks: Track[]): number {
  let px = 0;
  for (const t of tracks) if ('px' in t) px += t.px;
  return px;
}

/** Which axes a cell's `placement.sticky` holds it on: `'y'` at the top edge
 *  (a column heading), `'x'` at the left (a row number), `true` both. */
function stickyAxes(item: LayoutItem): { x: boolean; y: boolean } | undefined {
  const v = placementOf(item).sticky;
  if (v === true) return { x: true, y: true };
  if (v === 'x') return { x: true, y: false };
  if (v === 'y') return { x: false, y: true };
  return undefined;
}

/** Each sticky track's inset from the visible leading edge: the sticky tracks
 *  before it stacked from the first track's start, as strip stacks its panes. */
function stickyInsets(tracks: ReadonlySet<number>, axis: Axis): Map<number, number> {
  const out = new Map<number, number>();
  let at = axis.start(0);
  for (const i of [...tracks].sort((a, b) => a - b)) {
    out.set(i, at);
    at += i < axis.count - 1 ? axis.start(i + 1) - axis.start(i) : axis.size(i);
  }
  return out;
}

/**
 * Where each `placement.sticky` cell sticks, keyed by id. Raises those cells
 * above the ones that scroll under them (a cell sticky on both axes above
 * those sticky on one, and every seam between the two), and makes the seam of
 * a sticky track move with it.
 */
function stickCells(
  items: LayoutItem[],
  geom: GridGeometry,
  placements: Map<string, PlacedRect>,
  affordances: Affordance[],
): Map<string, StickyInset> {
  const marked: Array<[LayoutItem, ReservedCell, { x: boolean; y: boolean }]> = [];
  const cols = new Set<number>();
  const rows = new Set<number>();
  for (const it of items) {
    const axes = stickyAxes(it);
    const cell = geom.cells.get(it.id);
    if (!axes || !cell) continue;
    marked.push([it, cell, axes]);
    if (axes.x) for (let c = cell.col; c < cell.col + cell.cols; c++) cols.add(c);
    if (axes.y) for (let r = cell.row; r < cell.row + cell.rows; r++) rows.add(r);
  }
  const out = new Map<string, StickyInset>();
  if (marked.length === 0) return out;
  const colAt = stickyInsets(cols, geom.x);
  const rowAt = stickyInsets(rows, geom.y);
  for (const [it, cell, axes] of marked) {
    const inset: StickyInset = {};
    if (axes.x) inset.x = colAt.get(cell.col) ?? 0;
    if (axes.y) inset.y = rowAt.get(cell.row) ?? 0;
    out.set(it.id, inset);
    const rect = placements.get(it.id);
    if (rect) placements.set(it.id, { ...rect, z: axes.x && axes.y ? 4 : 2 });
  }
  // One z cannot put a seam above the heading row it crosses and below the
  // frozen column it scrolls under; the heading row is where widths are dragged.
  for (const a of affordances) {
    const pane = a.childId;
    const inset = pane === undefined ? undefined : out.get(pane);
    const rect = pane === undefined ? undefined : placements.get(pane);
    if (inset && rect) {
      a.rect = { ...a.rect, z: rect.z + 1 };
      a.sticky = {
        ...(inset.x === undefined ? {} : { x: inset.x + a.rect.x - rect.x }),
        ...(inset.y === undefined ? {} : { y: inset.y + a.rect.y - rect.y }),
      };
    }
    const track = /^track-([xy])-(\d+)$/.exec(a.id);
    if (!track) continue;
    a.rect = { ...a.rect, z: 3 };
    const i = Number(track[2]);
    const across = track[1] === 'x';
    const at = (across ? colAt : rowAt).get(i);
    if (at === undefined) continue;
    const start = (across ? geom.x : geom.y).start(i);
    a.sticky = across ? { x: at + a.rect.x - start } : { y: at + a.rect.y - start };
  }
  trace('layout', `grid: ${out.size} sticky cells over ${cols.size} cols, ${rows.size} rows`);
  return out;
}

/** The track `p` falls in, a gap counting as the track before it so a drop
 *  a few pixels off a cell still lands in one; undefined past either end. */
function trackAt(axis: Axis, p: number): number | undefined {
  for (let i = 0; i < axis.count; i++) {
    const start = axis.start(i);
    const end = i < axis.count - 1 ? axis.start(i + 1) : start + axis.size(i);
    if (p >= start && p < end) return i;
  }
  return undefined;
}

/** The seams of a tracked axis, one after each track that has one. */
function trackSeams(geom: GridGeometry, axis: 'cols' | 'rows', cfg: GridConfig): Affordance[] {
  const tracks = (axis === 'cols' ? geom.colTracks : geom.rowTracks) ?? [];
  const across = axis === 'cols' ? geom.y : geom.x;
  const holding: string[][] = tracks.map(() => []);
  for (const [id, cell] of geom.cells) {
    const from = axis === 'cols' ? cell.col : cell.row;
    const n = axis === 'cols' ? cell.cols : cell.rows;
    for (let k = from; k < from + n && k < holding.length; k++) holding[k]?.push(id);
  }
  const pxTotal = pixelTotal(tracks);
  const lo = across.start(0);
  const extent = Math.max(0, across.length(0, across.count));
  const out: Affordance[] = [];
  const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
  for (let i = 0; i < tracks.length; i++) {
    // A held track's extent is the policy's, so a drag on either side of it
    // would store a size nothing reads.
    if (held?.[i] !== undefined || held?.[i + 1] !== undefined) continue;
    const seam = seamAt(geom, axis, i, pxTotal, cfg);
    if (!seam) continue;
    const affects = new Set(holding[seam.track]);
    if (seam.pair) for (const id of holding[i + 1] ?? []) affects.add(id);
    else {
      for (let k = 0; k < tracks.length; k++) {
        if ('share' in (tracks[k] as Track) && held?.[k] === undefined) {
          for (const id of holding[k] ?? []) affects.add(id);
        }
      }
    }
    const cols = axis === 'cols';
    out.push({
      id: `track-${cols ? 'x' : 'y'}-${i}`,
      kind: cols ? 'resize-x' : 'resize-y',
      rect: cols
        ? { x: seam.center - 2, y: lo, z: 0, w: 4, h: extent }
        : { x: lo, y: seam.center - 2, z: 0, w: extent, h: 4 },
      cursor: cols ? 'ew-resize' : 'ns-resize',
      name: `resize ${cols ? 'column' : 'row'} ${i + 1}`,
      affects: [...affects],
      bounds: {
        orientation: cols ? 'horizontal' : 'vertical',
        valueNow: seam.now,
        valueMin: seam.min,
        valueMax: seam.max,
        atMin: seam.now <= seam.min,
        atMax: seam.now >= seam.max,
      },
    });
  }
  return out;
}

function parseTrackSeam(id: string): { axis: 'cols' | 'rows'; index: number } | undefined {
  const m = /^track-([xy])-(\d+)$/.exec(id);
  if (!m) return undefined;
  return { axis: m[1] === 'x' ? 'cols' : 'rows', index: Number(m[2]) };
}

const toTrackSize = (t: Track): TrackSize => ('px' in t ? t.px : { share: t.share });
const roundShare = (v: number) => Math.round(v * 1e4) / 1e4;

/**
 * The `tracks` list a drag on the seam after track `i` leaves, or undefined
 * when it changes nothing. Tracks before the dragged one that the list left
 * implicit are written out at their implicit size, so the list stays indexed.
 */
function draggedTracks(
  geom: GridGeometry,
  axis: 'cols' | 'rows',
  i: number,
  event: LayoutEvent,
  cfg: GridConfig,
): TrackSize[] | undefined {
  const tracks = axis === 'cols' ? geom.colTracks : geom.rowTracks;
  if (!tracks) return undefined;
  const seam = seamAt(geom, axis, i, pixelTotal(tracks), cfg);
  if (!seam) return undefined;
  const point = event.payload.point;
  let delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
  if (point) {
    const travel = (axis === 'cols' ? point.x : point.y) - seam.center;
    if (seam.shift < 0) delta = -travel;
    else {
      const speed = 1 - seam.shift;
      const unaligned = seam.slack * speed;
      delta =
        travel >= unaligned ? travel + seam.slack * seam.shift : speed > 0 ? travel / speed : 0;
    }
  }
  const want = seam.now + delta;
  const size = Math.max(seam.min, Math.min(seam.max, want));

  const raw = listedTracks(cfg, axis) ?? [];
  const need = seam.pair ? i + 2 : seam.track + 1;
  const out: unknown[] = [];
  for (let k = 0; k < Math.max(raw.length, need); k++) {
    const t = tracks[k];
    out.push(t ? toTrackSize(t) : raw[k]);
  }
  const track = tracks[seam.track] as Track;
  if ('px' in track) {
    const px = Math.round(size);
    if (px === track.px) return undefined;
    out[seam.track] = px;
  } else {
    const next = tracks[i + 1] as { share: number };
    const along = axis === 'cols' ? geom.x : geom.y;
    const held = axis === 'cols' ? geom.heldCols : geom.heldRows;
    const combined = seam.now + along.size(i + 1);
    let unit = Number.POSITIVE_INFINITY;
    for (let k = 0; k < tracks.length; k++) {
      const t = tracks[k] as Track;
      if ('share' in t && held?.[k] === undefined) unit = Math.min(unit, along.size(k) / t.share);
    }
    if (unit <= 0 || !Number.isFinite(unit) || size === seam.now) return undefined;
    const own = roundShare(size / unit);
    const other = roundShare((combined - size) / unit);
    if (own === track.share && other === next.share) return undefined;
    out[i] = { share: own };
    out[i + 1] = { share: other };
  }
  return out as TrackSize[];
}

/** Reach needs the real survivor identities once pixels or priority can
 *  change which panes fit. A complete, unpinned packing can use the faster
 *  count-based bound because preserving its count preserves every pane. */
function spanLimits(items: LayoutItem[], container: Size, cfg: GridConfig, geom: GridGeometry) {
  const { cols, spanRowCap, itemCap, cells } = geom;
  const compact = cfg.compact === 'up';
  const exact =
    cfg.overflowMode === 'unplaced' ||
    compact ||
    cells.size !== items.length ||
    items.some(isPinned);
  const fast = exact ? undefined : spanReacher(items, cols, spanRowCap, itemCap, false);
  let last: { id: string; cols: number; rows: number } | undefined;
  const settled = (item: LayoutItem, axis: 'cols' | 'rows', value: number): boolean => {
    const changed = withPlacement(item, { span: { ...item.placement?.span, [axis]: value } });
    const next = gridGeometry(
      items.map((pane) => (pane === item ? changed : pane)),
      container,
      cfg,
    ).cells;
    for (const id of cells.keys()) if (!next.has(id)) return false;
    return next.get(item.id)?.[axis] === value;
  };
  const max = (item: LayoutItem, axis: 'cols' | 'rows', cell: ReservedCell) => {
    if (fast) {
      if (last?.id !== item.id) last = { id: item.id, ...fast(item.id) };
      return last[axis];
    }
    const at = explicitCell(item);
    const cap =
      axis === 'cols'
        ? cols - (at?.col ?? 0)
        : spanRowCap === undefined
          ? items.length
          : spanRowCap - (at?.row ?? 0);
    for (let value = cap; value > cell[axis]; value--) if (settled(item, axis, value)) return value;
    return cell[axis];
  };
  return { max, settled: exact ? settled : undefined };
}

/** Lay `items` out in the grid; a preview draws no resize handles. */
function layoutGrid(
  items: LayoutItem[],
  container: Size,
  cfg: GridConfig,
  previewing: boolean,
): LayoutResult<string> {
  const placements = new Map<string, PlacedRect>();
  if (items.length === 0) {
    const empty: LayoutResult<string> = { placements, affordances: [] };
    return empty;
  }

  const geom = gridGeometry(items, container, cfg);
  const { cols, rowCap, cells, unplaced, x, y } = geom;
  traceCells(items, cells, cols, rowCap);

  for (const item of items) {
    const cell = cells.get(item.id);
    if (!cell) continue;
    const rect: PlacedRect = {
      x: x.start(cell.col),
      y: y.start(cell.row),
      z: 0,
      w: x.length(cell.col, cell.cols),
      h: y.length(cell.row, cell.rows),
    };
    if (
      item.collapse !== undefined &&
      (geom.heldCols?.[cell.col] !== undefined || geom.heldRows?.[cell.row] !== undefined)
    ) {
      rect.collapsed = true;
    }
    placements.set(item.id, rect);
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
      // Emit when the span can move at all, in either direction. Keying on
      // "a cell follows this one" instead would drop the handle from an item
      // spanning to the edge, leaving it grown with no way back.
      if (!geom.colTracks && !geom.heldCols && (colReach > 1 || cell.cols > 1)) {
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
            valueMin: 1,
            valueMax: colReach,
            atMin: cell.cols <= 1,
            atMax: cell.cols >= colReach,
            step: 1,
          },
        });
      }
      if (!geom.rowTracks && !geom.heldRows && (rowReach > 1 || cell.rows > 1)) {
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
            valueMin: 1,
            valueMax: rowReach,
            atMin: cell.rows <= 1,
            atMax: cell.rows >= rowReach,
            step: 1,
          },
        });
      }
    }
  }

  const result: LayoutResult<string> = { placements, affordances };
  const sticky = stickCells(items, geom, placements, affordances);
  if (sticky.size > 0) result.sticky = sticky;
  if (geom.excessW > 0 || geom.excessH > 0) {
    result.overflow = { w: geom.excessW, h: geom.excessH };
  }
  if (unplaced.length > 0) result.unplaced = unplaced;
  return result;
}

/**
 * Lays children out in a uniform grid, filling rows left to right. Config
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
  getDropPreview({ items, container, options, insertIndex, insertId, insertItem, reorder, cell }) {
    const cfg = options as GridConfig;
    const spliced = withPreviewItem(items, {
      insertId,
      ...(insertIndex !== undefined ? { insertIndex } : {}),
      ...(insertItem ? { insertItem } : {}),
    });
    const projected = projectGridDrop(spliced, { insertId, ...(cell ? { cell } : {}) });
    // A rejected drop still lays out the current grid, so the host can show
    // the rejection overlay against it.
    const accepted =
      (reorder ?? items.some((item) => item.id === insertId)) || fitsCapacity(cfg, projected);
    return { ...layoutGrid(accepted ? projected : items, container, cfg, true), accepted };
  },
  layout({ items, container, options, preview }): LayoutResult<string> {
    const laid = preview ? projectGridDrop(items, preview) : items;
    const result = layoutGrid(laid, container, options as GridConfig, preview !== undefined);
    if (preview) result.isPreview = true;
    return result;
  },

  cellAt({ items, container, options, point, sourceId, insertItem }) {
    // Tracks come from the grid on screen; only occupancy forgets the source,
    // so it can drop onto a cell of its own.
    const geom = gridGeometry(items, container, options as GridConfig);
    const col = trackAt(geom.x, point.x);
    const row = trackAt(geom.y, point.y);
    if (col === undefined || row === undefined) return undefined;
    const source = items.find((item) => item.id === sourceId) ?? insertItem;
    const span = source
      ? clampSpan(
          source,
          geom.cols - col,
          geom.rowCap === undefined ? undefined : geom.rowCap - row,
        )
      : { cols: 1, rows: 1 };
    for (const [id, c] of geom.cells) {
      if (id === sourceId) continue;
      if (
        col < c.col + c.cols &&
        c.col < col + span.cols &&
        row < c.row + c.rows &&
        c.row < row + span.rows
      ) {
        return undefined;
      }
    }
    return { col, row };
  },

  dispatchAffordance({ event, affordance, store, items, container, options, parentId }) {
    if (event.kind !== 'drag') return;
    if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return;
    if (items.length === 0) return;
    const cfg = options as GridConfig;
    const geom = gridGeometry(items, container, cfg);

    const seam = parseTrackSeam(affordance.id);
    if (seam) {
      const next = draggedTracks(geom, seam.axis, seam.index, event, cfg);
      if (!next) return;
      trace('layout', `grid: track ${seam.axis}[${seam.index}] → ${JSON.stringify(next)}`);
      store.updateContainerConfig(parentId, { tracks: { ...cfg.tracks, [seam.axis]: next } });
      return;
    }

    const childId = affordance.childId;
    if (!childId) return;
    const axis: 'cols' | 'rows' = affordance.kind === 'resize-x' ? 'cols' : 'rows';
    const cell = geom.cells.get(String(childId));
    const item = items.find((pane) => pane.id === String(childId));
    if (!cell || !item) return;
    // A tracked axis draws track seams instead, so a span seam's axis is uniform.
    const along = axis === 'cols' ? geom.x : geom.y;
    if (!along.uniform) return;
    const { size, stride } = along.uniform;
    if (stride <= 0) return;
    const current = axis === 'cols' ? cell.cols : cell.rows;

    let want: number;
    const point = event.payload.point;
    if (point) {
      // Resolve against the pointer rather than accumulating deltas. A span is
      // quantized, so a few pixels rounds to the span it already has and the
      // drag would never move at all.
      const origin = along.start(axis === 'cols' ? cell.col : cell.row);
      const extent = (axis === 'cols' ? point.x : point.y) - origin;
      // A span of n covers n strides less the space after its last cell.
      want = Math.round((extent + stride - size) / stride);
    } else {
      // No pointer: the host sends steps in the same cells as the bounds.
      const delta = axis === 'cols' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
      want = current + Math.round(delta);
    }

    const limits = spanLimits(items, container, cfg, geom);
    const ceiling = limits.max(item, axis, cell);
    let next = Math.max(1, Math.min(want, ceiling));
    if (limits.settled) {
      while (next !== current && !limits.settled(item, axis, next))
        next += Math.sign(current - next);
    }
    if (next === current) return;

    const existing = (store.getNodeTruth(childId as never)?.membership?.placement?.span ?? {}) as {
      cols?: number;
      rows?: number;
    };
    return [{ id: childId as never, patch: { span: { ...existing, [axis]: next } } }];
  },
};
