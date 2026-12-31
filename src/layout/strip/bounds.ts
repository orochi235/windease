import type { LayoutItem } from '../../layout-types.js';
import type { StripConfig } from './config.js';
import { effectiveMaxAxis, effectiveMinAxis, explicitAxis } from './extent.js';
import { EPS, stepOf, stepped } from './step.js';

/**
 * The total the followers reach at their floors or caps. Under a step, lay
 * those requests out with the leading pane taking the difference. Its drawn
 * extent reports how much of that trade survives rounding.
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
  const limits = step === undefined ? undefined : [...sizes];
  for (let i = index + 1; i < items.length; i++) {
    const item = items[i]!;
    const size = sizes[i]!;
    const limit =
      direction > 0 ? (effectiveMaxAxis(item, axis) ?? Infinity) : effectiveMinAxis(item, axis);
    const next = item.lock?.resize === true || (limit - size) * direction < 0 ? size : limit;
    held += size;
    reached += next;
    if (limits) limits[i] = next;
  }
  if (!limits || step === undefined || !Number.isFinite(reached) || reached === held)
    return reached;
  const base = sizes[index]!;
  limits[index] = base + held - reached;
  if (limits[index]! < 0) return reached;
  const drawn = stepped(
    items,
    limits,
    axis,
    step,
    limits.map((explicit) => ({ explicit })),
  );
  const drawnReach = held + base - drawn[index]!;
  return direction > 0 ? Math.max(held, drawnReach) : Math.min(held, drawnReach);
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
