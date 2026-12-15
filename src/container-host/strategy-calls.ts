import { withPlacement } from '../layout/placement-of.js';
import { buryOf } from '../layout/seam-bury.js';
import { nodeToLayoutItem, projectLayoutChildren } from '../layout-node-adapter.js';
import type {
  Affordance,
  LayoutCell,
  LayoutEvent,
  LayoutResult,
  StrategyCommand,
} from '../layout-types.js';
import type { Node, NodeId } from '../node.js';
import { trace } from '../trace.js';
import { affectsResizeLocked, applyPlacements } from './placement.js';
import { currentState, type HostState, incomingLayoutItem, visibleItems } from './state.js';

function renderedChildren(s: HostState) {
  const children = s.store.getChildrenTruth(s.parentId);
  return s.includeChild ? children.filter(s.includeChild) : children;
}

/** Keep a desktop's implicit positions when only its paint order changes. */
export function holdRaisedPlacement(s: HostState, previousOrder: readonly NodeId[]): void {
  const { store, parentId, viewport } = s;
  const parent = store.getNodeTruth(parentId);
  const container = parent?.container;
  if (!viewport || !container || parent?.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  const float = strategy?.float;
  if (!strategy || !float) return;
  const children = renderedChildren(s);
  const options = (container.config ?? {}) as Record<string, unknown>;
  const hasImplicitPosition = (child: Node) => {
    if (float.hasImplicitPosition)
      return float.hasImplicitPosition(nodeToLayoutItem(child), options);
    const placement = child.membership?.placement;
    return placement === undefined || !float.keys.some((key) => Object.hasOwn(placement, key));
  };
  const hasDesktopPosition = float.keys.includes('x') && float.keys.includes('y');
  const implicit = new Set(
    children
      .filter(
        (child) =>
          (hasDesktopPosition || store.isLocked(child.id, 'move')) && hasImplicitPosition(child),
      )
      .map((child) => child.id),
  );
  if (implicit.size === 0) return;
  const byId = new Map(children.map((child) => [child.id, child]));
  const previous = previousOrder.flatMap((id) => byId.get(id) ?? []);
  const project = (order: typeof children) =>
    projectLayoutChildren(store, order, s.natural, s.drag ?? undefined);
  const before = project(previous);
  const context = { container: viewport, options, ...(s.pointer ? { pointer: s.pointer } : {}) };
  const previousLayout = strategy.layout({
    ...context,
    ...before,
    state: currentState(s, strategy, before.items, options),
  });
  let { items, hidden } = project(children);
  const initial = currentState(s, strategy, items, options);
  let state = initial;
  const holds = new Map<NodeId, Record<string, unknown>>();
  while (implicit.size > 0) {
    const after = strategy.layout({ ...context, items, hidden, state });
    let changed = false;
    for (const id of implicit) {
      const prior = previousLayout.placements.get(id);
      const now = after.placements.get(id);
      if (!prior || !now || (prior.x === now.x && prior.y === now.y)) continue;
      implicit.delete(id);
      const incumbent = items.find((item) => item.id === id);
      const held = float.place({
        ...context,
        id,
        at: prior,
        state,
        items: items.filter((item) => item.id !== id),
        ...(incumbent ? { incumbent } : {}),
      });
      holds.set(id, held.placement);
      items = items.map((item) => (item.id === id ? withPlacement(item, held.placement) : item));
      if (held.state !== undefined) state = held.state;
      changed = true;
    }
    // Holding one cascade slot can displace a pane the reorder itself did not.
    if (!changed) break;
  }
  const order = container.childOrder;
  for (const [id, placement] of holds) {
    if (store.getNodeTruth(parentId)?.container?.childOrder !== order) return;
    const child = store.getNodeTruth(id);
    if (
      child?.lifecycle === byId.get(id)?.lifecycle &&
      child?.membership?.parentId === parentId &&
      hasImplicitPosition(child)
    ) {
      store.patchPlacement(id, placement, { force: true });
    }
  }
  if (state !== initial && store.getNodeTruth(parentId)?.container?.childOrder === order) {
    store.setContainerState(parentId, state, { force: true });
  }
}

/** A held handle can outlive the publication that offered it. */
function liveAffordance(s: HostState, held: Affordance): Affordance | undefined {
  const node = s.store.getNodeTruth(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (
    s.destroyed ||
    !container ||
    !viewport ||
    node.hints?.render === 'flow' ||
    s.store.isLocked(s.parentId, 'arrange')
  )
    return undefined;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return undefined;
  const { items, hidden } = projectLayoutChildren(
    s.store,
    renderedChildren(s),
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
  return layout.affordances.find(
    (live) =>
      live.id === held.id && live.kind === held.kind && !affectsResizeLocked(s.store, live.affects),
  );
}

export function hasLiveReveal(s: HostState, held: Affordance): boolean {
  const reveal = held.reveal;
  if (!reveal) return false;
  const live = liveAffordance(s, held);
  return live?.reveal?.id === reveal.id && live.reveal.direction === reveal.direction;
}

export function hasLiveBury(s: HostState, held: Affordance, victim: NodeId): boolean {
  const expected = buryOf(held);
  if (!expected) return false;
  const live = liveAffordance(s, held);
  if (!live?.bounds) return false;
  const bury = buryOf(live);
  if (!bury || (bury.action ?? 'destroy') !== (expected.action ?? 'destroy')) return false;
  const { atMin, atMax } = live.bounds;
  if (atMin && atMax) return false;
  return (
    (atMin && expected.atMin === victim && bury.atMin === victim) ||
    (atMax && expected.atMax === victim && bury.atMax === victim)
  );
}

export function cellAt(
  s: HostState,
  point: { x: number; y: number },
  sourceId?: NodeId,
): LayoutCell | undefined {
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
  permits?: (live: Affordance | undefined) => boolean,
): void {
  if (s.destroyed) return;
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
  const { items, hidden } = projectLayoutChildren(
    s.store,
    renderedChildren(s),
    s.natural,
    s.drag ?? undefined,
  );
  const options = (container.config ?? {}) as Record<string, unknown>;
  const current = currentState(s, strategy, items, options);
  const currentLayout = strategy.layout({
    items,
    container: viewport,
    options,
    state: current,
    ...(hidden.length ? { hidden } : {}),
    ...(s.pointer ? { pointer: s.pointer } : {}),
  }) as LayoutResult<NodeId, unknown>;
  const aff = currentLayout.affordances.find((a) => a.id === event.affordanceId);
  if (s.destroyed || (permits && !permits(aff)) || !aff) return;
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
    ...(hidden.length ? { hidden } : {}),
    state: current,
  });
  const isCurrent = () => {
    const live = s.store.getNodeTruth(s.parentId);
    return (
      live?.lifecycle === node.lifecycle &&
      live.container?.strategyId === container.strategyId &&
      live.hints?.render !== 'flow' &&
      s.registry.get(container.strategyId) === strategy
    );
  };
  const prepareState = () => {
    if (!strategy.reduce || !isCurrent() || s.store.isLocked(s.parentId, 'arrange')) return;
    const next = strategy.reduce(current as never, event, {
      container: viewport,
      options,
      items,
      affordance: aff,
    });
    if (next === current) return;
    return () => {
      if (isCurrent() && !s.store.isLocked(s.parentId, 'arrange')) {
        s.store.setContainerState(s.parentId, next);
      }
    };
  };
  applyPlacements(
    s,
    proposed ?? [],
    event.affordanceId,
    currentLayout.placements,
    isCurrent,
    written,
    prepareState,
    held,
  );
}

export function command(s: HostState, cmd: StrategyCommand): void {
  const parent = s.store.getNodeTruth(s.parentId);
  const container = parent?.container;
  const viewport = s.viewport;
  if (s.destroyed || !container || !viewport || parent.hints?.render === 'flow') return;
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
  const parent = s.store.getNodeTruth(s.parentId);
  const container = parent?.container;
  if (!container || parent.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.land) return;
  const arriving = new Set(ids);
  const residents = s.store.getChildrenTruth(s.parentId).filter((child) => !arriving.has(child.id));
  const items = visibleItems(s, residents);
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
  if (s.destroyed) return;
  const container = s.store.getNodeTruth(s.parentId)?.container;
  if (container?.state === undefined) return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.depart) return;
  const next = strategy.depart(id, container.state);
  if (next !== container.state) s.store.setContainerState(s.parentId, next, { force: true });
}
