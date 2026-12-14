import type { Affordance, LayoutItem } from '../../layout-types.js';
import { effectiveMaxAxis, effectiveMinAxis } from './extent.js';
import { stepBounds } from './step.js';

/** Effective reach of a resize affordance on `item`, given what siblings'
 *  minimums already claim. Mirrors `dispatchAffordance`'s clamp order.
 *
 *  `pair` is the neighbor under `resizeMode: 'neighbor'`, where the two panes
 *  conserve their total and the reach is bounded by the neighbor's limits
 *  rather than by every sibling's. Without it the affordance advertises a
 *  maximum the drag refuses to reach — which a DOM adapter publishes as
 *  `aria-valuemax`, promising a screen-reader user an extent that does not
 *  exist. */
export function boundsFor(
  item: LayoutItem,
  valueNow: number,
  placedItems: LayoutItem[],
  axis: 'x' | 'y',
  usableMain: number,
  pair?: { item: LayoutItem; extent: number },
  step?: number,
): NonNullable<Affordance['bounds']> {
  const b = rawBoundsFor(item, valueNow, placedItems, axis, usableMain, pair);
  return step === undefined ? b : stepBounds(b, step);
}

function rawBoundsFor(
  item: LayoutItem,
  valueNow: number,
  placedItems: LayoutItem[],
  axis: 'x' | 'y',
  usableMain: number,
  pair?: { item: LayoutItem; extent: number },
): NonNullable<Affordance['bounds']> {
  const own = effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis);

  if (pair) {
    const { lo, hi } = neighborRange(item, valueNow, pair.item, pair.extent, axis);
    return finishBounds(axis, valueNow, valueNow + lo, valueNow + hi);
  }
  const otherMinSum = placedItems
    .filter((it) => it.id !== item.id)
    .reduce((s, it) => s + effectiveMinAxis(it, axis), 0);
  let valueMax = usableMain - otherMinSum;
  if (max !== undefined && max < valueMax) valueMax = max;
  if (valueMax < own) valueMax = own;
  // A pane sized under its own min (a collapsed palette) would otherwise
  // advertise a range that excludes where it currently sits.
  const valueMin = Math.min(own, valueNow);
  if (valueMax < valueMin) valueMax = valueMin;

  return finishBounds(axis, valueNow, valueMin, valueMax, max);
}

function finishBounds(
  axis: 'x' | 'y',
  valueNow: number,
  valueMin: number,
  valueMax: number,
  ownMax?: number,
): NonNullable<Affordance['bounds']> {
  let hi = ownMax !== undefined && ownMax < valueMax ? ownMax : valueMax;
  if (hi < valueMin) hi = valueMin;
  return {
    orientation: axis === 'x' ? 'horizontal' : 'vertical',
    valueNow,
    valueMin,
    valueMax: hi,
    atMin: valueNow <= valueMin,
    atMax: valueNow >= hi,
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
): { lo: number; hi: number } {
  const maxA = effectiveMaxAxis(a, axis);
  const maxB = effectiveMaxAxis(b, axis);
  const lo = Math.max(
    Math.min(0, effectiveMinAxis(a, axis) - baseA),
    maxB === undefined ? Number.NEGATIVE_INFINITY : Math.min(0, baseB - maxB),
  );
  const hi = Math.min(
    maxA === undefined ? Number.POSITIVE_INFINITY : Math.max(0, maxA - baseA),
    Math.max(0, baseB - effectiveMinAxis(b, axis)),
  );
  return { lo, hi };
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
  const b = finishBounds(axis, at, at - grow, at + shrink);
  return step === undefined ? b : { ...b, step };
}
