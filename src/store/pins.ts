import { InvariantViolationError, PinIndexError } from '../errors.js';
import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  holdPublication,
  requireNode,
  type StoreCore,
  scheduleNotify,
} from './core.js';
import type { StoreEvents } from './events.js';
import type { MutateOptions } from './options.js';
import { getPinnedIndex } from './reads.js';

export function setPinned(c: StoreCore, id: NodeId, at?: number, opts?: MutateOptions): void {
  holdPublication(c, () => applyPin(c, id, at, opts));
}

function applyPin(c: StoreCore, id: NodeId, at?: number, opts?: MutateOptions): void {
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

  const from = getPinnedIndex(c, id);
  if (target !== current) c.store.reorderInParent(id, target, { force: true });
  // reorderInParent may have already landed the node and recorded its
  // actual slot internally; only write here if that didn't happen.
  const currentParent = c.nodes.get(parentId)?.container;
  const live = c.nodes.get(id);
  if (
    !currentParent?.allowsPinning ||
    live?.lifecycle !== node.lifecycle ||
    live.membership?.parentId !== parentId
  )
    return;
  const actual = currentParent.childOrder.indexOf(id);
  if (actual < 0) return;
  changePin(c, id, actual);
  if (from === actual) return;
  trace('store', `setPinned: ${id} @ ${actual}`);
  scheduleNotify(c);
}

export function unpin(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  const node = requireNode(c, id);
  const parentId = node.membership?.parentId;
  if (parentId) assertUnlocked(c, parentId, 'arrange', 'unpin', opts);
  const from = getPinnedIndex(c, id);
  if (from === null) return;
  writePin(c, id, null);
  c.store.events.emit('node.pinnedChanged', { id, from, to: null });
  scheduleNotify(c);
}

export function changePin(c: StoreCore, id: NodeId, to: number | null): void {
  const from = getPinnedIndex(c, id);
  if (from === to) return;
  writePin(c, id, to);
  const parentId = c.nodes.get(id)?.membership?.parentId;
  if (parentId !== undefined) c.publisher.joinStructuralChanges([parentId, id]);
  c.store.events.emit('node.pinnedChanged', { id, from, to });
}

/** Clear the truth records together. The container publishes and notifies
 * after both its policy and every child pin have been written. */
export function clearChildPins(
  c: StoreCore,
  childOrder: readonly NodeId[],
): StoreEvents['node.pinnedChanged'][] {
  const cleared: StoreEvents['node.pinnedChanged'][] = [];
  for (const id of childOrder) {
    const from = getPinnedIndex(c, id);
    if (from === null) continue;
    writePin(c, id, null, false);
    cleared.push({ id, from, to: null });
  }
  return cleared;
}

function writePin(c: StoreCore, id: NodeId, at: number | null, mark = true): void {
  const node = c.nodes.get(id);
  if (!node?.membership) return;
  const placement = { ...node.membership.placement };
  if (at === null) delete placement.pinned;
  else placement.pinned = at;
  c.nodes.set(id, { ...node, membership: { ...node.membership, placement } });
  if (mark) c.publisher.markDirty(id);
}
