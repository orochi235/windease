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
  assertStructuralChange,
  assertUnlocked,
  configKey,
  isDescendantOf,
  replaceContainer,
  requireNode,
  runStructuralChange,
  type StoreCore,
} from './core.js';
import { emitReordered } from './events.js';
import { assertMoveUnlocked } from './move/move-node.js';
import { reorderInParent } from './move/reorder.js';
import { clampPins, showArrival } from './move/settle.js';
import {
  APPLY_DOCK_METADATA,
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

/** Validate the whole wrap before creating its replacement. */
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

type WrapTargets = ReturnType<typeof wrapTargets>;

function liveWrapTargets(c: StoreCore, initial: WrapTargets, operation: string): WrapTargets {
  const { source, onto, parent, sourceParentId, parentId } = initial;
  const live = wrapTargets(c, source.id, onto.id, operation);
  if (
    live.source.lifecycle !== source.lifecycle ||
    live.onto.lifecycle !== onto.lifecycle ||
    live.parent.lifecycle !== parent.lifecycle ||
    live.sourceParentId !== sourceParentId ||
    live.parentId !== parentId ||
    live.parent.container?.strategyId !== parent.container?.strategyId
  ) {
    throw new InvariantViolationError(
      'wrap-target-moved',
      `${operation}: the source or target changed before the wrapper was created`,
      { sourceId: source.id, ontoId: onto.id, parentId },
    );
  }
  return live;
}

function wrapSlot(
  c: StoreCore,
  targets: WrapTargets,
  wrapperId: NodeId,
  operation: string,
  opts: MutateOptions,
) {
  const { source, onto, sourceParentId, parentId, parent } = targets;
  const originalOrder = assertWrapAllowed(
    c,
    source.id,
    sourceParentId,
    onto.id,
    parentId,
    parent,
    wrapperId,
    operation,
    opts,
  );
  return captureWrapSlot(c, targets, originalOrder);
}

function captureWrapSlot(c: StoreCore, targets: WrapTargets, originalOrder: readonly NodeId[]) {
  const placement = { ...targets.ontoPlacement };
  delete placement.pinned;
  return {
    originalOrder,
    at: originalOrder.indexOf(targets.onto.id),
    placement,
    pinned: getPinnedIndex(c, targets.onto.id),
  };
}

export function stackNodes(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: { id: NodeId; config?: Record<string, unknown> } & Pick<
    WrapperMoveOptions,
    'force' | typeof APPLY_DOCK_METADATA
  >,
): void {
  const operation = 'stackNodes';
  assertStructuralChange(c, operation);
  const t = wrapTargets(c, sourceId, ontoId, operation);
  const { parentId } = t;
  const store = c.store;

  if (t.parent.container?.strategyId === STACK_STRATEGY_ID) {
    const assertDestination = stackDestinationGuard(store, sourceId, ontoId, parentId);
    assertDestination();
    // Checked here, not by the move: `transact` does not roll back. The
    // activeId write is ungated, as `setActiveChild` is.
    assertMoveUnlocked(c, sourceId, t.sourceParentId, parentId, 'stackNodes', opts);
    store.transact(
      () =>
        runStructuralChange(c, operation, () => {
          assertDestination();
          store.moveNode(sourceId, parentId, undefined, opts);
          store.updateContainerConfig(parentId, { activeId: sourceId }, { ...opts, force: true });
        }),
      operation,
    );
    trace('store', `stack: ${sourceId} into existing ${parentId}`);
    return;
  }

  wrapSlot(c, t, opts.id, operation, opts);
  // The initiating permissions are checked again after transaction.begin.
  // A lock set during the guarded build applies to the next action.
  const force = { force: true };
  const fill = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
    [APPLY_DOCK_METADATA]: opts[APPLY_DOCK_METADATA],
  };

  store.transact(
    () =>
      runStructuralChange(c, operation, () => {
        const live = liveWrapTargets(c, t, operation);
        const { at, originalOrder, pinned, placement } = wrapSlot(
          c,
          live,
          opts.id,
          operation,
          opts,
        );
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
        if (pinned === null) reorderInParent(c, opts.id, at, force, true);
        transferWrappedSelection(store, live.parent, ontoId, opts.id);
        moveIntoWrapper(c, sourceId, ontoId, opts.id, 'end', fill);
        showArrival(c, opts.id, sourceId);
        if (pinned !== null) restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned);
        trace('store', `stack: ${sourceId} onto ${ontoId} in new ${opts.id}@${at}`);
      }),
    operation,
  );
}

