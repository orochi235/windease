import { type ChildSort, defaultChildSort } from './child-sort.js';
import { CONTAINER_CONFIG_KEYS } from './container-config.js';
import { effectiveStack } from './focus/arrangement.js';
import { containerStrategy } from './focus/strategy-visibility.js';
import { machineIdentity } from './fsm.js';
import { forwardedFlatOptions, mergeConfigRecord, wrappedStrategy } from './layout/inner-config.js';
import { pageInnerStrategy } from './layout/page.js';
import type { LayoutStrategy } from './layout-types.js';
import type { NodeHints, NodeId } from './node.js';
import {
  type ConfigComparator,
  configComparator,
  isPlainRecord,
  isRecord,
  sameConfig,
  strategyOptions,
} from './same-config.js';
import { coreOf } from './store/core.js';
import type { Store } from './store/index.js';
import { type ConfigWriteOptions, DECLARES_SELECTION, REPLACE_CONFIG } from './store/options.js';
import { mutate } from './store/transaction.js';
import { writeIdentity } from './store/write.js';
import { trace } from './trace.js';

/** A child as a binding observed it: its id, plus an optional sort key. */
export interface ObservedChild {
  id: NodeId;
  order: number | undefined;
}

/**
 * Whether a declared value may be written, and how.
 *
 * A lock stops *direct user manipulation*. A binding reconciling a declared
 * value is host code, not the user, so the rule is per field rather than per
 * axis, and it splits two ways:
 *
 * - **Skip** where a user gesture writes the same state (`childOrder`,
 *   `container.state`, `pinned`). Forcing a stale declared value past the lock
 *   would silently revert the arrangement the lock exists to protect.
 * - **Force** where the lock's own gesture is the only other writer
 *   (`placement.size` under `resize`). Nothing can be clobbered.
 *
 * These functions own that decision so a second binding cannot re-derive it
 * differently. A binding supplies only what it observed.
 */

/** Validate the placement prop before it can reach registration or reconciliation. */
export function assertPlacementProp(
  id: NodeId,
  placement: Record<string, unknown> | undefined,
): void {
  if (placement && 'pinned' in placement) {
    throw new Error(
      `windease: the generic \`placement\` prop cannot set "pinned" on "${id}" — use the dedicated \`pinned\` prop instead.`,
    );
  }
}

/** Reconcile the generic `placement` bag. Forces: see the rule above. */
export function reconcilePlacement(
  store: Store,
  id: NodeId,
  placement: Record<string, unknown>,
): void {
  assertPlacementProp(id, placement);
  store.patchPlacement(id, placement, { force: true });
}

/**
 * Reconcile a declared pin. Skips under the *parent's* arrange lock — pinning
 * rewrites the parent's `childOrder`, which a live drag also writes.
 */
export function reconcilePinned(store: Store, id: NodeId, pinned: number | boolean): void {
  const node = store.truth.getNode(id);
  const parentId = node?.membership?.parentId;
  // A root has no childOrder to hold a slot in. Skip rather than throw: with
  // `parentId` usually arriving from context, one component renders both ways.
  if (parentId === undefined) {
    trace('layout', `pinned reconcile skipped for ${id}: no parent to hold a slot in`);
    return;
  }
  if (store.truth.isLocked(parentId, 'arrange')) {
    trace('layout', `pinned reconcile skipped for ${id}: parent ${parentId} locked (arrange)`);
    return;
  }
  if (pinned !== false && node?.lifecycle.state === 'destroyed') {
    trace('layout', `pinned reconcile skipped for ${id}: child destroyed`);
    return;
  }
  if (pinned === false) store.unpin(id);
  else {
    const parent = store.truth.getNode(parentId);
    if (parent?.lifecycle.state === 'destroyed') {
      trace('layout', `pinned reconcile skipped for ${id}: parent ${parentId} destroyed`);
      return;
    }
    if (parent?.container?.allowsPinning) {
      const at =
        pinned === true ? undefined : Math.min(pinned, parent.container.childOrder.length - 1);
      store.setPinned(id, at, { preserveCell: true });
    }
  }
}

