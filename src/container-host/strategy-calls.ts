import type { CollapseDrag } from '../collapse.js';
import {
  createDragLog,
  type DragLog,
  logConfig,
  logDragContainer,
  logState,
  mergeDragLog,
  noteDragWrite,
} from '../drag-log.js';
import { reachesLayout } from '../focus/strategy-visibility.js';
import { withPlacement } from '../layout/placement-of.js';
import { type EndpointResize, RESIZE_ENDPOINT } from '../layout/placement-proposal.js';
import { CELL_DROP_ORDER, type CellDropOrder } from '../layout/preview-items.js';
import { isBuryEndpoint } from '../layout/seam-bury.js';
import { unwarpedPlacement } from '../layout/warp.js';
import { layoutInput, layoutItem, layoutRow } from '../layout-node-adapter.js';
import type {
  Affordance,
  DepartureLayout,
  LayoutDropCell,
  LayoutEvent,
  LayoutResult,
  LayoutStrategy,
  Size,
  StrategyCommand,
} from '../layout-types.js';
import type { ContainerCap, Node, NodeId } from '../node.js';
import { sameConfig } from '../same-config.js';
import { coreOf } from '../store/core.js';
import { captureContainerStrategy } from '../store/installation.js';
import { afterCommit, whenTransactionSettles } from '../store/transaction.js';
import {
  capturingTrialInputs,
  readTrialInput,
  readTrialSize,
  recordTrialInput,
} from '../store/trial.js';
import { strategyStateFor } from '../strategy-state.js';
import { trace } from '../trace.js';
import { visibleRect } from '../view.js';
import {
  affectsResizeLocked,
  applyPlacements,
  mutateAffordance,
  writePlacement,
} from './placement.js';
import {
  contextOf,
  currentState,
  type HostState,
  hostOptions,
  hostRow,
  incomingLayoutItem,
} from './state.js';

function renderedChildren(s: HostState) {
  const children = s.store.truth.getChildren(s.parentId);
  return s.includeChild ? children.filter(s.includeChild) : children;
}

function captureHostStrategy(
  s: HostState,
  container: ContainerCap,
  strategy: LayoutStrategy<unknown>,
): () => boolean {
  const read = captureHostInstallation(s, container, strategy);
  return () => {
    const live = read();
    return live !== undefined && Object.is(live.config, container.config);
  };
}

function captureHostInstallation(
  s: HostState,
  container: ContainerCap,
  strategy: LayoutStrategy<unknown>,
) {
  const isInstalled = captureContainerStrategy(s.store, s.parentId);
  return () => {
    const live = s.store.truth.getNode(s.parentId);
    if (
      s.destroyed ||
      live?.hints?.render === 'flow' ||
      s.registry.get(container.strategyId) !== strategy ||
      !isInstalled()
    )
      return undefined;
    return live?.container;
  };
}

/** Store writes made by a hook belong to its result. Adopt its inputs only
 * while the same installation still owns the operation. */
function captureWritingHook(
  s: HostState,
  container: ContainerCap,
  strategy: LayoutStrategy<unknown>,
  requireArrange = false,
) {
  const read = captureHostInstallation(s, container, strategy);
  let baseline = container;
  return {
    isCurrent: () => {
      const live = read();
      return (
        live !== undefined &&
        Object.is(live.config, baseline.config) &&
        (!requireArrange || !s.store.truth.isLocked(s.parentId, 'arrange'))
      );
    },
    orderIsCurrent: () =>
      s.store.truth.getNode(s.parentId)?.container?.childOrder === baseline.childOrder,
    afterHook: () => {
      const live = read();
      if (!live || (requireArrange && s.store.truth.isLocked(s.parentId, 'arrange')))
        return undefined;
      baseline = live;
      return live;
    },
  };
}

