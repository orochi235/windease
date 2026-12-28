import { type ChildSort, defaultChildSort } from './child-sort.js';
import { CONTAINER_CONFIG_KEYS } from './container-config.js';
import { forwardedFlatOptions, mergeConfigRecord, wrappedStrategy } from './layout/inner-config.js';
import { pageInnerStrategy } from './layout/page.js';
import type { LayoutStrategy } from './layout-types.js';
import type { NodeHints, NodeId } from './node.js';
import { isRecord, sameConfig } from './same-config.js';
import type { Store } from './store/index.js';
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
    const parent = store.truth.getNode(parentId)?.container;
    if (parent?.allowsPinning) {
      const at = pinned === true ? undefined : Math.min(pinned, parent.childOrder.length - 1);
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
  if (sameConfig(next, prev)) return next;
  if (store.truth.isLocked(id, 'arrange')) {
    trace('layout', `config reconcile skipped for ${id}: locked (arrange)`);
    return prev;
  }
  const current = store.truth.getNode(id)?.container?.config;
  const update =
    isRecord(next) && !isRecord(current)
      ? Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined))
      : reconcileOptions(next, prev, current, innerOptions);
  store.updateContainerConfig(id, update);
  return next;
}

const isOptionGroup = (key: string) => key === 'tracks' || key === 'inner';

function unownedOptions(
  live: Record<string, unknown>,
  declared: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(live).flatMap(([key, value]) => {
      if (!Object.hasOwn(declared, key)) return [[key, value]];
      const before = declared[key];
      if (!isOptionGroup(key) || !isRecord(value) || !isRecord(before)) return [];
      const remaining = unownedOptions(value, before);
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
        isOptionGroup(key) && isRecord(value) && isRecord(existing)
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
): unknown {
  if ((next !== undefined && !isRecord(next)) || (prev !== undefined && !isRecord(prev)))
    return next;
  const declared = isRecord(next) ? next : {};
  const before = isRecord(prev) ? prev : {};
  if (!isRecord(current)) return configPatch(declared, before, current);
  return scopedConfigPatch(declared, before, current, innerOptions);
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
        !CONTAINER_CONFIG_KEYS.has(key) &&
        (scope?.mode !== 'flat' ||
          scope.keys.has(key) ||
          (includeShared && scope.shared?.has(key)) ||
          (scope.own !== undefined && !scope.own.has(key))),
    ),
  );
}

type FlatOptions = Extract<ReconcileInnerOptions, { mode: 'flat' }>;
type OptionBag = Record<string, unknown>;

/**
 * What `inner` hands the scope around it once it goes, live and as last
 * declared. A setting both scopes read stays with the outer one where that
 * scope already has it, or the inner's value would replace a live outer one.
 */
function liftedOptions(live: OptionBag, before: OptionBag, scope: FlatOptions) {
  const { inner: liveInner, ...liveOuter } = live;
  const { inner: beforeInner, ...beforeOuter } = before;
  const nested = flattenOptions(
    isRecord(liveInner) ? liveInner : {},
    isRecord(beforeInner) ? beforeInner : {},
    scope.inner,
  );
  const lift = (bag: OptionBag): OptionBag =>
    Object.fromEntries(
      Object.entries(forwardedOptions(bag, scope, true)).filter(
        ([key]) =>
          !scope.shared?.has(key) ||
          !(Object.hasOwn(liveOuter, key) || Object.hasOwn(beforeOuter, key)),
      ),
    );
  return { liveOuter, beforeOuter, moved: lift(nested.live), prior: lift(nested.before) };
}

/** Unwrap the option scopes of composites that can read flat settings, live and as declared. */
function flattenOptions(
  live: OptionBag,
  before: OptionBag,
  scope: ReconcileInnerOptions | undefined,
): { live: OptionBag; before: OptionBag } {
  if (scope?.mode !== 'flat') return { live, before };
  const { liveOuter, beforeOuter, moved, prior } = liftedOptions(live, before, scope);
  const fold = (bag: OptionBag, outer: OptionBag, lifted: OptionBag): OptionBag => {
    if (!isRecord(bag.inner)) return bag;
    const dormant = forwardedOptions(outer, scope);
    const kept = Object.entries(outer).filter(([key]) => !Object.hasOwn(dormant, key));
    return { ...Object.fromEntries(kept), ...lifted };
  };
  return { live: fold(live, liveOuter, moved), before: fold(before, beforeOuter, prior) };
}

