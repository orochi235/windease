import {
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { asNodeId, type NodeId } from '../node.js';
import { captureArrivalSelection, selectArrival } from '../store/container.js';
import { coreOf } from '../store/core.js';
import type { MutateOptions, Store } from '../store/index.js';
import { ORDER_GRAFT_ROOT } from '../store-structure.js';
import { trace } from '../trace.js';
import { registerSnapshotTree } from './build-node.js';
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
  const parsed = parseSnapshot(snap, store.truth.nodes.keys());
  if (parsed.rootIds.length !== 1) {
    throw new InvariantViolationError(
      'graft-multi-root',
      `graft needs a snapshot with exactly one root, got ${parsed.rootIds.length}`,
      { rootIds: parsed.rootIds },
    );
  }
  const rootId = asNodeId(parsed.rootIds[0] as string);

  const { pinned, ...placement } = parsed.rootPlacement ?? {};
  const restoresPin = pinned === true;
  const mayArrange = () => opts?.force === true || !store.truth.isLocked(parentId, 'arrange');
  const parent = store.truth.getNode(parentId);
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
  if (opts?.force !== true && store.truth.isLocked(parentId, 'accept')) {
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
    if (store.truth.getNode(id)) throw new DuplicateNodeError(id);
  }
  validateSnapshot(parsed.nodes, parsed.rootIds, {
    strayRoots: false,
    focusedId: parsed.focusedId,
  });

  const byId = new Map(parsed.nodes.map((sn) => [sn.id, sn] as const));

  // Within the snapshot the root has no membership. Give it one pointing at
  // the graft target, so the same walk hydrate uses works unchanged.
  // The pin is re-taken once the root has landed: held while it was still last,
  // it would refuse the slot `at` asks for.
  const rootEntry = byId.get(rootId) as SerializedNode;
  rootEntry.membership = { parentId, placement };

  trace(
    'store',
    `graft: ${rootId} (${parsed.nodes.length} nodes) → ${parentId}@${opts?.at ?? 'end'}`,
  );

  store.transact(() => {
    const core = coreOf(store);
    const keepsSelection = captureArrivalSelection(core, parentId);
    registerSnapshotTree(store, byId, [rootId]);
    if (opts?.at !== undefined) store[ORDER_GRAFT_ROOT](rootId, opts.at);
    if (restoresPin && store.truth.getNode(parentId)?.container?.allowsPinning && mayArrange()) {
      store.setPinned(rootId, undefined, opts?.force === true ? { force: true } : undefined);
    }
    if (keepsSelection()) selectArrival(core, parentId, rootId, 'registered');
  }, 'graft');

  return rootId;
}
