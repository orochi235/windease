import { asNodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { unregisterRoots } from '../store/lifecycle.js';
import { linkRestoredNode } from '../store/restore-lineage.js';
import { resetPublished } from '../store/transaction.js';

export { followsSnapshotRestore } from '../store/restore-lineage.js';

import { registerSnapshotTree } from './build-node.js';
import { parseSnapshot } from './parse.js';
import type { SerializedNode, SerializedStore } from './types.js';
import { validateSnapshot } from './validate.js';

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
    const core = coreOf(store);
    // The replacement repopulates truth and bypasses dwell. Keep the old
    // episodes' gates in this transaction before any of its hooks can run.
    if (target) resetPublished(core, core.publisher.captureResetDwells());
    if (target) {
      // Wholesale replacement: drop every existing node (cascading from each
      // root) before repopulating from the snapshot. Truth reads only — the
      // published view is meaningless mid-hydrate and gets resynced below.
      // Suspend locks so a destroy-locked root doesn't abort the restore.
      target.withLocksSuspended(() => {
        target.blurAll();
        unregisterRoots(coreOf(target));
      });
    }

    registerSnapshotTree(store, byId, roots);
    if (target) {
      for (const { id } of nodes) {
        const replacement = store.truth.getNode(asNodeId(id));
        if (replacement) linkRestoredNode(core, replacement);
      }
    }

    if (snap.focusedId !== null) {
      const id = asNodeId(snap.focusedId);
      if (store.truth.getNode(id)?.focus) store.restoreFocus(id);
    }

    if (!target) resetPublished(core);
  };
  if (target) target.transact(restore, 'deserialize');
  else restore();

  return store;
}
