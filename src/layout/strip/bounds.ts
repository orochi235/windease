import type { Affordance, LayoutItem } from '../../layout-types.js';
import type { StripConfig } from './config.js';
import { effectiveMaxAxis, effectiveMinAxis } from './extent.js';
import { EPS, stepBounds } from './step.js';

export function resizeCeiling(
  item: LayoutItem,
  base: number,
  items: LayoutItem[],
  sizes: number[],
  axis: 'x' | 'y',
  usableMain: number,
  cfg: StripConfig,
): number {
  const ownMax = effectiveMaxAxis(item, axis) ?? Number.POSITIVE_INFINITY;
  if (cfg.overflowMode === 'overlap') {
    const viewport = usableMain + (cfg.gap ?? 0) * Math.max(0, items.length - 1);
    return Math.min(ownMax, Math.max(base, viewport));
  }
  if (cfg.overflowMode === 'scroll') return ownMax;
  const index = items.indexOf(item);
  const otherMin = items.reduce((sum, other, i) => {
    if (other === item) return sum;
    if (i < index) return sum + sizes[i]!;
    return (
      sum +
      (other.lock?.resize === true ? sizes[i]! : Math.min(sizes[i]!, effectiveMinAxis(other, axis)))
    );
  }, 0);
  const available = usableMain - otherMin;
  return Math.min(ownMax, Math.max(base, available));
}

/** The reachable pane extents, including its current rendered extent. */
export function boundsFor(
  item: LayoutItem,
  valueNow: number,
  placedItems: LayoutItem[],
  sizes: number[],
  axis: 'x' | 'y',
  usableMain: number,
  cfg: StripConfig,
  range: ReturnType<typeof neighborRange> | undefined,
  step: number | undefined,
): NonNullable<Affordance['bounds']> {
  const min = range ? valueNow + range.lo : effectiveMinAxis(item, axis);
  const max = range
    ? valueNow + range.hi
    : resizeCeiling(item, valueNow, placedItems, sizes, axis, usableMain, cfg);
  const b = finishBounds(axis, valueNow, Math.min(min, valueNow), Math.max(max, valueNow));
  return step === undefined ? b : stepBounds(b, step);
}

/** Convert an extent range to the same seam-position units the drag consumes. */
export function seamPositionBounds(
  widths: NonNullable<Affordance['bounds']>,
  position: (extent: number) => number,
): NonNullable<Affordance['bounds']> {
  const now = position(widths.valueNow);
  const min = position(widths.valueMin);
  const max = position(widths.valueMax);
  return {
    ...widths,
    valueNow: now,
    valueMin: Math.min(now, min),
    valueMax: Math.max(now, max),
    atMin: now <= min + EPS,
    atMax: now >= max - EPS,
  };
}

function finishBounds(
  axis: 'x' | 'y',
  valueNow: number,
  valueMin: number,
  valueMax: number,
): NonNullable<Affordance['bounds']> {
  return {
    orientation: axis === 'x' ? 'horizontal' : 'vertical',
    valueNow,
    valueMin,
    valueMax,
    atMin: valueNow <= valueMin + EPS,
    atMax: valueNow >= valueMax - EPS,
  };
}

/** How far a neighbor seam may move from where it sits: `lo <= 0 <= hi`, in
 *  main-axis pixels added to `a` and taken from `b`. A pane already past one of
 *  its limits (a sliver stored under its min) may not move further past it, but
 *  is never pushed back inside it either, so a drag can stall and never reverse. */
export function neighborRange(
  a: LayoutItem,
  baseA: number,
  b: LayoutItem,
  baseB: number,
  axis: 'x' | 'y',
): { lo: number; hi: number; reachesFloorA: boolean; reachesFloorB: boolean } {
  if (a.lock?.resize || b.lock?.resize) {
    return { lo: 0, hi: 0, reachesFloorA: false, reachesFloorB: false };
  }
  const maxA = effectiveMaxAxis(a, axis);
  const maxB = effectiveMaxAxis(b, axis);
  const floorA = Math.min(0, effectiveMinAxis(a, axis) - baseA);
  const floorB = Math.max(0, baseB - effectiveMinAxis(b, axis));
  const lo = Math.max(floorA, maxB === undefined ? -Infinity : Math.min(0, baseB - maxB));
  const hi = Math.min(floorB, maxA === undefined ? Infinity : Math.max(0, maxA - baseA));
  return {
    lo,
    hi,
    reachesFloorA: lo <= floorA + EPS,
    reachesFloorB: hi >= floorB - EPS,
  };
}

/** Minimum size of the pane before a full end-aligned seam, limited by
 *  how much of its width the panes after the seam can absorb. */
export function fullEndFloor(
  items: LayoutItem[],
  sizes: number[],
  index: number,
  axis: 'x' | 'y',
): number {
  let capacity = 0;
  for (let i = index + 1; i < items.length; i++) {
    const item = items[i]!;
    if (item.lock?.resize === true) continue;
    capacity += Math.max(0, (effectiveMaxAxis(item, axis) ?? Infinity) - sizes[i]!);
  }
  const size = sizes[index]!;
  return Math.max(Math.min(effectiveMinAxis(items[index]!, axis), size), size - capacity);
}

/** Bounds for a seam that resizes the pane after it, as the seam's offset along
 *  the row: a drag moves it by exactly the delta, which a pane's extent under
 *  `end` does not. */
export function trailingBounds(
  axis: 'x' | 'y',
  at: number,
  next: LayoutItem,
  extent: number,
  free: number,
  step: number | undefined,
): NonNullable<Affordance['bounds']> {
  const max = effectiveMaxAxis(next, axis);
  const grow = Math.max(0, Math.min(free, (max ?? Number.POSITIVE_INFINITY) - extent));
  const shrink = Math.max(0, extent - effectiveMinAxis(next, axis));
  const widths = finishBounds(axis, extent, extent - shrink, extent + grow);
  const reachable = step === undefined ? widths : stepBounds(widths, step);
  const b = finishBounds(
    axis,
    at,
    at + extent - reachable.valueMax,
    at + extent - reachable.valueMin,
  );
  return step === undefined ? b : { ...b, step };
}
