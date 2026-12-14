import type { LayoutItem, PlacedRect, Rect } from '../../layout-types.js';
import { turnedExtent } from '../turn.js';
import type { StripConfig } from './config.js';
import { collapseOf, drawnBox, sane, turnOf } from './extent.js';

/** A declared upright turn retains its intrinsic shape without drawing metadata. */
function shapeTurn(item: LayoutItem): number | undefined {
  const upright = item.hints?.turn;
  return (
    turnOf(item) ??
    (collapseOf(item) === undefined && upright !== undefined && upright % 360 === 0
      ? upright
      : undefined)
  );
}

/** What a child asks for along `axis` — its preferredSize, grown to the box a
 *  turn needs. A turned child reserves the rotated extent on both axes, which
 *  is why the row makes room for a card as it turns rather than after. */
export function preferredAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const deg = shapeTurn(item);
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
  const deg = shapeTurn(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box !== undefined && deg !== undefined) {
    const turned = turnedExtent(box.w, box.h, deg);
    const main = axis === 'x' ? turned.w : turned.h;
    const cross = axis === 'x' ? turned.h : turned.w;
    wanted = cross * Math.min(1, mainExtent / main);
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

/** Zoom controls the reserved box. Preserve the pane's rotation while
 *  fitting its drawn dimensions inside that box. */
export function zoomedStripRect(item: LayoutItem, rect: Rect): PlacedRect {
  const deg = turnOf(item);
  if (deg === undefined) return rect;
  if (rect.w === 0 || rect.h === 0) return { ...rect, turn: { deg, w: 0, h: 0 } };
  const intrinsic = drawnBox(item);
  if (!intrinsic && Math.abs(deg % 180) === 90) {
    return { ...rect, turn: { deg, w: rect.h, h: rect.w } };
  }
  const box = intrinsic ?? rect;
  const turned = turnedExtent(box.w, box.h, deg);
  const scale = Math.min(rect.w / turned.w, rect.h / turned.h);
  return { ...rect, turn: { deg, w: box.w * scale, h: box.h * scale } };
}
