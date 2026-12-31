import { isPlainObject } from '../layout/config-check.js';

/**
 * Copy plain objects, arrays, and plain Map and Set contents, preserving shared
 * references within the copy. Map keys and collection own properties are copied
 * too. Functions and class instances retain their identity.
 */
export function copyPlain<T>(value: T, copies = new Map<object, unknown>()): T {
  const array = Array.isArray(value);
  const map = value instanceof Map && Object.getPrototypeOf(value) === Map.prototype;
  const set = value instanceof Set && Object.getPrototypeOf(value) === Set.prototype;
  if (!array && !map && !set && !isPlainObject(value)) return value;
  const known = copies.get(value);
  if (known) return known as T;
  if (map || set) {
    const copy = map ? new Map() : new Set();
    copies.set(value, copy);
    if (map) {
      for (const [key, entry] of value) {
        (copy as Map<unknown, unknown>).set(copyPlain(key, copies), copyPlain(entry, copies));
      }
    } else {
      for (const entry of value) (copy as Set<unknown>).add(copyPlain(entry, copies));
    }
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)!;
      if ('value' in descriptor) descriptor.value = copyPlain(descriptor.value, copies);
      Object.defineProperty(copy, key, descriptor);
    }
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
