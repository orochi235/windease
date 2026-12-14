import { createNode } from '../constructors.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
} from '../errors.js';
import type { Node, NodeId } from '../node.js';
import { placeRespectingPins } from '../pinning.js';
import { assertSplitIntoFits } from '../split.js';
import type { SplitStrict } from '../split-types.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  isDescendantOf,
  replaceContainer,
  requireNode,
  type StoreCore,
} from './core.js';
import { assertMoveUnlocked } from './move/move-node.js';
import { type MutateOptions, SPLIT_STRATEGY_ID, STACK_STRATEGY_ID } from './options.js';
import { changePin } from './pins.js';
import { getPinnedIndex } from './reads.js';
import type { Store } from './store.js';

/** What `stackNodes` and `splitInto` both check and read before they wrap
 *  `ontoId`: the two nodes, their memberships, and the parent the wrapper joins. */
function wrapTargets(c: StoreCore, sourceId: NodeId, ontoId: NodeId, operation: string) {
  const source = requireNode(c, sourceId);
  const onto = requireNode(c, ontoId);
  if (sourceId === ontoId) {
    if (operation === 'stackNodes') {
      throw new InvariantViolationError('stack-self', `cannot stack ${sourceId} onto itself`, {
        id: sourceId,
      });
    }
    throw new InvariantViolationError('split-self', `cannot split ${sourceId} onto itself`, {
      id: sourceId,
    });
  }
  if (isDescendantOf(c, ontoId, sourceId)) {
    throw new CycleError(sourceId, ontoId);
  }
  if (!onto.membership) {
    throw new CapabilityMissingError(ontoId, 'membership', operation);
  }
  if (!source.membership) {
    throw new CapabilityMissingError(sourceId, 'membership', operation);
  }
  const parentId = onto.membership.parentId;
  const parent = requireNode(c, parentId);
  return {
    source,
    onto,
    sourceParentId: source.membership.parentId,
    ontoPlacement: onto.membership.placement,
    parentId,
    parent,
  };
}

/** Everything both wraps check before the transaction opens: `transact` does
 *  not roll back, so a throw from inside leaves a half-built wrapper. */
function assertWrapAllowed(
  c: StoreCore,
  sourceId: NodeId,
  sourceParentId: NodeId,
  ontoId: NodeId,
  parentId: NodeId,
  parent: Node,
  wrapperId: NodeId,
  operation: string,
  opts: MutateOptions,
): readonly NodeId[] {
  if (c.nodes.has(wrapperId)) throw new DuplicateNodeError(wrapperId);
  if (!parent.container) {
    throw new InvariantViolationError(
      'parent-not-container',
      `parent ${parentId} has no container capability`,
      { parentId, childId: ontoId },
    );
  }
  assertUnlocked(c, sourceId, 'move', operation, opts);
  assertUnlocked(c, ontoId, 'move', operation, opts);
  assertUnlocked(c, parentId, 'arrange', operation, opts);
  assertUnlocked(c, parentId, 'accept', operation, opts);
  assertUnlocked(c, parentId, 'dragOut', operation, opts);
  assertUnlocked(c, sourceParentId, 'dragOut', operation, opts);
  assertWrapKeepsTarget(c, sourceId, sourceParentId, ontoId, operation);
  return parent.container.childOrder;
}

export function stackNodes(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: { id: NodeId; config?: Record<string, unknown> } & MutateOptions,
): void {
  const t = wrapTargets(c, sourceId, ontoId, 'stackNodes');
  const { parentId } = t;
  const store = c.store;

  if (t.parent.container?.strategyId === STACK_STRATEGY_ID) {
    // Checked here, not by the move: `transact` does not roll back. The
    // activeId write is ungated, as `setActiveChild` is.
    assertMoveUnlocked(c, sourceId, t.sourceParentId, parentId, 'stackNodes', opts);
    store.transact(() => {
      store.moveNode(sourceId, parentId, undefined, opts);
      store.updateContainerConfig(parentId, { activeId: sourceId }, { ...opts, force: true });
    }, 'stackNodes');
    trace('store', `stack: ${sourceId} into existing ${parentId}`);
    return;
  }

  const originalOrder = assertWrapAllowed(
    c,
    sourceId,
    t.sourceParentId,
    ontoId,
    parentId,
    t.parent,
    opts.id,
    'stackNodes',
    opts,
  );
  const at = originalOrder.indexOf(ontoId);
  const placement = { ...t.ontoPlacement };
  delete placement.pinned;
  const pinned = getPinnedIndex(c, ontoId);
  const force: MutateOptions = { force: opts.force === true };

  store.transact(() => {
    store.registerNode(
      createNode({
        id: opts.id,
        kind: 'group',
        parentId,
        placement,
        container: {
          strategyId: STACK_STRATEGY_ID,
          // The pane you just moved is the one you expect to be looking at.
          config: { ...opts.config, activeId: sourceId },
        },
      }),
    );
    store.showNode(opts.id);
    store.setAutoUnsplit(opts.id, true);
    store.moveNode(ontoId, opts.id, undefined, force);
    store.moveNode(sourceId, opts.id, undefined, force);
    store.unpin(ontoId, force);
    store.unpin(sourceId, force);
    restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned);
  }, 'stackNodes');
  trace('store', `stack: ${sourceId} onto ${ontoId} in new ${opts.id}@${at}`);
}

