import type {
  HiddenItem,
  LayoutItem,
  LayoutPreview,
  LayoutResult,
  LayoutStrategy,
  PlacedRect,
  Rect,
  Size,
} from '../layout-types.js';
import type { LayoutPoint } from '../space.js';

/**
 * One layout lifted from real software: where it comes from, the container it
 * runs in, and the items and config that reproduce it. Stories and tests read
 * the same JSON-safe fixtures. Pathological corpora can deliberately include
 * non-finite numbers such as NaN and Infinity.
 */
export interface Scenario {
  id: string;
  /** The real product or corpus this reproduces, e.g. "Blender 4.x area splits". */
  source: string;
  /** What about it stresses the strategy, in one line. */
  stress: string;
  container: Size;
  items: LayoutItem[];
  hidden?: HiddenItem[];
  options: Record<string, unknown>;
  /** Strategy state to lay out with; `initialState` when absent. */
  state?: unknown;
}

/** Lay `scenario` out with `strategy`, seeding its state when the scenario has none. */
export function runScenario<TState, TMeta, TId extends string = string>(
  strategy: LayoutStrategy<TState, TId, TMeta>,
  scenario: Pick<Scenario, 'items' | 'hidden' | 'container' | 'options' | 'state'> & {
    preview?: LayoutPreview;
    pointer?: LayoutPoint;
  },
): LayoutResult<TId, TMeta> {
  const state = (
    scenario.state === undefined
      ? strategy.initialState?.(scenario.items, scenario.options)
      : scenario.state
  ) as TState;
  return strategy.layout({
    items: scenario.items,
    ...(scenario.hidden ? { hidden: scenario.hidden } : {}),
    container: scenario.container,
    state,
    options: scenario.options,
    ...(scenario.preview ? { preview: scenario.preview } : {}),
    ...(scenario.pointer ? { pointer: scenario.pointer } : {}),
  });
}

/** Ids whose rect, or the turned box drawn in it, holds a NaN, an infinity, or a negative extent. */
export function malformedRects<TId extends string>(placements: Map<TId, PlacedRect>): TId[] {
  const bad: TId[] = [];
  for (const [id, r] of placements) {
    const values = [r.x, r.y, r.z, r.w, r.h];
    const { turn } = r;
    if (turn) values.push(turn.deg, turn.w, turn.h);
    const negative = r.w < 0 || r.h < 0 || (turn && (turn.w < 0 || turn.h < 0));
    if (negative || !values.every(Number.isFinite)) bad.push(id);
  }
  return bad;
}

/** Pairs of same-z rects closer than `gap`, as `a/b`. Zero-area rects never collide. */
export function overlaps(placements: Map<string, Rect>, gap = 0): string[] {
  const entries = [...placements.entries()].filter(([, r]) => r.w > 0 && r.h > 0);
  const found: string[] = [];
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const [idA, a] = entries[i]!;
      const [idB, b] = entries[j]!;
      if (a.z !== b.z) continue;
      const apart =
        a.x + a.w + gap <= b.x + EPS ||
        b.x + b.w + gap <= a.x + EPS ||
        a.y + a.h + gap <= b.y + EPS ||
        b.y + b.h + gap <= a.y + EPS;
      if (!apart) found.push(`${idA}/${idB}`);
    }
  }
  return found;
}

/** Ids whose rect leaves `[0, container]` on either axis. */
export function outOfBounds<TId extends string>(
  placements: Map<TId, Rect>,
  container: Size,
): TId[] {
  const out: TId[] = [];
  for (const [id, r] of placements) {
    if (
      r.x < -EPS ||
      r.y < -EPS ||
      r.x + r.w > container.w + EPS ||
      r.y + r.h > container.h + EPS
    ) {
      out.push(id);
    }
  }
  return out;
}

/** Item ids the result neither placed nor listed as unplaced — silently dropped. */
export function dropped(items: LayoutItem[], result: LayoutResult<string>): string[] {
  const unplaced = new Set(result.unplaced ?? []);
  return items.map((i) => i.id).filter((id) => !result.placements.has(id) && !unplaced.has(id));
}

/** Tolerance for sub-pixel arithmetic; a layout off by less than this is not wrong. */
export const EPS = 1e-6;

/**
 * Deterministic PRNG (Lehmer / Park–Miller), so a generated corpus is the same
 * on every run and a failure names a reproducible seed.
 */
export function prng(seed: number): (lo: number, hi: number) => number {
  const modulus = 2147483647;
  const signed = Math.trunc(seed) % modulus;
  let s = (signed < 0 ? signed + modulus : signed) || 1;
  return (lo, hi) => {
    s = (s * 48271) % modulus;
    return lo + (s % (hi - lo + 1));
  };
}
