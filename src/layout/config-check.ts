/**
 * A strategy's container config arrives as an untyped bag — `node.container.config`
 * is whatever the host registered — and every strategy casts it. A typo therefore
 * type-checks at the call site, casts cleanly, and silently takes the default.
 * A strategy that declares a `configSpec` gets those reported instead.
 *
 * The container-level keys (`accepts`, `drop`) belong to no strategy, so every
 * check accepts them without the spec declaring them.
 */

import { CONTAINER_CONFIG_KEYS } from '../container-config.js';

/** A config key holding a list, each entry one of `values`. Built by
 *  {@link listOf}, or by {@link oneOrList} when one bare value also passes. */
export class ListSpec {
  constructor(
    readonly values: readonly string[],
    readonly single = false,
    readonly boolean = false,
  ) {}
}

/** Spec for a key whose value is an array of entries drawn from `values`. */
export function listOf(values: readonly string[]): ListSpec {
  return new ListSpec(values);
}

/** Spec for a boolean or an array of entries drawn from `values`. */
export function booleanOrList(values: readonly string[]): ListSpec {
  return new ListSpec(values, false, true);
}

/**
 * The spec for a key that takes one of `values`, or a non-empty array of them —
 * a packer's `sort: ['height', 'width']`, compared in turn.
 *
 * @group Layout
 */
export function oneOrList(values: readonly string[]): ListSpec {
  return new ListSpec(values, true);
}

class OptionBagSpec {
  constructor(readonly fields: ConfigSpec | undefined) {}
}

export class RequiredFieldSpec {
  constructor(readonly field: Exclude<ConfigFieldSpec, RequiredFieldSpec>) {}
}

/** Require a field whenever the config bag declaring it is supplied. */
export function requiredField(
  field: Exclude<ConfigFieldSpec, RequiredFieldSpec>,
): RequiredFieldSpec {
  return new RequiredFieldSpec(field);
}

function valueSpec(field: ConfigFieldSpec | undefined) {
  return field instanceof RequiredFieldSpec ? field.field : field;
}

/** A wrapped strategy reads its own options from an object, including instances
 * whose config values are own properties. @internal */
export function optionBagSpec(fields?: ConfigSpec): ConfigFieldSpec {
  return new OptionBagSpec(fields);
}

/** A list whose entries the strategy reads itself, one by one. */
class EntriesSpec {
  readonly entries = 'any';
}

/** An empty list says nothing, so it is accepted and overrides no other key. @internal */
export function listOfAny(): ConfigFieldSpec {
  return new EntriesSpec();
}

function isNestedSpec(field: ConfigFieldSpec | undefined): field is ConfigSpec {
  return (
    typeof field === 'object' &&
    !Array.isArray(field) &&
    !(field instanceof ListSpec) &&
    !(field instanceof EntriesSpec) &&
    !(field instanceof OptionBagSpec) &&
    !(field instanceof RequiredFieldSpec)
  );
}

/** What one config key accepts: a primitive type, a plain object (whose keys
 *  the strategy checks itself), the set of allowed values, a list of them
 *  ({@link listOf}), or a nested spec checked key by key, as a composite's
 *  `inner` is. A set may mix strings and booleans, for a key like
 *  `drag: true | 'x' | 'y'`. `'number >= 1'` accepts finite counts or extents
 *  of at least one. */
export type ConfigFieldSpec =
  | 'number'
  | 'number >= 1'
  | 'number > 0'
  | 'boolean'
  | 'string'
  | 'object'
  | readonly (string | boolean)[]
  | ListSpec
  | OptionBagSpec
  | EntriesSpec
  | RequiredFieldSpec
  | ConfigSpec;

/** Every key a strategy understands. Keys are optional unless marked with {@link requiredField}. */
export interface ConfigSpec {
  readonly [key: string]: ConfigFieldSpec;
}

/**
 * A relationship between config keys that {@link ConfigSpec} cannot express,
 * because both keys are individually valid. Two shapes, and the difference
 * matters to whoever reads the diagnostic:
 *
 * - `exclusive` — the keys cancel each other and the strategy cannot honor
 *   both. Set one.
 * - `ignored` — `key` is valid, but a branch taken by any of `when` never
 *   reads it. The layout is the one `when` describes, and `key` does nothing.
 *
 * @group Layout
 */
