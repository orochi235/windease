import type { Rect, Size, StickyInset } from '../layout-types.js';

/**
 * Where a sticky placement shows at `scroll`: at its own position until the
 * scroll reaches it, then held `inset` from the visible edge on each axis the
 * inset names. Supply the viewport in layout pixels to hold a trailing edge. Pure, so a host recomputes it per scroll frame without
 * re-running the strategy.
 *
 * @group Layout
 */
export function stuckRect<T extends Rect>(
  rect: T,
  inset: StickyInset | undefined,
  scroll: { x: number; y: number },
  viewport?: Size | null,
): T {
  if (!inset) return rect;
  const x = stuckOffset(rect.x, rect.w, inset.x, scroll.x, inset.trailingX, viewport?.w);
  const y = stuckOffset(rect.y, rect.h, inset.y, scroll.y, inset.trailingY, viewport?.h);
  return x === rect.x && y === rect.y ? rect : { ...rect, x, y };
}

function stuckOffset(
  at: number,
  size: number,
  inset: number | undefined,
  scroll: number,
  trailing: boolean | undefined,
  viewport: number | undefined,
): number {
  if (inset === undefined) return at;
  if (!trailing) return Math.max(at, scroll + inset);
  return viewport === undefined ? at : Math.min(at, scroll + viewport - size - inset);
}

/**
 * The individual rectangles frozen panes cover at `scroll`, grouped by
 * the axis they stick on. Use with `clipUnderBands` to keep gaps open.
 *
 * @group Layout
 */
export function frozenPaneRects(
  placements: ReadonlyMap<string, Rect>,
  sticky: ReadonlyMap<string, StickyInset>,
  scroll: { x: number; y: number },
  viewport?: Size | null,
): { x: Rect[]; y: Rect[] } {
  const bands: { x: Rect[]; y: Rect[] } = { x: [], y: [] };
  for (const [id, inset] of sticky) {
    const placed = placements.get(id);
    if (!placed || !(placed.w > 0 && placed.h > 0)) continue;
    const rect = stuckRect(placed, inset, scroll, viewport);
    if (inset.x !== undefined) bands.x.push(rect);
    if (inset.y !== undefined) bands.y.push(rect);
  }
  return bands;
}

/**
 * The boxes frozen panes cover at `scroll`: `x` bounds every placement held on
 * x (a frozen column), `y` every one held on y (a heading row).
 *
 * @group Layout
 */
export function frozenBands(
  placements: ReadonlyMap<string, Rect>,
  sticky: ReadonlyMap<string, StickyInset>,
  scroll: { x: number; y: number },
  viewport?: Size | null,
): { x?: Rect; y?: Rect } {
  const bands: { x?: Rect; y?: Rect } = {};
  for (const [id, inset] of sticky) {
    const placed = placements.get(id);
    if (!placed || !(placed.w > 0 && placed.h > 0)) continue;
    const r = stuckRect(placed, inset, scroll, viewport);
    if (inset.x !== undefined) bands.x = union(bands.x, r);
    if (inset.y !== undefined) bands.y = union(bands.y, r);
  }
  return bands;
}

/**
 * A seam's `rect` less the part lying under the frozen band it scrolls beneath:
 * a column seam under a frozen column, a row seam under a heading row. It keeps
 * the longer piece, or shrinks to nothing, so the element stays focusable.
 * A seam held on its own axis is never beneath that band.
 *
 * @group Layout
 */
export function clipUnderBand<T extends Rect>(
  rect: T,
  across: 'x' | 'y',
  bands: { x?: Rect; y?: Rect },
  own: StickyInset | undefined,
): T {
  const band = bands[across];
  return band ? clipUnderBands(rect, across, [band], own) : rect;
}

/**
 * Keep the longest uninterrupted stretch of a seam across all overlapping bands.
 * @group Layout
 */
export function clipUnderBands<T extends Rect>(
  rect: T,
  across: 'x' | 'y',
  bands: readonly Rect[],
  own?: StickyInset,
): T {
  if (own?.[across] !== undefined) return rect;
  const along = across === 'x' ? 'y' : 'x';
  const span = across === 'x' ? 'w' : 'h';
  const length = across === 'x' ? 'h' : 'w';
  const lo = rect[along];
  const hi = lo + rect[length];
  const ordered = bands
    .filter(
      (band) =>
        band.w > 0 &&
        band.h > 0 &&
        rect[across] < band[across] + band[span] &&
        band[across] < rect[across] + rect[span] &&
        band[along] + band[length] > lo &&
        band[along] < hi,
    )
    .sort((a, b) => a[along] - b[along]);
  if (ordered.length === 0) return rect;

  let cursor = lo;
  let start = lo;
  let longest = 0;
  for (const band of ordered) {
    const gap = band[along] - cursor;
    if (gap > longest) {
      start = cursor;
      longest = gap;
    }
    cursor = Math.max(cursor, band[along] + band[length]);
  }
  if (hi - cursor > longest) {
    start = cursor;
    longest = hi - cursor;
  }
  return { ...rect, [along]: start, [length]: longest };
}

function union(a: Rect | undefined, b: Rect): Rect {
  if (!a) return { x: b.x, y: b.y, z: 0, w: b.w, h: b.h };
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    z: 0,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  };
}
