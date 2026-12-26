import { LockedError } from '../errors.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { SplitMode } from './mode.js';

/** Lock axes `split` enforces itself. Its steps then pass `force`, so they do not ask
 *  again, while a strategy hook that runs during the split still meets every lock. */
export function assertSplitUnlocked(
  store: Store,
  id: NodeId,
  mode: SplitMode,
  force: boolean,
): void {
  if (force) return;
  const node = store.truth.getNode(id);
  const check = (target: NodeId, axis: 'move' | 'arrange' | 'dragOut') => {
    if (store.truth.isLocked(target, axis)) {
      throw new LockedError(target, axis, 'split');
    }
  };
  if (mode === 'reconfigure') {
    check(id, 'arrange');
    return;
  }
  const parentId = node?.membership?.parentId;
  if (!parentId) return;
  if (mode === 'flatten') {
    check(parentId, 'arrange');
    return;
  }
  check(id, 'move');
  check(parentId, 'dragOut');
  check(parentId, 'arrange');
}

/** Lock axes `unsplit` enforces itself, checked up front as `split` does. */
export function assertUnsplitUnlocked(
  store: Store,
  groupId: NodeId,
  parentId: NodeId,
  force: boolean,
): void {
  if (force) return;
  for (const axis of ['destroy', 'dragOut'] as const) {
    if (store.truth.isLocked(groupId, axis)) throw new LockedError(groupId, axis, 'unsplit');
  }
  if (store.truth.isLocked(parentId, 'arrange'))
    throw new LockedError(parentId, 'arrange', 'unsplit');
}
