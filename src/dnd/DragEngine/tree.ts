import { readDropConfig } from '../../container-config.js';
import { effectiveStack, focusHost, stackIncludes } from '../../focus/strategy-visibility.js';
import { nodeToLayoutItem } from '../../layout-node-adapter.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Node, NodeId } from '../../node.js';
import { STACK_STRATEGY_ID, type Store } from '../../store/index.js';
import { floatAncestor } from '../../tear.js';
import { trace } from '../../trace.js';
import type { DropIntent } from '../dropIntent.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import type { DropWorld } from './types.js';

/** A registered destination cannot receive drops inside a closed subtree. */
export function dropBranchVisible(store: Store, id: NodeId): boolean {
  let child = store.getNodeTruth(id);
  if (!child || child.lifecycle.state === 'hidden' || child.lifecycle.state === 'destroyed')
    return false;
  while (child.membership) {
    const parent = store.getNodeTruth(child.membership.parentId);
    if (!parent || parent.lifecycle.state === 'hidden' || parent.lifecycle.state === 'destroyed') {
      return false;
    }
    child = parent;
  }
  return true;
}

/** Whether `id` sits anywhere under `ancestor`. */
export function isWithin(world: Pick<DropWorld, 'store'>, id: NodeId, ancestor: NodeId): boolean {
  let cursor = world.store.getNodeTruth(id)?.membership?.parentId;
  while (cursor !== undefined) {
    if (cursor === ancestor) return true;
    cursor = world.store.getNodeTruth(cursor)?.membership?.parentId;
  }
  return false;
}

/** A mounted layout host owns the strategy for this container's ID. */
export function dropStrategyAt(
  { store, getStrategy }: Pick<DropWorld, 'store' | 'getStrategy'>,
  node: Node | undefined,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const id = node?.container?.strategyId;
  if (id === undefined || !node || node.hints?.render === 'flow') return undefined;
  const host = focusHost(store, node.id);
  return host ? host.registry.get(id) : getStrategy?.(id);
}

export function dropStackSelection(world: Pick<DropWorld, 'store' | 'getStrategy'>, stack: Node) {
  const { container } = stack;
  if (!container) return undefined;
  const strategy = dropStrategyAt(world, stack);
  if (!strategy && (stack.hints?.render === 'flow' || focusHost(world.store, stack.id)))
    return undefined;
  return effectiveStack(world.store, stack, container.config, strategy);
}

/**
 * `targetId`'s strategy when dropping `draggingId` there is a tear: the
 * source sits in a stack whose config sets `tear: 'float'`, and `targetId`
 * is that stack's nearest ancestor with a strategy that floats children.
 */
export function tearStrategyFor(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  draggingId: NodeId | undefined,
  targetId: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  if (draggingId === undefined) return undefined;
  const stackId = store.getNodeTruth(draggingId)?.membership?.parentId;
  if (stackId === undefined || stackId === targetId) return undefined;
  const stack = store.getNodeTruth(stackId);
  if (!stack || dropStackSelection(world, stack)?.options.tear !== 'float') return undefined;
  if (floatAncestor(store, (_id, node) => dropStrategyAt(world, node), stackId) !== targetId)
    return undefined;
  return dropStrategyAt(world, store.getNodeTruth(targetId));
}

/** The strategy of the source's floating parent, when this drop docks it
 *  into a stack whose config sets `tear`. */
export function dockingFromFor(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'newStackConfig'>,
  draggingId: NodeId,
  targetId: NodeId,
  newStack = false,
): LayoutStrategy<unknown, string, unknown> | undefined {
  if (newStack) {
    return world.newStackConfig?.tear === 'float'
      ? sourceFloatStrategy(world, draggingId)
      : undefined;
  }
  const stack = world.store.getNodeTruth(targetId);
  return stack && dropStackSelection(world, stack)?.options.tear === 'float'
    ? sourceFloatStrategy(world, draggingId, targetId)
    : undefined;
}

/** A split-created tear-enabled stack docks the incoming float as a tab. */
export function splitDockingFrom(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  draggingId: NodeId,
  parentId: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const wrap = readDropConfig(world.store.getNodeTruth(parentId)?.container?.config).wrap;
  if (
    wrap?.strategyId === STACK_STRATEGY_ID &&
    wrap.config?.tear === 'float' &&
    world.store.getNodeTruth(draggingId)?.container?.strategyId !== STACK_STRATEGY_ID
  ) {
    return sourceFloatStrategy(world, draggingId);
  }
  return undefined;
}

/** The strategy of `draggingId`'s current parent when it floats children and
 *  is not `targetId`, so a transfer can release the parent's old state. */
export function sourceFloatStrategy(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  draggingId: NodeId,
  targetId?: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  const child = store.getNodeTruth(draggingId);
  const parentId = child?.membership?.parentId;
  if (!child || parentId === undefined || parentId === targetId) return undefined;
  const parent = store.getNodeTruth(parentId);
  const strategy = dropStrategyAt(world, parent);
  const float = strategy?.float;
  if (!parent?.container || !float) return undefined;
  const options = (parent.container.config ?? {}) as Record<string, unknown>;
  return float.floats?.(nodeToLayoutItem(child), options) === false ? undefined : strategy;
}

/** Whether committing `intent` wraps the onto-child in a new group, rather
 *  than adding the source to the hovered target's own children. A stack onto
 *  a child of a stack is the exception: `stackNodes` moves the source in. */
export function wraps(world: Pick<DropWorld, 'store'>, intent: DropIntent): boolean {
  if (intent.kind === 'insert' || intent.kind === 'cell' || intent.kind === 'reject') return false;
  if (intent.kind === 'split') return true;
  const { store } = world;
  const onto = store.getNodeTruth(intent.ontoId as NodeId);
  const parentId = onto?.membership?.parentId;
  const parent = parentId === undefined ? undefined : store.getNodeTruth(parentId);
  return !parent || !onto || !stackIncludes(store, parent, onto);
}

/** Where in `targetId`'s `childOrder` a drop at `seam` inserts. The one
 *  translation every insert commit goes through. */
export function orderIndexFor(
  world: Pick<DropWorld, 'store'>,
  dragging: NodeId | undefined,
  targetId: NodeId,
  seam: number | undefined,
): number | undefined {
  if (seam === undefined || dragging === undefined) return seam;
  const at = orderIndexOfSeam(world.store, targetId, dragging, seam);
  if (at !== seam)
    trace('dnd', `drop ${targetId}: seam ${seam} → childOrder ${at} (unrendered children)`);
  return at;
}
