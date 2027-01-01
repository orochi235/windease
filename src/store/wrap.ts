import { createNode } from '../constructors.js';
import type { WrapConfig } from '../container-config.js';
import { departureNodes, projectDeparture } from '../drop-departure.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  InvariantViolationError,
} from '../errors.js';
import { effectiveStack } from '../focus/arrangement.js';
import { containerStrategy, strategyNamed } from '../focus/strategy-visibility.js';
import { mergeConfigRecord } from '../layout/inner-config.js';
import { layoutContextOf, layoutItem } from '../layout-node-adapter.js';
import type { Node, NodeHints, NodeId } from '../node.js';
import { strategyOptions } from '../same-config.js';
import { applyStrictFloor, assertSplitIntoFits, paneLimits, strictTarget } from '../split.js';
import type { SplitStrict } from '../split-types.js';
import { dockingInto, holdsFloat } from '../tear/metadata.js';
import { assertFloatWrapPlacement, prepareDock, prepareWrapDock } from '../tear.js';
import { trace } from '../trace.js';
import { captureArrivalSelection } from './container.js';
import {
  assertUnlocked,
  coreOf,
  isDescendantOf,
  isSameRecord,
  isStillIn,
  type RecordRef,
  requireNode,
  type StoreCore,
} from './core.js';
import { registerVisibleWrapper } from './lifecycle.js';
import { assertMoveUnlocked } from './move/move-node.js';
import { reorderInParent } from './move/reorder.js';
import { showArrival } from './move/settle.js';
import {
  APPLY_DOCK_METADATA,
  DEPARTED,
  type DepartureAnswer,
  FILL_NEW_WRAPPER,
  KEEP_REPLACED_SLOT_PARENT,
  type MutateOptions,
  RELEASE_INHERITED_PIN,
  SPLIT_STRATEGY_ID,
  STACK_ARRIVAL,
  STACK_STRATEGY_ID,
  type WrapperMoveOptions,
} from './options.js';
import { captureSlot } from './replace-slot.js';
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
    sourceParent: requireNode(c, source.membership.parentId),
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
    'force' | typeof APPLY_DOCK_METADATA | typeof DEPARTED
  >,
): void {
  const operation = 'stackNodes';
  const t = wrapTargets(c, sourceId, ontoId, operation);
  const { parentId } = t;
  const store = c.store;

  const joined = effectiveStack(store.truth, t.parent);
  if (joined?.includes(t.onto)) {
    assertStackKept(store, sourceId, ontoId, parentId);
    assertMoveUnlocked(c, sourceId, t.sourceParentId, parentId, operation, opts);
    const sourceParent = requireNode(c, t.sourceParentId);
    const strategy = opts[APPLY_DOCK_METADATA] ? undefined : containerStrategy(store, sourceParent);
    const from =
      strategy &&
      holdsFloat(
        strategy,
        t.source.membership?.placement ?? {},
        () => layoutItem(store.truth, t.source, layoutContextOf(store, sourceParent)),
        strategyOptions(sourceParent.container?.config),
      )
        ? dockingInto(store, sourceId, strategy, joined, parentId)
        : undefined;
    const dock = from && prepareDock(store, sourceId, parentId, from, opts);
    const arrival: WrapperMoveOptions = {
      ...opts,
      [STACK_ARRIVAL]: true,
      ...(dock ? { [APPLY_DOCK_METADATA]: dock.applyMetadata, [DEPARTED]: dock.departed } : {}),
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
  // Permission was checked above; the steps of the wrap do not ask again.
  const force = { force: true };
  const fill: WrapperMoveOptions = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
    [STACK_ARRIVAL]: false,
  };
  const config = opts.config ?? {};

  store.transact(() => {
    const slot = captureSlot(c, ontoId, opts.id);
    const wrapper = createNode({
      id: opts.id,
      kind: 'group',
      parentId,
      placement: slot.placement,
      hints: slot.hints,
      container: {
        strategyId: STACK_STRATEGY_ID,
        autoUnsplit: true,
        config,
      },
    });
    const drawnBy = strategyNamed(store, STACK_STRATEGY_ID, parentId);
    const stack = effectiveStack(store.truth, wrapper, config, drawnBy);
    const activeId = (stack?.options ?? config).activeId;
    const selected = activeId === sourceId || activeId === ontoId;
    if (!selected && activeId !== undefined && wrapper.container) {
      wrapper.container.config = stack
        ? mergeConfigRecord(stack.outer, stack.patch({ activeId: undefined }))
        : mergeConfigRecord(config, { activeId: undefined });
    }
    const explicitDock = opts[APPLY_DOCK_METADATA] !== undefined;
    const docks = !explicitDock && docksInNewStack(store, sourceId, stack);
    const dockIds = docks ? [sourceId, ontoId] : [ontoId];
    for (const id of dockIds) assertFloatWrapPlacement(store, id, false, opts);
    if (explicitDock) assertFloatWrapPlacement(store, sourceId, false, opts);
    const dock = prepareWrapDock(store, dockIds, opts.id, false);
    const activateWrapper = registerVisibleWrapper(c, wrapper);
    const keepsSelection = captureArrivalSelection(c, opts.id);
    if (slot.pinned === null) reorderInParent(c, opts.id, slot.at, force, true);
    slot.transfer();
    const { replacement: promoted } = moveIntoWrapper(c, t, wrapper, 'end', {
      ...fill,
      [DEPARTED]: (id, parent, strategy) => {
        opts[DEPARTED]?.(id, parent, strategy);
        dock.departed(id, parent, strategy);
      },
      [APPLY_DOCK_METADATA]: (id) => {
        opts[APPLY_DOCK_METADATA]?.(id);
        dock.applyMetadata(id);
      },
    });
    dock.release();
    if (!selected && keepsSelection())
      showArrival(c, opts.id, sourceId, 'moved', true, keepsSelection);
    slot.restore(promoted);
    activateWrapper();
    trace('store', `stack: ${sourceId} onto ${ontoId} in new ${opts.id}@${slot.at}`);
  }, operation);
}

/** Whether `wrapper`, about to stack the source, takes it as a tab rather than a window. */
export function docksInNewStack(
  store: Store,
  sourceId: NodeId,
  stack: ReturnType<typeof effectiveStack>,
): boolean {
  if (!stack?.filtersTabs) return true;
  const parent = store.truth.getParent(sourceId);
  const from = parent && containerStrategy(store, parent);
  return dockingInto(store, sourceId, from, stack) !== undefined;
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
    departed?: DepartureAnswer | undefined;
  };
} & MutateOptions;

