import { departureNodes } from '../../../drop-departure.js';
import { type AttachedHost, focusHost } from '../../../focus/strategy-visibility.js';
import { layoutContextOf } from '../../../layout-node-adapter.js';
import type { ContainerCap, Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import type { TruthView } from '../../../store/view.js';
import { controlsDeparture } from '../../controlledOrder.js';
import { traceReject } from '../../reject-trace.js';
import { dropBranchVisible } from '../branch.js';
import {
  dockingFromFor,
  dropStrategyAt,
  isWithin,
  sameDropStrategy,
  splitDockingFrom,
  wraps,
} from '../tree.js';
import type { AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { checkIntent } from './intent.js';

/** Where a drop lands, read from the tree before it. */
export interface DropSite {
  /** The container the source joins, or whose child it wraps. */
  readonly targetId: NodeId;
  /** The container the pointer is over: `targetId` or an ancestor of it. */
  readonly hoveredId: NodeId;
  /** The target's own container, where a drop that dissolves the target leaves the source. */
  readonly outerId: NodeId | undefined;
  /** The source's parent before the drop, where its natural size is measured. */
  readonly sourceParentId: NodeId;
  readonly sourceParentLifecycle: Node['lifecycle'] | undefined;
  /** The source's kind before a landing hook can change it. */
  readonly sourceKind: string | undefined;
  readonly sourceLifecycle: Node['lifecycle'];
  /** The source already sits in the target. */
  readonly withinParent: boolean;
  /** The drop wraps the onto-child in a new group. */
  readonly structural: boolean;
  /** The incumbent as measured in its original slot, before it moves inside the wrapper. */
  readonly incumbent?: Node;
  readonly targetLifecycle: Node['lifecycle'];
  /** The destination that offered the drop supplies its admission rules. */
  readonly originalTarget: ContainerCap;
  readonly originalPolicy: AcceptPolicy | undefined;
  readonly originalHost?: AttachedHost | undefined;
  readonly originalStrategy: ReturnType<typeof dropStrategyAt>;
  readonly originalHover?: {
    node: Node & { container: ContainerCap };
    policy: AcceptPolicy | undefined;
  };
  /** Host that measured a promoted child, before its wrapper disappeared. */
  readonly promoted?: {
    id: NodeId;
    parent: NodeId;
    admission?: {
      host: ReturnType<typeof layoutContextOf>;
      placement: Readonly<Record<string, unknown>>;
      hints: Node['hints'];
    };
  };
}

/** Remember the host that measured a child before its group was removed. */
export function promotedMeasurement(
  store: DropWorld['store'],
  source: NodeId,
  target: NodeId,
  hovered = target,
): DropSite['promoted'] {
  const { replacement } = departureNodes(store.truth, source, target);
  if (!replacement) return undefined;
  const { group, survivor, survivorMembership } = replacement;
  if (group.id !== target && group.id !== hovered) return { id: survivor.id, parent: group.id };
  const { cell: _cell, ...arrival } = survivorMembership.placement;
  const placement = survivor.id === source ? arrival : survivorMembership.placement;
  return {
    id: survivor.id,
    parent: group.id,
    admission: { host: layoutContextOf(store, group), placement, hints: survivor.hints },
  };
}

/** The structural target must still belong to the branch the request names. */
export function structuralTarget(
  world: Pick<DropWorld, 'store'>,
  onto: NodeId,
  hovered: NodeId,
): NodeId | undefined {
  const parent = world.store.truth.getNode(onto)?.membership?.parentId;
  return parent !== undefined && (parent === hovered || isWithin(world, parent, hovered))
    ? parent
    : undefined;
}

/** Whether the source is shown and its locks let it leave its slot. */
export function sourceFree(store: DropWorld['store'], draggingId: NodeId): boolean {
  const parentId = store.truth.getNode(draggingId)?.membership?.parentId;
  return (
    parentId !== undefined &&
    dropBranchVisible(store, draggingId) &&
    !store.truth.isLocked(draggingId, 'move') &&
    !store.truth.isLocked(parentId, 'dragOut')
  );
}

/** Whether `targetId` is drawn and its lock lets it take a drop. */
export function targetOpen(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'readCollapseDrag'> &
    Partial<Pick<DropWorld, 'rejectTraces'>>,
  targetId: NodeId,
  /** The tree before the drop, so a landing hook can't open a lock for its own arrival. */
  before?: Pick<TruthView, 'isLocked'>,
): boolean {
  if (!dropBranchVisible(world.store, targetId, world)) {
    traceReject(world.rejectTraces, targetId, 'destination is hidden or destroyed');
    return false;
  }
  if (world.store.truth.isLocked(targetId, 'accept') || before?.isLocked(targetId, 'accept')) {
    traceReject(world.rejectTraces, targetId, `lock.accept`);
    return false;
  }
  return true;
}

/** Whether a host callback left the identities the plan was made for in place. */
export function sameSite(before: DropSite, after: DropSite, treeChanged: boolean): boolean {
  return (
    before.sourceLifecycle === after.sourceLifecycle &&
    before.sourceParentId === after.sourceParentId &&
    before.sourceParentLifecycle === after.sourceParentLifecycle &&
    before.targetId === after.targetId &&
    before.outerId === after.outerId &&
    before.targetLifecycle === after.targetLifecycle &&
    before.hoveredId === after.hoveredId &&
    before.originalHover?.node.lifecycle === after.originalHover?.node.lifecycle &&
    before.incumbent?.lifecycle === after.incumbent?.lifecycle &&
    before.structural === after.structural &&
    before.originalHost === after.originalHost &&
    // Supplied admission lookups may return a fresh object on every call.
    ((!treeChanged && !before.originalHost) ||
      sameDropStrategy(before.originalStrategy, after.originalStrategy))
  );
}

/** The checks that read the tree before the drop. `undefined` refuses it. */
export function siteFor(
  world: DropWorld,
  draggingId: NodeId,
  drop: DropCandidate,
): DropSite | undefined {
  const { intent, tear = false } = drop;
  const hoveredId = drop.targetId;
  let targetId = hoveredId;
  const { store, orderControls } = world;
  const source = store.truth.getNode(draggingId);
  const parentId = source?.membership?.parentId;
  if (!source || parentId === undefined || !sourceFree(store, draggingId)) return undefined;
  const specialized = tear || (intent !== undefined && intent.kind !== 'insert');
  if (specialized && intent?.kind !== 'cell' && orderControls.has(parentId)) return undefined;
  if (intent?.kind === 'stack' || intent?.kind === 'split') {
    const parent = structuralTarget(world, intent.ontoId as NodeId, hoveredId);
    if (parent === undefined) {
      traceReject(world.rejectTraces, hoveredId, 'structural drop target left the hovered branch');
      return undefined;
    }
    targetId = parent;
  }
  if (intent && !checkIntent(world, targetId, draggingId, intent)) return undefined;
  if (
    orderControls.size > 0 &&
    controlsDeparture(store, draggingId, targetId, (id) => orderControls.has(id))
  ) {
    traceReject(world.rejectTraces, targetId, 'departure rewrites a controlled ancestor');
    return undefined;
  }
  if (tear && store.truth.isLocked(targetId, 'arrange')) {
    traceReject(world.rejectTraces, targetId, `tear into lock.arrange`);
    return undefined;
  }
  if (tear && orderControls.has(targetId)) {
    traceReject(world.rejectTraces, targetId, `tear into a controlled parent`);
    return undefined;
  }
  const target = store.truth.getNode(targetId);
  const container = target?.container;
  if (!container || targetId === draggingId || isWithin(world, targetId, draggingId)) {
    traceReject(world.rejectTraces, targetId, `missing container or cyclic drop`);
    return undefined;
  }
  if (!targetOpen(world, targetId)) return undefined;
  if (strategyOptions(container.config).accepts === false) {
    traceReject(world.rejectTraces, targetId, 'accepts: false');
    return undefined;
  }
  let originalHover: DropSite['originalHover'];
  if (hoveredId !== targetId) {
    const hovered = store.truth.getNode(hoveredId);
    if (!hovered?.container || !targetOpen(world, hoveredId)) return undefined;
    if (strategyOptions(hovered.container.config).accepts === false) {
      traceReject(world.rejectTraces, hoveredId, 'accepts: false');
      return undefined;
    }
    originalHover = {
      node: { ...hovered, container: hovered.container },
      policy: world.dropTargets.get(hoveredId)?.acceptPolicy,
    };
  }
  if (orderControls.size > 0 && !tear && intent?.kind !== 'cell') {
    const newStack = intent?.kind === 'stack' && wraps(world, intent);
    const from =
      intent?.kind === 'split'
        ? splitDockingFrom(world, draggingId, targetId)
        : dockingFromFor(world, draggingId, targetId, newStack ? 'newStack' : undefined);
    if (from && orderControls.has(parentId)) {
      traceReject(world.rejectTraces, targetId, `dock from a controlled parent`);
      return undefined;
    }
    if (from && orderControls.has(targetId)) {
      traceReject(world.rejectTraces, targetId, `dock into a controlled parent`);
      return undefined;
    }
  }
  const structural = intent !== undefined && wraps(world, intent);
  const incumbent =
    structural && (intent.kind === 'stack' || intent.kind === 'split')
      ? store.truth.getNode(intent.ontoId as NodeId)
      : undefined;
  const promoted = promotedMeasurement(store, draggingId, targetId, hoveredId);
  return {
    targetId,
    hoveredId,
    outerId: target.membership?.parentId,
    sourceParentId: parentId,
    sourceParentLifecycle: store.truth.getNode(parentId)?.lifecycle,
    sourceKind: source.kind,
    sourceLifecycle: source.lifecycle,
    targetLifecycle: target.lifecycle,
    originalTarget: container,
    originalPolicy: world.dropTargets.get(targetId)?.acceptPolicy,
    originalHost: focusHost(store, targetId),
    originalStrategy: dropStrategyAt(world, target),
    ...(originalHover ? { originalHover } : {}),
    ...(promoted ? { promoted } : {}),
    withinParent: parentId === targetId,
    structural,
    ...(incumbent && { incumbent }),
  };
}
