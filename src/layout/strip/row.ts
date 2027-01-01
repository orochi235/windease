import type { LayoutItem } from '../../layout-types.js';
import { fitsWithin, PACK_EPSILON } from '../pack.js';
import { allocateExplicitSizes } from '../resize.js';
import type { StripConfig } from './config.js';
import {
  collapseOf,
  effectiveMaxAxis,
  effectiveMinAxis,
  fillsRow,
  requestedAxis,
  shareAxis,
} from './extent.js';
import { preferredAxis, turnedPreferredAxis } from './shape.js';
import { stepOf, stepped } from './step.js';

/** The main-axis extent every placed item receives. `layout` writes these into
 *  the rects and `dispatchAffordance` resizes from them; computing the row
 *  twice is how a seam came to advertise a base its pane never rendered at. */
export function mainSizes(
  placedItems: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  hinted?: boolean,
): number[] {
  return resolvedMainRow(placedItems, cfg, axis, usableMain, hinted).sizes;
}

export function resolvedMainRow(
  placedItems: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  hinted?: boolean,
) {
  const row = resolveRow(placedItems, cfg, axis, usableMain, hinted);
  const { sizes, requests } = row;
  const first = placedItems[0];
  // An oversized first pane is shown at the viewport edge in clamp mode.
  // That edge takes precedence over the normal content floor and the step.
  if (
    first &&
    placedItems.length === 1 &&
    cfg.overflowMode === 'unplaced' &&
    cfg.oversize !== 'overflow' &&
    collapseOf(first) === undefined &&
    !fitsWithin(intrinsicAxis(first, axis, cfg, true), usableMain)
  ) {
    row.sizes = [Math.max(0, usableMain)];
    return row;
  }
  const step = stepOf(cfg);
  if (step !== undefined) row.sizes = stepped(placedItems, sizes, axis, step, requests);
  return row;
}

/** `mainSizes`, plus the extent the pixel-sized panes leave, which is what a
 *  share is a fraction of. */
export function resolveRow(
  placedItems: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
  hinted = sizedByHints(placedItems, axis),
) {
  // Under `scroll` the row is laid out against what it asked for rather than
  // what it has, so nothing scales and the excess is reported instead. A
  // measured pane holds at its measurement for the same reason an explicit
  // one does: it is what the pane asked for.
  const intrinsicMain = placedItems.reduce(
    (sum, it) => sum + intrinsicAxis(it, axis, cfg, hinted),
    0,
  );
  // `overlap` shortens the step rather than the panes, so like `scroll` it
  // sizes against what the row asked for.
  const asked =
    cfg.overflowMode === 'scroll' ||
    cfg.overflowMode === 'overlap' ||
    (cfg.overflowMode === 'unplaced' && cfg.oversize === 'overflow');
  const budget = asked ? Math.max(usableMain, intrinsicMain) : usableMain;

  // Under unplaced mode an unwritten pane gets the hinted extent it
  // was admitted with, even beside a pane storing pixels.
  const requests = placedItems.map((item) => ({
    id: item.id,
    explicit: requestedRowAxis(item, axis, cfg, hinted),
    share: shareAxis(item, axis),
    min: effectiveMinAxis(item, axis),
    max: effectiveMaxAxis(item, axis),
    fill: fillsRow(item),
  }));
  const clamp = allocateExplicitSizes({ available: budget, items: requests });
  const sizes = placedItems.map((it) => clamp.get(it.id) ?? 0);
  let pixels = 0;
  let allocatedMain = 0;
  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i]!;
    allocatedMain += size;
    if (requests[i]?.explicit !== undefined) pixels += size;
  }
  return {
    sizes,
    shareSpace: Math.max(0, budget - pixels),
    requests,
    explicitScale: clamp.explicitScale,
    budget,
    allocatedMain,
  };
}

/** Pixel request used by the row, including policy defaults and hints. */
export function requestedRowAxis(
  item: LayoutItem,
  axis: 'x' | 'y',
  cfg: StripConfig,
  hinted: boolean,
): number | undefined {
  const stated = requestedAxis(item, axis);
  if (stated !== undefined || shareAxis(item, axis) !== undefined) return stated;
  return hinted || cfg.overflowMode === 'unplaced'
    ? hintedAxis(item, axis, cfg)
    : unhintedAxis(item, axis, cfg);
}

/** A content-sized pane without a measurement still reserves its preferred
 *  extent beside stored pixels, as does a turned footprint. */
function unhintedAxis(item: LayoutItem, axis: 'x' | 'y', cfg: StripConfig): number | undefined {
  if (fillsRow(item)) return undefined;
  const key = axis === 'x' ? 'w' : 'h';
  const reserve =
    item.hints?.sizing?.[key] === 'content' || item.hints?.reservePreferredSize === key;
  const preferred = reserve ? preferredAxis(item, axis) : turnedPreferredAxis(item, axis);
  if (preferred !== undefined) return Math.max(preferred, effectiveMinAxis(item, axis));
  return !cfg.fill && cfg.defaultItemSize !== undefined && preferredAxis(item, axis) === undefined
    ? Math.max(cfg.defaultItemSize, effectiveMinAxis(item, axis))
    : undefined;
}