/** Reconcile declared layout hints. Forces, as a merge-patch: a key the prop
 *  never named is left alone, which is what keeps the `size` a workspace seam
 *  wrote. A declared `size` is re-asserted on every render and reverts a drag.
 *  A key `prev`, the last render's declaration, named and `hints` drops is cleared. */
export function reconcileHints(
  store: Store,
  id: NodeId,
  hints: NodeHints,
  prev: NodeHints = {},
): void {
  const dropped = Object.keys(prev).filter((key) => !Object.hasOwn(hints, key));
  store.setHints(id, {
    ...Object.fromEntries(dropped.map((key) => [key, undefined])),
    ...hints,
  });
}

/** How a wrapping strategy receives live options when a declaration changes shape. */
export type ReconcileInnerOptions = (
  | {
      mode: 'flat';
      keys: ReadonlySet<string>;
      shared?: ReadonlySet<string>;
      own?: ReadonlySet<string>;
    }
  | { mode: 'nested' | 'shared' }
) & { inner?: ReconcileInnerOptions | undefined };

/** Resolve the options scope used by a registered strategy. */
export function reconciliationOptionsFor(
  strategy: (object & Pick<LayoutStrategy, 'configSpec'>) | undefined,
): ReconcileInnerOptions | undefined {
  if (!strategy) return undefined;
  const pageInner = pageInnerStrategy(strategy);
  if (pageInner) return { mode: 'nested', inner: reconciliationOptionsFor(pageInner) };
  const wrapped = wrappedStrategy(strategy);
  if (!wrapped) return undefined;
  if (wrapped.options === 'flat')
    return {
      mode: 'flat',
      ...forwardedFlatOptions(strategy.configSpec),
      inner: reconciliationOptionsFor(wrapped.inner),
    };
  return reconciliationOptionsFor(wrapped.inner) ?? { mode: 'shared' };
}

const declarationLocations = new WeakMap<object, { declaration: unknown; reached: OptionBag }>();

/**
 * Reconcile a declared container config against the one the last render
 * declared. Skips under the container's arrange lock.
 *
 * Diffed against `prev` rather than against the store, because the store's copy
 * also holds keys a gesture wrote — a stack's `activeId` moves on every tab
 * click, and re-asserting the declared config on the next render would snap the
 * tab back. Only keys whose declared value changed are written, and a key
 * `prev` declared and `next` drops is deleted.
 *
 * Returns the declaration the next call should diff against: `prev` when the
 * lock skipped the write, so the skipped change still applies after unlock.
 */
export function reconcileContainerConfig(
  store: Store,
  id: NodeId,
  next: unknown,
  prev: unknown,
  innerOptions?: ReconcileInnerOptions,
): unknown {
  const compare = configComparator(next, prev);
  if (compare(next, prev)) return next;
  if (store.truth.isLocked(id, 'arrange')) {
    trace('layout', `config reconcile skipped for ${id}: locked (arrange)`);
    return prev;
  }
  const node = store.truth.getNode(id);
  const current = node?.container?.config;
  const scope = innerOptions ?? (node && reconciliationOptionsFor(containerStrategy(store, node)));
  const life = scope && node && machineIdentity(node.lifecycle);
  const prior = life && declarationLocations.get(life);
  const reached = prior && sameConfig(prior.declaration, prev) ? prior.reached : undefined;
  const opaque = [next, prev, current].some((value) => isRecord(value) && !isPlainRecord(value));
  const update = opaque
    ? next
    : isRecord(next) && !isRecord(current)
      ? Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined))
      : reconcileOptions(next, prev, current, scope, compare, reached);
  const opts: ConfigWriteOptions = {
    [REPLACE_CONFIG]: opaque,
    [DECLARES_SELECTION]: declaresSelection(store, id, next, prev),
  };
  if (life && scope) {
    const c = coreOf(store);
    mutate(c, () => {
      store.updateContainerConfig(id, update, opts);
      const settled = store.truth.getNode(id)?.container?.config;
      if (isPlainRecord(next) && isPlainRecord(settled) && isPlainRecord(settled.inner)) {
        writeIdentity(c, declarationLocations, life, {
          declaration: next,
          reached: reachedOptions(next, settled, scope, [], reached),
        });
      } else if (prior) writeIdentity(c, declarationLocations, life, undefined);
    });
  } else store.updateContainerConfig(id, update, opts);
  return next;
}

