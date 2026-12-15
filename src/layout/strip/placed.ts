import type { LayoutItem } from '../../layout-types.js';
import { readCount, selectByCapacity } from '../capacity.js';
import { PACK_EPSILON } from '../pack.js';
import type { StripConfig } from './config.js';
import { collapseOf } from './extent.js';
import { intrinsicAxis } from './row.js';

/** A child collapsed to nothing, and how many placed panes precede it. It is
 *  out of the row — no extent, no gap, no seam — and placed at the seam it
 *  would otherwise open. */
interface Shut {
  item: LayoutItem;
  before: number;
}

/** Whether a seam may be drawn after `item`. A collapsed pane's extent is the
 *  policy's, so a drag on either side of one would store a size nothing reads. */
export function seamed(item: LayoutItem, next: LayoutItem | undefined): boolean {
  return next !== undefined && collapseOf(item) === undefined && collapseOf(next) === undefined;
}

/** Capacity-selected subset both `layout` and `dispatchAffordance` must agree
 *  on — the two drifting apart is the whole class of bug this closes. So the
 *  size budget under `overflowMode: 'unplaced'` is resolved here too, not at
 *  the one call site that happens to need it. */
export function placedOf(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  main: number,
): { placed: LayoutItem[]; unplaced: string[]; shut: Shut[] } {
  const cap = readCount(cfg.maxItems) ?? items.length;
  const counted = selectByCapacity(items, Math.min(items.length, cap));
  const shut: Shut[] = [];
  const open: LayoutItem[] = [];
  for (const item of counted.placed) {
    if (collapseOf(item) === 0) shut.push({ item, before: open.length });
    else open.push(item);
  }
  const byCount = { placed: open, unplaced: counted.unplaced };
  if (cfg.overflowMode !== 'unplaced') return { ...byCount, shut };

  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const placed: LayoutItem[] = [];
  const unplaced = [...byCount.unplaced];
  let used = 2 * padding;
  let firstOversized = false;
  for (const item of byCount.placed) {
    const need = intrinsicAxis(item, axis, cfg, true) + (placed.length > 0 ? gap : 0);
    // The first pane is placed whatever its extent: an empty container hides
    // the overflow instead of showing it.
    if (placed.length > 0 && (firstOversized || used + need > main + PACK_EPSILON)) {
      unplaced.push(item.id);
      continue;
    }
    used += need;
    if (placed.length === 0 && cfg.oversize !== 'overflow')
      firstOversized = used > main + PACK_EPSILON;
    placed.push(item);
  }
  const retained = new Set(placed);
  const before = [0];
  for (const item of open) before.push((before.at(-1) ?? 0) + Number(retained.has(item)));
  return {
    placed,
    unplaced,
    shut: shut.map((entry) => ({ ...entry, before: before[entry.before] ?? placed.length })),
  };
}
