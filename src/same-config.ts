/** Structural equality for strategy config bags, and the record guard both it
 *  and the reconcile patcher need. Its own module because `store` and
 *  `reconcile` both compare configs and `reconcile` imports `store`. */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    !(v instanceof Date) &&
    !(v instanceof RegExp)
  );
}

const EMPTY_OPTIONS: Record<string, unknown> = Object.freeze({});

/** Pass a valid option bag to a strategy without changing the stored config. */
export function strategyOptions(config: unknown): Record<string, unknown> {
  return isRecord(config) ? config : EMPTY_OPTIONS;
}

/** Structural equality, so a config literal rebuilt each render with the same
 *  values does not rewrite the store and notify its way into a render loop. */
export function sameConfig(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime());
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    return (
      a instanceof RegExp && b instanceof RegExp && a.source === b.source && a.flags === b.flags
    );
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((v, i) => sameConfig(v, b[i]));
  }
  if (!isRecord(a) || !isRecord(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => Object.hasOwn(b, k) && sameConfig(a[k], b[k]));
}