/** The extents a split takes from both panes: each belonged to a different parent axis. */
const SPLIT_CLEARS = ['size', 'share', 'fill'] as const;

/** Whether `id` holds an extent a split would clear, under a lock that keeps it. */
function splitClearsLockedExtent({ truth }: Store, id: NodeId): boolean {
  const placement = truth.getNode(id)?.membership?.placement ?? {};
  return SPLIT_CLEARS.some((key) => key in placement) && truth.isLocked(id, 'resize');
}

/** Only direct split panes lose their old extents and float metadata. */
export function splitPaneWrites(source: NodeId, onto: NodeId, wrapsSource: boolean) {
  return wrapsSource ? [onto] : [source, onto];
}

export function assertSplitPaneWrites(
  store: Store,
  panes: readonly NodeId[],
  opts?: MutateOptions,
) {
  for (const id of panes) {
    if (splitClearsLockedExtent(store, id))
      assertUnlocked(coreOf(store), id, 'resize', 'splitInto', opts);
    assertFloatWrapPlacement(store, id, true, opts);
  }
}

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
  const paneWrites = splitPaneWrites(sourceId, ontoId, sourceWrapper !== undefined);
  assertSplitPaneWrites(store, paneWrites, opts);
  const force = { force: true };
  const fill: WrapperMoveOptions = {
    ...force,
    [FILL_NEW_WRAPPER]: opts.id,
  };

  const { strict } = opts;
  const panes = opts.edge === 'start' ? [sourceId, ontoId] : [ontoId, sourceId];
  const limits = strict && paneLimits(store, panes, strict.minSize);
  const target = strict && strictTarget(store, ontoId, strict);
  store.transact(() => {
    const slot = captureSlot(c, ontoId, opts.id, { strict: opts.strict });
    // The configured source wrapper carries its own docking policy.
    const dock = prepareWrapDock(store, paneWrites, opts.id, true);
    const wrapper = createNode({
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
    });
    const activateWrapper = registerVisibleWrapper(c, wrapper);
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
        strategyNamed(store, container.strategyId, parentId),
      );
      if (stack) {
        container.config = mergeConfigRecord(stack.outer, stack.patch({ activeId: sourceId }));
      }
    }
    const activateSourceWrapper = sourceGroup && registerVisibleWrapper(c, sourceGroup);
    if (slot.pinned === null) reorderInParent(c, opts.id, slot.at, force, true);
    applyStrictFloor(store, sourceId, opts.strict);
    applyStrictFloor(store, ontoId, strict);
    slot.transfer();
    const { replacement: promoted, destination } = moveIntoWrapper(
      c,
      t,
      wrapper,
      opts.edge,
      {
        ...fill,
        [DEPARTED]: (id, parent, strategy) => {
          sourceWrapper?.departed?.(id, parent, strategy);
          dock.departed(id, parent, strategy);
        },
        [APPLY_DOCK_METADATA]: dock.applyMetadata,
      },
      { clearExtents: paneWrites, sourceGroup },
    );
    if (sourceWrapper && sourceGroup) {
      reorderInParent(c, sourceWrapper.id, opts.edge === 'start' ? 0 : 1, force, true);
      const sourceFill: WrapperMoveOptions = {
        ...force,
        [FILL_NEW_WRAPPER]: sourceWrapper.id,
        [APPLY_DOCK_METADATA]: sourceWrapper.applyMetadata,
      };
      store.moveNode(sourceId, sourceWrapper.id, undefined, sourceFill);
      assertWrapIntact(c, t, wrapper, destination, [
        [t.onto, wrapper],
        [sourceGroup, wrapper],
        [t.source, sourceGroup],
      ]);
    }
    dock.release();
    slot.restore(promoted);
    activateSourceWrapper?.();
    activateWrapper();
    if (strict && limits && target) {
      assertSplitIntoFits(
        store,
        ontoId,
        opts.id,
        opts.axis,
        strict,
        limits,
        target,
        sourceId,
        sourceWrapper?.id,
      );
    }
    trace(
      'store',
      `splitInto: ${sourceId} onto ${ontoId} ${opts.axis}/${opts.edge} as ${opts.id}@${slot.at}`,
    );
  }, operation);
}

