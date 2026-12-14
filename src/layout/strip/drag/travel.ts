import type { LayoutItem } from '../../../layout-types.js';
import type { StripConfig } from '../config.js';
import { effectiveMaxAxis, effectiveMinAxis } from '../extent.js';
import { paneStart } from '../row.js';
import { stepOf } from '../step.js';

/**
 * New sizes for every pane but `index` that together give up `delta` — take it
 * when positive, absorb it when negative. The panes after the seam go first, so
 * the seam follows the pointer and the panes before it stay put; those reach
 * in only for what the rest cannot give. Each pane moves in proportion to its
 * rendered `sizes`, none past its own floor or cap, or past where it already was.
 * Empty recipients split the remainder evenly when no nonzero weight can take it.
 */
export function shareOut(
  items: LayoutItem[],
  sizes: number[],
  index: number,
  delta: number,
  axis: 'x' | 'y',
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
    return remaining;
  };
  const after = items.map((_, i) => i).filter((i) => i > index);
  const before = items.map((_, i) => i).filter((i) => i < index);
  spread(before, spread(after, delta));
  return out;
}

/** How much a pane grows for its trailing seam to travel `travel` while every
 *  other pane holds, `share` of each free pixel landing before the seam. Past
 *  the free space the row is full, and growth goes one for one. */
export function seamGrowth(travel: number, free: number, share: number): number {
  const k = 1 - share;
  if (travel <= 0) return travel / k;
  return travel <= k * free ? travel / k : travel + share * free;
}

/** The extent a drag asks `sizes[index]` to take. Under a step a few pixels
 *  round to nothing, so a pointer drag resolves against the pointer rather
 *  than accumulating deltas; a keyboard step carries no pointer. */
export function steppedTarget(
  cfg: StripConfig,
  sizes: number[],
  index: number,
  axis: 'x' | 'y',
  usableMain: number,
  delta: number,
  point: { x: number; y: number } | undefined,
): number {
  const base = sizes[index] ?? 0;
  if (stepOf(cfg) === undefined || !point) return base + delta;
  return (
    (axis === 'x' ? point.x : point.y) -
    (cfg.padding ?? 0) -
    paneStart(cfg, sizes, index, usableMain)
  );
}
