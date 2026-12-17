import { resolveLiveCollapse } from '../collapse.js';
import { readCount } from '../layout/capacity.js';
import { withPlacement } from '../layout/placement-of.js';
import type { StripConfig } from '../layout/strip/config.js';
import { placedOf } from '../layout/strip/placed.js';
import { unwarpedPlacement } from '../layout/warp.js';
import { layoutItemFor, nodeToLayoutItem, projectLayoutChildren } from '../layout-node-adapter.js';
import { liveLayoutTree, publishedTree } from '../layout-tree.js';
import type {
  Affordance,
  LayoutCell,
  LayoutEvent,
  LayoutResult,
  LayoutStrategy,
  StrategyCommand,
} from '../layout-types.js';
import type { ContainerCap, Node, NodeId } from '../node.js';
import { captureContainerStrategy } from '../store/container.js';
import { readTrialSize } from '../store/trial.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import { toLayoutScroll } from '../view.js';
import { affectsResizeLocked, applyPlacements, writePlacement } from './placement.js';
import {
  currentState,
  type HostState,
  hostOptions,
  incomingLayoutItem,
  visibleItems,
} from './state.js';

function renderedChildren(s: HostState) {
  const children = s.store.getChildrenTruth(s.parentId);
  return s.includeChild ? children.filter(s.includeChild) : children;
}

function captureHostStrategy(
  s: HostState,
  container: ContainerCap,
  strategy: LayoutStrategy<unknown>,
): () => boolean {
  const isInstalled = captureContainerStrategy(s.store, s.parentId);
  return () => {
    const live = s.store.getNodeTruth(s.parentId);
    return (
      !s.destroyed &&
      isInstalled() &&
      live?.hints?.render !== 'flow' &&
      Object.is(live?.container?.config, container.config) &&
      s.registry.get(container.strategyId) === strategy
    );
  };
}

/** Keep a desktop's implicit positions when only its paint order changes. */
export function holdRaisedPlacement(
  s: HostState,
  previousOrder: readonly NodeId[],
  force: boolean,
): void {
  const { store, parentId, viewport } = s;
  const parent = store.getNodeTruth(parentId);
  const container = parent?.container;
  if (!viewport || !container || parent?.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  const float = strategy?.float;
  if (!strategy || !float) return;
  const isCurrent = captureHostStrategy(s, container, strategy);
  const order = container.childOrder;
  const isCurrentOrder = () =>
    isCurrent() &&
    (force || !store.isLocked(parentId, 'arrange')) &&
    store.getNodeTruth(parentId)?.container?.childOrder === order;
  const children = renderedChildren(s);
  const options = hostOptions(s, strategy, container.config);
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
    projectLayoutChildren(
      publishedTree(store),
      order,
      s.natural,
      s.drag ?? undefined,
      resolveLiveCollapse,
    );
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
  for (const [id, placement] of holds) {
    if (!isCurrentOrder()) return;
    const child = store.getNodeTruth(id);
    if (
      child?.lifecycle === byId.get(id)?.lifecycle &&
      child?.membership?.parentId === parentId &&
      hasImplicitPosition(child) &&
      isCurrentOrder()
    ) {
      writePlacement(s, id, placement, 'raise', { force: true });
    }
  }
  if (state !== initial && isCurrentOrder()) {
    store.setContainerState(parentId, state, { force: true });
  }
}

/** A held handle can outlive the publication that offered it. */
function liveAffordance(s: HostState, held: Affordance, revealId?: NodeId): Affordance | undefined {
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
  const isCurrent = captureHostStrategy(s, container, strategy);
  const { items, hidden } = projectLayoutChildren(
    liveLayoutTree(s.store),
    renderedChildren(s),
    s.natural,
    s.drag ?? undefined,
    resolveLiveCollapse,
  );
  const options = hostOptions(s, strategy, container.config);
  const layout = strategy.layout({
    items,
    container: viewport,
    options,
    state: currentState(s, strategy, items, options),
    ...(hidden.length ? { hidden } : {}),
    ...(s.pointer ? { pointer: s.pointer } : {}),
  });
  if (!isCurrent()) return undefined;
  const live = layout.affordances.find(
    (live) =>
      live.id === held.id && live.kind === held.kind && !affectsResizeLocked(s.store, live.affects),
  );
  if (live && revealId !== undefined && strategy.name === 'strip') {
    const cfg = options as StripConfig;
    if (cfg.overflowMode === 'unplaced' || readCount(cfg.maxItems) !== undefined) {
      const victim = s.store.getNodeTruth(revealId);
      const slot = hidden.find((pane) => pane.id === revealId);
      if (!victim || !slot) return undefined;
      const row = [...items];
      row.splice(
        slot.before,
        0,
        layoutItemFor(liveLayoutTree(s.store), victim, s.drag ?? undefined, s.natural),
      );
      const axis = cfg.axis ?? 'x';
      if (
        !placedOf(row, cfg, axis, axis === 'x' ? viewport.w : viewport.h).placed.some(
          (pane) => pane.id === revealId,
        )
      )
        return undefined;
    }
  }
  return live;
}

export function hasLiveReveal(s: HostState, held: Affordance): boolean {
  const reveal = held.reveal;
  if (!reveal) return false;
  const live = liveAffordance(s, held, reveal.id as NodeId);
  return live?.reveal?.id === reveal.id && live.reveal.direction === reveal.direction;
}

export function hasLiveBury(s: HostState, held: Affordance, victim: NodeId): boolean {
  const expected = held.bury;
  if (!expected) return false;
  const live = liveAffordance(s, held);
  if (!live?.bounds) return false;
  const bury = live.bury;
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
): LayoutCell | null | undefined {
  const node = s.store.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (!container || !viewport || node.hints?.render === 'flow') return undefined;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.cellAt) return undefined;
  const incoming = sourceId === undefined ? undefined : incomingLayoutItem(s, sourceId);
  const items = visibleItems(s);
  const options = hostOptions(s, strategy, container.config);
  return strategy.cellAt({
    items,
    container: viewport,
    options,
    point,
    ...(s.pointer ? { pointer: s.pointer } : {}),
    ...(sourceId !== undefined ? { sourceId } : {}),
    ...(incoming ? { insertItem: incoming } : {}),
    state: strategyStateFor(container, strategy, items, options),
  });
}

