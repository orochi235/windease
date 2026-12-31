import type { LayoutItem } from '../../layout-types.js';
import type { StripConfig } from './config.js';
import { effectiveMaxAxis, effectiveMinAxis, explicitAxis } from './extent.js';
import { EPS, stepDown, stepOf, stepUp } from './step.js';

/**
 * The total extent the panes after `index` reach together once each meets its
 * cap (`direction` 1) or floor (-1). Under a `step` every pane stops on a whole
 * step but one, which holds the fraction the row leaves, so what the limits
 * have past a step counts for one pane only.
 */
function reachAfter(
  items: LayoutItem[],
  sizes: number[],
  index: number,
  axis: 'x' | 'y',
  step: number | undefined,
  direction: 1 | -1,
): number {
  let held = 0;
  let reached = 0;
  let spare = 0;
  for (let i = index + 1; i < items.length; i++) {
    const item = items[i]!;
    const size = sizes[i]!;
    held += size;
    const min = effectiveMinAxis(item, axis);
    const max = effectiveMaxAxis(item, axis) ?? Number.POSITIVE_INFINITY;
    const limit = direction > 0 ? max : min;
    if (item.lock?.resize === true || (limit - size) * direction < 0) {
      reached += size;
    } else if (
      step === undefined ||
      limit === Number.POSITIVE_INFINITY ||
      stepDown(max, step) < stepUp(min, step)
    ) {
      reached += limit;
    } else {
      const whole = direction > 0 ? stepDown(limit, step) : stepUp(limit, step);
      reached += whole;
      spare = Math.max(spare, (limit - whole) * direction);
    }
  }
  reached += spare * direction;
  return direction > 0 ? Math.max(held, reached) : Math.min(held, reached);
}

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
  let otherMin = reachAfter(items, sizes, index, axis, stepOf(cfg), -1);
  for (let i = 0; i < index; i++) otherMin += sizes[i]!;
  const available = usableMain - otherMin;
  return Math.min(ownMax, Math.max(base, available));
}

/** Whether only its content may size this pane, as a pane folded to its header. */
const contentHeld = (item: LayoutItem, axis: 'x' | 'y'): boolean =>
  item.lock?.resize === true &&
  item.hints?.sizing?.[axis === 'x' ? 'w' : 'h'] === 'content' &&
  explicitAxis(item, axis) === undefined;

/** The two panes the neighbor seam after `index` trades between: those beside it, or past any that only their
 *  content may size, which keep their size and move with the seam. */
export function seamPair(
  placed: readonly LayoutItem[],
  index: number,
  axis: 'x' | 'y',
): { lead: number; follow: number } {
  let lead = index;
  let follow = index + 1;
  while (lead >= 0 && contentHeld(placed[lead]!, axis)) lead--;
  while (follow < placed.length && contentHeld(placed[follow]!, axis)) follow++;
  return lead < 0 || follow >= placed.length
    ? { lead: index, follow: index + 1 }
    : { lead, follow };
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
  step: number | undefined,
): number {
  let held = 0;
  for (let i = index + 1; i < items.length; i++) held += sizes[i]!;
  const capacity = reachAfter(items, sizes, index, axis, step, 1) - held;
  const size = sizes[index]!;
  return Math.max(Math.min(effectiveMinAxis(items[index]!, axis), size), size - capacity);
}
