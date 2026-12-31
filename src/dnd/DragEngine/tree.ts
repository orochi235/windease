import { readDropConfig } from '../../container-config.js';
import { effectiveStack } from '../../focus/arrangement.js';
import {
  containerStrategy,
  focusHost,
  noteHeadlessStrategy,
  strategyNamed,
} from '../../focus/strategy-visibility.js';
import { wrappedStrategy } from '../../layout/inner-config.js';
import { pageInnerStrategy } from '../../layout/page.js';
import { layoutContextOf, layoutItem } from '../../layout-node-adapter.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Node, NodeId } from '../../node.js';

export { sameConfig as sameDropStrategy } from '../../same-config.js';

import { STACK_STRATEGY_ID } from '../../store/options.js';
import { dockingInto, holdsFloat } from '../../tear/metadata.js';
import { floatAncestor } from '../../tear.js';
import { trace } from '../../trace.js';
import type { DropIntent } from '../dropIntent.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import type { DropWorld } from './types.js';

type DrawingWorld = Pick<DropWorld, 'store'> &
  Partial<Pick<DropWorld, 'getStrategy' | 'suppliedStrategyDraws'>>;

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
  { store, getStrategy }: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
  node: Node | undefined,
): LayoutStrategy<unknown, string, unknown> | undefined {
  return node && containerStrategy(store, node, { supplied: getStrategy });
}

export function dropStackSelection(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
  stack: Node,
) {
  return stackArrangementFor(world, stack)?.stack;
}

function suppliedDrawingStrategy(
  world: Partial<Pick<DropWorld, 'getStrategy' | 'suppliedStrategyDraws'>>,
  id: string,
) {
  const strategy = world.getStrategy?.(id);
  if (world.suppliedStrategyDraws) return strategy;
  return strategy &&
    (strategy.shownChildren ||
      strategy.arranges ||
      strategy.float ||
      wrappedStrategy(strategy) ||
      pageInnerStrategy(strategy))
    ? strategy
    : undefined;
}

/** Make the store's own wrapping read `parentId` as the drag plan does. Call it
 *  inside the drop's transaction, which takes the note back on a refusal. */
export function noteDropStrategy(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
  parentId: NodeId,
): void {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  if (!parent || focusHost(store, parentId)) return;
  const supplied = drawingStrategyFor(world, parent);
  if (supplied) noteHeadlessStrategy(store, parent, supplied);
}

/** The strategy that lays `parent` out, past a lookup that supplies admission alone. */
export function drawingStrategyFor(world: DrawingWorld, parent: Node | undefined) {
  return (
    parent &&
    containerStrategy(world.store, parent, {
      supplied: (id) => suppliedDrawingStrategy(world, id),
    })
  );
}

/** `parent`'s stack and the strategy that draws it, when its layout is one. */
export function stackArrangementFor(world: DrawingWorld, parent: Node) {
  const { store } = world;
  const config = parent.container?.config;
  const strategy = drawingStrategyFor(world, parent);
  const stack = strategy && effectiveStack(store.truth, parent, config, strategy);
  return strategy && stack ? { strategy, stack } : undefined;
}

/**
 * `targetId`'s strategy when dropping `draggingId` there is a tear: the
 * source sits in a stack whose config sets `tear: 'float'`, and `targetId`
 * is that stack's nearest ancestor with a strategy that floats children.
 */
export function tearStrategyFor(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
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
  if (floatAncestor(store, (_id, node) => drawingStrategyFor(world, node), stackId) !== targetId)
    return undefined;
  return drawingStrategyFor(world, store.truth.getNode(targetId));
}

/** The strategy of the source's floating parent, when this drop docks it as a tab
 *  of a stack whose config sets `tear`: `targetId`'s, or with `newStack` the one
 *  the drop makes around a child of `targetId`. */
export function dockingFromFor(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws' | 'newStackConfig'>,
  draggingId: NodeId,
  targetId: NodeId,
  mode?: 'newStack',
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  const target = store.truth.getNode(targetId);
  if (!target) return undefined;
  if (mode === 'newStack') {
    const stack = prospectiveStack(world, target, STACK_STRATEGY_ID, world.newStackConfig);
    const options = stack ? stack.options : world.newStackConfig;
    if (options?.tear !== 'float') return undefined;
    const from = sourceFloatStrategy(world, draggingId);
    return stack ? dockingInto(store, draggingId, from, stack) : from;
  }
  const stack = dropStackSelection(world, target);
  if (stack?.options.tear !== 'float') return undefined;
  return dockingInto(store, draggingId, sourceFloatStrategy(world, draggingId), stack, targetId);
}

/** A split-created tear-enabled stack docks the incoming float as a tab. */
export function splitDockingFrom(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
  draggingId: NodeId,
  parentId: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  if (!parent?.container) return undefined;
  const wrap = readDropConfig(parent.container.config).wrap;
  if (!wrap || store.truth.getNode(draggingId)?.container?.strategyId === wrap.strategyId)
    return undefined;
  const stack = prospectiveStack(world, parent, wrap.strategyId, wrap.config);
  return stack?.options.tear === 'float'
    ? dockingInto(store, draggingId, sourceFloatStrategy(world, draggingId), stack)
    : undefined;
}

/** The stack a container of `strategyId` made inside `parent` would be, when it is one. */
export function prospectiveStack(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
  parent: Node,
  strategyId: string,
  config: Record<string, unknown> | undefined,
) {
  const { store } = world;
  const strategy = strategyNamed(store, strategyId, parent.id, {
    supplied: (id) => suppliedDrawingStrategy(world, id),
  });
  if (!strategy || !parent.container) return undefined;
  // The new container draws its own layout even where the one it is made in flows.
  const { hints: _hints, ...slot } = parent;
  const group = { ...slot, container: { ...parent.container, strategyId, config } };
  return effectiveStack(store.truth, group, config, strategy);
}

/** The strategy of `draggingId`'s current parent when it floats children and
 *  is not `targetId`, so a transfer can release the parent's old state. */
export function sourceFloatStrategy(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'suppliedStrategyDraws'>,
  draggingId: NodeId,
  targetId?: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  const child = store.truth.getNode(draggingId);
  const parentId = child?.membership?.parentId;
  if (!child || parentId === undefined || parentId === targetId) return undefined;
  const parent = store.truth.getNode(parentId);
  const strategy = drawingStrategyFor(world, parent);
  if (!parent?.container || !strategy?.float) return undefined;
  const options = (parent.container.config ?? {}) as Record<string, unknown>;
  const placement = child.membership?.placement ?? {};
  const item = () => layoutItem(store.truth, child, layoutContextOf(store, parent));
  return holdsFloat(strategy, placement, item, options) ? strategy : undefined;
}

/** Whether committing `intent` wraps the onto-child in a new group, rather
 *  than adding the source to the hovered target's own children. A stack onto
 *  a child of a stack is the exception: `stackNodes` moves the source in. */
export function wraps(world: DrawingWorld, intent: DropIntent): boolean {
  if (intent.kind === 'insert' || intent.kind === 'cell' || intent.kind === 'reject') return false;
  if (intent.kind === 'split') return true;
  const { store } = world;
  const onto = store.truth.getNode(intent.ontoId as NodeId);
  const parentId = onto?.membership?.parentId;
  const parent = parentId === undefined ? undefined : store.truth.getNode(parentId);
  if (!parent?.container || !onto || parent.hints?.render === 'flow') return true;
  return !stackArrangementFor(world, parent)?.stack.includes(onto);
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
