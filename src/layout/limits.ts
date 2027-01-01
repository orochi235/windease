import type { LayoutItem, LayoutLimits, Size } from '../layout-types.js';
import { turnedExtent, turns } from './turn.js';

const DIMENSIONS = ['w', 'h'] as const;

/** A child's floor on one axis, as a container adds it up: zero when it states none. */
export function floorIn(item: LayoutItem, key: keyof Size): number {
  const floor = item.hints?.minSize?.[key];
  return typeof floor === 'number' && Number.isFinite(floor) && floor > 0 ? floor : 0;
}

/** The limits of a container's drawn box as those of the slot that holds it turned. A turn that is
 *  not a quarter mixes the axes, so a floor still has a footprint and a cap has none. */
function turned(limits: LayoutLimits, deg: number | undefined): LayoutLimits {
  if (!turns(deg)) return limits;
  const { min, max } = limits;
  const quarter = deg! % 90 === 0;
  const swap = deg! % 180 !== 0;
  return {
    ...(min ? { min: turnedExtent(min.w ?? 0, min.h ?? 0, deg!) } : {}),
    ...(max && quarter
      ? {
          max: swap
            ? {
                ...(max.h === undefined ? {} : { w: max.h }),
                ...(max.w === undefined ? {} : { h: max.w }),
              }
            : max,
        }
      : {}),
  };
}

/** The local border-box dimension that drives one workspace extent. */
export interface ExtentAxis {
  dimension: keyof Size;
  factor: number;
  fixed: number;
  /** @internal Projected border-box limits measured with the driven dimension in place. */
  samples?: Pick<ReadonlyMap<number, number>, 'get'>;
}

export interface LimitScale {
  scaleX: number;
  scaleY: number;
  widthAxis?: ExtentAxis;
  heightAxis?: ExtentAxis;
}

export function projectExtent(axis: ExtentAxis, value: number, inverse = false): number {
  return inverse
    ? (value - axis.fixed) / axis.factor
    : (axis.samples?.get(value) ?? value * axis.factor + axis.fixed);
}

/**
 * `hints` held to what a container's children need as well: the larger floor, the smaller cap, and
 * the floor where the two cross. An axis nobody caps reads as `Number.MAX_VALUE`, since a strategy
 * ignores an infinite size.
 */
export function withDerivedLimits(
  hints: LayoutItem['hints'],
  derived: LayoutLimits,
  deg: number | undefined,
  scale?: LimitScale,
): LayoutItem['hints'] {
  const { min, max } = turned(derived, deg);
  const floor = { w: 0, h: 0 };
  const cap = { w: Number.MAX_VALUE, h: Number.MAX_VALUE };
  for (const key of DIMENSIONS) {
    const factor = (key === 'w' ? scale?.scaleX : scale?.scaleY) ?? 1;
    const axis = key === 'w' ? scale?.widthAxis : scale?.heightAxis;
    const dimension = axis?.dimension ?? key;
    const derivedFloor = min?.[dimension];
    const derivedCap = max?.[dimension];
    floor[key] = Math.max(
      hints?.minSize?.[key] || 0,
      derivedFloor === undefined
        ? 0
        : axis
          ? projectExtent(axis, derivedFloor)
          : derivedFloor * factor,
    );
    cap[key] = Math.max(
      derivedFloor === undefined && derivedCap === undefined ? 0 : floor[key],
      Math.min(
        hints?.maxSize?.[key] ?? cap[key],
        derivedCap === undefined
          ? cap[key]
          : axis
            ? projectExtent(axis, derivedCap)
            : derivedCap * factor,
      ),
    );
  }
  return {
    ...hints,
    ...(min ? { minSize: floor } : {}),
    ...(max || (min && hints?.maxSize) ? { maxSize: cap } : {}),
  };
}