export function splitInto(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: {
    id: NodeId;
    axis: 'x' | 'y';
    edge: 'start' | 'end';
    config?: Record<string, unknown>;
    strict?: SplitStrict;
  } & MutateOptions,
): void {
  const t = wrapTargets(c, sourceId, ontoId, 'splitInto');
  const { parentId } = t;
  const store = c.store;

  const originalOrder = assertWrapAllowed(
    c,
    sourceId,
    t.sourceParentId,
    ontoId,
    parentId,
    t.parent,
    opts.id,
    'splitInto',
    opts,
  );
  for (const n of [t.source, t.onto]) {
    const p = n.membership?.placement ?? {};
    if ('size' in p || 'share' in p) assertUnlocked(c, n.id, 'resize', 'splitInto', opts);
  }
  if (opts.strict) {
    assertSplitIntoFits(store, sourceId, ontoId, opts.axis, opts.config, opts.strict);
  }

  const at = originalOrder.indexOf(ontoId);
  const placement = { ...t.ontoPlacement };
  delete placement.pinned;
  const pinned = getPinnedIndex(c, ontoId);
  const force: MutateOptions = { force: opts.force === true };

  store.transact(() => {
    store.registerNode(
      createNode({
        id: opts.id,
        kind: 'group',
        parentId,
        placement,
        container: {
          strategyId: SPLIT_STRATEGY_ID,
          config: { fill: true, ...opts.config, axis: opts.axis },
        },
      }),
    );
    store.showNode(opts.id);
    store.setAutoUnsplit(opts.id, true);
    const [first, second] = opts.edge === 'start' ? [sourceId, ontoId] : [ontoId, sourceId];
    store.moveNode(first, opts.id, undefined, force);
    store.moveNode(second, opts.id, undefined, force);
    // Both sizes were measured against the old parent's axis and mean nothing
    // against this one; the group carries the outer slot's size. A pin index
    // is likewise an index into the old parent's childOrder.
    const cleared = { size: undefined, share: undefined };
    store.patchPlacement(sourceId, cleared, { force: true });
    store.patchPlacement(ontoId, cleared, { force: true });
    store.unpin(sourceId, force);
    store.unpin(ontoId, force);
    restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned);
  }, 'splitInto');
  trace(
    'store',
    `splitInto: ${sourceId} onto ${ontoId} ${opts.axis}/${opts.edge} as ${opts.id}@${at}`,
  );
}

/** Pulling a pane out of the target subtree must leave its containers
 *  intact while the two panes are being put in the wrapper. */
function assertWrapKeepsTarget(
  c: StoreCore,
  sourceId: NodeId,
  fromId: NodeId,
  ontoId: NodeId,
  operation: string,
): void {
  if (!wrapKeepsTarget(c.store, sourceId, ontoId)) {
    throw new InvariantViolationError(
      'wrap-coalesces-source-parent',
      `${operation}: moving ${sourceId} would dissolve ${fromId} inside ${ontoId}`,
      { sourceId, ontoId, fromParentId: fromId },
    );
  }
}

/** Whether wrapping onto an ancestor keeps the source container intact. */
export function wrapKeepsTarget(store: Store, sourceId: NodeId, ontoId: NodeId): boolean {
  const fromId = store.getNodeTruth(sourceId)?.membership?.parentId;
  if (fromId === undefined) return true;
  let cursor: NodeId | undefined = fromId;
  while (cursor !== undefined && cursor !== ontoId) {
    cursor = store.getNodeTruth(cursor)?.membership?.parentId;
  }
  if (cursor === undefined) return true;

  const from = store.getNodeTruth(fromId);
  const container = from?.container;
  if (!container || !from.membership || store.isLocked(fromId, 'destroy')) return true;
  const prunes = container.autoPrune && container.childOrder.length === 1;
  const dissolves =
    container.autoUnsplit &&
    container.childOrder.length === 2 &&
    !store.isLocked(fromId, 'dragOut') &&
    (fromId === ontoId || !store.isLocked(from.membership.parentId, 'arrange'));
  return !prunes && !dissolves;
}

/** Insert the wrapper after both panes have left their old slots. This
 *  keeps the target's cell and leaves the remaining pins in place. */
export function restoreWrappedSlot(
  c: StoreCore,
  parentId: NodeId,
  wrapperId: NodeId,
  originalOrder: readonly NodeId[],
  at: number,
  inheritedPin: number | null,
): void {
  const parent = c.nodes.get(parentId)?.container;
  if (!parent || c.nodes.get(wrapperId)?.membership?.parentId !== parentId) return;
  const { childOrder, allowsPinning } = parent;
  const pin = allowsPinning ? inheritedPin : null;
  const stillThere = new Set(childOrder);
  const slot = originalOrder.slice(0, at).filter((id) => stillThere.has(id)).length;
  const order = placeRespectingPins(childOrder, wrapperId, pin ?? slot, c.pinnedIndexOf);
  const fromIndex = childOrder.indexOf(wrapperId);
  const toIndex = order.indexOf(wrapperId);
  if (fromIndex !== toIndex) {
    replaceContainer(c, parentId, (cap) => ({ ...cap, childOrder: order }));
    c.publisher.markDirty(parentId, { bypass: true });
    c.store.events.emit('node.reordered', { parentId, id: wrapperId, fromIndex, toIndex });
  }
  if (pin !== null) changePin(c, wrapperId, toIndex);
}