/** Whether the declaration changed the tab its stack shows, in the bag that stack reads. */
function declaresSelection(store: Store, id: NodeId, next: unknown, prev: unknown): boolean {
  const node = store.truth.getNode(id);
  const selected = (declared: unknown) =>
    node &&
    strategyOptions(effectiveStack(store.truth, node, declared)?.options ?? declared).activeId;
  return selected(next) !== selected(prev);
}

const isOptionGroup = (key: string) => key === 'tracks' || key === 'inner';

function unownedOptions(
  live: Record<string, unknown>,
  declared: Record<string, unknown>,
  path: readonly OptionBag[] = [],
): Record<string, unknown> {
  if (path.includes(declared)) return {};
  return Object.fromEntries(
    Object.entries(live).flatMap(([key, value]) => {
      if (!Object.hasOwn(declared, key)) return [[key, value]];
      const before = declared[key];
      if (!isOptionGroup(key) || !isPlainRecord(value) || !isPlainRecord(before)) return [];
      const remaining = unownedOptions(value, before, [...path, declared]);
      return Object.keys(remaining).length > 0 ? [[key, remaining]] : [];
    }),
  );
}

function preserveOptions(
  from: Record<string, unknown>,
  to: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(from).map(([key, value]) => {
      if (!Object.hasOwn(to, key)) return [key, value];
      const existing = to[key];
      return [
        key,
        isOptionGroup(key) && isPlainRecord(value) && isPlainRecord(existing)
          ? { ...value, ...existing }
          : existing,
      ];
    }),
  );
}

/** Carry live options to the scope the strategy will actually read after reconciliation. */
function reconcileOptions(
  next: unknown,
  prev: unknown,
  current: unknown,
  innerOptions: ReconcileInnerOptions | undefined,
  compare: CompareOptions,
  reached?: OptionBag,
): unknown {
  if ((next !== undefined && !isRecord(next)) || (prev !== undefined && !isRecord(prev)))
    return next;
  const declared = isRecord(next) ? next : {};
  const before = isRecord(prev) ? prev : {};
  if (!isRecord(current)) return configPatch(declared, before, current, compare);
  return scopedConfigPatch(declared, before, current, innerOptions, compare, reached);
}

function forwardedOptions(
  bag: Record<string, unknown>,
  scope: ReconcileInnerOptions | undefined,
  includeShared = false,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(bag).filter(
      ([key]) =>
        key !== 'inner' &&
        ((scope?.mode === 'flat' &&
          (scope.keys.has(key) || (includeShared && scope.shared?.has(key)))) ||
          (!CONTAINER_CONFIG_KEYS.has(key) &&
            (scope?.mode !== 'flat' || (scope.own !== undefined && !scope.own.has(key))))),
    ),
  );
}

type OptionBag = Record<string, unknown>;
type CompareOptions = ConfigComparator;

/** What one wrapper reads in a config: its own options, and the bag it hands its inner strategy. */
function readScope(bag: OptionBag, scope: ReconcileInnerOptions) {
  const { inner, ...flat } = bag;
  const forwarded = scope.mode === 'flat' ? forwardedOptions(flat, scope) : {};
  const nested = isRecord(inner);
  const outer = nested ? flat : bag;
  return {
    nested,
    outer: omitOptions(outer, (key) => Object.hasOwn(forwarded, key)),
    /** Flat options meant for the inner strategy, which it ignores beside a nested bag. */
    forwarded,
    inner: nested ? inner : scope.mode === 'flat' ? forwardedOptions(flat, scope, true) : {},
  };
}

function omitOptions(bag: OptionBag, omit: (key: string) => boolean): OptionBag {
  return Object.fromEntries(Object.entries(bag).filter(([key]) => !omit(key)));
}

const cleared = (bag: OptionBag): OptionBag =>
  Object.fromEntries(Object.keys(bag).map((key) => [key, undefined]));

