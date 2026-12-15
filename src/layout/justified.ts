import type { LayoutItem, LayoutResult, LayoutStrategy, Rect } from '../layout-types.js';
import { trace } from '../trace.js';
import {
  fitsWithin,
  PACK_OVERFLOW_MODES,
  packBounded,
  packGap,
  packPocketPass,
  packResult,
  packSize,
} from './pack.js';

interface JustifiedConfig {
  rowHeight?: number;
  gap?: number;
  maxRowHeight?: number;
  minRowHeight?: number;
  justifyLast?: boolean;
}

const DEFAULT_ROW_HEIGHT = 200;

const positive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** `hints.aspect`, else the measured or preferred size's width ÷ height. */
function aspectOf(item: LayoutItem): number | null {
  if (positive(item.hints?.aspect)) return item.hints.aspect;
  const size = packSize(item);
  return size ? size.w / size.h : null;
}

/** Fit the longest ordered prefix when the preferred row breaks run past the
 * bin. Track the shortest height to each break, using the last-row rule only
 * when a prefix actually ends there. */
function fittingRows(
  count: number,
  capacity: number,
  gap: number,
  heightOf: (start: number, end: number, last: boolean) => number,
  allowsHeight: (height: number) => boolean = () => true,
): number[] {
  const heights = new Array<number>(count + 1).fill(Number.POSITIVE_INFINITY);
  const previous = new Array<number>(count + 1).fill(0);
  heights[0] = 0;
  let end = 0;
  let start = 0;
  let minimum = Number.POSITIVE_INFINITY;
  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(heights[i])) continue;
    const top = heights[i]! + (i === 0 ? 0 : gap);
    for (let j = i + 1; j <= count; j++) {
      const height = heightOf(i, j, false);
      if (!(height > 0)) break;
      const bottom = top + height;
      if (allowsHeight(height) && fitsWithin(bottom, capacity) && bottom < heights[j]!) {
        heights[j] = bottom;
        previous[j] = i;
      }
      const lastHeight = heightOf(i, j, true);
      const lastBottom = top + lastHeight;
      if (
        allowsHeight(lastHeight) &&
        fitsWithin(lastBottom, capacity) &&
        (j > end || (j === end && lastBottom < minimum))
      ) {
        end = j;
        start = i;
        minimum = lastBottom;
      }
    }
  }
  if (end === 0) return [];
  const breaks = [end];
  for (let i = start; i > 0; i = previous[i]!) breaks.push(i);
  return breaks.reverse();
}

/**
 * Justified rows, the Flickr and Google Photos layout: each item keeps its
 * aspect, and each row is scaled so it fills the container's width exactly.
 * Row breaks are chosen together, minimizing the summed squared difference
 * between each row's height and `rowHeight`, so one awkward item does not
 * leave a row badly stretched the way a greedy fill can.
 *
 * `minRowHeight` and `maxRowHeight` bound the band a row's height should keep
 * to. Breaks that stray outside it least win first — summed squared distance
 * past the band's edges — and only then the least deviation from `rowHeight`.
 * So a row takes fewer items rather than shrink below the floor, and more
 * rather than grow past the cap, whenever some break allows; when none does,
 * the nearest miss wins. A row that would have to grow past `maxRowHeight` to
 * fill the width stays ragged at `rowHeight`; one below `minRowHeight`, as a
 * lone panorama is, still fills the width. A `maxRowHeight` below
 * `rowHeight`, or a `minRowHeight` above it, reads as `rowHeight`.
 * `minRowHeight` defaults to half of `rowHeight`; `0` removes the floor.
 *
 * The last row stays at `rowHeight`, ragged, unless `justifyLast` is set or it
 * is too wide to fit at that height. Rows grow down past `container.h`, and
 * the excess is reported as `overflow`. With `overflowMode: 'unplaced'`,
 * the layout can choose tighter row breaks to fit more of the ordered prefix.
 *
 * Aspect is `hints.aspect`, else `natural` or `hints.preferredSize`; an item
 * with none goes to `unplaced`. Config takes `rowHeight` (default 200), `gap`,
 * `maxRowHeight`, `minRowHeight`, `justifyLast` and `pocket`.
 *
 * `pocket: { w, h }` holds back every item whose width and height are both
 * under that size and packs them together into the largest empty rectangle the
 * rows leave, instead of each breaking up a row.
 * @group Strategies
 */
