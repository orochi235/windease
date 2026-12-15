import type { Affordance, LayoutItem } from '../../layout-types.js';
import { trace } from '../../trace.js';
import type { StripConfig } from './config.js';
import {
  collapseOf,
  effectiveMaxAxis,
  effectiveMinAxis,
  explicitAxis,
  requestedAxis,
} from './extent.js';

/** The row's `step`, when it is a usable one. */
export function stepOf(cfg: StripConfig): number | undefined {
  const v = cfg.step;
  if (v === undefined) return undefined;
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  trace('layout', `strip: ignoring step ${String(v)}`);
  return undefined;
}

export const EPS = 1e-9;

export const stepDown = (v: number, step: number) => Math.floor(v / step + EPS) * step;

export const stepUp = (v: number, step: number) => Math.ceil(v / step - EPS) * step;

/** Round inside both limits at once. An off-step current extent remains
 *  where it is when the permitted interval holds no whole step. */
export function resizeTarget(
  want: number,
  base: number,
  min: number,
  max: number,
  step: number | undefined,
): number {
  const lo = step === undefined ? min : stepUp(min, step);
  const hi = step === undefined ? max : stepDown(max, step);
  if (hi < lo) return base;
  const target = step === undefined ? want : Math.round(want / step) * step;
  return Math.min(hi, Math.max(lo, target));
}

/** `v` at the nearest whole step inside the item's limits. A pane stored
 *  under its floor stays under it, as it does unstepped. */
function snapAxis(v: number, item: LayoutItem, axis: 'x' | 'y', step: number): number {
  const min = effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis) ?? Number.POSITIVE_INFINITY;
  if (v < min - EPS) {
    const rounded = Math.round(v / step) * step;
    return rounded < min && rounded <= max ? rounded : v;
  }
  return resizeTarget(v, v, min, max, step);
}

/** `sizes` snapped to `step`, the rounding remainder given to one pane so the
 *  row's total is unchanged. */
export function stepped(
  items: LayoutItem[],
  sizes: number[],
  axis: 'x' | 'y',
  step: number,
): number[] {
  const out = sizes.map((v, i) => snapAxis(v, items[i]!, axis, step));
  let drift = sizes.reduce((s, v) => s + v, 0) - out.reduce((s, v) => s + v, 0);
  if (Math.abs(drift) <= EPS) return out;
  const adjustable = items
    .flatMap((item, index) =>
      collapseOf(item) === undefined &&
      explicitAxis(item, axis) !== 0 &&
      sizes[index]! >= effectiveMinAxis(item, axis) - EPS
        ? [index]
        : [],
    )
    .reverse();
  const automatic = adjustable.filter((index) => requestedAxis(items[index]!, axis) === undefined);
  const explicit = adjustable.filter((index) => requestedAxis(items[index]!, axis) !== undefined);
  // If every pane has a request, a drag may leave an off-step remainder in
  // one of them. Let it keep that remainder before adjusting on-step panes.
  const offStep = new Set(
    explicit.filter((index) => {
      const stored = explicitAxis(items[index]!, axis);
      if (stored === undefined) return false;
      const nearest = Math.round(stored / step) * step;
      // Keep a step that had to move farther to honor a floor or cap.
      return Math.abs(stored - nearest) > EPS && Math.abs(out[index]! - nearest) <= EPS;
    }),
  );
  const ordered = [...automatic, ...offStep, ...explicit.filter((index) => !offStep.has(index))];
  const adjust = (index: number): number => {
    const item = items[index]!;
    const size = out[index]!;
    const min = Math.min(sizes[index]!, effectiveMinAxis(item, axis));
    const max = effectiveMaxAxis(item, axis) ?? Number.POSITIVE_INFINITY;
    return drift > 0
      ? Math.max(size, Math.min(max, size + drift))
      : Math.min(size, Math.max(min, size + drift));
  };
  const absorbsDrift = ordered.find(
    (index) => Math.abs(adjust(index) - out[index]! - drift) <= EPS,
  );
  if (absorbsDrift !== undefined) {
    out[absorbsDrift] = adjust(absorbsDrift);
    return out;
  }
  for (const index of ordered) {
    const size = out[index]!;
    const adjusted = adjust(index);
    out[index] = adjusted;
    drift -= adjusted - size;
    if (Math.abs(drift) <= EPS) break;
  }
  // A deliberately undersized pane can recover its own rounding remainder
  // without being expanded to its resize floor.
  for (let index = items.length - 1; index >= 0 && Math.abs(drift) > EPS; index--) {
    const item = items[index]!;
    const size = sizes[index]!;
    if (
      collapseOf(item) !== undefined ||
      explicitAxis(item, axis) === undefined ||
      size >= effectiveMinAxis(item, axis) - EPS
    )
      continue;
    const remainder = size - out[index]!;
    if (remainder * drift <= 0) continue;
    const restored = Math.sign(drift) * Math.min(Math.abs(remainder), Math.abs(drift));
    out[index] = out[index]! + restored;
    drift -= restored;
  }
  return out;
}

/** `bounds` narrowed to whole steps, never so far that the range excludes
 *  where the seam sits. */
export function stepBounds(
  b: NonNullable<Affordance['bounds']>,
  step: number,
): NonNullable<Affordance['bounds']> {
  const valueMin = Math.min(stepUp(b.valueMin, step), b.valueNow);
  const valueMax = Math.max(stepDown(b.valueMax, step), b.valueNow);
  return {
    ...b,
    valueMin,
    valueMax,
    atMin: b.valueNow <= valueMin + EPS,
    atMax: b.valueNow >= valueMax - EPS,
    step,
  };
}
