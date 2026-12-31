// src/layout/resize.ts

export interface ClampItem {
  id: string;
  /** Explicit user-intent size along the main axis, or undefined. */
  explicit: number | undefined;
  /** Minimum acceptable size along the main axis (0 if no hint). */
  min: number;
  /** Maximum acceptable size along the main axis, or undefined for no ceiling. */
  max?: number | undefined;
  /** Positive fraction of what the explicit items leave. Ignored when
   *  `explicit` is set. */
  share?: number | undefined;
  /** Takes what the others leave. Keeps the unconstrained items from claiming a mean share. */
  fill?: boolean | undefined;
}

export interface ClampInput {
  /** Total main-axis extent available after subtracting padding + gaps. */
  available: number;
  items: readonly ClampItem[];
}

/**
 * Compute per-item main-axis extents given a mix of explicitly-sized and
 * unconstrained items.
 *
 * `minSize` floors an item that did not ask for a size. An explicit size is
 * the consumer's stated intent and is rendered as written, even below that
 * item's own min — which is what makes a deliberately undersized pane (a
 * collapsed palette shrunk to its header) expressible without a second piece
 * of state. `min` remains a hard floor on the *resize* path, so a gutter drag
 * still refuses to cross it; see `stripStrategy.dispatchAffordance`.
 *
 * Rules:
 *  1. Unconstrained items collectively need at least sum(min).
 *  2. Explicit items are capped at their own `max`, then scaled proportionally
 *     down until the leftover accommodates the unconstrained mins. An item
 *     that would scale below its floor freezes there and leaves the pool, so
 *     nothing collapses to zero under pressure. Space a cap frees up flows
 *     into the leftover pool rather than being lost.
 *  3. Shared items split the leftover after explicit items in proportion to
 *     their shares. With unconstrained items present a share is a fraction of
 *     that leftover (shares summing past 1 are normalized); without any, the
 *     shares are normalized to fill it, and what a capped share gives up goes
 *     to the uncapped ones. Each is floored at its min and capped at its max,
 *     then resolved like an explicit size: scaled down, floors
 *     frozen, until the unconstrained mins fit. The shared floors are reserved
 *     in step 2 alongside the unconstrained ones.
 *     When the shares leave the unconstrained items less than the mean share
 *     in all, each of those takes the mean as its share instead, unless one
 *     of them is marked `fill`.
 *  4. Leftover after explicit and shared items is distributed equally among
 *     unconstrained items, within each one's `[min, max]`: an item whose
 *     bound binds takes it, and the others share the rest. So a larger floor
 *     is paid for by its siblings rather than overflowing a row that fits.
 */
export function clampExplicitSizes(input: ClampInput): Map<string, number> {
  return allocateExplicitSizes(input);
}

export function allocateExplicitSizes(
  input: ClampInput,
): Map<string, number> & { explicitScale: number } {
  const out = new Map<string, number>() as Map<string, number> & { explicitScale: number };
  out.explicitScale = 1;
  if (input.items.length === 0) return out;

  const items = withAverageFloor(input.items);
  const explicits = items.filter((it) => it.explicit !== undefined);
  const shared = items.filter((it) => it.explicit === undefined && it.share !== undefined);
  const unconstrained = items.filter((it) => it.explicit === undefined && it.share === undefined);
  const unconstrainedMinSum = unconstrained.reduce((s, it) => s + autoFloor(it), 0);
  const sharedMinSum = shared.reduce((s, it) => s + autoFloor(it), 0);

  const requested = new Map<string, number>();
  for (const it of explicits) {
    let v = it.explicit ?? 0;
    if (it.max !== undefined && v > it.max) v = it.max;
    requested.set(it.id, v);
  }

  // Budget available for explicit items: total minus what we MUST reserve
  // for the other items' minimums.
  const explicitBudget = Math.max(0, input.available - unconstrainedMinSum - sharedMinSum);
  // An item capped by a max below its min floors at that cap, preserving the
  // min-then-max resolution above.
  out.explicitScale = scaleInto(
    explicits,
    requested,
    (it) => Math.min(it.min, requested.get(it.id) ?? 0),
    explicitBudget,
    out,
  );

  let usedByExplicit = 0;
  for (const it of explicits) usedByExplicit += out.get(it.id) ?? 0;
  const afterExplicit = Math.max(0, input.available - usedByExplicit);

  let usedByShared = 0;
  if (shared.length > 0 && unconstrained.length === 0) {
    const sizes = shareLeftover(
      shared.map((item) => ({
        lo: autoFloor(item),
        hi: item.max ?? Number.POSITIVE_INFINITY,
        weight: item.share ?? 0,
      })),
      afterExplicit,
    );
    shared.forEach((item, index) => {
      const size = sizes[index] ?? 0;
      out.set(item.id, size);
      usedByShared += size;
    });
  } else if (shared.length > 0) {
    // Beside an unconstrained item a share is a fixed fraction and that item
    // takes what a cap frees.
    const total = shared.reduce((s, item) => s + (item.share ?? 0), 0);
    for (const item of shared) {
      const ask = ((item.share ?? 0) / Math.max(1, total)) * afterExplicit;
      const size = Math.min(ask, item.max ?? Number.POSITIVE_INFINITY);
      requested.set(item.id, Math.max(size, autoFloor(item)));
    }
    scaleInto(shared, requested, autoFloor, Math.max(0, afterExplicit - unconstrainedMinSum), out);
    for (const it of shared) usedByShared += out.get(it.id) ?? 0;
  }

  const leftover = Math.max(0, afterExplicit - usedByShared);
  const shares = shareLeftover(
    unconstrained.map((it) => ({ lo: autoFloor(it), hi: it.max ?? Number.POSITIVE_INFINITY })),
    leftover,
  );
  unconstrained.forEach((it, i) => {
    out.set(it.id, shares[i] ?? 0);
  });

  return out;
}