/** Keep a desktop's implicit positions when only its paint order changes. */
export function holdRaisedPlacement(
  s: HostState,
  previousOrder: readonly NodeId[],
  force: boolean,
): void {
  const { store, parentId } = s;
  const { context: ctx, viewport, projection } = participantInputs(s);
  const parent = store.truth.getNode(parentId);
  const container = parent?.container;
  if (!viewport || !container || parent?.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  const float = strategy?.float;
  if (!strategy || !float) return;
  const isCurrent = captureHostStrategy(s, container, strategy);
  const order = container.childOrder;
  const isCurrentOrder = () =>
    isCurrent() &&
    (force || !store.truth.isLocked(parentId, 'arrange')) &&
    store.truth.getNode(parentId)?.container?.childOrder === order;
  const children = renderedChildren(s);
  const options = hostOptions(s, strategy, container.config);
  const hasImplicitPosition = (child: Node) => {
    if (float.hasImplicitPosition)
      return float.hasImplicitPosition(layoutItem(store.truth, child, ctx, projection), options);
    const placement = child.membership?.placement;
    return placement === undefined || !float.keys.some((key) => Object.hasOwn(placement, key));
  };
  const hasDesktopPosition = float.keys.includes('x') && float.keys.includes('y');
  const implicit = new Set(
    children
      .filter(
        (child) =>
          (hasDesktopPosition || store.truth.isLocked(child.id, 'move')) &&
          hasImplicitPosition(child),
      )
      .map((child) => child.id),
  );
  if (implicit.size === 0) return;
  const byId = new Map(children.map((child) => [child.id, child]));
  const previous = previousOrder.flatMap((id) => byId.get(id) ?? []);
  const project = (order: typeof children) =>
    layoutRow(store.truth, parentId, ctx, { ...projection, children: order });
  const before = project(previous);
  const input = { container: viewport, options };
  const previousLayout = strategy.layout(
    layoutInput(before, ctx, {
      ...input,
      state: currentState(s, strategy, before.items, options),
    }),
  );
  let { items, hidden } = project(children);
  const initial = currentState(s, strategy, items, options);
  let state = initial;
  const holds = new Map<NodeId, Record<string, unknown>>();
  while (implicit.size > 0) {
    const after = strategy.layout(layoutInput({ items, hidden }, ctx, { ...input, state }));
    let changed = false;
    for (const id of implicit) {
      const prior = previousLayout.placements.get(id);
      const now = after.placements.get(id);
      if (!prior || !now || (prior.x === now.x && prior.y === now.y)) continue;
      implicit.delete(id);
      const incumbent = items.find((item) => item.id === id);
      const held = float.place({
        ...input,
        ...(ctx.pointer ? { pointer: ctx.pointer } : {}),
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
    const child = store.truth.getNode(id);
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

/** The row with the hidden pane `id` back in its slot. */
function withShown(s: HostState, row: ReturnType<typeof layoutRow>, id: NodeId) {
  const at = row.hidden.findIndex((pane) => pane.id === id);
  const node = s.store.truth.getNode(id);
  if (at < 0 || !node) return row;
  const items = [...row.items];
  items.splice(row.hidden[at]!.before, 0, layoutItem(s.store.truth, node, contextOf(s)));
  return {
    items,
    hidden: row.hidden.flatMap((pane, i) =>
      i === at ? [] : [i < at ? pane : { ...pane, before: pane.before + 1 }],
    ),
  };
}

/** A held handle can outlive the publication that offered it. */
function liveAffordance(s: HostState, held: Affordance, revealId?: NodeId): Affordance | undefined {
  const node = s.store.truth.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (
    s.destroyed ||
    !container ||
    !viewport ||
    node.hints?.render === 'flow' ||
    s.store.truth.isLocked(s.parentId, 'arrange')
  )
    return undefined;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return undefined;
  const isCurrent = captureHostStrategy(s, container, strategy);
  const ctx = contextOf(s);
  const options = hostOptions(s, strategy, container.config);
  const layoutOf = (row: ReturnType<typeof layoutRow>) =>
    strategy.layout(
      layoutInput(row, ctx, {
        container: viewport,
        options,
        state: currentState(s, strategy, row.items, options),
      }),
    );
  const row = hostRow(s, s.store.truth);
  const layout = layoutOf(row);
  if (!isCurrent()) return undefined;
  const live = layout.affordances.find(
    (live) =>
      live.id === held.id && live.kind === held.kind && !affectsResizeLocked(s.store, live.affects),
  );
  if (live && revealId !== undefined && row.hidden.some((pane) => pane.id === revealId)) {
    // Lay out with the pane back, and offer the reveal only if that would draw it.
    const { placements } = layoutOf(withShown(s, row, revealId));
    if (!isCurrent() || !placements.has(revealId)) return undefined;
  }
  return live;
}

export function hasLiveReveal(s: HostState, held: Affordance, travel?: number): boolean {
  const reveal = held.reveal;
  if (!reveal) return false;
  const live = liveAffordance(s, held, reveal.id as NodeId);
  return (
    live?.reveal?.id === reveal.id &&
    live.reveal.direction === reveal.direction &&
    (travel === undefined || travel * live.reveal.direction > live.reveal.threshold)
  );
}

export function hasLiveBury(s: HostState, held: Affordance, victim: NodeId): boolean {
  const expected = held.bury;
  if (!expected) return false;
  const live = liveAffordance(s, held);
  if (!live?.bounds) return false;
  const bury = live.bury;
  if (!bury || (bury.action ?? 'destroy') !== (expected.action ?? 'destroy')) return false;
  const { atMin, atMax } = live.bounds;
  if (!isBuryEndpoint(live.bounds, bury, victim)) return false;
  return (
    (atMin && expected.atMin === victim && bury.atMin === victim) ||
    (atMax && expected.atMax === victim && bury.atMax === victim)
  );
}

export function cellAt(
  s: HostState,
  point: { x: number; y: number },
  sourceId?: NodeId,
): LayoutDropCell | null | undefined {
  if (s.destroyed) return undefined;
  const node = s.store.published.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (!container || !viewport || node.hints?.render === 'flow') return undefined;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return undefined;
  if (!strategy.cellAt) return null;
  const { items, hidden } = hostRow(s, s.store.published);
  const incoming =
    sourceId !== undefined && !items.some(({ id }) => id === sourceId)
      ? incomingLayoutItem(s, s.store.published, sourceId)
      : undefined;
  const options = hostOptions(s, strategy, container.config);
  const slots: CellDropOrder | undefined = container.allowsPinning
    ? {
        [CELL_DROP_ORDER]: {
          order: container.childOrder,
          pinned: (id) => s.store.published.getPinnedIndex(id) !== null,
        },
      }
    : undefined;
  return strategy.cellAt({
    ...slots,
    items,
    ...(hidden.length ? { hidden } : {}),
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
  log?: DragLog,
): boolean {
  if (s.destroyed) return false;
  const node = s.store.truth.getNode(s.parentId);
  const container = node?.container;
  const viewport = s.viewport;
  if (!container || !viewport || node.hints?.render === 'flow') return false;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy) return false;
  let event: LayoutEvent = {
    ...input,
    ...(s.pointer ? { layoutPointer: s.pointer } : {}),
    ...(input.kind === 'drag'
      ? { layoutViewport: visibleRect(s.scroll, s.view, viewport, s.clip) }
      : {}),
  };
  const { isCurrent, orderIsCurrent, afterHook } = captureWritingHook(s, container, strategy, true);
  const { pointer, drag, view, scroll, clip } = s;
  const fresh = () =>
    s.viewport === viewport &&
    s.pointer === pointer &&
    s.drag === drag &&
    s.view === view &&
    s.scroll === scroll &&
    s.clip === clip &&
    orderIsCurrent();
  if (s.store.truth.isLocked(s.parentId, 'arrange')) {
    trace('layout', `dispatchAffordance ${s.parentId}: REJECTED (lock.arrange)`);
    return false;
  }
  const c = coreOf(s.store);
  let permit = permits;
  let approved: Affordance | undefined;
  let beforeHook = container;
  let row: ReturnType<typeof hostRow>;
  let options: ReturnType<typeof hostOptions>;
  let current: unknown;
  let currentLayout: LayoutResult<NodeId, unknown>;
  let aff: Affordance | undefined;
  for (;;) {
    row = hostRow(s, s.store.truth);
    options = hostOptions(s, strategy, container.config);
    current = currentState(s, strategy, row.items, options);
    currentLayout = strategy.layout(
      layoutInput(row, contextOf(s), { container: viewport, options, state: current }),
    ) as LayoutResult<NodeId, unknown>;
    aff = currentLayout.affordances.find((a) => a.id === event.affordanceId);
    if (!isCurrent()) return false;
    if (!permit) {
      if (
        approved &&
        (!aff ||
          aff.kind !== approved.kind ||
          aff.childId !== approved.childId ||
          aff.affects?.length !== approved.affects?.length ||
          aff.affects?.some((id, index) => id !== approved.affects?.[index]))
      )
        return false;
      break;
    }
    const version = c.version;
    const inputs = s.inputs;
    if (!permit(aff) || !isCurrent() || !fresh()) return false;
    if (version === c.version && inputs === s.inputs) break;
    if (!aff) return false;
    approved = aff;
    beforeHook = s.store.truth.getNode(s.parentId)?.container ?? container;
    permit = undefined;
  }
  const { items, hidden } = row;
  if (!aff || !fresh()) return false;
  if (aff.kind === 'click' && event.kind !== 'click') return false;
  if (/^(drag|resize)-(x|y|xy)$/.test(aff.kind) && event.kind !== 'drag') return false;
  if (affectsResizeLocked(s.store, aff.affects)) {
    trace('layout', `dispatchAffordance ${event.affordanceId}: REJECTED (pane lock.resize)`);
    return false;
  }
  const endpoint = (input as EndpointResize)[RESIZE_ENDPOINT];
  if (endpoint) {
    const bounds = aff.bounds;
    if (!bounds) return false;
    const end = endpoint === 'min' ? bounds.valueMin : bounds.valueMax;
    const delta = end - bounds.valueNow;
    if (!Number.isFinite(delta) || delta === 0) return false;
    event = {
      ...event,
      payload: bounds.orientation === 'horizontal' ? { dx: delta, dy: 0 } : { dx: 0, dy: delta },
    };
  }
  const currentWrites = written && new Set<NodeId>();
  const currentHolds = held && new Set<NodeId>();
  const step = log && createDragLog();
  let handOff: (() => void) | undefined;
  const changed = mutateAffordance(c, () => {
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
    // Track a synchronous strategy's own config and state writes separately from pane
    // placements. The placement log is also used to restore hidden panes.
    const updated = afterHook();
    if (!updated) return false;
    const { config, state } = updated;
    const configChanged = !Object.is(config, beforeHook.config);
    if (step && configChanged) logConfig(step, beforeHook.config, config);
    const reduce = strategy.reduce?.bind(strategy);
    let stateChanged = !Object.is(state, beforeHook.state);
    if (step && stateChanged) logState(step, beforeHook.state, state);
    if (step && (configChanged || stateChanged)) logDragContainer(step, s.store, node);
    const prepareState = () => {
      if (!reduce || !isCurrent()) return;
      const read = () => s.store.truth.getContainerState(s.parentId);
      const reduceWith = (state: unknown) =>
        reduce(state, event, {
          container: viewport,
          options,
          items,
          affordance: aff,
          ...(hidden.length ? { hidden } : {}),
        });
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
          s.store.setContainerState(s.parentId, final, s.stateWrites?.forced ?? FORCE_STATE_WRITE);
          stateChanged = true;
          if (step) {
            logDragContainer(step, s.store, node);
            logState(step, live, final);
          }
        }
      };
    };
    handOff = applyPlacements(
      s,
      proposed ?? [],
      event.affordanceId,
      (id) => unwarpedPlacement(currentLayout, id),
      isCurrent,
      fresh,
      currentWrites,
      prepareState,
      currentHolds,
      step,
    );
    if (written && currentWrites)
      for (const id of currentWrites) noteDragWrite(s.store, written, id);
    if (held && currentHolds) for (const id of currentHolds) noteDragWrite(s.store, held, id);
    if (log && step) mergeDragLog(log, step, s.store);
    return configChanged || stateChanged;
  });
  if (changed === undefined) return false;
  if (handOff) afterCommit(c, 'node.placementChanged', handOff);
  if (
    onDispatched &&
    (!c.transaction ||
      !whenTransactionSettles(s.store, (stood) => {
        if (stood) onDispatched(aff);
      }))
  )
    onDispatched(aff);
  return changed;
}

const FORCE_STATE_WRITE = { force: true };

export function command(s: HostState, cmd: StrategyCommand): void {
  const parent = s.store.truth.getNode(s.parentId);
  const container = parent?.container;
  const viewport = s.viewport;
  if (s.destroyed || !container || !viewport || parent.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.command) {
    trace('layout', `command ${cmd.type} on ${s.parentId}: strategy has no command`);
    return;
  }
  if (s.store.truth.isLocked(s.parentId, 'arrange')) {
    trace('layout', `command ${cmd.type} on ${s.parentId}: REJECTED (lock.arrange)`);
    return;
  }
  const { items, hidden } = hostRow(s, s.store.truth);
  const options = hostOptions(s, strategy, container.config);
  const current = currentState(s, strategy, items, options);
  const installed = captureHostInstallation(s, container, strategy);
  const next = strategy.command(current as never, cmd, {
    container: viewport,
    options,
    items,
    ...(s.pointer ? { pointer: s.pointer } : {}),
    ...(hidden.length ? { hidden } : {}),
  });
  if (next === current) return;
  if (!installed()) {
    trace('layout', `command ${cmd.type} on ${s.parentId}: strategy replaced`);
    return;
  }
  s.store.setContainerState(s.parentId, next, s.stateWrites?.normal);
}

function trialDrag(s: HostState): CollapseDrag | undefined {
  const drag = s.drag;
  if (!s.store.collapsePolicy) return drag ?? undefined;
  const ids = drag && [...drag.ids];
  recordTrialInput(s.store, () => {
    const current = s.drag?.ids;
    return ids === null
      ? current === undefined
      : current?.length === ids.length && ids.every((id, index) => current[index] === id);
  });
  if (!drag) return undefined;
  return {
    ids: drag.ids,
    accepts(id) {
      const accepted = drag.accepts(id);
      recordTrialInput(s.store, () => s.drag?.accepts(id) === accepted);
      return accepted;
    },
  };
}

/** The host inputs read by a structural hook, including those outside the store snapshot. */
function participantInputs(s: HostState) {
  const context = contextOf(s);
  if (!capturingTrialInputs(s.store)) return { context, viewport: s.viewport };
  const { x, y } = context.pointer ?? {};
  recordTrialInput(s.store, () => s.pointer?.x === x && s.pointer?.y === y);
  context.drag = trialDrag(s);
  return {
    context,
    viewport: readTrialSize(s.store, () => (s.destroyed ? undefined : s.viewport)),
    projection: { readNatural: (read: () => Size | undefined) => readTrialSize(s.store, read) },
  };
}

export function land(s: HostState, ids: NodeId[], promotedId: NodeId | undefined): void {
  if (s.destroyed) return;
  const parent = s.store.truth.getNode(s.parentId);
  const container = parent?.container;
  if (!container || parent.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.land) return;
  const { isCurrent, orderIsCurrent, afterHook } = captureWritingHook(s, container, strategy);
  const { context, viewport, projection } = participantInputs(s);
  const arriving = new Set(ids);
  const residents = s.store.truth
    .getChildren(s.parentId)
    .filter((child) => !arriving.has(child.id));
  const { items, hidden } = layoutRow(
    s.store.truth,
    s.parentId,
    {
      ...context,
      includeChild: (child) => reachesLayout(s.store, parent, child),
    },
    { ...projection, children: residents },
  );
  const options = hostOptions(s, strategy, container.config);
  const current = currentState(s, strategy, items, options);
  if (!isCurrent() || !orderIsCurrent()) return;
  const next = strategy.land({
    ids,
    ...(promotedId !== undefined ? { promotedId } : {}),
    state: current as never,
    store: s.store,
    parentId: s.parentId,
    container: viewport ?? null,
    options,
    items,
    ...(context.pointer ? { pointer: context.pointer } : {}),
    ...(hidden.length ? { hidden } : {}),
  });
  if (next === current || !afterHook()) return;
  if (s.store.truth.isLocked(s.parentId, 'arrange')) {
    trace('layout', `landing in ${s.parentId}: state ignored (lock.arrange)`);
    return;
  }
  s.store.setContainerState(s.parentId, next, s.stateWrites?.normal);
}

export function departureLayout(s: HostState): DepartureLayout | undefined {
  const parent = s.store.truth.getNode(s.parentId);
  const container = parent?.container;
  if (!container || container.state === undefined || parent.hints?.render === 'flow') return;
  const { context, viewport, projection } = participantInputs(s);
  if (!viewport) return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.depart) return;
  const { items, hidden } = layoutRow(s.store.truth, s.parentId, context, projection);
  const readViewport = () => visibleRect(s.scroll, s.view, s.viewport, s.clip);
  const layoutViewport = readTrialInput(s.store, readViewport(), readViewport, sameConfig);
  return {
    container: viewport,
    layoutViewport,
    options: hostOptions(s, strategy, container.config),
    items,
    ...(context.pointer ? { pointer: context.pointer } : {}),
    ...(hidden.length ? { hidden } : {}),
  };
}

/** Hand the strategy a structural departure so it drops that child's state. */
export function depart(s: HostState, id: NodeId, context?: DepartureLayout): true | undefined {
  if (s.destroyed) return;
  const parent = s.store.truth.getNode(s.parentId);
  const container = parent?.container;
  if (container?.state === undefined || parent?.hints?.render === 'flow') return;
  const strategy = s.registry.get(container.strategyId);
  if (!strategy?.depart) return;
  const installed = captureHostInstallation(s, container, strategy);
  const next = strategy.depart(id, container.state, context);
  if (next === container.state) return true;
  if (!installed()) {
    trace('layout', `departure from ${s.parentId}: strategy replaced`);
    return;
  }
  s.store.setContainerState(s.parentId, next, s.stateWrites?.forced ?? FORCE_STATE_WRITE);
  return true;
}
