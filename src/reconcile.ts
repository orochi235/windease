import { type ChildSort, defaultChildSort } from './child-sort.js';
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
  const parentId = store.getNodeTruth(id)?.membership?.parentId;
  // A root has no childOrder to hold a slot in. Skip rather than throw: with
  // `parentId` usually arriving from context, one component renders both ways.
  if (parentId === undefined) {
    trace('layout', `pinned reconcile skipped for ${id}: no parent to hold a slot in`);
    return;
  }
  if (store.isLocked(parentId, 'arrange')) {
    trace('layout', `pinned reconcile skipped for ${id}: parent ${parentId} locked (arrange)`);
    return;
  }
  if (pinned === false) store.unpin(id);
  else {
    const parent = store.getNodeTruth(parentId)?.container;
    if (parent?.allowsPinning) {
      const at = pinned === true ? undefined : Math.min(pinned, parent.childOrder.length - 1);
      store.setPinned(id, at);
    }
  }
}

/** Reconcile declared layout hints. Forces, as a merge-patch: a key the prop
 *  does not name is left alone, which is what keeps the `size` a workspace seam
 *  wrote. A declared `size` is re-asserted on every render and reverts a drag. */
export function reconcileHints(store: Store, id: NodeId, hints: NodeHints): void {
  store.setHints(id, hints);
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
): unknown {
  if (sameConfig(next, prev)) return next;
  if (store.isLocked(id, 'arrange')) {
    trace('layout', `config reconcile skipped for ${id}: locked (arrange)`);
    return prev;
  }
  const current = store.getNodeTruth(id)?.container?.config;
  const update =
    isRecord(next) && !isRecord(current)
      ? Object.fromEntries(Object.entries(next).filter(([, value]) => value !== undefined))
      : configPatch(next, prev, current);
  store.updateContainerConfig(id, update);
  return next;
}

/** The patch that takes `prev` to `next`: each key whose declared value
 *  changed, plus `undefined` for one `prev` named and `next` dropped. */
function configPatch(next: unknown, prev: unknown, current?: unknown): unknown {
  if ((prev !== undefined && !isRecord(prev)) || (next !== undefined && !isRecord(next)))
    return next;
  const before = prev ?? {};
  const declared = next ?? {};
  const patch: Record<string, unknown> = Object.create(null);
  for (const key of new Set([...Object.keys(declared), ...Object.keys(before)])) {
    const value = Object.hasOwn(declared, key) ? declared[key] : undefined;
    if (Object.hasOwn(before, key) && sameConfig(value, before[key])) continue;
    const live = isRecord(current) ? current[key] : undefined;
    if (key === 'inner' && value === undefined && Object.hasOwn(before, key)) {
      // A remaining inner bag would still override the new flat declaration.
      patch.inner = undefined;
      continue;
    }
    if (
      (key === 'tracks' || key === 'inner') &&
      (value === undefined || isRecord(value)) &&
      (isRecord(live) || isRecord(before[key]))
    ) {
      // These bags can carry independently written strategy options.
      const edited: Record<string, unknown> = Object.assign(
        Object.create(null),
        isRecord(live) ? live : undefined,
      );
      const changes = configPatch(value, isRecord(before[key]) ? before[key] : {}, live);
      if (isRecord(changes)) {
        for (const [field, entry] of Object.entries(changes)) {
          if (entry === undefined) delete edited[field];
          else edited[field] = entry;
        }
      }
      patch[key] = value === undefined && Object.keys(edited).length === 0 ? undefined : edited;
    } else {
      patch[key] = value;
    }
  }
  if (Object.hasOwn(patch, 'inner') && patch.inner === undefined && isRecord(current)) {
    const previousInner = Object.hasOwn(before, 'inner') ? before.inner : undefined;
    const liveInner = Object.hasOwn(current, 'inner') ? current.inner : undefined;
    if (isRecord(liveInner)) {
      for (const [field, value] of Object.entries(liveInner)) {
        if (
          field !== 'inner' &&
          !(isRecord(previousInner) && Object.hasOwn(previousInner, field)) &&
          !Object.hasOwn(declared, field) &&
          !Object.hasOwn(current, field)
        ) {
          patch[field] = value;
        }
      }
    }
  }
  return patch;
}

/** Reconcile persisted strategy state. Skips under the container's arrange lock. */
export function reconcileContainerState(store: Store, id: NodeId, state: unknown): void {
  if (store.isLocked(id, 'arrange')) {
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
  const view = store.getContainerViewTruth(parentId);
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
  const pinnedIds = new Set(currentIds.filter((cid) => store.getPinnedIndex(cid) !== null));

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
  if (store.isLocked(parentId, 'arrange')) {
    trace('layout', `sibling-order reconcile skipped for ${parentId}: locked (arrange)`);
    return;
  }
  store.setChildOrder(parentId, finalOrder);
}
