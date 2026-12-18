import { readDropConfig } from '../../container-config.js';
import { effectiveStack, stackIncludes } from '../../focus/arrangement.js';
import {
  focusHost,
  layoutStrategyFor,
  noteHeadlessStrategy,
} from '../../focus/strategy-visibility.js';
import { stackStrategy } from '../../layout/stack.js';
import { layoutContextOf, layoutItem, layoutRow } from '../../layout-node-adapter.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Node, NodeId } from '../../node.js';
import type { Store } from '../../store/index.js';
import { floatAncestor } from '../../tear.js';
import { trace } from '../../trace.js';
import type { DropIntent } from '../dropIntent.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import type { DropWorld } from './types.js';

/** A registered destination cannot receive drops inside a closed subtree. */
export function dropBranchVisible(
  store: Store,
  id: NodeId,
  world?: Pick<DropWorld, 'store' | 'getStrategy'>,
): boolean {
  let child = store.truth.getNode(id);
  if (!child || child.lifecycle.state === 'hidden' || child.lifecycle.state === 'destroyed')
    return false;
  while (child.membership) {
    const parent = store.truth.getNode(child.membership.parentId);
    if (!parent || parent.lifecycle.state === 'hidden' || parent.lifecycle.state === 'destroyed') {
      return false;
    }
    const stack = world && dropStackSelection(world, parent);
    if (stack?.includes(child)) {
      const { items } = layoutRow(store.truth, parent.id, {
        ...layoutContextOf(store, parent),
        includeChild: stack.includes,
      });
      const shown = stackStrategy.shownChildren?.({
        items,
        state: undefined,
        options: stack.options,
      });
      // A registered headless target can mount before its stack first shows a tab.
      if (items.length > 0 && shown && !shown.includes(child.id)) return false;
    }
    child = parent;
  }
  return true;
}

/** Whether `id` sits anywhere under `ancestor`. */
export function isWithin(world: Pick<DropWorld, 'store'>, id: NodeId, ancestor: NodeId): boolean {
  let cursor = world.store.truth.getNode(id)?.membership?.parentId;
  while (cursor !== undefined) {
    if (cursor === ancestor) return true;
    cursor = world.store.truth.getNode(cursor)?.membership?.parentId;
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
  return effectiveStack(world.store.truth, stack, container.config, strategy);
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
  const source = store.truth.getNode(draggingId);
  const stackId = source?.membership?.parentId;
  if (stackId === undefined || stackId === targetId) return undefined;
  const stack = store.truth.getNode(stackId);
  const selection = stack && dropStackSelection(world, stack);
  if (!source || selection?.options.tear !== 'float' || !selection.includes(source))
    return undefined;
  if (floatAncestor(store, (_id, node) => dropStrategyAt(world, node), stackId) !== targetId)
    return undefined;
  return dropStrategyAt(world, store.truth.getNode(targetId));
}

/** The strategy of the source's floating parent, when this drop docks it
 *  into a stack whose config sets `tear`. */
export function dockingFromFor(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'newStackConfig'>,
  draggingId: NodeId,
  targetId: NodeId,
  mode: 'insert' | 'stack' | 'newStack' = 'insert',
): LayoutStrategy<unknown, string, unknown> | undefined {
  if (mode === 'newStack') {
    return world.newStackConfig?.tear === 'float'
      ? sourceFloatStrategy(world, draggingId)
      : undefined;
  }
  const stack = world.store.truth.getNode(targetId);
  return stack && dropStackSelection(world, stack)?.options.tear === 'float'
    ? sourceFloatStrategy(world, draggingId, mode === 'insert' ? targetId : undefined)
    : undefined;
}

/** A split-created tear-enabled stack docks the incoming float as a tab. */
export function splitDockingFrom(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  draggingId: NodeId,
  parentId: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store, getStrategy } = world;
  const parent = store.truth.getNode(parentId);
  if (!parent?.container) return undefined;
  const wrap = readDropConfig(parent.container.config).wrap;
  if (!wrap || store.truth.getNode(draggingId)?.container?.strategyId === wrap.strategyId)
    return undefined;
  const strategy =
    focusHost(store, parentId)?.registry.get(wrap.strategyId) ?? getStrategy?.(wrap.strategyId);
  const group = {
    ...parent,
    container: { ...parent.container, strategyId: wrap.strategyId, config: wrap.config },
  };
  return effectiveStack(store.truth, group, wrap.config, strategy)?.options.tear === 'float'
    ? sourceFloatStrategy(world, draggingId)
    : undefined;
}

/** The strategy of `draggingId`'s current parent when it floats children and
 *  is not `targetId`, so a transfer can release the parent's old state. */
export function sourceFloatStrategy(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  draggingId: NodeId,
  targetId?: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  const child = store.truth.getNode(draggingId);
  const parentId = child?.membership?.parentId;
  if (!child || parentId === undefined || parentId === targetId) return undefined;
  const parent = store.truth.getNode(parentId);
  const strategy = dropStrategyAt(world, parent);
  const float = strategy?.float;
  if (!parent?.container || !float) return undefined;
  const options = (parent.container.config ?? {}) as Record<string, unknown>;
  const item = layoutItem(store.truth, child, layoutContextOf(store, parent));
  return float.floats?.(item, options) === false ? undefined : strategy;
}

/** Whether committing `intent` wraps the onto-child in a new group, rather
 *  than adding the source to the hovered target's own children. A stack onto
 *  a child of a stack is the exception: `stackNodes` moves the source in. */
export function wraps(
  world: Pick<DropWorld, 'store'> & Partial<Pick<DropWorld, 'getStrategy'>>,
  intent: DropIntent,
): boolean {
  if (intent.kind === 'insert' || intent.kind === 'cell' || intent.kind === 'reject') return false;
  if (intent.kind === 'split') return true;
  const { store } = world;
  const onto = store.truth.getNode(intent.ontoId as NodeId);
  const parentId = onto?.membership?.parentId;
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  if (!parent?.container || !onto || parent.hints?.render === 'flow') return true;
  if (!focusHost(store, parent.id) && !layoutStrategyFor(store, parent)) {
    const strategy = world.getStrategy?.(parent.container.strategyId);
    if (strategy) noteHeadlessStrategy(store, parent, strategy);
  }
  return !stackIncludes(store.truth, parent, onto);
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
