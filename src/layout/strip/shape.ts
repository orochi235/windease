import type { LayoutItem, PlacedRect, Rect, Size } from '../../layout-types.js';
import { turnedExtent, turns } from '../turn.js';
import type { StripConfig } from './config.js';
import { collapseOf, sane } from './extent.js';

/** The angle this child declares, or undefined when it does not turn. */
function turnOf(item: LayoutItem): number | undefined {
  if (collapseOf(item) !== undefined) return undefined;
  const deg = item.hints?.turn;
  return turns(deg) ? deg : undefined;
}

/** The box a child is drawn at, before any turn — its preferredSize, else what
 *  the adapter measured. Undefined when it states neither, which is what makes
 *  a turn inert on a child whose size the row decides. */
function drawnBox(item: LayoutItem): Size | undefined {
  const p = item.hints?.preferredSize;
  const w = sane(p?.w, item, 'preferredSize') ?? item.natural?.w;
  const h = sane(p?.h, item, 'preferredSize') ?? item.natural?.h;
  if (w === undefined || h === undefined || w <= 0 || h <= 0) return undefined;
  return { w, h };
}

/** What a child asks for along `axis` — its preferredSize, grown to the box a
 *  turn needs. A turned child reserves the rotated extent on both axes, which
 *  is why the row makes room for a card as it turns rather than after. */
export function preferredAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const deg = turnOf(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box !== undefined && deg !== undefined) {
    const turned = turnedExtent(box.w, box.h, deg);
    return axis === 'x' ? turned.w : turned.h;
  }
  const p = item.hints?.preferredSize;
  const v = sane(axis === 'x' ? p?.w : p?.h, item, 'preferredSize');
  return v !== undefined && v > 0 ? v : undefined;
}

/** A child's cross extent and the offset that aligns it, given the row's full
 *  cross extent and the main extent the row settled on.
 *
 *  A child fills the cross axis unless it declares a shape — a `turn`, whose
 *  rotated box is concrete, or an `aspect`, which derives the cross from the
 *  main the row just decided. `'stretch'` declines to read either. */
export function crossOf(
  item: LayoutItem,
  cfg: StripConfig,
  axis: 'x' | 'y',
  mainExtent: number,
  fullCross: number,
): { extent: number; offset: number } {
  const align = cfg.crossAlign ?? 'stretch';
  const fill = { extent: fullCross, offset: 0 };
  if (align === 'stretch') return fill;

  let wanted: number | undefined;
  // A declared upright turn still has the same intrinsic shape at the end
  // of an animation. Only drawing metadata requires a nonzero rotation.
  const upright = item.hints?.turn;
  const deg =
    turnOf(item) ??
    (collapseOf(item) === undefined && upright !== undefined && upright % 360 === 0
      ? upright
      : undefined);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box !== undefined && deg !== undefined) {
    const turned = turnedExtent(box.w, box.h, deg);
    wanted = axis === 'x' ? turned.h : turned.w;
  } else {
    const aspect = sane(item.hints?.aspect, item, 'aspect');
    if (aspect !== undefined && aspect > 0) {
      wanted = axis === 'x' ? mainExtent / aspect : mainExtent * aspect;
    }
  }
  if (wanted === undefined) return fill;

  const extent = Math.min(wanted, fullCross);
  const slack = fullCross - extent;
  const offset = align === 'center' ? slack / 2 : align === 'end' ? slack : 0;
  return { extent, offset };
}

/** The rect a child is placed at, carrying the box it is drawn at when the row
 *  reserved more than that for a turn. */
export function placedRect(item: LayoutItem, rect: Rect): PlacedRect {
  if (collapseOf(item) !== undefined) return { ...rect, collapsed: true };
  const deg = turnOf(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box === undefined || deg === undefined) return rect;
  const drawn = turnedExtent(box.w, box.h, deg);
  const scale = Math.min(1, rect.w / drawn.w, rect.h / drawn.h);
  return { ...rect, turn: { deg, w: box.w * scale, h: box.h * scale } };
}
