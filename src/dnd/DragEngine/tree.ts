import { readDropConfig } from '../../container-config.js';
import { arrangementOf, effectiveStack } from '../../focus/arrangement.js';
import {
  focusHost,
  focusLayoutInputs,
  layoutStrategyFor,
  noteHeadlessStrategy,
} from '../../focus/strategy-visibility.js';
import { stackStrategy } from '../../layout/stack.js';
import { layoutContextOf, layoutItem, layoutRow } from '../../layout-node-adapter.js';
import type { LayoutStrategy } from '../../layout-types.js';
import type { Node, NodeId } from '../../node.js';
import { strategyOptions } from '../../same-config.js';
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
  world?: Pick<DropWorld, 'store' | 'getStrategy' | 'readCollapseDrag'>,
): boolean {
  let child = store.truth.getNode(id);
  if (!child || child.lifecycle.state === 'hidden' || child.lifecycle.state === 'destroyed')
    return false;
  while (child.membership) {
    const parent = store.truth.getNode(child.membership.parentId);
    if (!parent || parent.lifecycle.state === 'hidden' || parent.lifecycle.state === 'destroyed') {
      return false;
    }
    if (world && !branchShown(world, parent, child)) return false;
    child = parent;
  }
  return true;
}

/** Ask the stack's complete strategy, so the current page and floating panes count. */
function branchShown(
  world: Pick<DropWorld, 'store' | 'getStrategy' | 'readCollapseDrag'>,
  parent: Node,
  child: Node,
): boolean {
  const { store } = world;
  const arranged = stackArrangementFor(world, parent);
  if (!arranged) return true;
  const { stack, strategy } = arranged;
  const { host, noted, viewport, natural, includeChild, pointer } = focusLayoutInputs(
    store,
    parent,
  );
  if (includeChild?.(child) === false) return false;
  const { items } = layoutRow(store.truth, parent.id, {
    natural,
    drag: world.readCollapseDrag?.() ?? host?.drag(),
    includeChild,
    pointer,
  });
  // A registered headless target can mount before its stack first shows a tab.
  if (items.length === 0) return true;
  const options = strategyOptions(parent.container?.config);
  const stored = store.truth.getContainerState(parent.id);
  const state = noted && Object.is(noted.storedState, stored) ? noted.state : stored;
  if (strategy.shownChildren) {
    const shown = strategy.shownChildren({
      items,
      state: state ?? strategy.initialState?.(items, options),
      options,
      ...(viewport ? { container: viewport } : {}),
      ...(pointer ? { pointer } : {}),
    });
    return shown?.includes(child.id) ?? true;
  }
  const tabs = stack.items(items);
  const tiled = tabs.some(({ id }) => id === child.id);
  const shown = stackStrategy.shownChildren?.({
    items: tabs,
    state: undefined,
    options: stack.options,
  });
  return !tiled || shown?.includes(child.id) !== false;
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
  return node && layoutStrategyFor(store, node, undefined, getStrategy);
}

export function dropStackSelection(world: Pick<DropWorld, 'store' | 'getStrategy'>, stack: Node) {
  return stackArrangementFor(world, stack)?.stack;
}

/** The strategy `world` supplies for an unhosted `parent`, when it defines an
 *  arrangement. A headless lookup can supply admission alone. */
function suppliedArrangement(world: Pick<DropWorld, 'store' | 'getStrategy'>, parent: Node) {
  const { container } = parent;
  const supplied = container && world.getStrategy?.(container.strategyId);
  return supplied && arrangementOf(world.store.truth, parent, container.config, supplied)
    ? supplied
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
  const supplied = suppliedArrangement(world, parent);
  if (supplied) noteHeadlessStrategy(store, parent, supplied);
}

/** `parent`'s stack and the strategy that draws it, when its layout is one. */
function stackArrangementFor(world: Pick<DropWorld, 'store' | 'getStrategy'>, parent: Node) {
  const { store } = world;
  const config = parent.container?.config;
  const strategy = layoutStrategyFor(store, parent, undefined, () =>
    suppliedArrangement(world, parent),
  );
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
