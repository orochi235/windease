import {
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import { asNodeId, type Node, type NodeId } from '../node.js';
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
 * Registration listeners can move or reject a node as it arrives. The
 * initial slot applies only while the original root remains in the destination.
 * Deliberately does not move focus, even when the snapshot names a focused
 * node.
 *
 * @group Snapshots
 */
export function graft(store: Store, snap: unknown, parentId: NodeId, opts?: GraftOptions): NodeId {
  const parsed = parseSnapshot(snap, store.nodesTruth.keys());
  if (parsed.rootIds.length !== 1) {
    throw new InvariantViolationError(
      'graft-multi-root',
      `graft needs a snapshot with exactly one root, got ${parsed.rootIds.length}`,
      { rootIds: parsed.rootIds },
    );
  }
  const rootId = asNodeId(parsed.rootIds[0] as string);

  const { pinned, ...placement } = parsed.rootPlacement ?? {};
  const restoresPin = typeof pinned === 'number' || pinned === true;
  const mayArrange = () => opts?.force === true || !store.isLocked(parentId, 'arrange');
  const checkDestination = () => {
    const parent = store.getNodeTruth(parentId);
    if (!parent) throw new NodeNotFoundError(parentId);
    if (!parent.container) {
      throw new InvariantViolationError(
        'parent-not-container',
        `graft target ${parentId} has no container capability`,
        { parentId },
      );
    }
    if (parent.lifecycle.state === 'destroyed') {
      throw new InvariantViolationError(
        'register-destroyed-parent',
        `cannot graft ${rootId} under destroyed parent ${parentId}`,
        { id: rootId, parentId },
      );
    }
    if (opts?.force !== true && store.isLocked(parentId, 'accept')) {
      throw new LockedError(parentId, 'accept', 'graft');
    }
    if (
      (opts?.at !== undefined || (restoresPin && parent.container.allowsPinning)) &&
      !mayArrange()
    ) {
      throw new LockedError(parentId, 'arrange', 'graft');
    }
    for (const sn of parsed.nodes) {
      const id = asNodeId(sn.id);
      if (store.getNodeTruth(id)) throw new DuplicateNodeError(id);
    }
    return parent;
  };
  checkDestination();
  validateSnapshot(parsed.nodes, parsed.rootIds, {
    strayRoots: false,
    focusedId: parsed.focusedId,
  });

  const byId = new Map(parsed.nodes.map((sn) => [sn.id, sn] as const));

  // Within the snapshot the root has no membership. Give it one pointing at
  // the graft target, so the same walk hydrate uses works unchanged.
  // The pin indexes the parent the subtree came from, so it is re-taken at the
  // landing slot, as a move does; registering with it would hold a stale slot.
  const rootEntry = byId.get(rootId) as SerializedNode;
  rootEntry.membership = { parentId, placement };

  trace(
    'store',
    `graft: ${rootId} (${parsed.nodes.length} nodes) → ${parentId}@${opts?.at ?? 'end'}`,
  );

  store.transact(() => {
    // The begin event is synchronous and can reserve IDs or change permissions.
    const destination = checkDestination();
    const liveContainer = (node: Node): boolean => {
      const live = store.getNodeTruth(node.id);
      return (
        live?.lifecycle === node.lifecycle &&
        live.lifecycle.state !== 'destroyed' &&
        !!live.container
      );
    };
    const visit = (id: string): Node => {
      const sn = byId.get(id)!;
      const node = buildNodeFromSerialized(sn, { emptyChildOrder: true });
      store[REGISTER_SNAPSHOT_NODE](node);
      for (const cid of sn.container?.childOrder ?? []) {
        // Registration callbacks may reject a subtree or replace its parent.
        if (!liveContainer(node)) break;
        visit(cid);
      }
      return node;
    };
    const root = visit(rootId);
    const stillAttached = () => {
      const live = store.getNodeTruth(rootId);
      return (
        live?.lifecycle === root.lifecycle &&
        live.lifecycle.state !== 'destroyed' &&
        live.membership?.parentId === parentId &&
        liveContainer(destination)
      );
    };
    if (opts?.at !== undefined && stillAttached() && mayArrange()) {
      store[ORDER_GRAFT_ROOT](rootId, opts.at);
    }
    if (
      restoresPin &&
      stillAttached() &&
      store.getNodeTruth(parentId)?.container?.allowsPinning &&
      mayArrange()
    ) {
      store.setPinned(rootId, undefined, opts?.force === true ? { force: true } : undefined);
    }
  }, 'graft');

  return rootId;
}