export type ConfigConflict =
  | { readonly kind: 'exclusive'; readonly keys: readonly string[] }
  | { readonly kind: 'ignored'; readonly key: string; readonly when: readonly string[] };

/** Levenshtein distance, capped: only used to decide whether to name a
 *  suggestion, so the exact figure past the cap is worthless. */
function distance(a: string, b: string, cap: number): number {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (row[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = row;
  }
  return prev[b.length] ?? cap + 1;
}

function nearestKey(key: string, known: string[]): string | null {
  const dimension = key === 'height' ? 'h' : key === 'width' ? 'w' : undefined;
  if (dimension && known.includes(dimension)) return dimension;
  // Two edits: enough for a transposition plus a dropped letter ('axl' for
  // 'axis'), not enough to pair any two keys a real strategy declares.
  const cap = 2;
  let best: { key: string; d: number } | null = null;
  for (const candidate of known) {
    const d = distance(key.toLowerCase(), candidate.toLowerCase(), cap);
    if (d <= cap && (!best || d < best.d)) best = { key: candidate, d };
  }
  return best?.key ?? null;
}

/** "'a'", "'a' and 'b'", "'a', 'b' and 'c'" — read inside a sentence. */
function list(keys: readonly string[]): string {
  const quoted = keys.map((k) => `'${k}'`);
  if (quoted.length <= 1) return quoted[0] ?? '';
  return `${quoted.slice(0, -1).join(', ')} and ${quoted[quoted.length - 1]}`;
}

function kindOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'object' && !isPlainObject(value)) return 'non-plain object';
  return typeof value;
}

function describeValue(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return article(kindOf(value));
  }
}

