import type { PlacedRect, Rect, Size, StickyInset, VisibleRect } from '../layout-types.js';
import type { LayoutPoint } from '../space.js';

/**
 * Where a sticky placement shows while `visible` is in view: at its own
 * position until the scroll reaches it, then held `inset` from the visible
 * edge on each axis the inset names. Pure, so a host recomputes it per scroll
 * frame without re-running the strategy.
 *
 * @group Layout
 */
export function stuckRect<T extends Rect>(
  rect: T,
  inset: StickyInset | undefined,
  visible: VisibleRect,
): T {
  if (!inset) return rect;
  const x = stuckOffset(rect.x, rect.w, inset.x, visible.x, visible.w, inset.trailingX);
  const y = stuckOffset(rect.y, rect.h, inset.y, visible.y, visible.h, inset.trailingY);
  return x === rect.x && y === rect.y ? rect : { ...rect, x, y };
}

function stuckOffset(
  at: number,
  size: number,
  inset: number | undefined,
  start: number,
  extent: number,
  trailing: boolean | undefined,
): number {
  if (inset === undefined) return at;
  if (!trailing) return Math.max(at, start + inset);
  return Math.min(at, start + extent - size - inset);
}

interface ShownLayout {
  placements: ReadonlyMap<string, PlacedRect>;
  sticky?: ReadonlyMap<string, StickyInset> | undefined;
  visible: VisibleRect;
}

/**
 * Where a placed child shows now: its placement, held in view if it is sticky.
 *
 * @group Layout
 */
export function shownRect(layout: ShownLayout, id: string): PlacedRect | undefined {
  const placed = layout.placements.get(id);
  return placed && stuckRect(placed, layout.sticky?.get(id), layout.visible);
}

/**
 * The point of `id`'s placement under `point`, for a point over where the child
 * shows. The same point unless the child is stuck away from its placement.
 *
 * @group Layout
 */
export function restingPoint(layout: ShownLayout, id: string, point: LayoutPoint): LayoutPoint {
  const placed = layout.placements.get(id);
  const shown = shownRect(layout, id);
  if (!placed || !shown || placed === shown) return point;
  return { x: point.x + placed.x - shown.x, y: point.y + placed.y - shown.y };
}

/**
 * The size a child is drawn at. A turned child's placement is the larger box
 * reserved for its rotation.
 *
 * @group Layout
 */
export function drawnSize(placed: PlacedRect): Size {
  const { w, h } = placed.turn ?? placed;
  return { w, h };
}

/**
 * The individual rectangles frozen panes cover while `visible` is in view, grouped by
 * the axis they stick on. Use with `clipUnderBands` to keep gaps open.
 *
 * @group Layout
 */
export function frozenPaneRects(
  placements: ReadonlyMap<string, Rect>,
  sticky: ReadonlyMap<string, StickyInset>,
  visible: VisibleRect,
): { x: Rect[]; y: Rect[] } {
  const bands: { x: Rect[]; y: Rect[] } = { x: [], y: [] };
  for (const [id, inset] of sticky) {
    const placed = placements.get(id);
    if (!placed || !(placed.w > 0 && placed.h > 0)) continue;
    const rect = stuckRect(placed, inset, visible);
    if (inset.x !== undefined) bands.x.push(rect);
    if (inset.y !== undefined) bands.y.push(rect);
  }
  return bands;
}

/**
 * The boxes frozen panes cover while `visible` is in view: `x` bounds every placement held on
 * x (a frozen column), `y` every one held on y (a heading row).
 *
 * @group Layout
 */
export function frozenBands(
  placements: ReadonlyMap<string, Rect>,
  sticky: ReadonlyMap<string, StickyInset>,
  visible: VisibleRect,
): { x?: Rect; y?: Rect } {
  const bands: { x?: Rect; y?: Rect } = {};
  for (const [id, inset] of sticky) {
    const placed = placements.get(id);
    if (!placed || !(placed.w > 0 && placed.h > 0)) continue;
    const r = stuckRect(placed, inset, visible);
    if (inset.x !== undefined) bands.x = union(bands.x, r);
    if (inset.y !== undefined) bands.y = union(bands.y, r);
  }
  return bands;
}

/**
 * A seam's `rect` less the part lying under the frozen band it scrolls beneath:
 * a column seam under a frozen column, a row seam under a heading row. It keeps
 * the piece with the most room in `visible`, or the longer piece when none
 * is specified. A fully covered seam shrinks to nothing and stays focusable.
 * A seam held on its own axis is never beneath that band.
 *
 * @group Layout
 */
export function clipUnderBand<T extends Rect>(
  rect: T,
  across: 'x' | 'y',
  bands: { x?: Rect; y?: Rect },
  own: StickyInset | undefined,
  visible?: VisibleRect,
): T {
  const band = bands[across];
  return band ? clipUnderBands(rect, across, [band], own, visible) : rect;
}

/**
 * Keep the uninterrupted stretch with the most room in view, or the longest when visibility ties.
 * @group Layout
 */
export function clipUnderBands<T extends Rect>(
  rect: T,
  across: 'x' | 'y',
  bands: readonly Rect[],
  own?: StickyInset,
  visible?: VisibleRect,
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
  let bestVisible = 0;
  const consider = (from: number, to: number) => {
    const gap = to - from;
    const shown = visible
      ? Math.max(0, Math.min(to, visible[along] + visible[length]) - Math.max(from, visible[along]))
      : gap;
    if (shown > bestVisible || (shown === bestVisible && gap > longest)) {
      start = from;
      longest = gap;
      bestVisible = shown;
    }
  };
  for (const band of ordered) {
    consider(cursor, band[along]);
    cursor = Math.max(cursor, band[along] + band[length]);
  }
  consider(cursor, hi);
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