export function dispatchAffordance(
  s: HostState,
  input: LayoutEvent,
  written?: Set<NodeId>,
  held?: Set<NodeId>,
  permits?: (live: Affordance | undefined) => boolean,
  onDispatched?: (live: Affordance) => void,
): boolean {
  if (s.destroyed) return false;
  const node = s.store.getNodeTruth(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (!container || !viewport || node.hints?.render === 'flow') return false;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return false;
  const event: LayoutEvent = {
    ...input,
    ...(s.pointer ? { layoutPointer: s.pointer } : {}),
    ...(input.kind === 'drag'
      ? { layoutViewport: { ...viewport, ...toLayoutScroll(s.scroll, s.view) } }
      : {}),
  };
  const isCurrent = captureHostStrategy(s, container, strategy);
  const { pointer, drag, view, scroll } = s;
  const fresh = () =>
    s.viewport === viewport &&
    s.pointer === pointer &&
    s.drag === drag &&
    s.view === view &&
    s.scroll === scroll &&
    s.store.getNodeTruth(s.parentId)?.container?.childOrder === container.childOrder;
  if (s.store.isLocked(s.parentId, 'arrange')) {
    trace('layout', `dispatchAffordance ${s.parentId}: REJECTED (lock.arrange)`);
    return false;
  }
  const { items, hidden } = projectLayoutChildren(
    liveLayoutTree(s.store),
    renderedChildren(s),
    s.natural,
    s.drag ?? undefined,
    resolveLiveCollapse,
  );
  const options = hostOptions(s, strategy, container.config);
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
  if (!isCurrent() || (permits && !permits(aff)) || !aff) return false;
  if (aff.kind === 'click' && event.kind !== 'click') return false;
  if (/^(drag|resize)-(x|y|xy)$/.test(aff.kind) && event.kind !== 'drag') return false;
  if (affectsResizeLocked(s.store, aff.affects)) {
    trace('layout', `dispatchAffordance ${event.affordanceId}: REJECTED (pane lock.resize)`);
    return false;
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
  // Track a synchronous strategy's own config writes separately from pane
  // placements. The placement log is also used to restore hidden panes.
  const currentNode = s.store.getNodeTruth(s.parentId);
  const configChanged =
    currentNode?.lifecycle === node.lifecycle &&
    currentNode?.container?.strategyId === container.strategyId &&
    !Object.is(currentNode.container.config, container.config);
  const reduce = strategy.reduce?.bind(strategy);
  let stateChanged = false;
  const prepareState = () => {
    if (!reduce || !isCurrent() || s.store.isLocked(s.parentId, 'arrange')) return;
    const read = () => s.store.getContainerState(s.parentId);
    const reduceWith = (state: unknown) =>
      reduce(state, event, { container: viewport, options, items, affordance: aff });
    const start = read();
    const base = start === undefined ? current : start;
    const next = reduceWith(base);
    if (next === base) return;
    return () => {
      if (!isCurrent()) return;
      const live = read();
      const before = live === undefined ? current : live;
      const final = live === start ? next : reduceWith(before);
      if (final !== before && isCurrent()) {
        s.store.setContainerState(s.parentId, final, { force: true });
        stateChanged = true;
      }
    };
  };
  applyPlacements(
    s,
    proposed ?? [],
    event.affordanceId,
    (id) => unwarpedPlacement(currentLayout, id),
    isCurrent,
    fresh,
    written,
    prepareState,
    held,
  );
  onDispatched?.(aff);
  return configChanged || stateChanged;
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
  const items = visibleItems(s, s.store.getChildrenTruth(s.parentId), resolveLiveCollapse);
  const options = hostOptions(s, strategy, container.config);
  const current = currentState(s, strategy, items, options);
  const next = strategy.command(current as never, cmd, { container: viewport, options, items });
  if (next === current) return;
  s.store.setContainerState(s.parentId, next);
}

export function land(
  s: HostState,
  ids: NodeId[],
  promotedId: NodeId | undefined,
  includes: (child: Node) => boolean,
): void {
  if (s.destroyed) return;
  const parent = s.store.getNodeTruth(s.parentId);
  const container = parent?.container;
  if (!container || parent.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.land) return;
  const isCurrent = captureHostStrategy(s, container, strategy);
  const arriving = new Set(ids);
  const residents = s.store.getChildrenTruth(s.parentId).filter((child) => !arriving.has(child.id));
  const items = visibleItems(s, residents, resolveLiveCollapse, includes, (read) =>
    readTrialSize(s.store, read),
  );
  const options = hostOptions(s, strategy, container.config);
  const current = currentState(s, strategy, items, options);
  const next = strategy.land({
    ids,
    ...(promotedId !== undefined ? { promotedId } : {}),
    state: current as never,
    store: s.store,
    parentId: s.parentId,
    container: readTrialSize(s.store, () => (s.destroyed ? undefined : s.viewport)) ?? null,
    options,
    items,
  });
  if (next === current || !isCurrent() || s.store.isLocked(s.parentId, 'arrange')) return;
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
