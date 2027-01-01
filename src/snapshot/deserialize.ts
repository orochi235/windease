import { machineIdentity } from '../fsm.js';
import { asNodeId, type LifecycleCap, type NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { Store } from '../store/index.js';
import { unregisterRoots } from '../store/lifecycle.js';
import { resetPublished } from '../store/transaction.js';
import { writeIdentity } from '../store/write.js';
import { registerSnapshotTree } from './build-node.js';
import { parseSnapshot } from './parse.js';
import type { SerializedNode, SerializedStore } from './types.js';
import { validateSnapshot } from './validate.js';

interface RestoreLineage {
  omitted?: WeakRef<RestoreLineage>;
}

type OmittedLineages = Map<NodeId, WeakRef<RestoreLineage>>;
const lineages = new WeakMap<object, RestoreLineage>();
const omittedByStore = new WeakMap<Store, OmittedLineages>();
const released = new FinalizationRegistry<{
  store: WeakRef<Store>;
  id: NodeId;
  entry: WeakRef<RestoreLineage>;
}>(({ store, id, entry }) => {
  const owner = store.deref();
  const omitted = owner && omittedByStore.get(owner);
  if (omitted?.get(id) === entry) omitted.delete(id);
});

/** @internal Whether both lifecycles belong to the same lineage of snapshot restores. */
export function followsSnapshotRestore(previous: LifecycleCap, current: LifecycleCap): boolean {
  const from = machineIdentity(previous);
  const to = machineIdentity(current);
  if (from === to) return true;
  const lineage = lineages.get(from);
  return lineage !== undefined && lineage === lineages.get(to);
}

function writeOmitted(
  store: Store,
  omitted: OmittedLineages,
  id: NodeId,
  lineage: RestoreLineage | undefined,
): void {
  if (lineage && !lineage.omitted) {
    const entry = new WeakRef(lineage);
    released.register(lineage, { store: new WeakRef(store), id, entry });
    lineage.omitted = entry;
  }
  const next = lineage?.omitted;
  const prior = omitted.get(id);
  if (prior === next) return;
  coreOf(store).journal.note(omitted, id, () => {
    if (prior) omitted.set(id, prior);
    else omitted.delete(id);
  });
  if (next) omitted.set(id, next);
  else omitted.delete(id);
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
    const core = coreOf(store);
    const settled = target && core.publisher.captureResetDwells();
    const previous = new Map<NodeId, RestoreLineage>();
    let omitted = omittedByStore.get(store);
    if (target) {
      if (!omitted) {
        omitted = new Map();
        omittedByStore.set(store, omitted);
      }
      const core = coreOf(store);
      for (const node of target.truth.nodes.values()) {
        const identity = machineIdentity(node.lifecycle);
        let lineage = lineages.get(identity);
        if (!lineage) {
          lineage = {};
          writeIdentity(core, lineages, identity, lineage);
        }
        if (byId.has(node.id)) previous.set(node.id, lineage);
        else writeOmitted(store, omitted, node.id, lineage);
      }
    }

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
    if (omitted) {
      const core = coreOf(store);
      for (const { id: savedId } of nodes) {
        const id = asNodeId(savedId);
        const lineage = previous.get(id) ?? omitted.get(id)?.deref();
        const replacement = store.truth.getNode(id);
        if (replacement && lineage) {
          writeIdentity(core, lineages, machineIdentity(replacement.lifecycle), lineage);
        }
        writeOmitted(store, omitted, id, undefined);
      }
    }

    if (snap.focusedId !== null) {
      const id = asNodeId(snap.focusedId);
      if (store.truth.getNode(id)?.focus) store.restoreFocus(id);
    }

    // Hydration is a wholesale replacement, not an incremental change — the
    // published view must match immediately and any in-flight timers from the
    // pre-hydrate store are meaningless.
    resetPublished(core, settled);
  };
  if (target) target.transact(restore, 'deserialize');
  else restore();

  return store;
}
