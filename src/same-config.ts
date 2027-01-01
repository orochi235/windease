import { isURL } from './optional-url.js';

/** Structural equality for strategy config bags, and the record guard both it
 *  and the reconcile patcher need. Its own module because `store` and
 *  `reconcile` both compare configs and `reconcile` imports `store`. */

export function isRecord(v: unknown): v is Record<string, unknown> {
  return (
    typeof v === 'object' &&
    v !== null &&
    !Array.isArray(v) &&
    !isURL(v) &&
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

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

/** The objects whose identity a collection exposes elsewhere in the graph. */
function collectionIdentities(root: unknown): Set<object> | undefined {
  let identities: Set<object> | undefined;
  const visited = new Set<object>();
  const visit = (value: unknown, exposed = false) => {
    if (!isObject(value)) return;
    if (exposed) {
      identities ??= new Set();
      if (identities.has(value)) return;
      identities.add(value);
    } else if (visited.has(value)) return;
    visited.add(value);
    if (value instanceof Map) {
      for (const [key, item] of value) {
        visit(key, true);
        visit(item, exposed);
      }
    } else if (value instanceof Set) {
      for (const item of value) visit(item, true);
    } else if (Array.isArray(value)) {
      for (const item of value) visit(item, exposed);
    } else if (isPlainRecord(value)) {
      for (const key of Object.keys(value)) visit(value[key], exposed);
    }
  };
  visit(root);
  return identities;
}

/** Take a config sample with the same shared references and collection keys. */
export function snapshotConfig(config: Record<string, unknown>): Record<string, unknown> {
  const identities = collectionIdentities(config);
  const copies = new Map<object, unknown>();
  const snapshot = (value: unknown): unknown => {
    if (!isObject(value) || identities?.has(value)) return value;
    if (copies.has(value)) return copies.get(value);
    if (Array.isArray(value)) {
      const copy = new Array<unknown>(value.length);
      copies.set(value, copy);
      value.forEach((item, index) => {
        copy[index] = snapshot(item);
      });
      return copy;
    }
    if (value instanceof Map) {
      const copy = new Map<unknown, unknown>();
      copies.set(value, copy);
      for (const [key, item] of value) copy.set(key, snapshot(item));
      return copy;
    }
    if (isPlainRecord(value)) {
      const copy: Record<string, unknown> = Object.create(Object.getPrototypeOf(value));
      copies.set(value, copy);
      for (const [key, item] of Object.entries(value)) {
        Object.defineProperty(copy, key, {
          value: snapshot(item),
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
      return copy;
    }
    const copy =
      value instanceof Set
        ? new Set(value)
        : isURL(value)
          ? new URL(value.href)
          : value instanceof Date
            ? new Date(value)
            : value instanceof RegExp
              ? new RegExp(value)
              : value;
    copies.set(value, copy);
    return copy;
  };
  return snapshot(config) as Record<string, unknown>;
}

/** Whether two built-in values with no enumerable content are the same, or
 *  undefined when neither is one. */
export function sameLeaf(a: unknown, b: unknown): boolean | undefined {
  if (isURL(a) || isURL(b)) {
    return isURL(a) && isURL(b) && a.href === b.href;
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

/** References paired with more than one partner in the other option graph. */
function conflictingReferences(left: unknown, right: unknown): Set<object> {
  const fromLeft = new WeakMap<object, object>();
  const fromRight = new WeakMap<object, object>();
  const pairs = new WeakMap<object, WeakSet<object>>();
  const conflicts = new Set<object>();
  const pair = (partners: WeakMap<object, object>, key: object, value: object) => {
    const previous = partners.get(key);
    if (!previous) {
      partners.set(key, value);
      return;
    }
    if (previous === value || !sameConfig(key, value)) return;
    if (!sameConfig(key, previous)) {
      partners.set(key, value);
      return;
    }
    conflicts.add(key);
    conflicts.add(previous);
    conflicts.add(value);
  };
  const visit = (a: unknown, b: unknown) => {
    if (!isObject(a) || !isObject(b)) return;
    pair(fromLeft, a, b);
    pair(fromRight, b, a);
    let seen = pairs.get(a);
    if (seen?.has(b)) return;
    if (!seen) {
      seen = new WeakSet();
      pairs.set(a, seen);
    }
    seen.add(b);
    if (a instanceof Map && b instanceof Map) {
      for (const [key, item] of a) if (b.has(key)) visit(item, b.get(key));
    } else if (Array.isArray(a) && Array.isArray(b)) {
      a.forEach((item, index) => {
        visit(item, b[index]);
      });
    } else if (isPlainRecord(a) && isPlainRecord(b)) {
      for (const key of Object.keys(a)) if (Object.hasOwn(b, key)) visit(a[key], b[key]);
    }
  };
  visit(left, right);
  return conflicts;
}

export type ConfigComparator = ((a: unknown, b: unknown) => boolean) & {
  keepsIdentity(value: unknown): boolean;
};

/** Compare parts of a pair of declarations with the identity rules of their whole graphs. */
export function configComparator(declared: unknown, previous: unknown): ConfigComparator {
  let left: Set<object> | null | undefined;
  let previousIdentities: Set<object> | null | undefined;
  let conflicts: Set<object> | undefined;
  const keepsIdentity = (value: unknown): boolean => {
    if (!isObject(value)) return false;
    if (left === undefined) left = collectionIdentities(declared) ?? null;
    conflicts ??= conflictingReferences(declared, previous);
    return left?.has(value) === true || conflicts.has(value);
  };
  let pairs: WeakMap<object, WeakSet<object>> | undefined;
  const compare = (a: unknown, b: unknown): boolean => {
    if (Object.is(a, b)) return true;
    if (!isObject(a) || !isObject(b)) return false;
    if (keepsIdentity(a)) return false;
    if (previousIdentities === undefined)
      previousIdentities = collectionIdentities(previous) ?? null;
    if (previousIdentities?.has(b) || conflicts?.has(b)) return false;
    const leaf = sameLeaf(a, b);
    if (leaf !== undefined) return leaf;
    pairs ??= new WeakMap();
    let right = pairs.get(a);
    if (right?.has(b)) return true;
    if (!right) {
      right = new WeakSet();
      pairs.set(a, right);
    }
    right.add(b);
    try {
      return compareContents(a, b, compare);
    } finally {
      right.delete(b);
    }
  };
  return Object.assign(compare, { keepsIdentity });
}

function compareContents(
  a: object,
  b: object,
  compare: (a: unknown, b: unknown) => boolean,
): boolean {
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map) || !(b instanceof Map) || a.size !== b.size) return false;
    const other = b.entries();
    for (const [key, value] of a) {
      const [otherKey, otherValue] = other.next().value!;
      if (!Object.is(key, otherKey) || !compare(value, otherValue)) return false;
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
    return a.every((value, index) => compare(value, b[index]));
  }
  if (!isPlainRecord(a) || !isPlainRecord(b)) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => Object.hasOwn(b, key) && compare(a[key], b[key]));
}

/** Structural equality for rebuilt options, with identity for collection keys and members. */
export function sameConfig(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b)) return false;
  const leftIdentities = collectionIdentities(a);
  const rightIdentities = collectionIdentities(b);
  const rightOf = new WeakMap<object, object>();
  const matched = new WeakSet<object>();
  const compare = (left: unknown, right: unknown): boolean => {
    const identical = Object.is(left, right);
    if (!isObject(left) || !isObject(right)) return identical;
    const partner = rightOf.get(left);
    if (partner) return partner === right;
    if (matched.has(right)) return false;
    if (!identical && (leftIdentities?.has(left) || rightIdentities?.has(right))) return false;
    rightOf.set(left, right);
    matched.add(right);
    if (identical && !(Array.isArray(left) || left instanceof Map || isPlainRecord(left)))
      return true;
    return sameLeaf(left, right) ?? compareContents(left, right, compare);
  };
  return compare(a, b);
}

/** JSON-safe placement values compare structurally, with either sign of zero equivalent. */
export function samePlacementValue(a: unknown, b: unknown): boolean {
  if (a === b || Object.is(a, b)) return true;
  if (!isObject(a) || !isObject(b)) return false;
  return sameLeaf(a, b) ?? compareContents(a, b, samePlacementValue);
}
