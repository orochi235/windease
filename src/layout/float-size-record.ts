import type { Size } from '../layout-types.js';
import { isRecord } from '../same-config.js';

export const FLOAT_SIZE_RECORD = 'sizeRecord';
export const PRIVATE_FLOAT_SIZE_RECORD = '__windeaseFloatSizeRecord';

export interface FloatSizeRecord {
  wrote: Size;
  prior: Size | null;
  priorPlacementSize?: unknown;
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
