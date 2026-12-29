import type { LayoutItem, LayoutResult, LayoutStrategy, Rect, Size } from '../layout-types.js';
import { trace } from '../trace.js';
import {
  fitsWithin,
  PACK_OVERFLOW_MODES,
  packBounded,
  packGap,
  packPocketPass,
  packPocketSize,
  packResult,
  packSize,
  setPackRule,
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

/** How a config sizes the rows of a `width`. A row is `count` items whose aspects sum to `aspect`. */
function rowSizing(options: Record<string, unknown>, width: number) {
  const cfg = options as JustifiedConfig;
  const gap = packGap(options);
  const target = positive(cfg.rowHeight) ? cfg.rowHeight : DEFAULT_ROW_HEIGHT;
  const maxRowHeight = positive(cfg.maxRowHeight)
    ? Math.max(cfg.maxRowHeight, target)
    : Number.POSITIVE_INFINITY;
  const justifyLast = cfg.justifyLast === true;
  /** Height that makes the row fill the width; `<= 0` when the gaps alone overfill it. */
  const fill = (count: number, aspect: number) => (width - gap * (count - 1)) / aspect;
  const targetFits = (count: number, aspect: number) =>
    target * aspect + gap * (count - 1) <= width;
  const keepsTarget = (count: number, aspect: number, last: boolean, filled: number) =>
    (last && !justifyLast && targetFits(count, aspect)) || filled > maxRowHeight;
  const height = (count: number, aspect: number, last: boolean) => {
    const filled = fill(count, aspect);
    return keepsTarget(count, aspect, last, filled) ? target : filled;
  };
  return { cfg, gap, target, maxRowHeight, justifyLast, fill, targetFits, keepsTarget, height };
}

/** The shortest prefix that fits `container` as one row, or 0. No prefix that
 *  breaks into rows is shorter, since its first row alone would fit too. */
function shortestFirstRow(
  items: readonly LayoutItem[],
  start: number,
  container: Size,
  options: Record<string, unknown>,
): number | undefined {
  if (packPocketSize(options)) return undefined;
  if (!positive(container.w)) return 0;
  const { height } = rowSizing(options, container.w);
  let aspect = 0;
  for (let i = start; i < items.length; i++) {
    const own = aspectOf(items[i]!);
    if (own === null) return 0;
    aspect += own;
    const count = i - start + 1;
    const h = height(count, aspect, true);
    if (!(h > 0)) return 0;
    if (fitsWithin(h, container.h)) return count;
  }
  return 0;
}

/** Fit the longest ordered prefix when the preferred row breaks run past the
 * bin. Track the shortest height to each break, using the last-row rule only
 * when a prefix actually ends there. */
function fittingPrefix(
  count: number,
  capacity: number,
  gap: number,
  heightOf: (start: number, end: number, last: boolean) => number,
): number {
  const heights = new Array<number>(count + 1).fill(Number.POSITIVE_INFINITY);
  heights[0] = 0;
  let end = 0;
  for (let i = 0; i < count; i++) {
    if (!Number.isFinite(heights[i])) continue;
    const top = heights[i]! + (i === 0 ? 0 : gap);
    for (let j = i + 1; j <= count; j++) {
      const height = heightOf(i, j, false);
      if (!(height > 0)) break;
      const bottom = top + height;
      if (fitsWithin(bottom, capacity) && bottom < heights[j]!) heights[j] = bottom;
      if (j > end && fitsWithin(top + heightOf(i, j, true), capacity)) end = j;
    }
  }
  return end;
}

interface RowChoice {
  end: number;
  height: number;
  stray: number;
  cost: number;
  tail?: RowChoice;
}

const compareCost = (a: RowChoice, b: RowChoice) => a.stray - b.stray || a.cost - b.cost;

/** Keep the choices whose lower height might let a better set of rows fit. */
function fitRowBreaks(
  end: number,
  capacity: number,
  gap: number,
  heightOf: (start: number, end: number, last: boolean) => number,
  score: (start: number, end: number, last: boolean) => Pick<RowChoice, 'stray' | 'cost'>,
): number[] {
  const rows: RowChoice[][] = new Array(end + 1);
  rows[end] = [{ end, height: 0, stray: 0, cost: 0 }];
  for (let i = end - 1; i >= 0; i--) {
    const candidates: RowChoice[] = [];
    for (let j = i + 1; j <= end; j++) {
      const last = j === end;
      const height = heightOf(i, j, last);
      if (!(height > 0)) break;
      const row = score(i, j, last);
      const extent = height + (last ? 0 : gap);
      for (const tail of rows[j]!) {
        const totalHeight = extent + tail.height;
        if (!fitsWithin(totalHeight, capacity)) break;
        candidates.push({
          end: j,
          height: totalHeight,
          stray: row.stray + tail.stray,
          cost: row.cost + tail.cost,
          tail,
        });
      }
    }
    candidates.sort((a, b) => a.height - b.height || compareCost(a, b));
    const choices: RowChoice[] = [];
    for (const candidate of candidates) {
      const best = choices.at(-1);
      if (!best || compareCost(candidate, best) < 0) choices.push(candidate);
    }
    rows[i] = choices;
  }
  const result: number[] = [];
  for (let row = rows[0]?.at(-1); row?.tail; row = row.tail) result.push(row.end);
  return result;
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
    pocket: { w: 'number', h: 'number' },
  },
  layout({ items, container, options }): LayoutResult<string> {
    const pocket = packPocketPass(justifiedStrategy, { items, container, options });
    if (pocket) return pocket;

    const width = container.w;
    const { cfg, gap, target, maxRowHeight, justifyLast, ...row } = rowSizing(options, width);
    const minRowHeight =
      cfg.minRowHeight === 0
        ? 0
        : positive(cfg.minRowHeight)
          ? Math.min(cfg.minRowHeight, target)
          : target / 2;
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
    const fillHeight = (i: number, j: number) => row.fill(j - i, prefix[j]! - prefix[i]!);
    const targetFits = (i: number, j: number) => row.targetFits(j - i, prefix[j]! - prefix[i]!);
    const keepsTarget = (i: number, j: number, last: boolean, fill: number) =>
      row.keepsTarget(j - i, prefix[j]! - prefix[i]!, last, fill);
    const heightOf = (i: number, j: number, last: boolean) =>
      row.height(j - i, prefix[j]! - prefix[i]!, last);

    /** How far `h` strays outside the band, squared; 0 inside it. */
    const strayOf = (h: number) =>
      h < minRowHeight ? (minRowHeight - h) ** 2 : h > maxRowHeight ? (h - maxRowHeight) ** 2 : 0;

    const score = (i: number, j: number, last: boolean) => {
      const fill = fillHeight(i, j);
      return last && !justifyLast && targetFits(i, j)
        ? { stray: 0, cost: 0 }
        : { stray: strayOf(fill), cost: (fill - target) ** 2 };
    };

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
        const { stray: rowStray, cost: rowCost } = score(i, j, j === n);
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
      last = fittingPrefix(n, container.h, gap, heightOf);
      breaks = fitRowBreaks(last, container.h, gap, heightOf, score);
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

setPackRule(justifiedStrategy, shortestFirstRow);