function scopedConfigPatch(
  declared: Record<string, unknown>,
  before: Record<string, unknown>,
  current: Record<string, unknown>,
  innerOptions: ReconcileInnerOptions | undefined,
): Record<string, unknown> {
  const nextInner = isRecord(declared.inner) ? declared.inner : undefined;
  const beforeInner = isRecord(before.inner) ? before.inner : undefined;
  const currentInner = isRecord(current.inner) ? current.inner : undefined;
  const forwarded = (bag: Record<string, unknown>, includeShared = false) =>
    forwardedOptions(bag, innerOptions, includeShared);

  if (nextInner && innerOptions) {
    const { inner: _next, ...nextOuter } = declared;
    const { inner: _before, ...beforeOuter } = before;
    const entering = !beforeInner && innerOptions.mode === 'flat';
    const moved = innerOptions.mode === 'flat' && !currentInner ? forwarded(current, true) : {};
    const live = { ...currentInner, ...moved };
    const prior =
      beforeInner ??
      (entering
        ? Object.fromEntries(
            Object.entries(forwarded(beforeOuter, true)).filter(
              ([key]) =>
                innerOptions.mode !== 'flat' ||
                !innerOptions.shared?.has(key) ||
                Object.hasOwn(nextInner, key) ||
                !Object.hasOwn(nextOuter, key),
            ),
          )
        : {});
    const updated = scopedConfigPatch(nextInner, prior, live, innerOptions.inner);
    const removed = Object.fromEntries(
      Object.keys(moved)
        .filter(
          (key) =>
            !Object.hasOwn(nextOuter, key) &&
            (innerOptions.mode !== 'flat' || !innerOptions.shared?.has(key)),
        )
        .map((key) => [key, undefined]),
    );
    return {
      ...configPatch(nextOuter, beforeOuter, current),
      ...removed,
      inner: mergeConfigRecord(live, updated),
    };
  }

  if (beforeInner && !nextInner) {
    if (innerOptions?.mode === 'flat') {
      const { beforeOuter, moved, prior } = liftedOptions(current, before, innerOptions);
      return {
        ...moved,
        ...configPatch(declared, { ...beforeOuter, ...prior }, { ...current, ...moved }),
        inner: undefined,
      };
    }
    const remaining = unownedOptions(currentInner ?? {}, beforeInner);
    if (innerOptions?.mode === 'nested' || innerOptions?.mode === 'shared') {
      return {
        ...configPatch(declared, before, current),
        inner: Object.keys(remaining).length === 0 ? undefined : remaining,
      };
    }
    const moved = preserveOptions(forwarded(remaining), current);
    return {
      ...moved,
      ...configPatch(declared, before, { ...current, ...moved }),
      inner: undefined,
    };
  }
  return configPatch(declared, before, current);
}

/** The patch that takes `prev` to `next`: each key whose declared value
 *  changed, plus `undefined` for one `prev` named and `next` dropped. */
function configPatch(
  next: Record<string, unknown> | undefined,
  prev: Record<string, unknown> | undefined,
  current?: unknown,
): Record<string, unknown> {
  const before = prev ?? {};
  const declared = next ?? {};
  const patch: Record<string, unknown> = Object.create(null);
  for (const key of new Set([...Object.keys(declared), ...Object.keys(before)])) {
    const value = Object.hasOwn(declared, key) ? declared[key] : undefined;
    if (Object.hasOwn(before, key) && sameConfig(value, before[key])) continue;
    const live = isRecord(current) ? current[key] : undefined;
    if (
      isOptionGroup(key) &&
      (value === undefined || isRecord(value)) &&
      (isRecord(live) || isRecord(before[key]))
    ) {
      // These bags can carry independently written strategy options.
      const edited: Record<string, unknown> = Object.assign(
        Object.create(null),
        isRecord(live) ? live : undefined,
      );
      const changes = configPatch(value, isRecord(before[key]) ? before[key] : {}, live);
      const merged = mergeConfigRecord(edited, changes);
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
  const view = store.truth.getContainerView(parentId);
  if (!view) return;
  const currentIds = view.childOrder;
  const currentSet = new Set(currentIds);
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
  const pinnedIds = new Set(currentIds.filter((cid) => store.truth.getPinnedIndex(cid) !== null));

  const sortFn = opts?.sort ?? defaultChildSort;
  const ordered = new Set(
    sortFn(
      entries.filter((e) => !pinnedIds.has(e.id)).map((e) => ({ id: e.id, order: e.order })),
      currentIds,
    ).filter((cid) => currentSet.has(cid) && !pinnedIds.has(cid)),
  );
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