function article(word: string): string {
  return word === 'null' ? word : `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isOptionBag(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || isObjectPrototype(prototype);
}

function isObjectPrototype(prototype: object): boolean {
  if (prototype === Object.prototype) return true;
  if (Object.getPrototypeOf(prototype) !== null) return false;
  const prototypeConstructor = Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value;
  return (
    typeof prototypeConstructor === 'function' &&
    Function.prototype.toString.call(prototypeConstructor) ===
      Function.prototype.toString.call(Object)
  );
}

/** Read a supplied key with its original receiver, stopping at the built-in root. */
function suppliedValue(config: Record<string, unknown>, name: string): unknown {
  for (let owner = config; owner !== null; owner = Object.getPrototypeOf(owner)) {
    if (owner !== config && isObjectPrototype(owner)) break;
    if (Object.hasOwn(owner, name)) return config[name];
  }
  return undefined;
}

/** Collect supplied names from the same owners as suppliedValue. */
function suppliedKeys(config: Record<string, unknown>, known: string[]): Set<string> {
  const keys = new Set(Object.keys(config));
  const seen = new Set<string>();
  for (let owner = config; owner !== null; owner = Object.getPrototypeOf(owner)) {
    if (owner !== config && isObjectPrototype(owner)) break;
    for (const name of Object.getOwnPropertyNames(owner)) {
      if (name === 'constructor' || seen.has(name)) continue;
      seen.add(name);
      if (keys.has(name)) continue;
      const descriptor = Object.getOwnPropertyDescriptor(owner, name);
      if (
        (descriptor?.get || (owner !== config && descriptor?.enumerable)) &&
        nearestKey(name, known)
      )
        keys.add(name);
    }
  }
  return keys;
}

export function isOptionBag(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const validPositiveNumber = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

const validMinimumNumber = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 1;

function describe(spec: readonly (string | boolean)[] | string): string {
  return Array.isArray(spec)
    ? spec.map((v) => (typeof v === 'string' ? `'${v}'` : String(v))).join(' | ')
    : String(spec);
}

/** A forwarded scope takes precedence over a literal key at that layer. */
function configPath(spec: ConfigSpec, key: string, depth: number): string[] {
  const dot = key.indexOf('.');
  if (dot === -1 || (depth === 0 && Object.hasOwn(spec, key))) return [key];
  const name = key.slice(0, dot);
  const field = Object.hasOwn(spec, name) ? valueSpec(spec[name]) : undefined;
  const nested = field instanceof OptionBagSpec ? field.fields : field;
  return [
    name,
    ...configPath(isNestedSpec(nested) ? nested : {}, key.slice(dot + 1), Math.max(0, depth - 1)),
  ];
}

function matchesNestedSpec(value: unknown, spec: ConfigSpec): value is Record<string, unknown> {
  return (
    isPlainObject(value) ||
    (isOptionBag(value) && Object.keys(spec).some((key) => suppliedValue(value, key) !== undefined))
  );
}

function hasValidValue(config: unknown, spec: ConfigSpec, path: readonly string[]): boolean {
  const [name, ...tail] = path;
  if (name === undefined || !isOptionBag(config) || !Object.hasOwn(spec, name)) return false;
  const value = suppliedValue(config, name);
  const field = valueSpec(spec[name]);
  if (value === undefined || field === undefined) return false;
  if (field instanceof OptionBagSpec) {
    return (
      isOptionBag(value) &&
      (tail.length === 0 ||
        (field.fields !== undefined && hasValidValue(value, field.fields, tail)))
    );
  }
  if (tail.length > 0) {
    if (field === 'object') {
      let nested: unknown = value;
      for (const key of tail) {
        if (!isPlainObject(nested) || !Object.hasOwn(nested, key)) return false;
        nested = nested[key];
      }
      return Array.isArray(nested) ? nested.length > 0 : nested !== undefined;
    }
    return (
      isNestedSpec(field) && matchesNestedSpec(value, field) && hasValidValue(value, field, tail)
    );
  }
  if (field instanceof EntriesSpec) return Array.isArray(value) && value.length > 0;
  if (field instanceof ListSpec) {
    if (!field.single && !field.boolean) return Array.isArray(value);
    const allowed = (item: unknown) => field.values.includes(item as string);
    return Array.isArray(value)
      ? (!field.single || value.length > 0) && value.every(allowed)
      : (field.boolean && typeof value === 'boolean') || (field.single && allowed(value));
  }
  if (Array.isArray(field)) return field.includes(value as string | boolean);
  if (isNestedSpec(field)) return matchesNestedSpec(value, field);
  if (field === 'object') return isPlainObject(value);
  if (field === 'number >= 1') return validMinimumNumber(value);
  if (field === 'number > 0') return validPositiveNumber(value);
  return typeof value === field && (typeof value !== 'number' || Number.isFinite(value));
}

interface FlatFields {
  name: string;
  spec: ConfigSpec;
}

/** Where a flat conflict's keys sit, and the spec of the strategy that declared
 *  it. Without one, the enclosing spec reads them. */
interface FlatScope {
  path: readonly string[];
  spec: ConfigSpec | undefined;
}

const flatInnerFields = new WeakMap<ConfigSpec, FlatFields[]>();
const untypedFlatInner = new WeakSet<ConfigSpec>();
/** The keys of a composite's spec that only the strategy it wraps declares. */
const flatOnlyKeys = new WeakMap<ConfigSpec, ReadonlySet<string>>();
const flatConflictScopes = new WeakMap<ConfigConflict, FlatScope>();
const nestedConflictDepths = new WeakMap<ConfigConflict, number>();

export function configConflictDepth(conflict: ConfigConflict): number {
  return nestedConflictDepths.get(conflict) ?? 0;
}

/** A conflict inherited from a flat wrapper only applies without its inner bag,
 *  and reads its keys as the strategy that declared it does. */
export function flatConfigConflict(
  conflict: ConfigConflict,
  spec: ConfigSpec | undefined,
): ConfigConflict {
  const copy = { ...conflict };
  flatConflictScopes.set(copy, {
    path: [],
    spec: flatConflictScopes.get(conflict)?.spec ?? spec,
  });
  nestedConflictDepths.set(copy, configConflictDepth(conflict));
  return copy;
}

export function nestedConfigConflict(from: ConfigConflict, to: ConfigConflict): ConfigConflict {
  nestedConflictDepths.set(to, configConflictDepth(from) + 1);
  const scope = flatConflictScopes.get(from);
  if (scope) flatConflictScopes.set(to, { ...scope, path: ['inner', ...scope.path] });
  return to;
}

function bagAt(config: unknown, path: readonly string[]): unknown {
  let bag = config;
  for (const key of path) {
    if (!isOptionBag(bag)) return undefined;
    bag = suppliedValue(bag, key);
  }
  return bag;
}

function appliesInBag(conflict: ConfigConflict, config: Record<string, unknown>): boolean {
  const scope = flatConflictScopes.get(conflict);
  if (!scope) return true;
  const bag = bagAt(config, scope.path);
  return isOptionBag(bag) && !isOptionBag(suppliedValue(bag, 'inner'));
}

/** Flat composite options can reach two schemas at the same key. */
export function registerSharedFlatFields(
  spec: ConfigSpec,
  own: ConfigSpec,
  inner: { name: string; configSpec?: ConfigSpec },
): void {
  const shared = Object.entries(inner.configSpec ?? {}).filter(
    ([key, field]) => key !== 'inner' && Object.hasOwn(own, key) && own[key] !== field,
  );
  flatOnlyKeys.set(
    spec,
    new Set(
      Object.keys(inner.configSpec ?? {}).filter(
        (key) => key !== 'inner' && !Object.hasOwn(own, key),
      ),
    ),
  );
  const inherited = inner.configSpec ? flatInnerFields.get(inner.configSpec) : undefined;
  const fields = [...(inherited ?? [])];
  if (shared.length > 0) fields.push({ name: inner.name, spec: Object.fromEntries(shared) });
  if (fields.length > 0) flatInnerFields.set(spec, fields);
  if (inner.configSpec === undefined || untypedFlatInner.has(inner.configSpec))
    untypedFlatInner.add(spec);
}

/** Keep the shared-field checks when a wrapper extends a config specification. */
export function inheritSharedFlatFields(spec: ConfigSpec, source: ConfigSpec): void {
  const fields = flatInnerFields.get(source);
  if (fields) flatInnerFields.set(spec, fields);
  const flatOnly = flatOnlyKeys.get(source);
  if (flatOnly) flatOnlyKeys.set(spec, flatOnly);
  if (untypedFlatInner.has(source)) untypedFlatInner.add(spec);
}

/**
 * Problems with `config` as `strategyName` understands it, as sentences ready
 * to trace. Empty when the config is fine, and when it is not an object —
 * there is nothing useful to say about a config that is not a bag of keys.
 *
 * @group Layout
 */
export function checkStrategyConfig(
  strategyName: string,
  config: unknown,
  spec: ConfigSpec,
  conflicts?: readonly ConfigConflict[],
): string[] {
  return checkKeys(strategyName, config, spec, conflicts, '');
}

function checkKeys(
  strategyName: string,
  config: unknown,
  spec: ConfigSpec,
  conflicts: readonly ConfigConflict[] | undefined,
  prefix: string,
  requiredInForce = true,
): string[] {
  if (!isOptionBag(config)) return [];
  // Container-level keys belong to the container, not to a nested strategy.
  const top = prefix === '';
  const known = [...Object.keys(spec), ...(top ? CONTAINER_CONFIG_KEYS : [])];
  const problems: string[] = [];

  // The wrapped strategy reads this bag only without one of its own.
  const forwarding = !isOptionBag(suppliedValue(config, 'inner'));
  if (forwarding) {
    for (const inner of flatInnerFields.get(spec) ?? []) {
      for (const [name, field] of Object.entries(inner.spec)) {
        // Missing from both specs, it is reported once, by the wrapper's own below.
        const value = suppliedValue(config, name);
        if (value === undefined && spec[name] instanceof RequiredFieldSpec) continue;
        problems.push(
          ...checkKeys(
            inner.name,
            { [name]: value },
            { [name]: field },
            undefined,
            prefix,
            requiredInForce,
          ),
        );
      }
    }
  }

  for (const name of new Set([...suppliedKeys(config, known), ...Object.keys(spec)])) {
    const key = `${prefix}${name}`;
    const declared = Object.hasOwn(spec, name) ? spec[name] : undefined;
    const inferredTypo =
      declared === undefined && !Object.prototype.propertyIsEnumerable.call(config, name);
    const value = inferredTypo ? undefined : suppliedValue(config, name);
    const inForce = requiredInForce && (forwarding || !flatOnlyKeys.get(spec)?.has(name));
    if (value === undefined && !inferredTypo) {
      if (declared instanceof RequiredFieldSpec && inForce) {
        problems.push(`${strategyName}: missing required config '${key}'`);
      }
      continue;
    }
    const field = valueSpec(declared);
    if (field === undefined && top && CONTAINER_CONFIG_KEYS.has(name)) continue;
    if (field === undefined && untypedFlatInner.has(spec) && forwarding) continue;
    if (field === undefined) {
      const near = nearestKey(name, known);
      problems.push(
        near
          ? `${strategyName}: unknown config key '${key}' — did you mean '${prefix}${near}'?`
          : `${strategyName}: unknown config key '${key}'`,
      );
      continue;
    }
    if (field instanceof OptionBagSpec) {
      if (!isOptionBag(value)) {
        problems.push(
          `${strategyName}: config '${key}' is ${article(kindOf(value))}, expected an object`,
        );
      } else if (field.fields) {
        problems.push(
          ...checkKeys(strategyName, value, field.fields, undefined, `${key}.`, inForce),
        );
      }
      continue;
    }
    if (field instanceof ListSpec) {
      if (field.boolean && typeof value === 'boolean') continue;
      const expected = describe(field.values);
      const allowed = (v: unknown) => field.values.includes(v as string);
      if (field.single) {
        const ok = Array.isArray(value) ? value.length > 0 && value.every(allowed) : allowed(value);
        if (!ok) {
          problems.push(
            `${strategyName}: config '${key}' is ${describeValue(value)}, expected ${field.boolean ? 'a boolean, ' : ''}${expected}, or a non-empty array of them`,
          );
        }
        continue;
      }
      if (!Array.isArray(value)) {
        problems.push(
          `${strategyName}: config '${key}' is ${article(kindOf(value))}, expected ${field.boolean ? 'a boolean or ' : ''}a list of ${expected}`,
        );
        continue;
      }
      for (const entry of value) {
        if (!allowed(entry)) {
          problems.push(
            `${strategyName}: config '${key}' holds ${describeValue(entry)}, expected ${expected}`,
          );
        }
      }
      continue;
    }
    if (field instanceof EntriesSpec) {
      if (!Array.isArray(value)) {
        problems.push(
          `${strategyName}: config '${key}' is ${article(kindOf(value))}, expected a list`,
        );
      }
      continue;
    }
    if (isNestedSpec(field)) {
      if (!matchesNestedSpec(value, field)) {
        problems.push(
          `${strategyName}: config '${key}' is ${article(kindOf(value))}, expected an object`,
        );
      } else {
        problems.push(...checkKeys(strategyName, value, field, undefined, `${key}.`, inForce));
      }
      continue;
    }
    if (Array.isArray(field)) {
      if (!field.includes(value as string | boolean)) {
        problems.push(
          `${strategyName}: config '${key}' is ${describeValue(value)}, expected ${describe(field)}`,
        );
      }
      continue;
    }
    if (field === 'number >= 1' || field === 'number > 0') {
      const positive = field === 'number > 0';
      const valid = positive ? validPositiveNumber(value) : validMinimumNumber(value);
      if (!valid) {
        const range = positive ? 'greater than 0' : 'at least 1';
        problems.push(
          `${strategyName}: config '${key}' is ${describeValue(value)}, expected a finite number ${range}`,
        );
      }
      continue;
    }
    if (field === 'object' ? !isPlainObject(value) : typeof value !== field) {
      problems.push(
        `${strategyName}: config '${key}' is ${article(kindOf(value))}, expected ${article(String(field))}`,
      );
    } else if (typeof value === 'number' && !Number.isFinite(value)) {
      problems.push(`${strategyName}: config '${key}' is ${value}, expected a finite number`);
    }
  }

  const parents = new Map<string, string>();
  const blockers = new Map<string, Set<string>>();
  const pending = new Set<string>();
  const resolved = new Map<string, boolean>();
  const pathOf = (key: string, conflict: ConfigConflict) => {
    const scope = flatConflictScopes.get(conflict);
    const depth = configConflictDepth(conflict);
    if (!scope?.spec) return configPath(spec, key, depth);
    const local = key.slice(scope.path.reduce((length, name) => length + name.length + 1, 0));
    return [...scope.path, ...configPath(scope.spec, local, depth - scope.path.length)];
  };
  // Wrapper and inner can read one flat key differently, so each spec's
  // reading of a path resolves apart. The bags down to the scope are shared.
  const specIds = new Map<ConfigSpec, number>([[spec, 0]]);
  const readingOf = (path: readonly string[], conflict: ConfigConflict) => {
    const scope = flatConflictScopes.get(conflict);
    return scope?.spec && path.length > scope.path.length
      ? { path: scope.path, spec: scope.spec }
      : { path: [], spec };
  };
  const address = (path: readonly string[], conflict: ConfigConflict) => {
    const reading = readingOf(path, conflict);
    const id = specIds.get(reading.spec) ?? specIds.size;
    specIds.set(reading.spec, id);
    return JSON.stringify([id, ...path]);
  };
  const isValid = (path: readonly string[], conflict: ConfigConflict) => {
    const reading = readingOf(path, conflict);
    return hasValidValue(
      bagAt(config, reading.path),
      reading.spec,
      path.slice(reading.path.length),
    );
  };

  function remember(path: string[], conflict: ConfigConflict): string {
    const key = address(path, conflict);
    if (pending.has(key) || resolved.has(key)) return key;
    if (!isValid(path, conflict)) {
      resolved.set(key, false);
      return key;
    }
    pending.add(key);
    if (path.length > 1) parents.set(key, remember(path.slice(0, -1), conflict));
    return key;
  }

  const scopedConflicts = (conflicts ?? []).filter((conflict) => appliesInBag(conflict, config));
  for (const conflict of scopedConflicts) {
    if (conflict.kind === 'exclusive') {
      for (const key of conflict.keys) remember(pathOf(key, conflict), conflict);
      continue;
    }
    const target = remember(pathOf(conflict.key, conflict), conflict);
    const keys = blockers.get(target) ?? new Set<string>();
    for (const key of conflict.when) keys.add(remember(pathOf(key, conflict), conflict));
    blockers.set(target, keys);
  }
  // A key is active only when its containing bag is active and all its
  // blockers are inactive. Resolve from known values, leaving cycles unset.
  while (pending.size > 0) {
    const previous = pending.size;
    for (const key of pending) {
      const parent = parents.get(key);
      const parentActive = parent === undefined ? true : resolved.get(parent);
      const states = [...(blockers.get(key) ?? [])].map((blocker) => resolved.get(blocker));
      if (parentActive === false || states.includes(true)) {
        resolved.set(key, false);
      } else if (parentActive === true && states.every((state) => state === false)) {
        resolved.set(key, true);
      } else {
        continue;
      }
      pending.delete(key);
    }
    if (pending.size === previous) break;
  }
  const active = (key: string, conflict: ConfigConflict) =>
    resolved.get(address(pathOf(key, conflict), conflict)) === true;

  // Two layers can declare the same conflict over the same flat keys.
  const clashes = new Set<string>();
  for (const conflict of scopedConflicts) {
    if (conflict.kind === 'exclusive') {
      const clashing = [...new Set(conflict.keys)].filter((key) => active(key, conflict));
      if (clashing.length > 1) {
        clashes.add(`${strategyName}: config ${list(clashing)} are mutually exclusive — set one`);
      }
      continue;
    }
    const path = pathOf(conflict.key, conflict);
    if (!isValid(path, conflict)) continue;
    const parent = parents.get(address(path, conflict));
    if (parent !== undefined && resolved.get(parent) !== true) continue;
    const effective = conflict.when.filter((key) => active(key, conflict));
    if (effective.length > 0) {
      clashes.add(
        `${strategyName}: config '${conflict.key}' is ignored when ${list(effective)} is set`,
      );
    }
  }

  return [...problems, ...clashes];
}