/** The options of `declared` that reached `live`, a bag it was not declared in. */
function reachedOptions(
  declared: OptionBag,
  live: OptionBag,
  scope: ReconcileInnerOptions | undefined,
  path: readonly OptionBag[] = [],
  remembered?: OptionBag,
): OptionBag {
  if (path.includes(declared)) return declared;
  const nextPath = [...path, declared];
  if (scope?.mode === 'flat' && !isRecord(declared.inner) && isPlainRecord(live.inner)) {
    // A forwarded declaration can have reached the strategy inside another
    // wrapper even when that wrapper holds nothing under its own flat key.
    const from = readScope(declared, scope);
    const at = readScope(live, scope);
    return {
      ...reachedOptions(from.outer, at.outer, undefined, nextPath, remembered),
      inner: reachedOptions(
        from.inner,
        at.inner,
        scope.inner,
        nextPath,
        strategyOptions(remembered?.inner),
      ),
    };
  }
  return Object.fromEntries(
    Object.entries(declared).flatMap(([key, value]) => {
      if (
        value === undefined ||
        (!Object.hasOwn(live, key) && (!remembered || !Object.hasOwn(remembered, key)))
      )
        return [];
      const at = live[key];
      return [
        [
          key,
          isOptionGroup(key) && isPlainRecord(value) && isPlainRecord(at)
            ? reachedOptions(
                value,
                at,
                key === 'inner' ? scope?.inner : undefined,
                nextPath,
                strategyOptions(remembered?.[key]),
              )
            : value,
        ],
      ];
    }),
  );
}

/**
 * The patch that takes `current` from declaration `before` to `declared`. Each
 * config is first read as the wrapper reads it, so an option is diffed in the
 * bag its strategy reads, whichever shape declared it; the result is written
 * in the shape `declared` uses.
 */
function reconcileInnerBag(
  next: OptionBag,
  prev: OptionBag,
  live: OptionBag,
  scope: ReconcileInnerOptions | undefined,
  compare: CompareOptions,
  reached?: OptionBag,
): OptionBag {
  if (!isPlainRecord(next) || !isPlainRecord(prev) || !isPlainRecord(live)) {
    return compare(next, prev) ? live : next;
  }
  // A live edit inside an identity-bearing bag gives way when its declaration changes.
  if (compare.keepsIdentity(next)) return compare(next, prev) ? live : next;
  const patch = scopedConfigPatch(next, prev, live, scope, compare, reached);
  return Object.keys(patch).length === 0 ? live : mergeConfigRecord(live, patch);
}

