/** Structural equality for strategy config bags, and the record guard both it
 *  and the reconcile patcher need. Its own module because `store` and
 *  `reconcile` both compare configs and `reconcile` imports `store`. */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    !(v instanceof URL) &&
    !(v instanceof Date) &&
    !(v instanceof RegExp) &&
    !(v instanceof Map) &&
    !(v instanceof Set)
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
  if (a instanceof URL || b instanceof URL) {
    return a instanceof URL && b instanceof URL && a.href === b.href;
  }
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && Object.is(a.getTime(), b.getTime());
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    return (
      a instanceof RegExp && b instanceof RegExp && a.source === b.source && a.flags === b.flags
    );
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
    const other = b.entries();
    for (const [key, value] of a) {
      const [otherKey, otherValue] = other.next().value!;
      if (!Object.is(key, otherKey) || !sameConfig(value, otherValue)) return false;
    }
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set) || !(b instanceof Set) || a.size !== b.size) return false;
    const other = b.values();
    for (const value of a) {
      if (!Object.is(value, other.next().value)) return false;
    }
    return true;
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