/** Whether the row is sized by hints, because no child states a size. A
 *  collapsed child states none: its extent is the policy's, and must not move
 *  its siblings off their preferredSize. */
export function sizedByHints(items: LayoutItem[], axis: 'x' | 'y'): boolean {
  return !items.some(
    (it) =>
      collapseOf(it) === undefined &&
      (requestedAxis(it, axis) !== undefined || shareAxis(it, axis) !== undefined),
  );
}

/** What a child of a hint-sized row asks for: its preferredSize, else the
 *  row's defaultItemSize under `fill: false`, floored at its min. Undefined for
 *  a child that shares whatever the others leave. */
function hintedAxis(item: LayoutItem, axis: 'x' | 'y', cfg: StripConfig): number | undefined {
  const held = collapseOf(item);
  if (held !== undefined) return held;
  if (fillsRow(item)) return undefined;
  const fallback = (cfg.fill ?? false) ? undefined : (cfg.defaultItemSize ?? 0);
  const v = preferredAxis(item, axis) ?? fallback;
  return v === undefined ? undefined : Math.max(v, effectiveMinAxis(item, axis));
}

/** What this item asks to occupy on the main axis when nothing compresses it. */
export function intrinsicAxis(
  item: LayoutItem,
  axis: 'x' | 'y',
  cfg: StripConfig,
  hinted: boolean,
): number {
  const v =
    requestedAxis(item, axis) ??
    (shareAxis(item, axis) === undefined
      ? hinted
        ? hintedAxis(item, axis, cfg)
        : unhintedAxis(item, axis, cfg)
      : undefined) ??
    effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis);
  return max !== undefined && v > max ? max : v;
}

/** Whether a stepped row of admitted panes asks for more than it has. Rounding
 *  can draw such a row as if it fit, but admission counts what is asked for. */
export function overAsks(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): boolean {
  if (cfg.overflowMode !== 'unplaced' || stepOf(cfg) === undefined) return false;
  const asked = items.reduce((sum, item) => sum + intrinsicAxis(item, axis, cfg, true), 0);
  return !fitsWithin(asked, usableMain);
}

/** The offset of the first pane and the step between panes once `justify`
 *  has placed `free` pixels of unused main axis. */
export function justified(
  cfg: StripConfig,
  free: number,
  gap: number,
  count: number,
): { lead: number; spacing: number } {
  if (!(free > 0)) return { lead: 0, spacing: gap };
  switch (cfg.justify) {
    case 'center':
      return { lead: free / 2, spacing: gap };
    case 'end':
      return { lead: free, spacing: gap };
    case 'between':
      return { lead: 0, spacing: count > 1 ? gap + free / (count - 1) : gap };
    default:
      return { lead: 0, spacing: gap };
  }
}

/** Whether a seam can resize the pane before it, the one after it, or both,
 *  depending on how full the row is. */
export function anchorsEnd(cfg: StripConfig): boolean {
  return cfg.justify === 'end' && cfg.resizeMode !== 'neighbor';
}

/** Whether a seam resizes the pane after it. An `end` row with room to spare
 *  or filled exactly is anchored at its trailing edge, so a pane's own size cannot move the seam
 *  on that edge: only the panes after it can. */
function resizesTrailing(cfg: StripConfig, free: number): boolean {
  return anchorsEnd(cfg) && free >= -PACK_EPSILON;
}

/** The fraction of the row's free space `justify` places before the seam after
 *  pane `index`: how far that seam falls back for each pixel its pane takes
 *  from the free space, or gains for each pixel the pane gives back. */
export function leadShare(cfg: StripConfig, index: number, count: number): number {
  switch (cfg.justify) {
    case 'center':
      return 1 / 2;
    case 'end':
      return 1;
    case 'between':
      return count > 1 ? index / (count - 1) : 0;
    default:
      return 0;
  }
}

/** The default px of a covered pane left showing under `overflowMode: 'overlap'`. */
const DEFAULT_PEEK = 24;

/**
 * The gaps `overflowMode: 'overlap'` puts between panes so `sizes` fit `main`,
 * or undefined when the row already fits with every covered pane's peek showing.
 *
 * A narrow pane can use all its own width for the peek. Wider panes can
 * still slide over their own trailing edges to make the row fit.
 */
