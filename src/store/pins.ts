import { InvariantViolationError, PinIndexError } from '../errors.js';
import type { LifecycleCap, NodeId } from '../node.js';
import { trace } from '../trace.js';
import { assertUnlocked, holdPublication, requireNode, type StoreCore } from './core.js';
import type { StoreEvents } from './events.js';
import { reorderInParent } from './move/reorder.js';
import type { MutateOptions } from './options.js';
import { getPinnedIndex } from './reads.js';
import { linkChanges, scheduleNotify, stageDirty } from './transaction.js';
import { writeIdentity, writeNode } from './write.js';

const pinWrites = new WeakMap<LifecycleCap, object>();

export interface PinOptions extends MutateOptions {
  /** Keep a grid cell when relocating the child to its pinned index. */
  preserveCell?: boolean;
}

export function setPinned(c: StoreCore, id: NodeId, at?: number, opts?: PinOptions): void {
  holdPublication(c, () => applyPin(c, id, at, opts));
}

function applyPin(c: StoreCore, id: NodeId, at?: number, opts?: PinOptions): void {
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
  scheduleNotify(c);
}

export function unpin(c: StoreCore, id: NodeId, opts?: MutateOptions): void {
  holdPublication(c, () => {
    const parentId = requireNode(c, id).membership?.parentId;
    if (parentId !== undefined) assertUnlocked(c, parentId, 'arrange', 'unpin', opts);
    if (changePin(c, id, null)) scheduleNotify(c);
  });
}

export function changePin(c: StoreCore, id: NodeId, to: number | null): boolean {
  const parentId = c.nodes.get(id)?.membership?.parentId;
  return parentId !== undefined && changePins(c, parentId, [{ id, to }]);
}

/** Install every dependent pin before any pin or pending observer can run. */
export function changePins(
  c: StoreCore,
  parentId: NodeId,
  writes: readonly { id: NodeId; to: number | null }[],
): boolean {
  const report = stagePins(c, parentId, writes);
  report?.();
  return report !== undefined;
}

export function stagePins(
  c: StoreCore,
  parentId: NodeId,
  writes: readonly { id: NodeId; to: number | null }[],
): (() => void) | undefined {
  const changes = writes.flatMap(({ id, to }) => {
    const node = c.nodes.get(id);
    if (!node?.membership || node.membership.parentId !== parentId) return [];
    const from = getPinnedIndex(c, id);
    if (from === to) return [];
    const write = writePin(c, id, to);
    return [{ id, from, to, write, lifecycle: node.lifecycle, reportPending: stageDirty(c, id) }];
  });
  if (changes.length === 0) return undefined;
  linkChanges(c, [parentId, ...changes.map(({ id }) => id)]);
  return () => {
    for (const { id, from, to, lifecycle, write } of changes) {
      const live = c.nodes.get(id);
      if (
        live?.lifecycle === lifecycle &&
        live.membership?.parentId === parentId &&
        pinWrites.get(lifecycle) === write &&
        getPinnedIndex(c, id) === to
      ) {
        c.store.events.emit('node.pinnedChanged', { id, from, to });
      }
    }
    for (const { reportPending } of changes) reportPending();
  };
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
    writePin(c, id, null);
    cleared.push({ id, from, to: null });
  }
  return cleared;
}

function writePin(c: StoreCore, id: NodeId, at: number | null): object | undefined {
  const node = c.nodes.get(id);
  if (!node?.membership) return undefined;
  const write = {};
  writeIdentity(c, pinWrites, node.lifecycle, write);
  const placement = { ...node.membership.placement };
  if (at === null) delete placement.pinned;
  else placement.pinned = at;
  writeNode(c, id, { ...node, membership: { ...node.membership, placement } });
  return write;
}
