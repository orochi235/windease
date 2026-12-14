import { InvariantViolationError } from '../errors.js';
import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { buildNodeFromSerialized } from './build-node.js';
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
 *   identity) rather than swapping in a new one.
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
  validateSnapshot(nodes, snap.rootIds, { strayRoots: true });
  const byId = new Map<string, SerializedNode>();
  for (const sn of nodes) byId.set(sn.id, sn);

  const store = target ?? new Store();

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

  // Visit nodes in tree order: each root, then DFS through its childOrder,
  // which preserves both insertion order and the snapshot's intended child
  // ordering. Building containers with empty childOrder at register time lets
  // the store populate them via the child registrations.
  const visit = (id: string): void => {
    const sn = byId.get(id);
    if (!sn) return;
    const node = buildNodeFromSerialized(sn, { emptyChildOrder: true });
    store[REGISTER_SNAPSHOT_NODE](node);
    if (sn.container) {
      for (const cid of sn.container.childOrder) visit(cid);
    }
  };

  for (const rid of snap.rootIds) visit(rid);
  // Any nodes not reached via rootIds (e.g. unparented but not listed as
  // roots) — register them as additional roots in stable order.
  for (const sn of nodes) {
    if (store.getNodeTruth(asNodeId(sn.id))) continue;
    if (sn.membership) {
      // Already-orphan branches were validated above; if we get here the
      // node was unreachable from rootIds — that's a corrupt snapshot.
      throw new InvariantViolationError(
        'unreachable-node',
        `node ${sn.id} not reachable from rootIds`,
        { id: sn.id },
      );
    }
    visit(sn.id);
  }

  if (snap.focusedId) {
    const focused = store.getNodeTruth(asNodeId(snap.focusedId));
    if (focused?.focus) {
      store.restoreFocus(asNodeId(snap.focusedId));
    }
  }

  // Hydration is a wholesale replacement, not an incremental change — the
  // published view must match immediately and any in-flight timers from the
  // pre-hydrate store are meaningless.
  store.resetPublished();

  return store;
}