/** Keep a dock or stack drop attached to the same live tab and stack. */
export function stackDestinationGuard(
  store: Store,
  sourceId: NodeId,
  ontoId: NodeId,
  parentId: NodeId,
) {
  const initialTab = store.getNodeTruth(ontoId)?.lifecycle;
  const initialStack = store.getNodeTruth(parentId)?.lifecycle;
  return () => {
    const target = store.getNodeTruth(ontoId);
    const parent = store.getNodeTruth(parentId);
    if (
      !target ||
      target.lifecycle !== initialTab ||
      target.membership?.parentId !== parentId ||
      !parent ||
      parent.lifecycle !== initialStack ||
      parent.container?.strategyId !== STACK_STRATEGY_ID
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
}

type SplitWrapOptions = {
  id: NodeId;
  axis: 'x' | 'y';
  edge: 'start' | 'end';
  config?: Record<string, unknown>;
  strict?: SplitStrict;
} & MutateOptions;

function splitPlan(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: SplitWrapOptions,
  t: WrapTargets,
) {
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
    assertSplitIntoFits(store, sourceId, ontoId, opts.axis, opts.edge, opts.config, opts.strict);
  }
  return captureWrapSlot(c, t, originalOrder);
}

export function splitInto(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: SplitWrapOptions,
): void {
  const operation = 'splitInto';
  assertStructuralChange(c, operation);
  const t = wrapTargets(c, sourceId, ontoId, operation);
  const { parentId } = t;
  const store = c.store;
  splitPlan(c, sourceId, ontoId, opts, t);
  const force = { force: true };
  const fill = { ...force, [FILL_NEW_WRAPPER]: opts.id };

  store.transact(
    () =>
      runStructuralChange(c, operation, () => {
        const live = liveWrapTargets(c, t, operation);
        const { at, originalOrder, pinned, placement } = splitPlan(c, sourceId, ontoId, opts, live);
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
        transferWrappedSelection(store, live.parent, ontoId, opts.id);
        moveIntoWrapper(c, sourceId, ontoId, opts.id, opts.edge, fill);
        // Both sizes were measured against the old parent's axis and mean nothing
        // against this one; the group carries the outer slot's size.
        const cleared = { size: undefined, share: undefined };
        store.patchPlacement(sourceId, cleared, { force: true });
        store.patchPlacement(ontoId, cleared, { force: true });
        if (pinned !== null) restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned);
        trace(
          'store',
          `splitInto: ${sourceId} onto ${ontoId} ${opts.axis}/${opts.edge} as ${opts.id}@${at}`,
        );
      }),
    operation,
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
  const parent = c.store.getParentTruth(ontoId);
  const sourceInsideTarget = isDescendantOf(c, sourceId, ontoId);
  const keepSource = new Set<NodeId>();
  // The wrapper has already joined the row. If only its target was there
  // before this, filling the wrapper must not dissolve the original parent.
  if (
    parent?.container?.childOrder.length === 2 &&
    c.store.getParentTruth(wrapperId)?.id === parent.id &&
    c.store.getParentTruth(sourceId)?.id !== parent.id
  ) {
    keepSource.add(parent.id);
  }
  // Moving a descendant can empty the target before its own move.
  if (sourceInsideTarget) keepSource.add(ontoId);
  const store = c.store;
  const options: WrapperMoveOptions = { ...fill, [KEEP_REPLACED_SLOT_PARENT]: keepSource };
  const move = (id: NodeId, at?: number) => {
    store.moveNode(id, wrapperId, at, options);
    // The original pin must not route the other pane away from its edge.
    store.unpin(id, { force: true });
  };
  // Keep the target's original parent and its automatic unsplit guards in
  // effect while taking a pane out of the target subtree.
  if (edge === 'start' || sourceInsideTarget) {
    move(sourceId);
    move(ontoId, edge === 'end' ? 0 : undefined);
  } else {
    move(ontoId);
    move(sourceId);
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
