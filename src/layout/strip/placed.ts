import type { LayoutItem } from '../../layout-types.js';
import { isPinned, readCount, selectByCapacity } from '../capacity.js';
import { fitsWithin } from '../pack.js';
import { zoomedOf } from '../zoom.js';
import type { StripConfig } from './config.js';
import { collapseOf } from './extent.js';
import { intrinsicAxis, mainSizes, rowSpacing } from './row.js';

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

export function participatesInRow(item: LayoutItem): boolean {
  return collapseOf(item) !== 0;
}

/** Capacity-selected subset both `layout` and `dispatchAffordance` must agree
 *  on — the two drifting apart is the whole class of bug this closes. So the
 *  size budget under `overflowMode: 'unplaced'` is resolved here too, not at
 *  the one call site that happens to need it. */
export function placedOf(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  main: number | undefined,
): { placed: LayoutItem[]; unplaced: string[]; shut: Shut[] } {
  const cap = readCount(cfg.maxItems) ?? items.length;
  const counted =
    cap >= items.length ? { placed: items, unplaced: [] } : selectByCapacity(items, cap);
  const shut: Shut[] = [];
  const open: LayoutItem[] = [];
  for (const item of counted.placed) {
    if (participatesInRow(item)) open.push(item);
    else shut.push({ item, before: open.length });
  }
  const byCount = { placed: open, unplaced: counted.unplaced };
  if (cfg.overflowMode !== 'unplaced' || main === undefined) return { ...byCount, shut };

  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const priority = [...open.filter(isPinned), ...open.filter((item) => !isPinned(item))];
  const retained = new Set<LayoutItem>();
  let used = 2 * padding;
  let firstOversized = false;
  for (const item of priority) {
    const need = intrinsicAxis(item, axis, cfg, true) + (retained.size > 0 ? gap : 0);
    // The first pane is placed whatever its extent: an empty container hides
    // the overflow instead of showing it.
    if (retained.size > 0) {
      if (firstOversized || !fitsWithin(used + need, main)) continue;
      if (gap < 0) {
        // Check every edge in layout order. A negative gap can carry a pane
        // before x/y = 0, or leave an earlier pane ending past the last one.
        const row = open.filter((pane) => pane === item || retained.has(pane));
        const usable = main - 2 * padding - gap * (row.length - 1);
        const sizes = mainSizes(row, cfg, axis, usable);
        const { lead, spacing } = rowSpacing(cfg, sizes, usable);
        let start = padding + lead;
        const crossesEdge = sizes.some((size) => {
          const outside = !fitsWithin(0, start) || !fitsWithin(start + size, main - padding);
          start += size + spacing;
          return outside;
        });
        if (crossesEdge) continue;
      }
    }
    used += need;
    if (retained.size === 0 && cfg.oversize !== 'overflow')
      firstOversized = !fitsWithin(used, main);
    retained.add(item);
  }
  const placed = open.filter((item) => retained.has(item));
  const unplaced = [
    ...byCount.unplaced,
    ...open.filter((item) => !retained.has(item)).map(({ id }) => id),
  ];
  const before = [0];
  for (const item of open) before.push((before.at(-1) ?? 0) + Number(retained.has(item)));
  return {
    placed,
    unplaced,
    shut: shut.map((entry) => ({ ...entry, before: before[entry.before] ?? placed.length })),
  };
}

/** The strip's open zoom takes precedence over row capacity and overflow. */
export function stripPanes(items: LayoutItem[], cfg: StripConfig, axis: 'x' | 'y', main?: number) {
  return zoomedOf(items, cfg.zoom) ?? placedOf(items, cfg, axis, main);
}