function overlapSpacing(
  cfg: StripConfig,
  sizes: number[],
  usableMain: number,
): number[] | undefined {
  if (cfg.overflowMode !== 'overlap' || sizes.length < 2) return undefined;
  const total = sizes.reduce((sum, v) => sum + v, 0);
  const gap = cfg.gap ?? 0;
  const fits = total <= usableMain + PACK_EPSILON;
  if (fits && gap >= 0) return undefined;
  // The last pane is never covered, so only the first n-1 steps can shrink.
  let remaining = gap * (sizes.length - 1) + usableMain - total;
  const widths = sizes.slice(0, -1);
  const asked = cfg.peek;
  const peek =
    typeof asked === 'number' && Number.isFinite(asked) && asked > 0 ? asked : DEFAULT_PEEK;
  const floors = widths.map((width) => Math.min(peek, width) - width);
  const between = fits && cfg.justify === 'between';
  // A negative gap can cover more of a pane than the peek allows on its own.
  const even = between ? remaining / floors.length : gap;
  if (fits && floors.every((floor) => floor <= even + PACK_EPSILON)) return undefined;
  const descending = [...floors].sort((a, b) => b - a);
  let spacing = remaining / floors.length;
  for (let i = 0; i < descending.length - 1 && spacing < descending[i]!; i++) {
    remaining -= descending[i]!;
    spacing = remaining / (floors.length - i - 1);
  }
  const viewport = usableMain + gap * floors.length;
  const latest = sizes.map((size) => viewport - size);
  for (let i = floors.length - 1; i >= 0; i--) {
    const peek = sizes[i]! + floors[i]!;
    latest[i] = Math.min(latest[i]!, latest[i + 1]! - peek);
  }

  let start = 0;
  let reclaimed = 0;
  return floors.map((floor, i) => {
    const nominal = Math.max(spacing, floor);
    const wanted = between ? Number.POSITIVE_INFINITY : Math.max(gap, floor);
    const preferred = Math.min(wanted, nominal + reclaimed);
    const next = Math.max(floor, Math.min(preferred, latest[i + 1]! - start - sizes[i]!));
    reclaimed += nominal - next;
    start += sizes[i]! + next;
    return next;
  });
}

/** The occupied bounds relative to the first pane's start. */
export function occupiedBounds(sizes: readonly number[], gap: number, gaps?: readonly number[]) {
  let first = 0;
  let end = 0;
  let start = 0;
  for (let i = 0; i < sizes.length; i++) {
    first = Math.min(first, start);
    const edge = start + sizes[i]!;
    end = Math.max(end, edge);
    start = edge + (gaps?.[i] ?? gap);
  }
  return { first, end };
}

function occupiedLead(cfg: StripConfig, first: number, free: number): number {
  if (free < 0) return 0;
  switch (cfg.justify) {
    case 'center':
      return free / 2 - first;
    case 'end':
      return free - first;
    default:
      return 0;
  }
}

/** Where a row of `sizes` puts its panes: the first one's offset, the gap after
 *  each, the free space left, and whether its seams resize the pane after them. */
export function rowSpacing(cfg: StripConfig, sizes: number[], usableMain: number) {
  const gap = cfg.gap ?? 0;
  const overlapped = overlapSpacing(cfg, sizes, usableMain);
  if (overlapped === undefined) {
    // Between spreads the distance to the last pane. Center and end align
    // the whole occupied row, which can extend past either of its outer panes.
    if (gap < 0 && cfg.justify !== 'between') {
      const { first, end } = occupiedBounds(sizes, gap);
      const free = usableMain + gap * Math.max(0, sizes.length - 1) - (end - first);
      const lead = occupiedLead(cfg, first, free);
      return { lead, spacing: gap, overlapped, free, trailing: resizesTrailing(cfg, free) };
    }
    const free = usableMain - sizes.reduce((sum, v) => sum + v, 0);
    const { lead, spacing } = justified(cfg, free, gap, sizes.length);
    return { lead, spacing, overlapped, free, trailing: resizesTrailing(cfg, free) };
  }
  // A row that slid to fit leaves nothing for `justify`. One that only held a
  // peek against a negative gap can still have space to place.
  const total = sizes.reduce((sum, v) => sum + v, 0);
  const { first, end } = occupiedBounds(sizes, 0, overlapped);
  const viewport = usableMain + gap * overlapped.length;
  const fits = total <= usableMain + PACK_EPSILON;
  const slack = viewport - (end - first);
  const free = fits ? Math.max(0, slack) : 0;
  const lead = fits ? occupiedLead(cfg, first, slack) : 0;
  const trailing = free > PACK_EPSILON && resizesTrailing(cfg, free);
  return { lead, spacing: 0, overlapped, free, trailing };
}

/** Where pane `index` starts along the row, inside the padding, once panes of
 *  `sizes` are laid out. */
export function paneStart(
  cfg: StripConfig,
  sizes: number[],
  index: number,
  usableMain: number,
): number {
  const { lead, spacing, overlapped } = rowSpacing(cfg, sizes, usableMain);
  let start = lead;
  for (let i = 0; i < index; i++) start += (sizes[i] ?? 0) + (overlapped?.[i] ?? spacing);
  return start;
}
