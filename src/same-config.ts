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

export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

const EMPTY_OPTIONS: Record<string, unknown> = Object.freeze({});

/** Pass a valid option bag to a strategy without changing the stored config. */
export function strategyOptions(config: unknown): Record<string, unknown> {
  return isRecord(config) ? config : EMPTY_OPTIONS;
}

/** Take a config sample without copying callbacks or changing collection key identity. */
export function snapshotConfig(config: Record<string, unknown>): Record<string, unknown> {
  const snapshot = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(snapshot);
    if (value instanceof Map)
      return new Map([...value].map(([key, item]) => [key, snapshot(item)]));
    if (value instanceof Set) return new Set(value);
    if (value instanceof URL) return new URL(value.href);
    if (value instanceof Date) return new Date(value);
    if (value instanceof RegExp) return new RegExp(value);
    if (isPlainRecord(value)) {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, snapshot(item)]));
    }
    return value;
  };
  return Object.fromEntries(Object.entries(config).map(([key, item]) => [key, snapshot(item)]));
}

/** Whether two built-in values with no enumerable content are the same, or
 *  undefined when neither is one. */
export function sameLeaf(a: unknown, b: unknown): boolean | undefined {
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
  return undefined;
}

/** Structural equality, so a config literal rebuilt each render with the same
 *  values does not rewrite the store and notify its way into a render loop. */
export function sameConfig(a: unknown, b: unknown, equalSignedZero = false): boolean {
  if (Object.is(a, b) || (equalSignedZero && a === b)) return true;
  const leaf = sameLeaf(a, b);
  if (leaf !== undefined) return leaf;
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
    const other = b.entries();
    for (const [key, value] of a) {
      const [otherKey, otherValue] = other.next().value!;
      if (!Object.is(key, otherKey) || !sameConfig(value, otherValue, equalSignedZero))
        return false;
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
    return a.every((v, i) => sameConfig(v, b[i], equalSignedZero));
  }
  if (!isPlainRecord(a) || !isPlainRecord(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((k) => Object.hasOwn(b, k) && sameConfig(a[k], b[k], equalSignedZero));
}

/** JSON-safe placement values compare structurally, with either sign of zero equivalent. */
export function samePlacementValue(a: unknown, b: unknown): boolean {
  return sameConfig(a, b, true);
}
