import type { LayoutItem } from '../../../layout-types.js';
import { PACK_EPSILON } from '../../pack.js';
import type { StripConfig } from '../config.js';
import { effectiveMaxAxis, effectiveMinAxis } from '../extent.js';
import { paneStart } from '../row.js';
import { resizeTarget, stepDown, stepOf, stepped, stepUp } from '../step.js';

/**
 * New sizes for every pane but `index` that together give up `delta` — take it
 * when positive, absorb it when negative. The panes after the seam go first, so
 * the seam follows the pointer and the panes before it stay put; those reach
 * in only for what the rest cannot give and when the seam can still move.
 * Each pane moves in proportion to its
 * rendered `sizes`, none past its own floor or cap, or past where it already was.
 * Empty recipients split the remainder evenly when no nonzero weight can take it.
 * Under a `step` the recipients land on whole steps among themselves: rounded
 * one by one at layout, what they leave could go back to the dragged pane.
 */
export function shareOut(
  items: LayoutItem[],
  sizes: number[],
  index: number,
  delta: number,
  axis: 'x' | 'y',
  useLeading: boolean,
  step: number | undefined,
): Map<string, number> {
  const out = new Map<string, number>();
  items.forEach((it, i) => {
    if (i !== index) out.set(it.id, sizes[i] ?? 0);
  });
  const spread = (indices: number[], amount: number): number => {
    let open = indices;
    let remaining = amount;
    for (let pass = 0; pass < items.length && Math.abs(remaining) > 1e-9 && open.length; pass++) {
      const total = open.reduce((s, i) => s + (out.get(items[i]!.id) ?? 0), 0);
      if (total <= 0 && remaining > 0) break;
      const still: number[] = [];
      let moved = 0;
      for (const i of open) {
        const it = items[i]!;
        const now = out.get(it.id) ?? 0;
        const floor = Math.min(effectiveMinAxis(it, axis), now);
        const cap = Math.max(effectiveMaxAxis(it, axis) ?? Number.POSITIVE_INFINITY, now);
        const weight = total > 0 ? now / total : 1 / open.length;
        const want = Math.min(cap, Math.max(floor, now - remaining * weight));
        if (remaining > 0 ? want > floor : want < cap) still.push(i);
        moved += now - want;
        out.set(it.id, want);
      }
      remaining -= moved;
      open = still;
    }
    if (step !== undefined && remaining !== amount) {
      const group = indices.map((i) => items[i]!);
      const planned = group.map((item) => out.get(item.id) ?? 0);
      const requests = planned.map((explicit) => ({ explicit }));
      const constrain = (i: number, size: number) => {
        const start = sizes[indices[i]!] ?? 0;
        return amount > 0 ? Math.min(start, size) : Math.max(start, size);
      };
      stepped(group, planned, axis, step, requests, constrain).forEach((size, i) => {
        out.set(group[i]!.id, size);
      });
    }
    return remaining;
  };
  const unlocked = items.flatMap((it, i) => (it.lock?.resize === true ? [] : [i]));
  const after = unlocked.filter((i) => i > index);
  const before = unlocked.filter((i) => i < index);
  const remaining = spread(after, delta);
  if (useLeading) spread(before, remaining);
  return out;
}

/** Seam position at a candidate extent, including any changing overlap gaps. */
export function overlapSeamAt(
  cfg: StripConfig,
  sizes: number[],
  index: number,
  usableMain: number,
  width: number,
  neighbor: boolean,
): number {
  const next = [...sizes];
  next[index] = width;
  if (neighbor) next[index + 1] = sizes[index + 1]! + sizes[index]! - width;
  return paneStart(cfg, next, index, usableMain) + width;
}

/** Invert the seam's position for a requested travel, up to its reachable limit. */
export function extentForTravel(
  seam: (extent: number) => number,
  base: number,
  travel: number,
  limit: number,
): number {
  const from = seam(base);
  const direction = Math.sign(travel);
  const need = Math.abs(travel);
  const reach = (width: number) => direction * (seam(width) - from);
  const reachable = reach(limit);
  if (reachable <= 1e-7) return base;
  const desired = Math.min(need, reachable);
  const toward = Math.sign(limit - base);
  const direct = base + toward * need;
  if (need < reachable && (limit - direct) * toward >= 0 && reach(direct) === need) {
    return direct;
  }
  // Choose the first extent that reaches the requested position. If travel
  // saturates, the far edge of the flat segment would resize without moving.
  let near = base;
  let far = limit;
  let nearTravel = 0;
  let farTravel = reachable;
  for (let i = 0; i < 32; i++) {
    const middle = (near + far) / 2;
    const moved = reach(middle);
    if (moved < desired) {
      near = middle;
      nearTravel = moved;
    } else {
      far = middle;
      farTravel = moved;
    }
  }
  // Within one sizing segment the seam moves linearly with the extent.
  return near + ((far - near) * (desired - nearTravel)) / (farTravel - nearTravel);
}

/** Choose an extent using the seam as it draws before and after step rounding. */
export function measuredResizeTarget(
  base: number,
  travel: number,
  min: number,
  max: number,
  continuous: (extent: number) => number,
  step: number | undefined,
  measured = continuous,
  increasing = true,
): number {
  const limit = travel > 0 === increasing ? max : min;
  const target = extentForTravel(continuous, base, travel, limit);
  if (step === undefined || target === base) return target;
  const origin = measured(base);
  const aim = origin + travel;
  let best = base;
  let error = Math.abs(travel);
  for (const candidate of [stepDown(target, step), stepUp(target, step)]) {
    const extent = resizeTarget(candidate, base, min, max, step);
    const at = measured(extent);
    const miss = Math.abs(at - aim);
    if ((at - origin) * travel <= PACK_EPSILON || miss > error + PACK_EPSILON) continue;
    if (miss < error - PACK_EPSILON || Math.abs(extent - base) < Math.abs(best - base)) {
      best = extent;
      error = miss;
    }
  }
  return best;
}

export function overlapResizeTarget(
  cfg: StripConfig,
  sizes: number[],
  index: number,
  usableMain: number,
  travel: number,
  min: number,
  max: number,
  neighbor = false,
): number {
  const base = sizes[index]!;
  const seam = (width: number) => overlapSeamAt(cfg, sizes, index, usableMain, width, neighbor);
  return measuredResizeTarget(base, travel, min, max, seam, stepOf(cfg));
}

/** How much a pane grows for its trailing seam to travel `travel` while every
 *  other pane holds, `share` of each free pixel landing before the seam. Past
 *  the free space the row is full, and growth goes one for one. */
export function seamGrowth(travel: number, free: number, share: number): number {
  const k = 1 - share;
  if (travel <= 0) {
    if (free >= 0) return travel / k;
    return travel >= free ? travel : free + (travel - free) / k;
  }
  return travel <= k * free ? travel / k : travel + share * free;
}

/** The extent a drag asks `sizes[index]` to take. A pointer drag resolves
 *  against the pointer, so a move the row or its host refused still counts
 *  toward the next one; a keyboard step carries no pointer. */
export function pointerTarget(
  cfg: StripConfig,
  sizes: number[],
  index: number,
  axis: 'x' | 'y',
  usableMain: number,
  delta: number,
  point: { x: number; y: number } | undefined,
): number {
  const base = sizes[index] ?? 0;
  if (!point) return base + delta;
  const want =
    (axis === 'x' ? point.x : point.y) -
    (cfg.padding ?? 0) -
    paneStart(cfg, sizes, index, usableMain);
  // A seam that kept up with the pointer moves by exactly the delta.
  return Math.abs(want - base - delta) <= 1e-6 ? base + delta : want;
}
