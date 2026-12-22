/** Option readers. House style: anything but a usable number reads as absent. */

/** A finite number, else `fallback`. */
export function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A finite number at or above zero, else `fallback`. */
export function atLeastZero(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** A positive finite number, else `fallback`. */
export function positiveOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

/** A finite number strictly inside 0..1, else `fallback`. */
export function fractionOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value < 1
    ? value
    : fallback;
}

export function clamp01(n: number): number {
  return Math.min(Math.max(n, 0), 1);
}
