import { createNode } from '../constructors.js';
import type { WrapConfig } from '../container-config.js';
import { projectDeparture } from '../drop-departure.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
} from '../errors.js';
import { effectiveStack, stackIncludes } from '../focus/arrangement.js';
import { focusHost, layoutStrategyFor } from '../focus/strategy-visibility.js';
import { mergeConfigRecord } from '../layout/inner-config.js';
import { stackHints } from '../layout/stack.js';
import { layoutContextOf, layoutItem } from '../layout-node-adapter.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { applyStrictFloor, assertSplitIntoFits } from '../split.js';
import type { SplitStrict } from '../split-types.js';
import { assertFloatWrapPlacement, prepareDock, prepareWrapDock } from '../tear.js';
import { trace } from '../trace.js';
import { captureArrivalSelection } from './container.js';
import { assertUnlocked, isDescendantOf, requireNode, type StoreCore } from './core.js';
import { registerVisibleWrapper } from './lifecycle.js';
import { assertMoveUnlocked } from './move/move-node.js';
import { reorderInParent } from './move/reorder.js';
import { showArrival } from './move/settle.js';
import {
  APPLY_DOCK_METADATA,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  type MutateOptions,
  SPLIT_STRATEGY_ID,
  STACK_ARRIVAL,
  STACK_STRATEGY_ID,
  type WrapperMoveOptions,
} from './options.js';
import { captureSlot } from './replace-slot.js';
import type { Store } from './store.js';
import { runTrial } from './trial.js';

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
): void {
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
}

type WrapTargets = ReturnType<typeof wrapTargets>;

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
  const t = wrapTargets(c, sourceId, ontoId, operation);
  const { parentId } = t;
  const store = c.store;

  if (stackIncludes(store.truth, t.parent, t.onto)) {
    assertStackKept(store, sourceId, ontoId, parentId);
    assertMoveUnlocked(c, sourceId, t.sourceParentId, parentId, operation, opts);
    const strategy =
      t.sourceParentId === parentId && !opts[APPLY_DOCK_METADATA]
        ? layoutStrategyFor(store, t.parent)
        : undefined;
    const float = strategy?.float;
    const dock =
      float &&
      float.floats?.(
        layoutItem(store.truth, t.source, layoutContextOf(store, t.parent)),
        strategyOptions(t.parent.container?.config),
      ) !== false
        ? prepareDock(store, sourceId, parentId, strategy, opts, true)
        : undefined;
    const arrival: WrapperMoveOptions = {
      ...opts,
      [STACK_ARRIVAL]: true,
      ...(dock ? { [APPLY_DOCK_METADATA]: dock.applyMetadata } : {}),
    };
    store.transact(() => {
      store.moveNode(sourceId, parentId, undefined, arrival);
      dock?.release();
    }, operation);
    trace('store', `stack: ${sourceId} into existing ${parentId}`);
    return;
  }

  assertWrapAllowed(
    c,
    sourceId,
    t.sourceParentId,
    ontoId,
    parentId,
    t.parent,
    opts.id,
    operation,
    opts,
  );
  assertFloatWrapPlacement(store, sourceId, false, opts);
  assertFloatWrapPlacement(store, ontoId, false, opts);
  // Permission was checked above; the steps of the wrap do not ask again.
  const force = { force: true };
  const fill: WrapperMoveOptions = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
    [STACK_ARRIVAL]: false,
  };
  const { activeId, ...config } = opts.config ?? {};
  const selected = activeId === sourceId || activeId === ontoId;

  store.transact(() => {
    const slot = captureSlot(c, ontoId, opts.id);
    const docked = opts[APPLY_DOCK_METADATA] !== undefined;
    const dock = prepareWrapDock(store, docked ? [ontoId] : [sourceId, ontoId], opts.id, false);
    const activateWrapper = registerVisibleWrapper(
      c,
      createNode({
        id: opts.id,
        kind: 'group',
        parentId,
        placement: slot.placement,
        hints: slot.hints && stackHints(slot.hints, config, 2),
        container: {
          strategyId: STACK_STRATEGY_ID,
          autoUnsplit: true,
          config: selected ? { ...config, activeId } : config,
        },
      }),
    );
    const keepsSelection = captureArrivalSelection(c, opts.id);
    if (slot.pinned === null) reorderInParent(c, opts.id, slot.at, force, true);
    slot.transfer();
    const promoted = moveIntoWrapper(c, sourceId, ontoId, opts.id, 'end', {
      ...fill,
      [APPLY_DOCK_METADATA]: (id) => {
        opts[APPLY_DOCK_METADATA]?.(id);
        dock.applyMetadata(id);
      },
    });
    dock.release();
    if (!selected && keepsSelection()) showArrival(c, opts.id, sourceId, 'moved', true);
    slot.restore(promoted);
    activateWrapper();
    trace('store', `stack: ${sourceId} onto ${ontoId} in new ${opts.id}@${slot.at}`);
  }, operation);
}