function scopedConfigPatch(
  declared: OptionBag,
  before: OptionBag,
  current: OptionBag,
  scope: ReconcileInnerOptions | undefined,
  compare: CompareOptions,
  reached?: OptionBag,
): OptionBag {
  if (!scope) return unscopedConfigPatch(declared, before, current, compare);
  const next = readScope(declared, scope);
  const prev = readScope(before, scope);
  const live = readScope(current, scope);
  const reachedInner = isRecord(reached?.inner) ? reached.inner : undefined;
  // `inner` may be an option of the strategy's own, such as a preset's name.
  const replaced = !next.nested && declared.inner !== undefined;
  if (next.nested && compare.keepsIdentity(declared.inner)) {
    return configPatch(declared, before, current, compare);
  }
  if (!next.nested && !prev.nested && (replaced || scope.mode !== 'flat' || !live.nested))
    return configPatch(declared, before, current, compare);
  if (scope.mode !== 'flat') {
    if (replaced) return configPatch(declared, before, current, compare);
    const inner = reconcileInnerBag(
      next.inner,
      prev.inner,
      live.inner,
      scope.inner,
      compare,
      reachedInner,
    );
    return {
      ...configPatch(next.outer, prev.outer, current, compare),
      inner: next.nested || Object.keys(inner).length > 0 ? inner : undefined,
    };
  }

  const isShared = (key: string) => scope.shared?.has(key) === true;
  // A flat declaration also owns the options it forwards to the inner strategy.
  // In a live nested bag, use that baseline for the options that reached it.
  let baseline =
    prev.nested === live.nested || (prev.nested && next.nested)
      ? prev.inner
      : (reachedInner ?? reachedOptions(prev.inner, live.inner, scope.inner));
  // A setting both scopes read stays declared for the inner one while the outer keeps it.
  if (next.nested && !prev.nested)
    baseline = omitOptions(
      baseline,
      (key) =>
        isShared(key) &&
        !Object.hasOwn(next.inner, key) &&
        Object.hasOwn(next.outer, key) &&
        next.outer[key] !== undefined,
    );
  const inner = reconcileInnerBag(
    next.inner,
    baseline,
    live.inner,
    scope.inner,
    compare,
    reachedInner,
  );

  if (next.nested) {
    const { inner: _next, ...nextFlat } = declared;
    const { inner: _prev, ...prevFlat } = before;
    const moved = live.nested ? {} : omitOptions(live.forwarded, (k) => Object.hasOwn(nextFlat, k));
    return { ...configPatch(nextFlat, prevFlat, current, compare), ...cleared(moved), inner };
  }
  const outerPatch = configPatch(next.outer, prev.outer, current, compare);
  // Shared values that belong to the outer scope take precedence when flattening.
  const outerOwns = (key: string) =>
    isShared(key) &&
    (Object.hasOwn(next.outer, key)
      ? next.outer[key] !== undefined
      : Object.hasOwn(live.outer, key) || Object.hasOwn(prev.outer, key));
  // Keep separate bags if one flat key cannot represent both live values, or
  // if flattening would move a deeper inner bag to the wrong wrapper.
  const keepsNested =
    !replaced &&
    (!prev.nested ||
      !isPlainRecord(inner) ||
      Object.hasOwn(inner, 'inner') ||
      Object.keys(inner).some(
        (key) =>
          (outerOwns(key) ||
            (CONTAINER_CONFIG_KEYS.has(key) && !scope.keys.has(key) && !isShared(key))) &&
          !sameConfig(
            inner[key],
            Object.hasOwn(outerPatch, key) ? outerPatch[key] : live.outer[key],
          ),
      ));
  if (keepsNested) {
    // Keeping a deeper wrapper must not change which live shared value reaches this wrapper.
    const carried =
      prev.nested && Object.hasOwn(inner, 'inner')
        ? omitOptions(inner, (key) => !isShared(key) || outerOwns(key))
        : {};
    return { ...cleared(live.forwarded), ...outerPatch, ...carried, inner };
  }
  return {
    ...cleared(live.forwarded),
    inner: undefined,
    ...omitOptions(outerPatch, (key) => isShared(key) && !outerOwns(key)),
    ...omitOptions(forwardedOptions(inner, scope, true), outerOwns),
  };
}

/** Without a known scope, only a declaration that drops `inner` moves options, up to the flat bag. */
function unscopedConfigPatch(
  declared: OptionBag,
  before: OptionBag,
  current: OptionBag,
  compare: CompareOptions,
): OptionBag {
  if (!isRecord(before.inner) || declared.inner !== undefined)
    return configPatch(declared, before, current, compare);
  if (!isPlainRecord(before.inner) || !isPlainRecord(current.inner))
    return configPatch(declared, before, current, compare);
  const remaining = unownedOptions(current.inner, before.inner);
  const moved = preserveOptions(forwardedOptions(remaining, undefined), current);
  return {
    ...moved,
    ...configPatch(declared, before, { ...current, ...moved }, compare),
    inner: undefined,
  };
}

/** The patch that takes `prev` to `next`: each key whose declared value
 *  changed, plus `undefined` for one `prev` named and `next` dropped. */
function configPatch(
  next: Record<string, unknown> | undefined,
  prev: Record<string, unknown> | undefined,
  current: unknown,
  compare: CompareOptions,
  path: readonly OptionBag[] = [],
): Record<string, unknown> {
  const before = prev ?? {};
  const declared = next ?? {};
  const patch: Record<string, unknown> = Object.create(null);
  for (const key of new Set([...Object.keys(declared), ...Object.keys(before)])) {
    const value = Object.hasOwn(declared, key) ? declared[key] : undefined;
    if (Object.hasOwn(before, key) && compare(value, before[key])) continue;
    const live = isRecord(current) ? current[key] : undefined;
    if (
      isOptionGroup(key) &&
      !compare.keepsIdentity(value) &&
      (value === undefined || isPlainRecord(value)) &&
      (live === undefined || isPlainRecord(live)) &&
      (before[key] === undefined || isPlainRecord(before[key])) &&
      (live !== undefined || before[key] !== undefined)
    ) {
      // These bags can carry independently written strategy options.
      const baseline = before[key];
      const edge = value ?? (isPlainRecord(baseline) ? baseline : live);
      if (edge === undefined || path.includes(edge)) {
        patch[key] = value;
        continue;
      }
      const changes = configPatch(
        value,
        isPlainRecord(baseline) ? baseline : undefined,
        live,
        compare,
        [...path, edge],
      );
      const merged = mergeConfigRecord(live ?? {}, changes);
      patch[key] = value === undefined && Object.keys(merged).length === 0 ? undefined : merged;
    } else {
      patch[key] = value;
    }
  }
  return patch;
}

