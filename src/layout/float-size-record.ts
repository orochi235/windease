import type { Size } from '../layout-types.js';
import type { Node } from '../node.js';
import { isRecord } from '../same-config.js';

export const FLOAT_SIZE_RECORD = 'sizeRecord';
export const PRIVATE_FLOAT_SIZE_RECORD = '__windeaseFloatSizeRecord';

export interface FloatSizeRecord {
  wrote: Size;
  prior: Size | null;
  priorPlacementSize?: unknown;
  strategyPlacementSize?: unknown;
}

function isSize(value: unknown): value is Size {
  return (
    isRecord(value) &&
    typeof value.w === 'number' &&
    Number.isFinite(value.w) &&
    typeof value.h === 'number' &&
    Number.isFinite(value.h)
  );
}

function isFloatSizeRecord(value: unknown): value is FloatSizeRecord {
  return isRecord(value) && isSize(value.wrote) && (value.prior === null || isSize(value.prior));
}

/** The saved record may be alongside a caller-owned `sizeRecord` value. */
export function readFloatSizeRecord(
  placement: Readonly<Record<string, unknown>>,
): { key: string; record: FloatSizeRecord } | undefined {
  for (const key of [PRIVATE_FLOAT_SIZE_RECORD, FLOAT_SIZE_RECORD]) {
    const record = placement[key];
    if (isFloatSizeRecord(record)) return { key, record };
  }
  return undefined;
}

export function sameSize(a: Size | undefined, b: Size): boolean {
  return a !== undefined && a.w === b.w && a.h === b.h;
}

/** The record for a pane about to be given `wrote`: the sizes docking gives back are the
 *  pane's own, read through the record of an earlier float. `placementSize` is its
 *  `placement.size`, unless floating wrote that. */
export function floatSizeRecordFor(
  wrote: Size,
  pane: Node | undefined,
  placementSize: unknown,
): FloatSizeRecord {
  const old = readFloatSizeRecord(pane?.membership?.placement ?? {})?.record;
  const current = pane?.hints?.preferredSize;
  const priorPlacementSize = placementSize ?? old?.priorPlacementSize;
  return {
    wrote,
    prior: old && sameSize(current, old.wrote) ? old.prior : (current ?? null),
    ...(priorPlacementSize !== undefined ? { priorPlacementSize } : {}),
  };
}

/** Make the size record in a group's `placement` the `survivor`'s own, as it takes the
 *  group's slot at `size`. With no size to hand over, the record goes. */
export function rebaseFloatSizeRecord(
  placement: Record<string, unknown>,
  survivor: Node,
  size: Size | undefined,
): void {
  const held = readFloatSizeRecord(placement);
  if (!held) return;
  if (size) {
    const own = survivor.membership?.placement.size;
    placement[held.key] = {
      ...floatSizeRecordFor(size, survivor, own),
      ...(held.record.strategyPlacementSize !== undefined
        ? { strategyPlacementSize: held.record.strategyPlacementSize }
        : {}),
    };
  } else delete placement[held.key];
}