export const justifiedStrategy: LayoutStrategy<void, string> = {
  name: 'justified',
  configSpec: {
    rowHeight: 'number',
    gap: 'number',
    maxRowHeight: 'number',
    minRowHeight: 'number',
    justifyLast: 'boolean',
    overflowMode: PACK_OVERFLOW_MODES,
    pocket: 'object',
  },
  layout({ items, container, options }): LayoutResult<string> {
    const pocket = packPocketPass(justifiedStrategy, { items, container, options });
    if (pocket) return pocket;

    const cfg = options as JustifiedConfig;
    const gap = packGap(options);
    const target = positive(cfg.rowHeight) ? cfg.rowHeight : DEFAULT_ROW_HEIGHT;
    const maxRowHeight = positive(cfg.maxRowHeight)
      ? Math.max(cfg.maxRowHeight, target)
      : Number.POSITIVE_INFINITY;
    const minRowHeight =
      cfg.minRowHeight === 0
        ? 0
        : positive(cfg.minRowHeight)
          ? Math.min(cfg.minRowHeight, target)
          : target / 2;
    const justifyLast = cfg.justifyLast === true;
    const width = container.w;
    const bounded = packBounded(options);

    const unplaced: string[] = [];
    const ids: string[] = [];
    const aspects: number[] = [];
    for (const item of items) {
      const aspect = positive(width) ? aspectOf(item) : null;
      if (aspect === null) unplaced.push(item.id);
      else {
        ids.push(item.id);
        aspects.push(aspect);
      }
    }

    const n = aspects.length;
    const prefix = [0];
    for (const a of aspects) prefix.push(prefix[prefix.length - 1]! + a);
    /** Height that makes items `i..j-1` fill the width; `<= 0` when the gaps alone overfill it. */
    const fillHeight = (i: number, j: number) =>
      (width - gap * (j - i - 1)) / (prefix[j]! - prefix[i]!);
    const targetFits = (i: number, j: number) =>
      target * (prefix[j]! - prefix[i]!) + gap * (j - i - 1) <= width;
    const keepsTarget = (i: number, j: number, last: boolean, fill: number) =>
      (last && !justifyLast && targetFits(i, j)) || fill > maxRowHeight;
    const heightOf = (i: number, j: number, last: boolean) => {
      const fill = fillHeight(i, j);
      return keepsTarget(i, j, last, fill) ? target : fill;
    };

    /** How far `h` strays outside the band, squared; 0 inside it. */
    const strayOf = (h: number) =>
      h < minRowHeight ? (minRowHeight - h) ** 2 : h > maxRowHeight ? (h - maxRowHeight) ** 2 : 0;

    // stray[i] is the least summed stray laying out items i..n-1, cost[i] the least
    // deviation among breaks with that stray; next[i] where row i ends.
    const stray = new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY);
    const cost = new Array<number>(n + 1).fill(Number.POSITIVE_INFINITY);
    const next = new Array<number>(n + 1).fill(n);
    stray[n] = 0;
    cost[n] = 0;
    for (let i = n - 1; i >= 0; i--) {
      for (let j = i + 1; j <= n; j++) {
        const h = fillHeight(i, j);
        if (j > i + 1 && h <= 0) break;
        const ragged = j === n && !justifyLast && targetFits(i, j);
        const rowStray = ragged ? 0 : strayOf(h);
        const rowCost = ragged ? 0 : (h - target) ** 2;
        const totalStray = rowStray + stray[j]!;
        const total = rowCost + cost[j]!;
        if (totalStray < stray[i]! || (totalStray === stray[i]! && total < cost[i]!)) {
          stray[i] = totalStray;
          cost[i] = total;
          next[i] = j;
        }
        // Below the target, adding items only grows this row's stray and cost, so
        // once it alone matches the best total no longer row can win.
        const beaten = rowStray > stray[i]! || (rowStray === stray[i]! && rowCost >= cost[i]!);
        if (h < target && beaten) break;
      }
    }

    let breaks: number[] = [];
    let bottom = 0;
    let last = n;
    for (let i = 0; i < n; i = next[i]!) {
      const j = next[i]!;
      bottom += heightOf(i, j, j === n);
      if (bounded && !fitsWithin(bottom, container.h)) break;
      breaks.push(j);
      bottom += gap;
    }
    if (bounded && (breaks.at(-1) ?? 0) < n) {
      const withinBand = fittingRows(
        n,
        container.h,
        gap,
        heightOf,
        (height) => fitsWithin(minRowHeight, height) && fitsWithin(height, maxRowHeight),
      );
      const inBandCount = withinBand.at(-1) ?? 0;
      const fitting = inBandCount < n ? fittingRows(n, container.h, gap, heightOf) : withinBand;
      breaks = inBandCount === (fitting.at(-1) ?? 0) ? withinBand : fitting;
      last = breaks.at(-1) ?? 0;
    }

    const placements = new Map<string, Rect>();
    let y = 0;
    let i = 0;
    let ragged = 0;
    let underFloor = 0;
    for (const j of breaks) {
      const fill = fillHeight(i, j);
      const keepTarget = keepsTarget(i, j, j === last, fill);
      const h = keepTarget ? target : fill;
      if (keepTarget) ragged++;
      else if (h < minRowHeight) underFloor++;
      let x = 0;
      for (let k = i; k < j; k++) {
        const w = !keepTarget && k === j - 1 ? width - x : aspects[k]! * h;
        placements.set(ids[k]!, { x, y, z: 0, w, h });
        x += w + gap;
      }
      y += h + gap;
      i = j;
    }

    const result = packResult(items, placements, container);
    trace(
      'layout',
      `justified: ${n} of ${items.length} in ${breaks.length} rows (${ragged} ragged, ${underFloor} under the ${minRowHeight} floor) at w=${width}, target ${target}, gap ${gap}`,
      { unplaced, overflow: result.overflow },
    );
    return result;
  },
};
