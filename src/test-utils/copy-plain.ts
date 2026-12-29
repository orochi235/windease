import { isPlainObject } from '../layout/config-check.js';

/**
 * A copy sharing no plain object, array, or Map value with `value`, so a caller that reuses one
 * cannot rewrite the record. Functions and class instances stay the same object, which
 * `structuredClone` would refuse or flatten.
 */
export function copyPlain<T>(value: T, copies = new Map<object, unknown>()): T {
  const array = Array.isArray(value);
  const map = value instanceof Map;
  if (!array && !map && !isPlainObject(value)) return value;
  const known = copies.get(value);
  if (known) return known as T;
  if (map) {
    const copy = new Map();
    copies.set(value, copy);
    for (const [key, entry] of value) copy.set(key, copyPlain(entry, copies));
    return copy as T;
  }
  const copy = (array ? [...value] : { ...value }) as Record<PropertyKey, unknown>;
  if (!array) Object.setPrototypeOf(copy, Object.getPrototypeOf(value));
  copies.set(value, copy);
  for (const key of Reflect.ownKeys(copy)) {
    if (array && key === 'length') continue;
    copy[key] = copyPlain(copy[key], copies);
  }
  return copy as T;
}
