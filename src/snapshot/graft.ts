import {
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import { asNodeId, type NodeId } from '../node.js';
import type { MutateOptions, Store } from '../store/index.js';
import { ORDER_GRAFT_ROOT } from '../store-structure.js';
import { trace } from '../trace.js';
import { buildNodeFromSerialized } from './build-node.js';
import { parseSnapshot } from './parse.js';
import type { SerializedNode } from './types.js';
import { validateSnapshot } from './validate.js';

/** Options for {@link graft}.
 *  @group Snapshots */
export interface GraftOptions extends MutateOptions {
  /** Index within the target parent's `childOrder`. Appends when omitted. */
  at?: number;
}

/**
 * Attach a subtree snapshot as a child of `parentId`, returning the attached
 * root's id. Every id in the snapshot must be absent from the store — a
 * collision throws rather than remapping, because a snapshot's ids are the
 * host's own record keys.
 *
 * Deliberately does not move focus, even when the snapshot names a focused
 * node.
 *
 * @group Snapshots
 */
export function graft(store: Store, snap: unknown, parentId: NodeId, opts?: GraftOptions): NodeId {
  const parsed = parseSnapshot(snap);
  if (parsed.rootIds.length !== 1) {
    throw new InvariantViolationError(
      'graft-multi-root',
      `graft needs a snapshot with exactly one root, got ${parsed.rootIds.length}`,
      { rootIds: parsed.rootIds },
    );
  }
  const rootId = asNodeId(parsed.rootIds[0] as string);

  const parent = store.getNodeTruth(parentId);
  if (!parent) throw new NodeNotFoundError(parentId);
  if (!parent.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `graft target ${parentId} has no container capability`,
      { parentId },
    );
  }
  if (opts?.force !== true && store.isLocked(parentId, 'accept')) {
    throw new LockedError(parentId, 'accept', 'graft');
  }
  // `at` is the only path that reorders, and the inner call sits inside the
  // transaction — which does not roll back, so the axis has to be refused here.
  if (opts?.force !== true && opts?.at !== undefined && store.isLocked(parentId, 'arrange')) {
    throw new LockedError(parentId, 'arrange', 'graft');
  }
  for (const sn of parsed.nodes) {
    if (store.getNodeTruth(asNodeId(sn.id))) {
      throw new DuplicateNodeError(asNodeId(sn.id));
    }
  }
  validateSnapshot(parsed.nodes, parsed.rootIds, { strayRoots: false });

  const byId = new Map(parsed.nodes.map((sn) => [sn.id, sn] as const));

  // Within the snapshot the root has no membership. Give it one pointing at
  // the graft target, so the same walk hydrate uses works unchanged.
  // The pin indexes the parent the subtree came from, so it is re-taken at the
  // landing slot, as a move does; registering with it would hold a stale slot.
  const { pinned, ...placement } = parsed.rootPlacement ?? {};
  const rootEntry = byId.get(rootId) as SerializedNode;
  rootEntry.membership = { parentId, placement };

  trace(
    'store',
    `graft: ${rootId} (${parsed.nodes.length} nodes) → ${parentId}@${opts?.at ?? 'end'}`,
  );

  store.transact(() => {
    const visit = (id: string): void => {
      const sn = byId.get(id);
      if (!sn) return;
      store[REGISTER_SNAPSHOT_NODE](buildNodeFromSerialized(sn, { emptyChildOrder: true }));
      if (sn.container) {
        for (const cid of sn.container.childOrder) visit(cid);
      }
    };
    visit(rootId);
    if (opts?.at !== undefined) store[ORDER_GRAFT_ROOT](rootId, opts.at);
    if ((typeof pinned === 'number' || pinned === true) && parent.container?.allowsPinning) {
      store.setPinned(rootId, undefined, { force: true });
    }
  }, 'graft');

  return rootId;
}