function moveIntoWrapper(
  c: StoreCore,
  targets: WrapTargets,
  wrapper: Node,
  edge: 'start' | 'end',
  fill: WrapperMoveOptions,
  {
    clearExtents,
    sourceGroup,
  }: { clearExtents?: readonly NodeId[]; sourceGroup?: Node | undefined } = {},
) {
  const { source, onto, sourceParent, parent: targetParent } = targets;
  const { id: sourceId } = source;
  const { id: ontoId } = onto;
  const { id: wrapperId } = wrapper;
  const sourceInsideTarget = isDescendantOf(c, sourceId, ontoId);
  const { replacement } = projectDeparture(c.store.truth, sourceId, ontoId);
  const parent = c.store.truth.getParent(ontoId);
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
  const options: WrapperMoveOptions = {
    ...fill,
    [KEEP_REPLACED_SLOT_PARENT]: keepSource,
    [RELEASE_INHERITED_PIN]: true,
  };
  const move = (id: NodeId, at?: number) => {
    let arrivalPlacement: Record<string, undefined> | undefined;
    if (clearExtents?.includes(id))
      arrivalPlacement = Object.fromEntries(SPLIT_CLEARS.map((key) => [key, undefined]));
    if (id === ontoId && store.truth.getPlacement(id).minMain !== undefined) {
      arrivalPlacement ??= {};
      arrivalPlacement.minMain = undefined;
    }
    store.moveNode(
      id,
      wrapperId,
      at,
      arrivalPlacement ? { ...options, arrivalPlacement } : options,
    );
  };
  const sourceFirst = edge === 'start' || sourceInsideTarget;
  const first = sourceFirst ? source : onto;
  const second = sourceFirst ? onto : source;
  const firstParent = sourceFirst ? sourceParent : targetParent;
  const secondParent = sourceFirst ? targetParent : sourceParent;
  let destination = targetParent;
  const assertIntact = (panes: WrapPane[]) => {
    if (sourceGroup) panes.push([sourceGroup, wrapper]);
    assertWrapIntact(c, targets, wrapper, destination, panes);
  };
  assertIntact([
    [first, firstParent],
    [second, secondParent],
  ]);
  const promotionFor = (id: NodeId) => {
    const { replacement } = departureNodes(store.truth, id, wrapperId);
    return replacement && !keepSource.has(replacement.group.id) ? replacement : undefined;
  };
  const wrapperDestination = (promotion: ReturnType<typeof promotionFor>) =>
    promotion?.survivor.lifecycle === wrapper.lifecycle &&
    promotion.group.lifecycle === destination.lifecycle &&
    !c.nodes.has(destination.id)
      ? promotion.grandparent
      : destination;
  const promotion = promotionFor(first.id);
  move(first.id);
  destination = wrapperDestination(promotion);
  const secondParents =
    promotion?.survivor.lifecycle === second.lifecycle
      ? [secondParent, promotion.grandparent]
      : [secondParent];
  assertIntact([
    [first, wrapper],
    [second, ...secondParents],
  ]);

  const lastPromotion = promotionFor(second.id);
  move(second.id, sourceFirst && edge === 'end' ? 0 : undefined);
  destination = wrapperDestination(lastPromotion);
  assertIntact([
    [first, wrapper],
    [second, wrapper],
  ]);
  return { replacement, destination };
}

