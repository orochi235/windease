import type { LayoutItem, LayoutStrategy } from '../layout-types.js';
import {
  type ConfigConflict,
  type ConfigSpec,
  configConflictDepth,
  flatConfigConflict,
  isOptionBag,
  nestedConfigConflict,
  optionBagSpec,
  registerSharedFlatFields,
} from './config-check.js';

type WrapperOptions = 'shared' | 'flat';

type ForwardedItems = (items: LayoutItem[], options: Record<string, unknown>) => LayoutItem[];

const flatInnerOptions = new WeakMap<
  ConfigSpec,
  { keys: ReadonlySet<string>; shared?: ReadonlySet<string>; own?: ReadonlySet<string> }
>();

export function forwardedFlatOptions(spec: ConfigSpec | undefined) {
  return (spec && flatInnerOptions.get(spec)) ?? { keys: new Set<string>() };
}

/** Kept on the strategy itself, so a copy made by spreading one still says what it wraps. */
const INNER_STRATEGY = Symbol('innerStrategy');

interface InnerStrategy {
  inner: object;
  options: WrapperOptions;
  items: ForwardedItems | undefined;
}

/** Record how a built-in wrapper passes its options to the strategy inside it. */
export function withInnerStrategy<T extends object>(
  wrapper: T,
  inner: object | undefined,
  options: WrapperOptions,
  items?: ForwardedItems,
): T {
  return inner
    ? Object.assign(wrapper, {
        [INNER_STRATEGY]: { inner, options, items } satisfies InnerStrategy,
      })
    : wrapper;
}

export function wrappedStrategy(wrapper: object): InnerStrategy | undefined {
  return (wrapper as { [INNER_STRATEGY]?: InnerStrategy })[INNER_STRATEGY];
}

export function nestedConfigConflicts(conflicts: readonly ConfigConflict[] = []): ConfigConflict[] {
  const nested = (key: string) => `inner.${key}`;
  return conflicts.map((conflict) =>
    nestedConfigConflict(
      conflict,
      conflict.kind === 'exclusive'
        ? { kind: 'exclusive', keys: conflict.keys.map(nested) }
        : { kind: 'ignored', key: nested(conflict.key), when: conflict.when.map(nested) },
    ),
  );
}

/**
 * The config a composite hands the strategy it wraps: `config.inner` when that
 * is an object. Without it, `flat` decides: the composite's own config, which
 * is how desktop and floating read their inner strategy's keys before `inner`
 * existed, or nothing.
 */
export function innerConfig(options: unknown, flat: boolean): Record<string, unknown> {
  const bag = (options ?? {}) as Record<string, unknown>;
  const nested = bag.inner;
  if (isOptionBag(nested)) return nested;
  return flat ? bag : {};
}

/** A container's drop configuration belongs to every layer that can land a pane. */
export function forwardDropConfig(
  outer: Record<string, unknown>,
  inner: Record<string, unknown>,
): Record<string, unknown> {
  const { drop } = outer;
  return drop === undefined || inner.drop === drop ? inner : { ...inner, drop };
}

export function mergeConfigRecord(
  options: Record<string, unknown>,
  patch: object,
): Record<string, unknown> {
  const merged = { ...options };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete merged[key];
    else
      Object.defineProperty(merged, key, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
  }
  return merged;
}

/** Apply a forwarded merge patch to the same config bag the inner reads. */
export function innerConfigPatch(
  patch: unknown,
  options: Record<string, unknown>,
  flat: boolean,
): unknown {
  const inner = innerConfig(options, flat);
  if (inner === options) return patch;
  if (typeof patch !== 'object' || patch === null) return { inner: patch };
  return { inner: mergeConfigRecord(inner, patch) };
}

/**
 * The `configSpec` and `configConflicts` of a composite whose inner config may
 * sit flat beside its own keys or under `inner`. Flat inner keys stay accepted;
 * beside `inner` they are reported as ignored, since `inner` wins.
 */
export function compositeSpec(
  own: ConfigSpec,
  inner:
    | Pick<LayoutStrategy<unknown, string, unknown>, 'name' | 'configSpec' | 'configConflicts'>
    | undefined,
): { configSpec: ConfigSpec; configConflicts: ConfigConflict[] } {
  if (!inner) return { configSpec: own, configConflicts: [] };
  const innerSpec = inner.configSpec ?? {};
  // The wrapper owns 'inner'. A wrapped wrapper's own 'inner' only appears
  // underneath this one and cannot become a flat key ignored by itself.
  const flatOnly = Object.keys(innerSpec).filter(
    (key) => key !== 'inner' && !Object.hasOwn(own, key),
  );
  const conflicts = [
    ...flatOnly.map((key) => ({ kind: 'ignored' as const, key, when: ['inner'] })),
    ...nestedConfigConflicts(inner.configConflicts),
    ...(inner.configConflicts ?? []).map(flatConfigConflict),
  ];
  const unique = new Map<string, ConfigConflict>();
  for (const conflict of conflicts) {
    const key = JSON.stringify(
      conflict.kind === 'exclusive'
        ? [configConflictDepth(conflict), conflict.kind, ...conflict.keys]
        : [configConflictDepth(conflict), conflict.kind, conflict.key, ...conflict.when],
    );
    if (!unique.has(key)) unique.set(key, conflict);
  }
  const configSpec = { ...innerSpec, ...own, inner: optionBagSpec(inner.configSpec) };
  registerSharedFlatFields(configSpec, own, inner);
  flatInnerOptions.set(configSpec, {
    keys: new Set(flatOnly),
    shared: new Set(Object.keys(innerSpec).filter((key) => Object.hasOwn(own, key))),
    ...(inner.configSpec === undefined || flatInnerOptions.get(inner.configSpec)?.own
      ? { own: new Set(Object.keys(own)) }
      : {}),
  });
  return { configSpec, configConflicts: [...unique.values()] };
}
