import {
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from '../errors.js';
import { arrangementOf } from '../focus/arrangement.js';
import type { NodeId } from '../node.js';
import type { SplitInput } from '../split-types.js';
import type { Store } from '../store/index.js';

export type SplitMode = 'wrap' | 'flatten' | 'reconfigure';

/** Total children the split produces, including the target. */
function totalChildren(input: SplitInput): number {
  if (input.direction === 'both') return input.into[0] * input.into[1];
  if (input.direction === 'grid') return input.into;
  return input.into ?? 2;
}

/** Ids this call will actually register, which depends on the mode: a
 *  `groupId` is unused when flattening or reconfiguring. */
function mintedIds(input: SplitInput, mode: SplitMode): NodeId[] {
  if (input.direction === 'both') {
    const groups = mode === 'reconfigure' ? input.groupIds.slice(1) : [...input.groupIds];
    return [...groups, ...input.newIds];
  }
  const group = mode === 'wrap' && input.groupId ? [input.groupId] : [];
  return [...group, ...input.newIds];
}

export function resolveMode(store: Store, id: NodeId, input: SplitInput): SplitMode {
  const node = store.truth.getNode(id);
  if (!node?.membership) return 'reconfigure';
  if (input.direction === 'x' || input.direction === 'y') {
    const parent = store.truth.getNode(node.membership.parentId);
    const row = parent && arrangementOf(store.truth, parent);
    if (
      row?.arranges === 'row' &&
      (row.options.axis ?? 'x') === input.direction &&
      // A flowed pager could put the new panes on another page.
      !row.flowed &&
      row.tiles(node) &&
      // The new panes carry no placement, so the row must also tile a child without one.
      row.tiles({ ...node, membership: { ...node.membership, placement: {} } })
    ) {
      return 'flatten';
    }
  }
  return 'wrap';
}

export function validateSplit(store: Store, id: NodeId, input: SplitInput): SplitMode {
  const node = store.truth.getNode(id);
  if (!node) throw new NodeNotFoundError(id);
  if (node.lifecycle.state === 'destroyed') {
    throw new InvariantViolationError(
      'split-destroyed-target',
      `cannot split destroyed target ${id}`,
      { id },
    );
  }

  const mode = resolveMode(store, id, input);

  const total = totalChildren(input);
  if (input.direction === 'both') {
    const [cols, rows] = input.into;
    if (!Number.isInteger(cols) || !Number.isInteger(rows) || cols < 1 || rows < 1) {
      throw new InvariantViolationError(
        'split-arity',
        `into must be two positive integers, got [${cols}, ${rows}]`,
        { into: input.into },
      );
    }
  }
  if (input.direction === 'both' && mode === 'reconfigure' && input.into[1] === 1) {
    throw new InvariantViolationError(
      'split-arity',
      "use direction 'x' for a one-row split at a root",
      { id, into: input.into },
    );
  }
  if (total < 2 || !Number.isInteger(total)) {
    throw new InvariantViolationError(
      'split-arity',
      `into must produce at least 2 children, got ${total}`,
      { into: input.into },
    );
  }
  if (input.newIds.length !== total - 1) {
    throw new InvariantViolationError(
      'split-arity',
      `newIds must have ${total - 1} entries for a split into ${total}, got ${input.newIds.length}`,
      { expected: total - 1, actual: input.newIds.length },
    );
  }

  const minted = mintedIds(input, mode);
  const seen = new Set<NodeId>();
  for (const mid of minted) {
    if (seen.has(mid)) {
      throw new DuplicateNodeError(mid);
    }
    seen.add(mid);
    if (store.truth.getNode(mid)) throw new DuplicateNodeError(mid);
  }

  // 'both' needs its column groups validated in every mode, not only wrap.
  if (input.direction === 'both') {
    const needed = 1 + input.into[0];
    if (input.groupIds.length !== needed) {
      throw new InvariantViolationError(
        'split-missing-group-id',
        `direction 'both' into [${input.into[0]}, ${input.into[1]}] needs ${needed} groupIds, got ${input.groupIds.length}`,
        { expected: needed, actual: input.groupIds.length },
      );
    }
    if (mode === 'wrap' && !input.groupIds[0]) {
      throw new InvariantViolationError(
        'split-missing-group-id',
        `split of ${id} needs a nonempty outer groupId`,
        { id },
      );
    }
  } else if (mode === 'wrap' && !input.groupId) {
    throw new InvariantViolationError(
      'split-missing-group-id',
      `split of ${id} wraps it in a new group and needs a groupId`,
      { id },
    );
  }
  return mode;
}

/** Lock axes `split` enforces itself. Internal calls then run suspended, so a
 *  guard on a public method cannot fire partway and leave a half-built tree. */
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

/** Lock axes `unsplit` enforces itself, checked up front so an internal
 *  guard cannot fire partway through `withLocksSuspended`. */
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