/** Reconcile persisted strategy state. Skips under the container's arrange lock. */
export function reconcileContainerState(store: Store, id: NodeId, state: unknown): void {
  if (store.truth.isLocked(id, 'arrange')) {
    trace('layout', `state reconcile skipped for ${id}: locked (arrange)`);
    return;
  }
  store.setContainerState(id, state);
}

/**
 * Merge the order a binding observed into the parent's `childOrder`, then
 * write it unless the container is arrange-locked.
 *
 * `observed` is whatever the binding saw — JSX children for React, DOM child
 * order for custom elements. Ids that are not currently children of `parentId`
 * are dropped. Children the sort omits keep their relative store order and
 * fill in after the ones it ordered. Pinned children are
 * excluded from sorting entirely and hold their exact index.
 */
export function reconcileChildOrder(
  store: Store,
  parentId: NodeId,
  observed: readonly ObservedChild[],
  opts?: { sort?: ChildSort },
): void {
  let view = store.truth.getContainerView(parentId);
  if (!view) return;
  let currentIds = view.childOrder;
  let currentSet = new Set(currentIds);
  // A binding can report one child twice — StrictMode double-renders, and a
  // child re-renders without its parent. Map.set keeps the first position and
  // takes the latest order.
  const latest = new Map<NodeId, ObservedChild>();
  let reported = 0;
  for (const e of observed) {
    if (!currentSet.has(e.id)) continue;
    latest.set(e.id, e);
    reported++;
  }
  if (latest.size < reported) {
    trace('layout', `${parentId}: collapsed ${reported} child reports to ${latest.size} ids`);
  }
  const entries = [...latest.values()];
  let pinnedIds = new Set(currentIds.filter((cid) => store.truth.getPinnedIndex(cid) !== null));

  const customSort = opts?.sort;
  const version = customSort && coreOf(store).version;
  const sortFn = customSort ?? defaultChildSort;
  const sorted = sortFn(
    entries.filter((e) => !pinnedIds.has(e.id)).map((e) => ({ id: e.id, order: e.order })),
    currentIds,
  );
  if (customSort && version !== coreOf(store).version) {
    view = store.truth.getContainerView(parentId);
    if (!view) return;
    currentIds = view.childOrder;
    currentSet = new Set(currentIds);
    pinnedIds = new Set(currentIds.filter((cid) => store.truth.getPinnedIndex(cid) !== null));
  }
  const ordered = new Set(sorted.filter((cid) => currentSet.has(cid) && !pinnedIds.has(cid)));
  const fillQueue = [
    ...ordered,
    ...currentIds.filter((cid) => !pinnedIds.has(cid) && !ordered.has(cid)),
  ];
  let fillIndex = 0;
  // A permutation of currentIds: pinned ids keep their slot, fillQueue takes
  // the rest in order.
  const finalOrder = currentIds.map((cid) =>
    pinnedIds.has(cid) ? cid : (fillQueue[fillIndex++] as NodeId),
  );

  let same = finalOrder.length === currentIds.length;
  if (same) {
    for (let i = 0; i < finalOrder.length; i++) {
      if (finalOrder[i] !== currentIds[i]) {
        same = false;
        break;
      }
    }
  }
  if (same) return;
  if (store.truth.getNode(parentId)?.lifecycle.state === 'destroyed') {
    trace('layout', `sibling-order reconcile skipped for ${parentId}: destroyed`);
    return;
  }
  if (store.truth.isLocked(parentId, 'arrange')) {
    trace('layout', `sibling-order reconcile skipped for ${parentId}: locked (arrange)`);
    return;
  }
  store.setChildOrder(parentId, finalOrder);
}
