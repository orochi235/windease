import { InvariantViolationError, PinIndexError } from '../errors.js';
import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { assertUnlocked, requireNode, type StoreCore } from './core.js';
import type { StoreEvents } from './events.js';
import { PIN_ON_REORDER, reorderInParent } from './move/reorder.js';
import { assertMoveSource, assertParentLives } from './move/transit.js';
import type { MutateOptions } from './options.js';
import { getPinnedIndex, isPinned } from './reads.js';
import { linkChanges, markDirty } from './transaction.js';
import { writeNode } from './write.js';

export interface PinOptions extends MutateOptions {
  /** Keep a grid cell when relocating the child to its pinned index. */
  preserveCell?: boolean;
}

export function setPinned(c: StoreCore, id: NodeId, at?: number, opts?: PinOptions): void {
  const node = requireNode(c, id);
  if (!node.membership) {
    throw new InvariantViolationError('pin-unparented', `node ${id} not parented`, { id });
  }
  const parentId = node.membership.parentId;
  const parent = requireNode(c, parentId);
  if (!parent.container) {
    throw new InvariantViolationError('parent-not-container', `parent ${parentId}`, {
      parentId,
    });
  }
  assertParentLives(parent, id);
  assertUnlocked(c, parentId, 'arrange', 'setPinned', opts);
  if (!parent.container.allowsPinning) {
    throw new InvariantViolationError(
      'pinning-not-allowed',
      `parent ${parentId} has allowsPinning: false`,
      { parentId },
    );
  }
  const length = parent.container.childOrder.length;
  const current = parent.container.childOrder.indexOf(id);
  const target = at ?? current;
  if (target < 0 || target >= length) throw new PinIndexError(id, target, length);

  if (target !== current) {
    reorderInParent(c, id, target, { force: true, [PIN_ON_REORDER]: true }, opts?.preserveCell);
    return;
  }
  if (isPinned(c.nodes, id)) return;
  assertMoveSource(node);
  if (!pin(c, id)) return;
  trace('store', `setPinned: ${id} @ ${current}`);
}

export function unpin(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const parentId = requireNode(c, id).membership?.parentId;
  if (parentId !== undefined) assertUnlocked(c, parentId, 'arrange', 'unpin', opts);
  release(c, id);
}

/** Hold a child where it is. Returns whether it was free before. */
export function pin(c: StoreCore, id: NodeId, opts?: { bypass: boolean }): boolean {
  const parentId = c.nodes.get(id)?.membership?.parentId;
  if (parentId === undefined || isPinned(c.nodes, id)) return false;
  writePin(c, id, true);
  markDirty(c, id, opts);
  linkChanges(c, [parentId, id]);
  c.store.events.emit('node.pinnedChanged', { id, from: null, to: getPinnedIndex(c.nodes, id) });
  return true;
}

/** Let a child go from its slot, reporting the slot it held. Call it before an order change that moves it. */
export function release(c: StoreCore, id: NodeId): boolean {
  const parentId = c.nodes.get(id)?.membership?.parentId;
  if (parentId === undefined || !isPinned(c.nodes, id)) return false;
  const from = getPinnedIndex(c.nodes, id);
  writePin(c, id, false);
  markDirty(c, id);
  linkChanges(c, [parentId, id]);
  c.store.events.emit('node.pinnedChanged', { id, from, to: null });
  return true;
}

/** Clear the truth records together. The container publishes and notifies
 * after both its policy and every child pin have been written. */
export function clearChildPins(
  c: StoreCore,
  childOrder: readonly NodeId[],
): StoreEvents['node.pinnedChanged'][] {
  const cleared: StoreEvents['node.pinnedChanged'][] = [];
  for (const [from, id] of childOrder.entries()) {
    if (!isPinned(c.nodes, id)) continue;
    writePin(c, id, false);
    cleared.push({ id, from, to: null });
  }
  return cleared;
}

function writePin(c: StoreCore, id: NodeId, pinned: boolean): void {
  const node = c.nodes.get(id);
  if (!node?.membership) return;
  const placement = { ...node.membership.placement };
  if (pinned) placement.pinned = true;
  else delete placement.pinned;
  writeNode(c, id, { ...node, membership: { ...node.membership, placement } });
}
