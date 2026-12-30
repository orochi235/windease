import type { Size } from '../layout-types.js';
import type { Node } from '../node.js';
import { isRecord, samePlacementValue } from '../same-config.js';

export const FLOAT_SIZE_RECORD = 'sizeRecord';
export const PRIVATE_FLOAT_SIZE_RECORD = '__windeaseFloatSizeRecord';

/** What floating replaced on a pane. `wrote` and `prior` are its preferred size, absent when the
 *  float gave none. A `placement.size` is floating's only while it matches `strategyPlacementSize`. */
export type FloatSizeRecord = {
  priorPlacementSize?: unknown;
  strategyPlacementSize?: unknown;
} & ({ wrote: Size; prior: Size | null } | { wrote?: undefined; prior?: undefined });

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
  if (!isRecord(value)) return false;
  return value.wrote === undefined
    ? value.prior === undefined &&
        (value.strategyPlacementSize !== undefined || value.priorPlacementSize !== undefined)
    : isSize(value.wrote) && (value.prior === null || isSize(value.prior));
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

export function sameSize(a: Size | undefined, b: Size | undefined): boolean {
  return a !== undefined && b !== undefined && a.w === b.w && a.h === b.h;
}

/** Whether a float hook wrote the `size` this placement holds. */
export function floatOwnsSize(
  placement: Readonly<Record<string, unknown>>,
  record: FloatSizeRecord | undefined,
): boolean {
  return record !== undefined && samePlacementValue(placement.size, record.strategyPlacementSize);
}

/** The pane's own fixed size, read through one a float hook wrote over it. */
export function paneFixedSize(
  placement: Readonly<Record<string, unknown>>,
  record: FloatSizeRecord | undefined,
): unknown {
  const own = floatOwnsSize(placement, record) ? undefined : placement.size;
  return own ?? record?.priorPlacementSize;
}

/** The record of a fixed size alone, or undefined with nothing to record. */
function fixedSizeRecord(strategySize: unknown, prior: unknown): FloatSizeRecord | undefined {
  if (strategySize === undefined && prior === undefined) return undefined;
  return {
    ...(strategySize !== undefined ? { strategyPlacementSize: strategySize } : {}),
    ...(prior !== undefined ? { priorPlacementSize: prior } : {}),
  };
}

/** The key a new record takes beside what `placements` hold. */
export function freeRecordKey(...placements: Readonly<Record<string, unknown>>[]): string {
  return placements.some((placement) => Object.hasOwn(placement, FLOAT_SIZE_RECORD))
    ? PRIVATE_FLOAT_SIZE_RECORD
    : FLOAT_SIZE_RECORD;
}

/** What a float hook `placed` over `placement`. A `size` of the hook's own is recorded with the
 *  one it replaced, so leaving takes back that size and no other. */
export function claimStrategySize(
  keys: readonly string[],
  placement: Readonly<Record<string, unknown>>,
  placed: Record<string, unknown>,
): Record<string, unknown> {
  const saved = readFloatSizeRecord(placement);
  if (!Object.hasOwn(placed, 'size') || (!saved && !keys.includes('size'))) return placed;
  const written = fixedSizeRecord(
    keys.includes('size') ? placed.size : undefined,
    paneFixedSize(placement, saved?.record),
  );
  if (!saved && placed.size === undefined) return placed;
  const { wrote, prior } = saved?.record ?? {};
  return {
    ...placed,
    [saved?.key ?? freeRecordKey(placement, placed)]:
      wrote && prior !== undefined ? { wrote, prior, ...written } : written,
  };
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
    prior: old?.wrote && sameSize(current, old.wrote) ? old.prior : (current ?? null),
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
  if (!held.record.wrote) {
    const own = survivor.membership?.placement ?? {};
    const record = fixedSizeRecord(
      held.record.strategyPlacementSize,
      paneFixedSize(own, readFloatSizeRecord(own)?.record),
    );
    if (record) placement[held.key] = record;
    else delete placement[held.key];
  } else if (size) {
    const slot = survivor.membership?.placement ?? {};
    const own = paneFixedSize(slot, readFloatSizeRecord(slot)?.record);
    placement[held.key] = {
      ...floatSizeRecordFor(size, survivor, own),
      ...(held.record.strategyPlacementSize !== undefined
        ? { strategyPlacementSize: held.record.strategyPlacementSize }
        : {}),
    };
  } else delete placement[held.key];
}