/**
 * Gives every unconstrained item the mean share when the shares leave less
 * than the mean in all, as i3 hands a window moved into a split an equal
 * share. A pane moved in from a split on the other axis, or a tab dragged out
 * of a stack, carries no share for this axis and would otherwise get nothing.
 */
function withAverageFloor(items: readonly ClampItem[]): readonly ClampItem[] {
  const shares = items.filter((it) => it.explicit === undefined && it.share !== undefined);
  const free = items.filter((it) => it.explicit === undefined && it.share === undefined);
  if (shares.length === 0 || free.length === 0 || free.some((it) => it.fill)) return items;
  const total = shares.reduce((s, it) => s + (it.share ?? 0), 0);
  const mean = total / shares.length;
  if (Math.max(0, 1 - total) >= mean) return items;
  return items.map((it) => (free.includes(it) ? { ...it, share: mean } : it));
}

/**
 * Writes each item's `requested` extent into `out`, scaled down proportionally
 * when their sum exceeds `budget`. Proportional scaling alone drives items
 * under their floor, so an item whose scaled value would fall below it freezes
 * there and leaves the pool; the rest rescale against what's left.
 */
function scaleInto(
  items: readonly ClampItem[],
  requested: ReadonlyMap<string, number>,
  floorOf: (it: ClampItem) => number,
  budget: number,
  out: Map<string, number>,
): number {
  let pool = [...items];
  let frozenSum = 0;
  while (pool.length > 0) {
    const freeBudget = Math.max(0, budget - frozenSum);
    const poolSum = pool.reduce((s, it) => s + (requested.get(it.id) ?? 0), 0);
    const scale = poolSum > freeBudget && poolSum > 0 ? freeBudget / poolSum : 1;

    const violator = pool.find((it) => (requested.get(it.id) ?? 0) * scale < floorOf(it));
    if (!violator) {
      for (const it of pool) out.set(it.id, (requested.get(it.id) ?? 0) * scale);
      return scale;
    }
    const floor = floorOf(violator);
    out.set(violator.id, floor);
    frozenSum += floor;
    pool = pool.filter((it) => it.id !== violator.id);
  }
  return 1;
}

/** An unconstrained item's floor: its min, unless a max sits under it. */
function autoFloor(it: ClampItem): number {
  return cappedFloor(it.min, it.max);
}

export function cappedFloor(min: number, max: number | undefined): number {
  return max !== undefined && max < min ? max : min;
}

/**
 * Splits `total` equally across items bounded by `[lo, hi]`, so an item whose
 * bound binds takes that bound and the rest share what it leaves. Sums to
 * `total` whenever the bounds allow it; otherwise every item sits at the bound
 * that stopped it.
 */
export function shareLeftover(
  items: readonly { lo: number; hi: number; weight?: number }[],
  total: number,
): number[] {
  if (items.length === 0) return [];
  const weightOf = (item: (typeof items)[number]) => item.weight ?? 1;
  const clamp = (it: (typeof items)[number], s: number) =>
    Math.min(it.hi, Math.max(it.lo, s * weightOf(it)));
  const weights = items.reduce((sum, item) => sum + weightOf(item), 0);
  if (weights <= 0) return items.map((item) => item.lo);
  const per = total / weights;
  if (items.every((it) => it.lo <= per * weightOf(it) && per * weightOf(it) <= it.hi)) {
    return items.map((item) => per * weightOf(item));
  }

  // The sum at a common level `s` is piecewise linear in `s`, bending at each
  // bound; find the segment where it crosses `total` and solve inside it.
  const at = (s: number) => items.reduce((sum, it) => sum + clamp(it, s), 0);
  const points = [
    ...new Set(
      items.flatMap((it) => {
        const weight = weightOf(it);
        return weight > 0 ? [it.lo / weight, it.hi / weight] : [];
      }),
    ),
  ]
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  let level = points[0] ?? 0;
  if (at(level) < total) {
    // Binary search for the first bend at or past `total`; `at` is monotone.
    let lo = 0;
    let hi = points.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (at(points[mid]!) >= total) hi = mid;
      else lo = mid + 1;
    }
    const next = points[lo];
    const from = points[lo - 1]!;
    const slope = items.reduce((sum, it) => {
      const weight = weightOf(it);
      // Compare in the same units as the breakpoint. Multiplying `from`
      // back into pixels can round a just-activated bound to the wrong side.
      return weight > 0 && it.lo / weight <= from && from < it.hi / weight ? sum + weight : sum;
    }, 0);
    level = slope > 0 ? from + (total - at(from)) / slope : from;
    if (next !== undefined && level > next) level = next;
  }
  return items.map((it) => clamp(it, level));
}
