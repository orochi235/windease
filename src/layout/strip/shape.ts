import type { LayoutItem, PlacedRect, Rect, Size } from '../../layout-types.js';
import { turnedExtent, turns } from '../turn.js';
import type { StripConfig } from './config.js';
import { collapseOf, drawnBox, effectiveMaxAxis, sane, turnOf } from './extent.js';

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

export function turnedPreferredAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const deg = shapeTurn(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box === undefined || deg === undefined) return undefined;
  const turned = turnedExtent(box.w, box.h, deg);
  return axis === 'x' ? turned.w : turned.h;
}

/** What a child asks for along the axis, including any turned footprint. */
export function preferredAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const turned = turnedPreferredAxis(item, axis);
  if (turned !== undefined) return turned;
  const p = item.hints?.preferredSize;
  const v = sane(axis === 'x' ? p?.w : p?.h, item, 'preferredSize');
  return v !== undefined && v > 0 ? v : undefined;
}

/** The proportions of a child that declares an `aspect` and no box, at an
 *  arbitrary scale. `'stretch'` declines to read them. */
function aspectBox(item: LayoutItem, cfg: StripConfig): Size | undefined {
  if ((cfg.crossAlign ?? 'stretch') === 'stretch') return undefined;
  const aspect = sane(item.hints?.aspect, item, 'aspect');
  return aspect !== undefined && aspect > 0 ? { w: aspect, h: 1 } : undefined;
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

  const wanted = shapedCross(item, cfg, axis, mainExtent);
  if (wanted === undefined) return fill;

  const cap = crossCap(item, axis);
  const extent = Math.min(wanted, fullCross, cap ?? Infinity);
  const slack = fullCross - extent;
  const offset = align === 'center' ? slack / 2 : align === 'end' ? slack : 0;
  return { extent, offset };
}

/** A zero cross hint leaves this axis uncapped. */
export function crossCap(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const cap = effectiveMaxAxis(item, axis === 'x' ? 'y' : 'x');
  return cap && cap < Number.MAX_VALUE ? cap : undefined;
}

/** The cross extent a pane asks for independently of the row's cross size. */
export function shapedCross(
  item: LayoutItem,
  cfg: StripConfig,
  axis: 'x' | 'y',
  mainExtent: number,
): number | undefined {
  if ((cfg.crossAlign ?? 'stretch') === 'stretch') return undefined;
  const deg = shapeTurn(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box !== undefined && deg !== undefined) {
    const turned = turnedExtent(box.w, box.h, deg);
    const main = axis === 'x' ? turned.w : turned.h;
    const cross = axis === 'x' ? turned.h : turned.w;
    return cross * Math.min(1, mainExtent / main);
  }
  const shape = aspectBox(item, cfg);
  if (shape === undefined) return undefined;
  const turned = turnedExtent(shape.w, shape.h, deg ?? 0);
  return mainExtent * (axis === 'x' ? turned.h / turned.w : turned.w / turned.h);
}

/** Whether a change to the slot's main axis can change the drawn cross axis. */
export function couplesAxes(
  item: LayoutItem,
  cfg: StripConfig,
  axis: 'x' | 'y',
  zoomed: boolean,
  mainMoves = true,
): boolean {
  if (turns(item.hints?.turn)) return true;
  if (!zoomed) return mainMoves && shapedCross(item, cfg, axis, 1) !== undefined;
  return (
    shapeTurn(item) !== undefined &&
    (drawnBox(item) !== undefined || aspectBox(item, cfg) !== undefined)
  );
}

/** The rect a child is placed at, carrying the box it is drawn at when the row
 *  reserved more than that for a turn. */
export function placedRect(item: LayoutItem, rect: Rect, cfg: StripConfig): PlacedRect {
  if (collapseOf(item) !== undefined) return { ...rect, collapsed: true };
  const deg = shapeTurn(item);
  if (deg === undefined) return rect;
  const box = drawnBox(item);
  if (box === undefined) {
    if (rect.w === 0 || rect.h === 0) return rect;
    return fitUnboxed(rect, deg, aspectBox(item, cfg));
  }
  const drawn = turnedExtent(box.w, box.h, deg);
  const scale = Math.min(1, rect.w / drawn.w, rect.h / drawn.h);
  return withDrawnBox(rect, deg, box.w * scale, box.h * scale);
}

/** Zoom controls the reserved box. Preserve the pane's rotation while
 *  fitting its drawn dimensions inside that box. */
export function zoomedStripRect(item: LayoutItem, rect: Rect, cfg: StripConfig): PlacedRect {
  const deg = shapeTurn(item);
  if (deg === undefined) return rect;
  if (rect.w === 0 || rect.h === 0) return { ...rect, turn: { deg, w: 0, h: 0 } };
  const intrinsic = drawnBox(item);
  if (!intrinsic) return fitUnboxed(rect, deg, aspectBox(item, cfg));
  return fitTurn(rect, deg, intrinsic);
}

/** Fit content without an intrinsic box inside its reserved slot, at the
 *  proportions of `shape` when it declares any and of the slot otherwise. */
function fitUnboxed(rect: Rect, deg: number, shape: Size | undefined): PlacedRect {
  if (shape !== undefined) return fitTurn(rect, deg, shape);
  if (deg % 360 === 0) return rect;
  if (Math.abs(deg % 180) === 90) return { ...rect, turn: { deg, w: rect.h, h: rect.w } };
  return fitTurn(rect, deg, rect);
}

/** Draw `box`, scaled up or down, as large as its turned footprint fits `rect`. */
function fitTurn(rect: Rect, deg: number, box: Size): PlacedRect {
  const turned = turnedExtent(box.w, box.h, deg);
  const scale = Math.min(rect.w / turned.w, rect.h / turned.h);
  return withDrawnBox(rect, deg, box.w * scale, box.h * scale);
}

function withDrawnBox(rect: Rect, deg: number, w: number, h: number): PlacedRect {
  if (deg % 360 === 0 && Math.abs(w - rect.w) < 1e-9 && Math.abs(h - rect.h) < 1e-9) return rect;
  return { ...rect, turn: { deg, w, h } };
}
