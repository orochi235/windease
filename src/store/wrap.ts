import { createNode } from '../constructors.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
} from '../errors.js';
import type { Node, NodeId } from '../node.js';
import { placeRespectingPins } from '../pinning.js';
import { applyStrictFloor, assertSplitIntoFits } from '../split.js';
import type { SplitStrict } from '../split-types.js';
import { trace } from '../trace.js';
import {
  assertUnlocked,
  configKey,
  isDescendantOf,
  replaceContainer,
  requireNode,
  type StoreCore,
} from './core.js';
import { emitReordered } from './events.js';
import { assertMoveUnlocked } from './move/move-node.js';
import { reorderInParent } from './move/reorder.js';
import { clampPins } from './move/settle.js';
import {
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  type MutateOptions,
  SPLIT_STRATEGY_ID,
  STACK_STRATEGY_ID,
  type WrapperMoveOptions,
} from './options.js';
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
    const assertDestination = () => {
      if (
        store.getNodeTruth(ontoId)?.membership?.parentId !== parentId ||
        store.getNodeTruth(parentId)?.container?.strategyId !== STACK_STRATEGY_ID
      ) {
        throw new InvariantViolationError(
          'stack-target-moved',
          `stackNodes: target ${ontoId} left stack ${parentId}`,
          { sourceId, ontoId, parentId },
        );
      }
      if (stackKeepsDestination(store, sourceId, parentId)) return;
      throw new InvariantViolationError(
        'stack-coalesces-target',
        `stackNodes: moving ${sourceId} would dissolve the target stack ${parentId}`,
        { sourceId, ontoId, parentId },
      );
    };
    assertDestination();
    // Checked here, not by the move: `transact` does not roll back. The
    // activeId write is ungated, as `setActiveChild` is.
    assertMoveUnlocked(c, sourceId, t.sourceParentId, parentId, 'stackNodes', opts);
    store.transact(() => {
      assertDestination();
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
  const fill = { ...force, [FILL_NEW_WRAPPER]: opts.id };

  store.transact(() => {
    store.registerNode(
      createNode({
        id: opts.id,
        kind: 'group',
        parentId,
        placement,
        container: {
          strategyId: STACK_STRATEGY_ID,
          autoUnsplit: true,
          // The pane you just moved is the one you expect to be looking at.
          config: { ...opts.config, activeId: sourceId },
        },
      }),
    );
    store.showNode(opts.id);
    if (pinned === null) store.reorderInParent(opts.id, at, force);
    transferWrappedSelection(store, t.parent, ontoId, opts.id);
    moveIntoWrapper(c, sourceId, ontoId, opts.id, 'end', fill);
    // These pins belong to the panes’ old containers, not to the new stack.
    store.unpin(ontoId, { force: true });
    store.unpin(sourceId, { force: true });
    if (pinned !== null) restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned);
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
  const fill = { ...force, [FILL_NEW_WRAPPER]: opts.id };

  store.transact(() => {
    store.registerNode(
      createNode({
        id: opts.id,
        kind: 'group',
        parentId,
        placement,
        container: {
          strategyId: SPLIT_STRATEGY_ID,
          autoUnsplit: true,
          config: { fill: true, ...opts.config, axis: opts.axis },
        },
      }),
    );
    store.showNode(opts.id);
    if (pinned === null) reorderInParent(c, opts.id, at, force, true);
    applyStrictFloor(store, sourceId, opts.strict);
    applyStrictFloor(store, ontoId, opts.strict);
    transferWrappedSelection(store, t.parent, ontoId, opts.id);
    moveIntoWrapper(c, sourceId, ontoId, opts.id, opts.edge, fill);
    // Both sizes were measured against the old parent's axis and mean nothing
    // against this one; the group carries the outer slot's size. A pin index
    // is likewise an index into the old parent's childOrder.
    const cleared = { size: undefined, share: undefined };
    store.patchPlacement(sourceId, cleared, { force: true });
    store.patchPlacement(ontoId, cleared, { force: true });
    store.unpin(sourceId, { force: true });
    store.unpin(ontoId, { force: true });
    if (pinned !== null) restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned);
  }, 'splitInto');
  trace(
    'store',
    `splitInto: ${sourceId} onto ${ontoId} ${opts.axis}/${opts.edge} as ${opts.id}@${at}`,
  );
}

function moveIntoWrapper(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  wrapperId: NodeId,
  edge: 'start' | 'end',
  fill: WrapperMoveOptions,
): void {
  const parent = c.store.getParent(ontoId);
  // The wrapper has already joined the row. If only its target was there
  // before this, filling the wrapper must not dissolve the original parent.
  if (
    parent?.container?.childOrder.length === 2 &&
    c.store.getParent(wrapperId)?.id === parent.id &&
    c.store.getParent(sourceId)?.id !== parent.id
  ) {
    fill = { ...fill, [KEEP_REPLACED_SLOT_PARENT]: parent.id };
  }
  const store = c.store;
  // Keep the target's original parent and its automatic unsplit guards in
  // effect while taking a pane out of the target subtree.
  if (edge === 'start' || isDescendantOf(c, sourceId, ontoId)) {
    store.moveNode(sourceId, wrapperId, undefined, fill);
    store.moveNode(ontoId, wrapperId, edge === 'end' ? 0 : undefined, fill);
  } else {
    store.moveNode(ontoId, wrapperId, undefined, fill);
    store.moveNode(sourceId, wrapperId, undefined, fill);
  }
}

/** The wrapper inherits the selected slot when its original parent survives. */
function transferWrappedSelection(
  store: Store,
  parent: Node,
  ontoId: NodeId,
  wrapperId: NodeId,
): void {
  const live = store.getNodeTruth(parent.id)?.container;
  const strategy = parent.container?.strategyId;
  if (
    !live ||
    live.strategyId !== strategy ||
    store.getNodeTruth(wrapperId)?.membership?.parentId !== parent.id
  ) {
    return;
  }
  const config = parent.container?.config;
  const patch: Record<string, unknown> = {};
  if (
    (strategy === 'strip' || strategy === STACK_STRATEGY_ID) &&
    configKey(config, 'zoom') === ontoId &&
    configKey(live.config, 'zoom') === ontoId
  ) {
    patch.zoom = wrapperId;
  }
  if (
    strategy === STACK_STRATEGY_ID &&
    configKey(config, 'activeId') === ontoId &&
    configKey(live.config, 'activeId') === ontoId
  ) {
    patch.activeId = wrapperId;
  }
  if (Object.keys(patch).length) store.updateContainerConfig(parent.id, patch, { force: true });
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

/** Raw locks still block automatic unsplit when the initiating move bypasses its own locks. */
function automaticUnsplitBlocked(group: Node, parent: Node | undefined): boolean {
  return Boolean(group.lock?.destroy || group.lock?.dragOut || parent?.lock?.arrange);
}

/** The tab must not enter a stack that would dissolve as its source is pruned. */
export function stackKeepsDestination(store: Store, sourceId: NodeId, stackId: NodeId): boolean {
  const stack = store.getNodeTruth(stackId);
  const parent = stack?.membership?.parentId;
  if (
    parent === undefined ||
    !stack?.container?.autoUnsplit ||
    stack.container.childOrder.length !== 1 ||
    automaticUnsplitBlocked(stack, store.getNodeTruth(parent))
  )
    return true;

  let child = store.getNodeTruth(sourceId)?.membership?.parentId;
  while (child !== undefined && child !== stackId) {
    const node = store.getNodeTruth(child);
    if (!node?.container?.autoPrune || node.container.childOrder.length !== 1 || node.lock?.destroy)
      return true;
    child = node.membership?.parentId;
    if (child === stackId) return false;
  }
  return true;
}

/** Whether removing the source leaves the onto-child available to wrap. */
export function wrapKeepsTarget(store: Store, sourceId: NodeId, ontoId: NodeId): boolean {
  let cursor = store.getNodeTruth(sourceId)?.membership?.parentId;
  while (cursor !== undefined) {
    const node = store.getNodeTruth(cursor);
    const container = node?.container;
    if (!container || !node.membership) return true;

    // Empty auto-pruning groups remove a child from their own parent, which
    // can in turn prune or dissolve. Unsplit replaces its slot with the
    // survivor, so it can only remove the target when the group is the target.
    if (container.autoPrune && container.childOrder.length === 1) {
      if (node.lock?.destroy) return true;
      if (cursor === ontoId) return false;
      cursor = node.membership.parentId;
      continue;
    }
    return (
      cursor !== ontoId ||
      !container.autoUnsplit ||
      container.childOrder.length !== 2 ||
      automaticUnsplitBlocked(node, store.getNodeTruth(node.membership.parentId))
    );
  }
  return true;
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
  const pin =
    allowsPinning && inheritedPin !== null ? Math.min(inheritedPin, childOrder.length - 1) : null;
  const stillThere = new Set(childOrder);
  const slot = originalOrder.slice(0, at).filter((id) => stillThere.has(id)).length;
  // The replacement takes the original held slot even when an intermediate
  // removal already clamped a different pin into it.
  const held = (id: NodeId) => {
    const index = c.pinnedIndexOf(id);
    return index === pin ? null : index;
  };
  const order = placeRespectingPins(childOrder, wrapperId, pin ?? slot, held);
  if (order.some((id, index) => id !== childOrder[index])) {
    replaceContainer(c, parentId, (cap) => ({ ...cap, childOrder: order }));
    c.publisher.markDirty(parentId, { bypass: true });
    const prior = new Map(childOrder.map((id, index) => [id, index]));
    order.forEach((id, toIndex) => {
      const fromIndex = prior.get(id);
      if (fromIndex !== undefined && fromIndex !== toIndex) {
        emitReordered(c.store.events, { parentId, id, fromIndex, toIndex }, childOrder);
      }
    });
  }
  const live = c.nodes.get(parentId)?.container;
  const slotNow = live?.childOrder.indexOf(wrapperId) ?? -1;
  if (pin !== null && live?.allowsPinning && slotNow >= 0) {
    changePin(c, wrapperId, slotNow);
    clampPins(c, parentId);
  }
}
