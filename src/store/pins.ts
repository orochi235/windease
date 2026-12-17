import { InvariantViolationError, PinIndexError } from '../errors.js';
import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { assertUnlocked, requireNode, type StoreCore } from './core.js';
import type { StoreEvents } from './events.js';
import { reorderInParent } from './move/reorder.js';
import type { MutateOptions } from './options.js';
import { getPinnedIndex } from './reads.js';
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
    reorderInParent(c, id, target, { force: true, pinOnReorder: true }, opts?.preserveCell);
    return;
  }
  if (!changePin(c, id, current)) return;
  trace('store', `setPinned: ${id} @ ${current}`);
}

export function unpin(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const parentId = requireNode(c, id).membership?.parentId;
  if (parentId !== undefined) assertUnlocked(c, parentId, 'arrange', 'unpin', opts);
  changePin(c, id, null);
}

function changePin(c: StoreCore, id: NodeId, to: number | null): boolean {
  const parentId = c.nodes.get(id)?.membership?.parentId;
  return parentId !== undefined && changePins(c, parentId, [{ id, to }]);
}

/** Write every pin, then report each. Returns whether any changed. */
export function changePins(
  c: StoreCore,
  parentId: NodeId,
  writes: readonly { id: NodeId; to: number | null }[],
  opts?: { bypass: boolean },
): boolean {
  const changes = writes.flatMap(({ id, to }) => {
    if (c.nodes.get(id)?.membership?.parentId !== parentId) return [];
    const from = getPinnedIndex(c.nodes, id);
    if (from === to) return [];
    writePin(c, id, to);
    markDirty(c, id, opts);
    return [{ id, from, to }];
  });
  if (changes.length === 0) return false;
  linkChanges(c, [parentId, ...changes.map(({ id }) => id)]);
  for (const change of changes) c.store.events.emit('node.pinnedChanged', change);
  return true;
}

/** Clear the truth records together. The container publishes and notifies
 * after both its policy and every child pin have been written. */
export function clearChildPins(
  c: StoreCore,
  childOrder: readonly NodeId[],
): StoreEvents['node.pinnedChanged'][] {
  const cleared: StoreEvents['node.pinnedChanged'][] = [];
  for (const id of childOrder) {
    const from = getPinnedIndex(c.nodes, id);
    if (from === null) continue;
    writePin(c, id, null);
    cleared.push({ id, from, to: null });
  }
  return cleared;
}

function writePin(c: StoreCore, id: NodeId, at: number | null): void {
  const node = c.nodes.get(id);
  if (!node?.membership) return;
  const placement = { ...node.membership.placement };
  if (at === null) delete placement.pinned;
  else placement.pinned = at;
  writeNode(c, id, { ...node, membership: { ...node.membership, placement } });
}
