import { asNodeId, type Node, type NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { afterCommit, MACHINE } from '../store/transaction.js';
import { registerSnapshotTree } from './build-node.js';
import { parseSnapshot } from './parse.js';
import type { SerializedNode, SerializedStore } from './types.js';
import { validateSnapshot } from './validate.js';

type RestoreListener = (nodes: ReadonlyMap<NodeId, Node>) => void;
const restoreListeners = new WeakMap<Store, Set<RestoreListener>>();

/** @internal Observe the identities installed by a committed in-place restore. */
export function observeSnapshotRestore(store: Store, listener: RestoreListener): () => void {
  const listeners = restoreListeners.get(store) ?? new Set<RestoreListener>();
  restoreListeners.set(store, listeners);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Hydrate a Store from a v6 snapshot. v2 through v5 snapshots are accepted
 * and migrated on read — see `normalizeLegacyMembership`, `migrateToV4`, and
 * `migrateToV5`.
 *
 * Two forms:
 * - `deserialize(snap)` builds and returns a fresh `Store`.
 * - `deserialize(store, snap)` hydrates `store` in place — every existing
 *   node is discarded and replaced with the snapshot's contents — and
 *   returns nothing. This is the form history/undo use: it reuses the
 *   caller's `Store` instance (and its throttle policy, subscribers, and
 *   identity) rather than swapping in a new one. Listeners hear of it once the
 *   whole snapshot is in place, and one that fails leaves the store as it was.
 *
 * @group Snapshots
 */
export function deserialize(snap: unknown): Store;
export function deserialize(store: Store, snap: unknown): void;
export function deserialize(a: unknown, b?: unknown): Store | void {
  const target = a instanceof Store ? a : undefined;
  const parsed = parseSnapshot(target ? b : a);
  const hydrated = hydrate(parsed, target);
  return target ? undefined : hydrated;
}

function hydrate(snap: SerializedStore, target?: Store): Store {
  const nodes = snap.nodes;
  const roots = validateSnapshot(nodes, snap.rootIds, {
    strayRoots: true,
    focusedId: snap.focusedId,
  });
  const byId = new Map<string, SerializedNode>();
  for (const sn of nodes) byId.set(sn.id, sn);

  const store = target ?? new Store();

  const restore = () => {
    const listeners = target && restoreListeners.get(target);
    let restored: ReadonlyMap<NodeId, Node> | undefined;
    if (target) {
      if (listeners?.size) {
        afterCommit(coreOf(target), MACHINE, () => {
          if (restored) for (const listener of listeners) listener(restored);
        });
      }
      // Wholesale replacement: drop every existing node (cascading from each
      // root) before repopulating from the snapshot. Truth reads only — the
      // published view is meaningless mid-hydrate and gets resynced below.
      // Suspend locks so a destroy-locked root doesn't abort the restore.
      target.withLocksSuspended(() => {
        target.blurAll();
        while (target.truth.rootIds.length > 0) {
          const rootId = target.truth.rootIds[0]!;
          target.unregisterNode(rootId);
        }
      });
    }

    registerSnapshotTree(store, byId, roots);
    if (listeners?.size) restored = new Map(store.truth.nodes);

    if (snap.focusedId !== null) {
      const id = asNodeId(snap.focusedId);
      if (store.truth.getNode(id)?.focus) store.restoreFocus(id);
    }

    // Hydration is a wholesale replacement, not an incremental change — the
    // published view must match immediately and any in-flight timers from the
    // pre-hydrate store are meaningless.
    store.resetPublished();
  };
  if (target) target.transact(restore, 'deserialize');
  else restore();

  return store;
}
