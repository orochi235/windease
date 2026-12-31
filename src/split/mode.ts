import { DuplicateNodeError, InvariantViolationError, NodeNotFoundError } from '../errors.js';
import type { NodeId } from '../node.js';
import type { SplitInput } from '../split-types.js';
import type { Store } from '../store/index.js';
import { createPane } from './group.js';
import type { StrictView } from './limits.js';
import { judgingView, splitArrangement } from './view.js';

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

export function resolveMode(
  store: Store,
  id: NodeId,
  input: SplitInput,
  view: StrictView | undefined = judgingView(store, id, input.strict),
): SplitMode {
  const node = store.truth.getNode(id);
  if (!node?.membership) return 'reconfigure';
  if (input.direction === 'x' || input.direction === 'y') {
    const { parentId } = node.membership;
    const parent = store.truth.getNode(parentId);
    const row = parent && splitArrangement(store, parent, view);
    if (
      row?.arranges === 'row' &&
      (row.options.axis ?? 'x') === input.direction &&
      // A flowed pager could put the new panes on another page.
      !row.flowed &&
      row.tiles(node) &&
      // The row must also tile a new pane, beside the target rather than in its place: the
      // target's assignment can be all that keeps a page.
      input.newIds.every((newId) => row.tiles(createPane(newId, parentId)))
    ) {
      return 'flatten';
    }
  }
  return 'wrap';
}

export function validateSplit(
  store: Store,
  id: NodeId,
  input: SplitInput,
  view: StrictView | undefined = judgingView(store, id, input.strict),
): SplitMode {
  const node = store.truth.getNode(id);
  if (!node) throw new NodeNotFoundError(id);
  if (node.lifecycle.state === 'destroyed') {
    throw new InvariantViolationError(
      'split-destroyed-target',
      `cannot split destroyed target ${id}`,
      { id },
    );
  }

  const mode = resolveMode(store, id, input, view);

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
