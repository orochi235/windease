import { readDropConfig } from '../../container-config.js';
import { effectiveStack } from '../../focus/arrangement.js';
import {
  builtInStrategy,
  focusHost,
  layoutStrategyFor,
  noteHeadlessStrategy,
} from '../../focus/strategy-visibility.js';
import { hasDesktopLayout } from '../../layout/desktop/strategy.js';
import { readFloatSizeRecord } from '../../layout/float-size-record.js';
import { wrappedStrategy } from '../../layout/inner-config.js';
import { pageInnerStrategy } from '../../layout/page.js';
import { layoutContextOf, layoutItem } from '../../layout-node-adapter.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Node, NodeId } from '../../node.js';
import { dockPlacementFor, holdsFloat } from '../../tear/metadata.js';
import { floatAncestor } from '../../tear.js';
import { trace } from '../../trace.js';
import type { DropIntent } from '../dropIntent.js';
import { orderIndexOfSeam } from '../seamIndex.js';
import type { DropWorld } from './types.js';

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
  return node && layoutStrategyFor(store, node, undefined, getStrategy);
}

export function dropStackSelection(world: Pick<DropWorld, 'store' | 'getStrategy'>, stack: Node) {
  return stackArrangementFor(world, stack)?.stack;
}

function suppliedDrawingStrategy(world: Pick<DropWorld, 'getStrategy'>, id: string) {
  const strategy = world.getStrategy?.(id);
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
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  parentId: NodeId,
): void {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  if (!parent || focusHost(store, parentId)) return;
  const supplied = drawingStrategyFor(world, parent);
  if (supplied) noteHeadlessStrategy(store, parent, supplied);
}

/** The strategy that lays `parent` out, past a lookup that supplies admission alone. */
export function drawingStrategyFor(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  parent: Node | undefined,
) {
  return (
    parent &&
    layoutStrategyFor(world.store, parent, undefined, (id) => suppliedDrawingStrategy(world, id))
  );
}

/** `parent`'s stack and the strategy that draws it, when its layout is one. */
export function stackArrangementFor(world: Pick<DropWorld, 'store' | 'getStrategy'>, parent: Node) {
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
  if (floatAncestor(store, (_id, node) => drawingStrategyFor(world, node), stackId) !== targetId)
    return undefined;
  return drawingStrategyFor(world, store.truth.getNode(targetId));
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
  const { store } = world;
  const stack = store.truth.getNode(targetId);
  const selection = stack && dropStackSelection(world, stack);
  if (selection?.options.tear !== 'float') return undefined;
  const from = sourceFloatStrategy(world, draggingId, mode === 'insert' ? targetId : undefined);
  if (!from || mode !== 'insert' || !selection.filtersTabs) return from;
  const child = store.truth.getNode(draggingId);
  if (!child?.membership) return undefined;
  const { patch } = dockPlacementFor(store, draggingId, from);
  const placement = { ...child.membership.placement };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) delete placement[key];
    else placement[key] = value;
  }
  return selection.takesTab({
    ...child,
    membership: { ...child.membership, parentId: targetId, placement },
  })
    ? from
    : undefined;
}

/** A split-created tear-enabled stack docks the incoming float as a tab. */
export function splitDockingFrom(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  draggingId: NodeId,
  parentId: NodeId,
): LayoutStrategy<unknown, string, unknown> | undefined {
  const { store } = world;
  const parent = store.truth.getNode(parentId);
  if (!parent?.container) return undefined;
  const wrap = readDropConfig(parent.container.config).wrap;
  if (!wrap || store.truth.getNode(draggingId)?.container?.strategyId === wrap.strategyId)
    return undefined;
  const host = focusHost(store, parentId);
  const strategy = host
    ? host.registry.get(wrap.strategyId)
    : (suppliedDrawingStrategy(world, wrap.strategyId) ?? builtInStrategy(wrap.strategyId));
  if (!strategy) return undefined;
  // The new wrapper draws its own layout even where the container it splits flows.
  const { hints: _hints, ...slot } = parent;
  const group = {
    ...slot,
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
  const strategy = drawingStrategyFor(world, parent);
  const float = strategy?.float;
  if (!parent?.container || !strategy || !float) return undefined;
  const options = (parent.container.config ?? {}) as Record<string, unknown>;
  const placement = child.membership?.placement ?? {};
  const item = () => layoutItem(store.truth, child, layoutContextOf(store, parent));
  // An authored desktop icon can have coordinates of its own. A minimized
  // window or an icon with a float size record still owns float placement.
  if (
    placement.icon === true &&
    placement.minimized !== true &&
    hasDesktopLayout(strategy) &&
    !readFloatSizeRecord(placement) &&
    float.floats?.(item(), options) === false
  )
    return undefined;
  return holdsFloat(float, placement, item, options) ? strategy : undefined;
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
  return !stackArrangementFor({ store, getStrategy: world.getStrategy }, parent)?.stack.includes(
    onto,
  );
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