/** Refuse a tab whose own departure would dissolve the stack it is headed for. */
export function assertStackKept(
  store: Store,
  sourceId: NodeId,
  ontoId: NodeId,
  parentId: NodeId,
): void {
  if (stackKeepsDestination(store, sourceId, parentId)) return;
  throw new InvariantViolationError(
    'stack-coalesces-target',
    `stackNodes: moving ${sourceId} would dissolve the target stack ${parentId}`,
    { sourceId, ontoId, parentId },
  );
}

export const SPLIT_SOURCE_WRAPPER = Symbol('splitSourceWrapper');
/** Whether the new strip takes pins, where a drop passes on what the container it splits says. */
export const SPLIT_ALLOWS_PINNING = Symbol('splitAllowsPinning');

export type SplitWrapOptions = {
  id: NodeId;
  axis: 'x' | 'y';
  edge: 'start' | 'end';
  config?: Record<string, unknown>;
  /** Refuse a split that leaves either pane below its floor. */
  strict?: SplitStrict;
  [SPLIT_ALLOWS_PINNING]?: boolean;
  [SPLIT_SOURCE_WRAPPER]?: WrapConfig & {
    id: NodeId;
    hints: NodeHints;
    applyMetadata?: ((id: NodeId) => void) | undefined;
  };
} & MutateOptions;

function assertSplitAllowed(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: SplitWrapOptions,
  t: WrapTargets,
): void {
  const { parentId } = t;

  assertWrapAllowed(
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
}

export function splitInto(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  opts: SplitWrapOptions,
): void {
  const operation = 'splitInto';
  const t = wrapTargets(c, sourceId, ontoId, operation);
  const { parentId } = t;
  const store = c.store;
  assertSplitAllowed(c, sourceId, ontoId, opts, t);
  const sourceWrapper = opts[SPLIT_SOURCE_WRAPPER];
  if (sourceWrapper && (sourceWrapper.id === opts.id || c.nodes.has(sourceWrapper.id))) {
    throw new DuplicateNodeError(sourceWrapper.id);
  }
  assertFloatWrapPlacement(store, sourceId, true, opts);
  assertFloatWrapPlacement(store, ontoId, true, opts);
  const force = { force: true };
  const fill: WrapperMoveOptions = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
    // Both old extents belonged to a different parent axis.
    arrivalPlacement: { size: undefined, share: undefined },
  };

  const apply = () =>
    store.transact(() => {
      const slot = captureSlot(c, ontoId, opts.id, { strict: opts.strict });
      const docked = sourceWrapper?.applyMetadata !== undefined;
      const dock = prepareWrapDock(store, docked ? [ontoId] : [sourceId, ontoId], opts.id, true);
      const activateWrapper = registerVisibleWrapper(
        c,
        createNode({
          id: opts.id,
          kind: 'group',
          parentId,
          placement: slot.placement,
          hints: slot.hints,
          container: {
            strategyId: SPLIT_STRATEGY_ID,
            autoUnsplit: true,
            allowsPinning: opts[SPLIT_ALLOWS_PINNING],
            config: { fill: true, ...opts.config, axis: opts.axis },
          },
        }),
      );
      const sourceGroup =
        sourceWrapper &&
        createNode({
          id: sourceWrapper.id,
          kind: sourceWrapper.kind ?? 'group',
          parentId: opts.id,
          hints: sourceWrapper.hints,
          container: {
            strategyId: sourceWrapper.strategyId,
            config: { ...sourceWrapper.config },
            allowsPinning: sourceWrapper.allowsPinning,
            ...(sourceWrapper.autoPrune ? { autoPrune: true } : {}),
          },
        });
      if (sourceGroup?.container) {
        const container = sourceGroup.container;
        const stack = effectiveStack(
          store.truth,
          sourceGroup,
          container.config,
          focusHost(store, parentId)?.registry.get(container.strategyId),
        );
        if (stack) {
          container.config = mergeConfigRecord(stack.outer, stack.patch({ activeId: sourceId }));
          if (sourceGroup.hints)
            sourceGroup.hints = stackHints(sourceGroup.hints, stack.options, 1);
        }
      }
      const activateSourceWrapper = sourceGroup && registerVisibleWrapper(c, sourceGroup);
      if (slot.pinned === null) reorderInParent(c, opts.id, slot.at, force, true);
      applyStrictFloor(store, sourceId, opts.strict);
      applyStrictFloor(store, ontoId, opts.strict);
      slot.transfer();
      const promoted = moveIntoWrapper(c, sourceId, ontoId, opts.id, opts.edge, {
        ...fill,
        [APPLY_DOCK_METADATA]: dock.applyMetadata,
      });
      if (sourceWrapper) {
        reorderInParent(c, sourceWrapper.id, opts.edge === 'start' ? 0 : 1, force, true);
        const sourceFill: WrapperMoveOptions = {
          ...force,
          [FILL_NEW_WRAPPER]: sourceWrapper.id,
          [APPLY_DOCK_METADATA]: sourceWrapper.applyMetadata,
        };
        store.moveNode(sourceId, sourceWrapper.id, undefined, sourceFill);
      }
      dock.release();
      slot.restore(promoted);
      activateSourceWrapper?.();
      activateWrapper();
      trace(
        'store',
        `splitInto: ${sourceId} onto ${ontoId} ${opts.axis}/${opts.edge} as ${opts.id}@${slot.at}`,
      );
    }, operation);
  if (opts.strict) {
    const preview = store.collapsePolicy ? runTrial(store, apply) : undefined;
    if (preview && !preview.ok) throw preview.refusal;
    assertSplitIntoFits(
      store,
      sourceId,
      ontoId,
      opts.id,
      opts.axis,
      opts.edge,
      opts.config,
      opts.strict,
      preview?.reader,
    );
  }
  apply();
}

