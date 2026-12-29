import type { LayoutItem, LayoutLimits } from '../../layout-types.js';
import { readCount, selectByCapacity } from '../capacity.js';
import { floorIn } from '../limits.js';
import { cappedFloor } from '../resize.js';
import type { StripConfig } from './config.js';
import { collapseOf, effectiveMaxAxis, effectiveMinAxis } from './extent.js';
import { participatesInRow } from './placed.js';
import { crossCap, shapedCross } from './shape.js';

/**
 * The least and most a row can measure with its panes inside their own limits. Along the axis they
 * add up with the gaps; across it the largest floor and the smallest cap bind. A row that scrolls,
 * withholds, or overlaps has somewhere to put what does not fit, so nothing binds along its axis.
 * Zooming a pane changes neither.
 */
export function stripLimits({
  items,
  options,
}: {
  items: LayoutItem[];
  options: Record<string, unknown>;
}): LayoutLimits | undefined {
  const cfg = options as StripConfig;
  const selected = selectByCapacity(items, readCount(cfg.maxItems) ?? items.length);
  const placed = selected.placed.filter(participatesInRow);
  const open = placed.filter((item) => collapseOf(item) === undefined);
  // A row with nothing open in it is held by whatever collapsed it, and has no panes to protect.
  if (open.length === 0) return undefined;
  const axis = cfg.axis === 'y' ? 'y' : 'x';
  const [main, cross] = axis === 'x' ? (['w', 'h'] as const) : (['h', 'w'] as const);
  const padding = 2 * Math.max(0, cfg.padding ?? 0);
  const spacing = padding + (cfg.gap ?? 0) * (placed.length - 1);
  const sum = (extent: (item: LayoutItem) => number) =>
    Math.max(
      0,
      placed.reduce((total, item) => total + extent(item), spacing),
    );

  const min: NonNullable<LayoutLimits['min']> = {};
  const max: NonNullable<LayoutLimits['max']> = {};
  if ((cfg.overflowMode ?? 'squeeze') === 'squeeze') {
    const floor = (item: LayoutItem) =>
      cappedFloor(effectiveMinAxis(item, axis), effectiveMaxAxis(item, axis));
    if (open.some((item) => floor(item) > 0)) min[main] = sum(floor);
    const capped = open.every((item) => effectiveMaxAxis(item, axis) !== undefined);
    // `justify` is a request for spare room, which a cap would take away.
    if (capped && (cfg.justify ?? 'start') === 'start') {
      const most = sum((item) => effectiveMaxAxis(item, axis)!);
      if (Number.isFinite(most)) max[main] = most;
    }
  }
  const floor = Math.max(...open.map((item) => floorIn(item, cross)));
  if (floor > 0) min[cross] = floor + padding;
  // A hint for the other axis alone carries a zero here, and caps nothing.
  const caps = open.flatMap((item) => {
    const cap = crossCap(item, axis);
    return cap !== undefined && shapedCross(item, cfg, axis, 1) === undefined ? [cap] : [];
  });
  if (caps.length > 0) max[cross] = Math.max(floor, Math.min(...caps)) + padding;

  const bounded = (limits: object) => Object.keys(limits).length > 0;
  if (!bounded(min) && !bounded(max)) return undefined;
  return { ...(bounded(min) ? { min } : {}), ...(bounded(max) ? { max } : {}) };
}
