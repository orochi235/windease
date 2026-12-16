import { createNode } from '../constructors.js';
import type { WrapConfig } from '../container-config.js';
import { projectDeparture } from '../drop-departure.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
} from '../errors.js';
import { usesStackStrategy, wrappedSelectionConfig } from '../focus/strategy-visibility.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import { placeReplacementInSlot } from '../pinning.js';
import { applyStrictFloor, assertSplitIntoFits } from '../split.js';
import { replacementSizingHints } from '../split-fit.js';
import type { SplitStrict } from '../split-types.js';
import { assertFloatWrapPlacement, prepareFloatWrap } from '../tear.js';
import { trace } from '../trace.js';
import { captureArrivalSelection } from './container.js';
import {
  assertStructuralChange,
  assertUnlocked,
  isDescendantOf,
  requireNode,
  runStructuralChange,
  type StoreCore,
} from './core.js';
import { effectiveStackActive } from './fallback.js';
import { discardProvisionalWrapper, registerVisibleWrapper } from './lifecycle.js';
import { assertMoveUnlocked } from './move/move-node.js';
import { emitOrderChanges, stageChildOrder } from './move/order.js';
import { reorderInParent } from './move/reorder.js';
import { clampPins, showArrival } from './move/settle.js';
import {
  APPLY_DOCK_METADATA,
  ASSERT_MOVE_DESTINATION,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  type MutateOptions,
  SPLIT_STRATEGY_ID,
  STACK_ARRIVAL,
  STACK_STRATEGY_ID,
  type WrapperMoveOptions,
} from './options.js';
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
  if ([source, onto, parent].some(({ lifecycle }) => lifecycle.state === 'destroyed')) {
    throw new InvariantViolationError(
      'wrap-target-moved',
      `${operation}: a source, target, or destination was destroyed`,
      { sourceId, ontoId, parentId },
    );
  }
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

  if (usesStackStrategy(store, t.parent)) {
    const assertDestination = stackDestinationGuard(store, sourceId, ontoId, parentId);
    assertDestination();
    // Check before the transaction starts as well as during the move.
    const arrival: WrapperMoveOptions = {
      ...opts,
      [STACK_ARRIVAL]: true,
      [ASSERT_MOVE_DESTINATION]: assertDestination,
    };
    assertMoveUnlocked(c, sourceId, t.sourceParentId, parentId, 'stackNodes', opts);
    store.transact(
      () =>
        runStructuralChange(c, operation, () => {
          assertDestination();
          liveWrapTargets(c, t, operation);
          store.moveNode(sourceId, parentId, undefined, arrival);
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
  const fill: WrapperMoveOptions = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
    [APPLY_DOCK_METADATA]: opts[APPLY_DOCK_METADATA],
    [STACK_ARRIVAL]: false,
  };
  const { activeId, ...config } = opts.config ?? {};
  const selected = activeId === sourceId || activeId === ontoId;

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
        assertFloatWrapPlacement(store, sourceId, false, opts);
        assertFloatWrapPlacement(store, ontoId, false, opts);
        const floating = prepareFloatWrap(
          store,
          sourceId,
          ontoId,
          opts.id,
          false,
          opts[APPLY_DOCK_METADATA] !== undefined,
        );
        const hints = replacementSizingHints(live.onto);
        floating.applyWrapperRecord(placement);
        const activateWrapper = registerVisibleWrapper(
          c,
          createNode({
            id: opts.id,
            kind: 'group',
            parentId,
            placement,
            hints: floating.size ? { ...hints, preferredSize: floating.size } : hints,
            container: {
              strategyId: STACK_STRATEGY_ID,
              autoUnsplit: true,
              config: selected ? { ...config, activeId } : config,
            },
          }),
          operation,
        );
        try {
          floating.replaceSlot?.();
        } catch (error) {
          discardProvisionalWrapper(store, opts.id);
          throw error;
        }
        if (pinned === null) reorderInParent(c, opts.id, at, force, true);
        transferWrappedSelection(store, live.parent, ontoId, opts.id);
        const keepsSelection = captureArrivalSelection(c, opts.id);
        const promoted = moveIntoWrapper(c, sourceId, ontoId, opts.id, 'end', {
          ...fill,
          [APPLY_DOCK_METADATA]: (id) => {
            fill[APPLY_DOCK_METADATA]?.(id);
            floating.applyMetadata(id);
          },
        });
        floating.release();
        if (!selected && keepsSelection()) {
          showArrival(c, opts.id, sourceId, 'moved', true);
        }
        restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned, promoted);
        activateWrapper();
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
  const initialStack = store.getNodeTruth(parentId);
  return () => {
    const target = store.getNodeTruth(ontoId);
    const parent = store.getNodeTruth(parentId);
    if (
      !target ||
      target.lifecycle !== initialTab ||
      target.lifecycle.state === 'destroyed' ||
      target.membership?.parentId !== parentId ||
      !parent ||
      parent.lifecycle !== initialStack?.lifecycle ||
      parent.lifecycle.state === 'destroyed' ||
      parent.container?.strategyId !== initialStack.container?.strategyId ||
      !usesStackStrategy(store, parent)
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

export const SPLIT_SOURCE_WRAPPER = Symbol('splitSourceWrapper');

export type SplitWrapOptions = {
  id: NodeId;
  axis: 'x' | 'y';
  edge: 'start' | 'end';
  config?: Record<string, unknown>;
  /** Refuse a split that leaves either pane below its floor. */
  strict?: SplitStrict;
  [SPLIT_SOURCE_WRAPPER]?: WrapConfig & {
    id: NodeId;
    hints: NodeHints;
    applyMetadata?: ((id: NodeId) => void) | undefined;
  };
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
    assertSplitIntoFits(
      store,
      sourceId,
      ontoId,
      opts.id,
      opts.axis,
      opts.edge,
      opts.config,
      opts.strict,
    );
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
  const sourceWrapper = opts[SPLIT_SOURCE_WRAPPER];
  const force = { force: true };
  const fill: WrapperMoveOptions = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
    // Both old extents belonged to a different parent axis.
    arrivalPlacement: { size: undefined, share: undefined },
  };

  store.transact(
    () =>
      runStructuralChange(c, operation, () => {
        const live = liveWrapTargets(c, t, operation);
        const { at, originalOrder, pinned, placement } = splitPlan(c, sourceId, ontoId, opts, live);
        if (sourceWrapper && (sourceWrapper.id === opts.id || c.nodes.has(sourceWrapper.id))) {
          throw new DuplicateNodeError(sourceWrapper.id);
        }
        assertFloatWrapPlacement(store, sourceId, true, opts);
        assertFloatWrapPlacement(store, ontoId, true, opts);
        const floating = prepareFloatWrap(
          store,
          sourceId,
          ontoId,
          opts.id,
          true,
          sourceWrapper?.applyMetadata !== undefined,
        );
        const hints = replacementSizingHints(live.onto, opts.strict);
        floating.applyWrapperRecord(placement);
        const activateWrapper = registerVisibleWrapper(
          c,
          createNode({
            id: opts.id,
            kind: 'group',
            parentId,
            placement,
            hints: floating.size ? { ...hints, preferredSize: floating.size } : hints,
            container: {
              strategyId: SPLIT_STRATEGY_ID,
              autoUnsplit: true,
              config: { fill: true, ...opts.config, axis: opts.axis },
            },
          }),
          operation,
        );
        // Both registrations must survive before moving a pane or replacing its slot.
        let activateSourceWrapper: (() => void) | undefined;
        try {
          if (sourceWrapper) {
            activateSourceWrapper = registerVisibleWrapper(
              c,
              createNode({
                id: sourceWrapper.id,
                kind: sourceWrapper.kind ?? 'group',
                parentId: opts.id,
                hints: sourceWrapper.hints,
                container: {
                  strategyId: sourceWrapper.strategyId,
                  config: {
                    ...sourceWrapper.config,
                    ...(sourceWrapper.strategyId === STACK_STRATEGY_ID
                      ? { activeId: sourceId }
                      : {}),
                  },
                  allowsPinning: sourceWrapper.allowsPinning,
                  ...(sourceWrapper.autoPrune ? { autoPrune: true } : {}),
                },
              }),
              operation,
            );
          }
          if (opts.strict) {
            assertSplitIntoFits(
              store,
              sourceId,
              ontoId,
              opts.id,
              opts.axis,
              opts.edge,
              opts.config,
              opts.strict,
            );
          }
          floating.replaceSlot?.();
        } catch (error) {
          discardProvisionalWrapper(store, opts.id);
          throw error;
        }
        if (pinned === null) reorderInParent(c, opts.id, at, force, true);
        applyStrictFloor(store, sourceId, opts.strict);
        applyStrictFloor(store, ontoId, opts.strict);
        transferWrappedSelection(store, live.parent, ontoId, opts.id);
        const promoted = moveIntoWrapper(c, sourceId, ontoId, opts.id, opts.edge, {
          ...fill,
          [APPLY_DOCK_METADATA]: floating.applyMetadata,
        });
        if (sourceWrapper) {
          const slot = opts.edge === 'start' ? 0 : 1;
          reorderInParent(c, sourceWrapper.id, slot, force, true);
          const sourceFill: WrapperMoveOptions = {
            ...force,
            [FILL_NEW_WRAPPER]: sourceWrapper.id,
            [APPLY_DOCK_METADATA]: sourceWrapper.applyMetadata,
          };
          store.moveNode(sourceId, sourceWrapper.id, undefined, sourceFill);
        }
        floating.release();
        restoreWrappedSlot(c, parentId, opts.id, originalOrder, at, pinned, promoted);
        activateSourceWrapper?.();
        activateWrapper();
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
): ReturnType<typeof projectDeparture>['replacement'] {
  const { replacement } = projectDeparture(c.store, sourceId, ontoId);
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
  return replacement;
}

/** The wrapper inherits the selected slot when its original parent survives. */
function transferWrappedSelection(
  store: Store,
  parent: Node,
  ontoId: NodeId,
  wrapperId: NodeId,
): void {
  const live = store.getNodeTruth(parent.id);
  if (
    !live?.container ||
    live.lifecycle !== parent.lifecycle ||
    live.container.strategyId !== parent.container?.strategyId ||
    store.getNodeTruth(wrapperId)?.membership?.parentId !== parent.id
  )
    return;
  const selection = wrappedSelectionConfig(store, live);
  if (!selection) return;
  const patch: Record<string, unknown> = {};
  if (selection.options.zoom === ontoId) patch.zoom = wrapperId;
  if (selection.stack) {
    const priorTabs = live.container.childOrder.filter((id) => id !== wrapperId);
    const active = effectiveStackActive(selection.options, priorTabs, (id) => {
      const child = store.getNodeTruth(id);
      return child?.lifecycle.state === 'visible' && selection.includes(child);
    });
    if (active === ontoId) patch.activeId = wrapperId;
  }
  if (Object.keys(patch).length) {
    store.updateContainerConfig(parent.id, selection.patch(patch), { force: true });
  }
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
  return (
    !parent?.container ||
    parent.lifecycle.state === 'destroyed' ||
    Boolean(group.lock?.destroy || group.lock?.dragOut || parent.lock?.arrange)
  );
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
  promoted?: ReturnType<typeof projectDeparture>['replacement'],
): void {
  const parent = c.nodes.get(parentId)?.container;
  if (!parent || c.nodes.get(wrapperId)?.membership?.parentId !== parentId) return;
  const { childOrder, allowsPinning } = parent;
  const pin = allowsPinning ? inheritedPin : null;
  const predecessors = originalOrder
    .slice(0, at)
    .map((id) => (promoted?.group.id === id ? promoted.survivor.id : id));
  const order = placeReplacementInSlot(childOrder, wrapperId, predecessors, pin, c.pinnedIndexOf);
  const changed = order.some((id, index) => id !== childOrder[index]);
  const reportPending = changed ? stageChildOrder(c, parentId, order) : undefined;
  clampPins(c, parentId, false, { id: wrapperId, pinned: pin !== null });
  if (changed) emitOrderChanges(c, parentId, childOrder, order);
  reportPending?.();
}