function moveIntoWrapper(
  c: StoreCore,
  sourceId: NodeId,
  ontoId: NodeId,
  wrapperId: NodeId,
  edge: 'start' | 'end',
  fill: WrapperMoveOptions,
): ReturnType<typeof projectDeparture>['replacement'] {
  const { replacement } = projectDeparture(c.store.truth, sourceId, ontoId);
  const parent = c.store.truth.getParent(ontoId);
  const sourceInsideTarget = isDescendantOf(c, sourceId, ontoId);
  const keepSource = new Set<NodeId>();
  // The wrapper has already joined the row. If only its target was there
  // before this, filling the wrapper must not dissolve the original parent.
  if (
    parent?.container?.childOrder.length === 2 &&
    c.store.truth.getParent(wrapperId)?.id === parent.id &&
    c.store.truth.getParent(sourceId)?.id !== parent.id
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
  const stack = store.truth.getNode(stackId);
  const parent = stack?.membership?.parentId;
  if (
    parent === undefined ||
    !stack?.container?.autoUnsplit ||
    stack.container.childOrder.length !== 1 ||
    automaticUnsplitBlocked(stack, store.truth.getNode(parent))
  )
    return true;

  let child = store.truth.getNode(sourceId)?.membership?.parentId;
  while (child !== undefined && child !== stackId) {
    const node = store.truth.getNode(child);
    if (!node?.container?.autoPrune || node.container.childOrder.length !== 1 || node.lock?.destroy)
      return true;
    child = node.membership?.parentId;
    if (child === stackId) return false;
  }
  return true;
}

/** Whether removing the source leaves the onto-child available to wrap. */
export function wrapKeepsTarget(store: Store, sourceId: NodeId, ontoId: NodeId): boolean {
  let cursor = store.truth.getNode(sourceId)?.membership?.parentId;
  while (cursor !== undefined) {
    const node = store.truth.getNode(cursor);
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
      automaticUnsplitBlocked(node, store.truth.getNode(node.membership.parentId))
    );
  }
  return true;
}
