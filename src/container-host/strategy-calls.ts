import { childToLayoutItem, projectLayoutChildren } from '../layout-node-adapter.js';
import type { Affordance, LayoutEvent, StrategyCommand } from '../layout-types.js';
import type { NodeId } from '../node.js';
import { trace } from '../trace.js';
import { affectsResizeLocked, applyPlacements } from './placement.js';
import {
  currentState,
  type HostState,
  incomingLayoutItem,
  runStrategy,
  visibleItems,
} from './state.js';

/** A held handle can outlive the publication that offered it. */
export function hasLiveReveal(s: HostState, held: Affordance): boolean {
  const node = s.store.getNodeTruth(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (
    s.destroyed ||
    !container ||
    !viewport ||
    node.hints?.render === 'flow' ||
    s.store.isLocked(s.parentId, 'arrange') ||
    !held.reveal
  )
    return false;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return false;
  const { items, hidden } = projectLayoutChildren(
    s.store,
    s.store.getChildrenTruth(s.parentId),
    s.natural,
    s.drag ?? undefined,
  );
  const options = (container.config ?? {}) as Record<string, unknown>;
  const layout = strategy.layout({
    items,
    container: viewport,
    options,
    state: currentState(s, strategy, items, options),
    ...(hidden.length ? { hidden } : {}),
    ...(s.pointer ? { pointer: s.pointer } : {}),
  });
  const reveal = held.reveal;
  return layout.affordances.some(
    (live) =>
      live.id === held.id &&
      live.kind === held.kind &&
      live.reveal?.id === reveal.id &&
      live.reveal.direction === reveal.direction &&
      !affectsResizeLocked(s.store, live.affects),
  );
}

export function cellAt(
  s: HostState,
  point: { x: number; y: number },
  sourceId?: NodeId,
): { col: number; row: number } | undefined {
  const node = s.store.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (!container || !viewport || node.hints?.render === 'flow') return undefined;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.cellAt) return undefined;
  const incoming = sourceId === undefined ? undefined : incomingLayoutItem(s, sourceId);
  const items = visibleItems(s);
  const options = (container.config ?? {}) as Record<string, unknown>;
  return strategy.cellAt({
    items,
    container: viewport,
    options,
    point,
    ...(s.pointer ? { pointer: s.pointer } : {}),
    ...(sourceId !== undefined ? { sourceId } : {}),
    ...(incoming ? { insertItem: incoming } : {}),
    state:
      container.state === undefined ? strategy.initialState?.(items, options) : container.state,
  });
}

export function dispatchAffordance(
  s: HostState,
  input: LayoutEvent,
  written?: Set<NodeId>,
  held?: Set<NodeId>,
): void {
  const event = s.pointer ? { ...input, layoutPointer: s.pointer } : input;
  const node = s.store.getNodeTruth(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (!container || !viewport || node.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return;
  if (s.store.isLocked(s.parentId, 'arrange')) {
    trace('layout', `dispatchAffordance ${s.parentId}: REJECTED (lock.arrange)`);
    return;
  }
  const items = visibleItems(s);
  const options = (container.config ?? {}) as Record<string, unknown>;
  const current = currentState(s, strategy, items, options);
  const currentLayout = runStrategy(s, viewport, strategy, current);
  const aff = currentLayout.affordances.find((a) => a.id === event.affordanceId);
  if (!aff) return;
  if (affectsResizeLocked(s.store, aff.affects)) {
    trace('layout', `dispatchAffordance ${event.affordanceId}: REJECTED (pane lock.resize)`);
    return;
  }
  const proposed = strategy.dispatchAffordance?.({
    event,
    affordance: aff,
    store: s.store,
    parentId: s.parentId,
    container: viewport,
    options,
    items,
    state: current,
  });
  const prepareState = () => {
    if (!strategy.reduce || s.store.isLocked(s.parentId, 'arrange')) return;
    const next = strategy.reduce(current as never, event, {
      container: viewport,
      options,
      items,
      affordance: aff,
    });
    if (next === current) return;
    return () => {
      const live = s.store.getNodeTruth(s.parentId)?.container;
      if (live?.strategyId === container.strategyId && !s.store.isLocked(s.parentId, 'arrange')) {
        s.store.setContainerState(s.parentId, next);
      }
    };
  };
  applyPlacements(
    s,
    proposed ?? [],
    event.affordanceId,
    currentLayout.placements,
    written,
    prepareState,
    held,
  );
}

export function command(s: HostState, cmd: StrategyCommand): void {
  const container = s.store.getNodeTruth(s.parentId)?.container;
  const viewport = s.viewport;
  if (!container || !viewport) return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.command) {
    trace('layout', `command ${cmd.type} on ${s.parentId}: strategy has no command`);
    return;
  }
  if (s.store.isLocked(s.parentId, 'arrange')) {
    trace('layout', `command ${cmd.type} on ${s.parentId}: REJECTED (lock.arrange)`);
    return;
  }
  const items = visibleItems(s, s.store.getChildrenTruth(s.parentId));
  const options = (container.config ?? {}) as Record<string, unknown>;
  const current = currentState(s, strategy, items, options);
  const next = strategy.command(current as never, cmd, { container: viewport, options, items });
  if (next === current) return;
  s.store.setContainerState(s.parentId, next);
}

export function land(s: HostState, ids: NodeId[]): void {
  if (s.destroyed) return;
  const container = s.store.getNodeTruth(s.parentId)?.container;
  if (!container) return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.land) return;
  const arriving = new Set(ids);
  const items = s.store
    .getChildrenTruth(s.parentId)
    .filter((child) => child.lifecycle.state === 'visible' && !arriving.has(child.id))
    .map((child) => childToLayoutItem(s.store, child, s.drag ?? undefined, s.natural));
  const options = (container.config ?? {}) as Record<string, unknown>;
  const current = currentState(s, strategy, items, options);
  const next = strategy.land({
    ids,
    state: current as never,
    store: s.store,
    parentId: s.parentId,
    container: s.viewport,
    options,
    items,
  });
  if (next === current || s.store.isLocked(s.parentId, 'arrange')) return;
  s.store.setContainerState(s.parentId, next);
}

/** Hand the strategy a structural departure so it drops that child's state. */
export function depart(s: HostState, id: NodeId): void {
  const container = s.store.getNodeTruth(s.parentId)?.container;
  if (container?.state === undefined) return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.depart) return;
  const next = strategy.depart(id, container.state);
  if (next !== container.state) s.store.setContainerState(s.parentId, next, { force: true });
}
