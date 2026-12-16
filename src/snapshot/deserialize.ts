import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { registerSnapshotTree } from './build-node.js';
import { parseSnapshot } from './parse.js';
import type { SerializedNode, SerializedStore } from './types.js';
import { validateSnapshot } from './validate.js';

/**
 * Hydrate a Store from a v5 snapshot. v2, v3 and v4 snapshots are accepted
 * and migrated on read — see `normalizeLegacyMembership`, `migrateToV4`, and
 * `migrateToV5`.
 *
 * Two forms:
 * - `deserialize(snap)` builds and returns a fresh `Store`.
 * - `deserialize(store, snap)` hydrates `store` in place — every existing
 *   node is discarded and replaced with the snapshot's contents — and
 *   returns nothing. This is the form history/undo use: it reuses the
 *   caller's `Store` instance (and its throttle policy, subscribers, and
 *   identity) rather than swapping in a new one. In-place registration listeners
 *   can reject a restored parent, in which case its remaining children are skipped.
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
    if (target) {
      // Wholesale replacement: drop every existing node (cascading from each
      // root) before repopulating from the snapshot. Truth reads only — the
      // published view is meaningless mid-hydrate and gets resynced below.
      // Suspend locks so a destroy-locked root doesn't abort the restore.
      target.withLocksSuspended(() => {
        for (const rootId of [...target.rootIdsTruth]) {
          target.unregisterNode(rootId);
        }
      });
    }

    const registered = registerSnapshotTree(store, byId, roots, 'deserialize');

    if (snap.focusedId !== null) {
      const id = asNodeId(snap.focusedId);
      const live = store.getNodeTruth(id);
      if (live?.focus && live.lifecycle === registered.get(id)?.lifecycle) store.restoreFocus(id);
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
