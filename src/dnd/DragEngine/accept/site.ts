import { departureNodes } from '../../../drop-departure.js';
import { layoutContextOf } from '../../../layout-node-adapter.js';
import type { ContainerCap, Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import { acceptsMax } from '../../acceptsConfig.js';
import { controlsDeparture } from '../../controlledOrder.js';
import { traceReject } from '../../reject-trace.js';
import { dropBranchVisible } from '../branch.js';
import { dockingFromFor, dropStrategyAt, isWithin, splitDockingFrom, wraps } from '../tree.js';
import type { AcceptPolicy, DropCandidate, DropWorld } from '../types.js';
import { checkIntent } from './intent.js';

/** Where a drop lands, read from the tree before it. */
export interface DropSite {
  /** The container the source joins, or whose child it wraps. */
  readonly targetId: NodeId;
  /** The container the pointer is over: `targetId` or an ancestor of it. */
  readonly hoveredId: NodeId;
  /** The source's parent before the drop, where its natural size is measured. */
  readonly sourceParentId: NodeId;
  /** The source's kind before a landing hook can change it. */
  readonly sourceKind: string | undefined;
  /** What {@link cappedCount} read of the target, and of the hovered container. */
  readonly targetCount: number | undefined;
  readonly hoveredCount: number | undefined;
  /** The source already sits in the target. */
  readonly withinParent: boolean;
  /** The drop wraps the onto-child in a new group. */
  readonly structural: boolean;
  /** The incumbent as measured in its original slot, before it moves inside the wrapper. */
  readonly incumbent?: Node;
  /** Original destination options still apply if the drop dissolves it. */
  readonly originalTarget: ContainerCap;
  readonly originalPolicy: AcceptPolicy | undefined;
  readonly originalStrategy: ReturnType<typeof dropStrategyAt>;
  readonly originalHover?: { container: ContainerCap; policy: AcceptPolicy | undefined };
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

/** How many children `parent` shows, by the rules its accept check counts them, where a cap asks. */
export function cappedCount(
  store: DropWorld['store'],
  parent: Node | undefined,
): number | undefined {
  if (acceptsMax(strategyOptions(parent?.container?.config).accepts) === undefined || !parent)
    return undefined;
  const { includeChild } = layoutContextOf(store, parent);
  let count = 0;
  for (const child of store.truth.getChildren(parent.id))
    if (child.lifecycle.state === 'visible' && includeChild?.(child) !== false) count++;
  return count;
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
export function targetOpen(world: DropWorld, targetId: NodeId): boolean {
  if (!dropBranchVisible(world.store, targetId, world)) {
    traceReject(world.rejectTraces, targetId, 'destination is hidden or destroyed');
    return false;
  }
  if (world.store.truth.isLocked(targetId, 'accept')) {
    traceReject(world.rejectTraces, targetId, `lock.accept`);
    return false;
  }
  return true;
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
  if (parentId === undefined || !sourceFree(store, draggingId)) return undefined;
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
  if (tear && strategyOptions(container.config).accepts === false) {
    traceReject(world.rejectTraces, targetId, 'accepts: false');
    return undefined;
  }
  let originalHover: DropSite['originalHover'];
  if (hoveredId !== targetId) {
    const hovered = store.truth.getNode(hoveredId)?.container;
    if (!hovered || !targetOpen(world, hoveredId)) return undefined;
    originalHover = { container: hovered, policy: world.dropTargets.get(hoveredId)?.acceptPolicy };
  }
  if (!tear && intent?.kind !== 'cell') {
    const newStack = intent?.kind === 'stack' && wraps(world, intent);
    const from =
      intent?.kind === 'split'
        ? splitDockingFrom(world, draggingId, targetId)
        : dockingFromFor(
            world,
            draggingId,
            targetId,
            newStack ? 'newStack' : intent?.kind === 'stack' ? 'stack' : 'insert',
          );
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
  // The cap exempts a drop within one parent.
  const countOf = (node: Node | undefined) =>
    node?.id === parentId ? undefined : cappedCount(store, node);
  const targetCount = countOf(target);
  const incumbent =
    structural && (intent.kind === 'stack' || intent.kind === 'split')
      ? store.truth.getNode(intent.ontoId as NodeId)
      : undefined;
  const promoted = promotedMeasurement(store, draggingId, targetId, hoveredId);
  return {
    targetId,
    hoveredId,
    sourceParentId: parentId,
    sourceKind: source?.kind,
    targetCount,
    hoveredCount:
      hoveredId === targetId ? targetCount : countOf(store.truth.getNode(hoveredId)),
    originalTarget: container,
    originalPolicy: world.dropTargets.get(targetId)?.acceptPolicy,
    originalStrategy: dropStrategyAt(world, target),
    ...(originalHover ? { originalHover } : {}),
    ...(promoted ? { promoted } : {}),
    withinParent: parentId === targetId,
    structural,
    ...(incumbent && { incumbent }),
  };
}