/** A record and the parents it may stand in. */
type WrapPane = [RecordRef, ...RecordRef[]];

function assertWrapIntact(
  c: StoreCore,
  targets: WrapTargets,
  wrapper: RecordRef,
  destination: RecordRef,
  panes: readonly WrapPane[],
): void {
  const remains = ([record, ...parents]: WrapPane) =>
    record.lifecycle.state !== 'destroyed' &&
    parents.some((parent) => isStillIn(c, record, parent));
  if (
    !isSameRecord(c, destination.id, destination.lifecycle) ||
    destination.lifecycle.state === 'destroyed' ||
    !remains([wrapper, destination]) ||
    !panes.every(remains)
  ) {
    throw wrapTargetMoved(targets, wrapper.id);
  }
}

function wrapTargetMoved(
  { source, onto }: WrapTargets,
  wrapperId: NodeId,
): InvariantViolationError {
  return new InvariantViolationError(
    'wrap-target-moved',
    `a wrap hook moved or replaced a pane while filling ${wrapperId}`,
    { sourceId: source.id, ontoId: onto.id, wrapperId },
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

/** Raw locks still block automatic unsplit when the initiating move bypasses its own locks. */
/** The tab must not enter a stack that would dissolve as its source is pruned. */
export function stackKeepsDestination(store: Store, sourceId: NodeId, stackId: NodeId): boolean {
  return departureNodes(store.truth, sourceId, stackId).replacement?.group.id !== stackId;
}

/** Whether removing the source leaves the onto-child available to wrap. */
export function wrapKeepsTarget(store: Store, sourceId: NodeId, ontoId: NodeId): boolean {
  const { removed, replacement } = departureNodes(store.truth, sourceId);
  return !removed.has(ontoId) && replacement?.group.id !== ontoId;
}
