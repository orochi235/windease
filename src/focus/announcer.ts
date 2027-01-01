import { machineIdentity } from '../fsm.js';
import type { Node, NodeId } from '../node.js';
import { captureOutgoingLayouts, ENTERABLE, firstRefused } from '../showing.js';
import { historyOperationOf, watchCommittedHistory, watchStoreChanges } from '../store/changes.js';
import {
  beforeStrategyChange,
  departureOf,
  focusBeforeReorder,
  moveOriginOf,
  previousOrderOfReorder,
  previousPeersOfReorder,
  reorderWasRaise,
} from '../store/events.js';
import type { Store, StoreEvents } from '../store/index.js';
import { trace } from '../trace.js';
import { reachableArrivals, reorderedPeers } from './announced-order.js';
import { accessibleName } from './name.js';
import {
  type ArrangementChanges,
  carryUndrawnChanges,
  clearUndrawnChanges,
  createUndrawnChanges,
  type PreviousFrame,
  previousArrangement,
  type UndrawnChanges,
  undrawnGeometry,
} from './revealed.js';
import { isWithin } from './successor.js';
import type { FocusAdapter, GeometrySource } from './types.js';

const DEPARTURE: Record<'destroyed' | 'hidden', string> = {
  destroyed: 'closed',
  hidden: 'hidden',
};

function isFocusInside(store: Store, id: NodeId): boolean {
  const focused = store.truth.focusedId;
  return focused !== null && isWithin(store.truth, focused, id);
}

/** Whether the focused branch is on screen. */
function shownBranch(
  store: Store,
  id: NodeId,
  geometry: GeometrySource | undefined,
  undrawn: UndrawnChanges,
): boolean {
  const navigation = { drag: geometry?.activeDrag?.() };
  const query = geometry && {
    view: store.truth,
    geometry: undrawnGeometry(store, geometry, undrawn),
    drag: navigation.drag,
    requireCurrentForUnknown: true,
  };
  return firstRefused(store.truth, id, ENTERABLE, { navigation }, query) === null;
}

function describePosition(order: readonly NodeId[], id: NodeId): string {
  return `position ${order.indexOf(id) + 1} of ${order.length}`;
}

/**
 * Speaks the structural changes that move no focus, through the adapter's
 * `announce`. A change that does move focus needs nothing here: presenting
 * focus on the new node announces its name.
 *
 * Covers the focused node departing (destroy, hide) and the focused subtree
 * being relocated or reordered. Everything else is silent — a host that moves
 * thirty nodes the user is not in should not narrate thirty times.
 *
 * Returns an unsubscribe.
 */
export function bindAnnouncer(
  store: Store,
  adapter: FocusAdapter,
  geometry?: GeometrySource,
): () => void {
  let bound = true;
  const say = (text: string) => {
    if (!bound) return;
    trace('store', `announce: ${text}`);
    adapter.announce(text);
  };

  /** Report a failure in one announcement and go on to the next. */
  const guarded = (announce: () => void) => {
    try {
      announce();
    } catch (error) {
      console.error('[windease] event listener threw', error);
    }
  };

  let undrawn = createUndrawnChanges();
  let expiring = false;
  /** Changes outlive a synchronous burst only while a move waits to read them. */
  const expire = () => {
    expiring = false;
    if (moved.size === 0) clearUndrawnChanges(undrawn);
  };
  const scheduleExpiry = () => {
    if (!expiring) queueMicrotask(expire);
    expiring = true;
  };
  const noteChange = <T>(changes: Map<NodeId, T>, id: NodeId, from: T) => {
    if (changes.has(id)) return;
    changes.set(id, from);
    scheduleExpiry();
  };
  const operations = new WeakMap<object, ArrangementChanges>();
  const changesFor = (operation: object) => {
    let changes = operations.get(operation);
    if (!changes) {
      changes = createUndrawnChanges();
      operations.set(operation, changes);
    }
    return changes;
  };
  const offHistory = watchCommittedHistory(store, (records, states, operation) => {
    const baseline = operation && changesFor(operation);
    if (baseline || geometry) {
      for (const [id, node] of records) {
        if (baseline && !baseline.records.has(id)) baseline.records.set(id, node);
        if (geometry) noteChange(undrawn.records, id, node);
      }
      for (const [machine, state] of states) {
        if (baseline && !baseline.lifecycle.has(machine)) baseline.lifecycle.set(machine, state);
        if (geometry && !undrawn.lifecycle.has(machine)) {
          undrawn.lifecycle.set(machine, state);
          scheduleExpiry();
        }
      }
    }
  });
  interface PendingMove {
    parent: NodeId | null;
    lifecycle: Node['lifecycle'];
    changes: ArrangementChanges;
    fromTransaction: boolean;
    before: NonNullable<ReturnType<typeof moveOriginOf>>;
  }
  let moved = new Map<NodeId, PendingMove>();
  let draining: { moves: Map<NodeId, PendingMove>; changes: UndrawnChanges } | undefined;
  let transactionChanges: ArrangementChanges | undefined;
  const retired = new WeakMap<object, PreviousFrame>();
  const focusScopes = new WeakMap<object, boolean>();
  const rememberScope = (node: Node | undefined) => {
    if (!node || !geometry?.isInFocusScope) return;
    try {
      focusScopes.set(machineIdentity(node.lifecycle), geometry.isInFocusScope(node.id));
    } catch (error) {
      trace('store', `announcement scope query threw: ${error}`);
    }
  };
  const rememberCurrentScope = () => {
    const id = store.truth.focusedId;
    if (id !== null) rememberScope(store.truth.getNode(id));
  };
  rememberCurrentScope();
  const offChanges = watchStoreChanges(store, {
    changed(change) {
      const { name, payload } = change;
      if (name === 'node.transitioned' && payload.machine === 'focus' && payload.to === 'focused')
        rememberScope(store.truth.getNode(payload.id));
      if (
        name !== 'container.strategyChanged' &&
        name !== 'container.configChanged' &&
        name !== 'container.stateChanged' &&
        name !== 'node.hintsChanged'
      )
        return;
      if (name === 'node.hintsChanged' && !payload.changes.render) return;
      const node =
        name === 'container.strategyChanged'
          ? beforeStrategyChange(payload)
          : store.truth.getNode(payload.id);
      if (!node?.container || store.truth.focusedId === null) return;
      let parent = node;
      if (name === 'container.configChanged')
        parent = { ...node, container: { ...node.container, config: payload.from } };
      if (name === 'container.stateChanged')
        parent = { ...node, container: { ...node.container, state: payload.from } };
      if (name === 'node.hintsChanged') {
        const { render: _render, ...hints } = node.hints ?? {};
        const render = payload.changes.render?.from;
        parent = {
          ...node,
          hints: render === 'flow' || render === 'placed' ? { ...hints, render } : hints,
        };
      }
      retired.set(payload, { parent, layouts: captureOutgoingLayouts(store, parent) });
    },
  });
  const publishFrame = (event: { id: NodeId }) => {
    const frame = retired.get(event);
    if (!frame) return;
    const keep = (changes: ArrangementChanges | undefined) => {
      if (changes && !changes.frames.has(event.id)) changes.frames.set(event.id, frame);
    };
    keep(transactionChanges);
    for (const origin of moved.values()) keep(origin.changes);
    for (const origin of draining?.moves.values() ?? []) keep(origin.changes);
    noteChange(undrawn.frames, event.id, frame);
  };
  const offStrategy = store.events.on('container.strategyChanged', publishFrame);
  const offConfig = store.events.on('container.configChanged', publishFrame);
  const offState = store.events.on('container.stateChanged', publishFrame);
  const offHints = store.events.on('node.hintsChanged', publishFrame);
  const offUnregistered = store.events.on('node.unregistered', ({ id }) => {
    moved.delete(id);
    draining?.moves.delete(id);
  });
  let departures: Map<object, StoreEvents['focus.successor']> | undefined;
  const announceDeparture = (event: StoreEvents['focus.successor']) => {
    const { from, to, reason, refused } = event;
    const departure = departureOf(event);
    if (!departure) return;
    const identity = machineIdentity(departure.lifecycle);
    if (focusScopes.get(identity) === false) return;
    let live = store.truth.getNode(from);
    if (!live || machineIdentity(live.lifecycle) !== identity) {
      live = undefined;
      for (const node of store.truth.nodes.values()) {
        if (machineIdentity(node.lifecycle) !== identity) continue;
        live = node;
        break;
      }
    }
    const survives = live?.lifecycle.state !== 'destroyed' ? live : undefined;
    if (
      survives &&
      (reason === 'destroyed' ||
        !store.truth
          .getAncestors(survives.id)
          .some(({ lifecycle }) => lifecycle.state === 'hidden' || lifecycle.state === 'destroyed'))
    )
      return;
    const what = `${departure.name} ${DEPARTURE[survives ? 'hidden' : 'destroyed']}`;
    // `to` is what the close itself found. Its operation may have focused another pane since.
    const emptied = to === null && !refused && store.truth.focusedId === null;
    say(emptied ? `${what}. Nothing left to focus` : what);
  };
  const offSuccessor = store.events.on('focus.successor', (event) => {
    const departure = departureOf(event);
    if (!departure) return;
    if (departures) departures.set(machineIdentity(departure.lifecycle), event);
    else guarded(() => announceDeparture(event));
  });

  const speaksForFocus = () => {
    const focused = store.truth.focusedId;
    return focused !== null && geometry?.isInFocusScope?.(focused) !== false;
  };

  let queued = false;
  const offMoved = store.events.on('node.moved', (event) => {
    if (!bound) return;
    const { id, fromParentId } = event;
    scheduleExpiry();
    const before = moveOriginOf(event);
    if (store.truth.focusedId === null) return;
    const pending = draining?.moves.get(id);
    if (draining && pending && store.truth.getNode(id)?.lifecycle === pending.lifecycle) {
      draining.moves.delete(id);
      carryUndrawnChanges(draining.changes, undrawn);
      moved.set(id, pending);
    }
    if (!queued) {
      queued = true;
      queueMicrotask(() => {
        queued = false;
        const ready = moved;
        const changes = undrawn;
        moved = new Map();
        draining = { moves: ready, changes };
        undrawn = createUndrawnChanges();
        try {
          for (const [child, origin] of ready) {
            if (!bound) break;
            ready.delete(child);
            if (
              store.truth.getNode(child)?.lifecycle !== origin.lifecycle ||
              !isFocusInside(store, child)
            )
              continue;
            guarded(() => {
              if (!speaksForFocus()) return;
              const parent = store.truth.getParent(child);
              if (!parent?.container || !shownBranch(store, parent.id, geometry, changes)) return;
              // Arrival handlers have now committed placement and active tab.
              const sameParent =
                parent.id === origin.parent &&
                machineIdentity(parent.lifecycle) ===
                  machineIdentity(origin.before.parent.lifecycle);
              const order = reachableArrivals(
                store,
                parent,
                geometry && undrawnGeometry(store, geometry, changes),
              );
              if (sameParent) {
                const baseline = previousArrangement(
                  origin.fromTransaction ? parent : origin.before.parent,
                  origin.changes,
                );
                const source = origin.fromTransaction ? baseline.parent : origin.before.parent;
                const { oldOrder, comparisonOrder } = reorderedPeers(
                  store,
                  parent,
                  {
                    order: origin.before.order,
                    peers: origin.before.peers,
                    ...baseline.projection,
                  },
                  geometry && undrawnGeometry(store, geometry, changes, true),
                  source,
                );
                if (
                  oldOrder &&
                  comparisonOrder &&
                  oldOrder.length === comparisonOrder.length &&
                  oldOrder.indexOf(child) === comparisonOrder.indexOf(child)
                )
                  return;
              }
              const position = order.includes(child) ? `, ${describePosition(order, child)}` : '';
              const where = `${accessibleName(store.truth, parent.id)}${position}`;
              say(`${accessibleName(store.truth, child)} moved to ${where}`);
            });
          }
        } finally {
          draining = undefined;
        }
      });
    }
    if (!before?.containedFocus || !isFocusInside(store, id) || moved.has(id)) return;
    const lifecycle = store.truth.getNode(id)?.lifecycle;
    if (lifecycle) {
      const reorder = fromParentId === null ? undefined : reorders?.get(fromParentId);
      const earlier =
        reorder && matchesReorder(store.truth.getNode(id), reorder)
          ? previousOrderOfReorder(reorder)
          : undefined;
      const fromTransaction = earlier !== undefined && transactionChanges !== undefined;
      const changes = transactionChanges ?? createUndrawnChanges();
      moved.set(id, {
        changes,
        fromTransaction,
        parent: fromParentId,
        lifecycle,
        before:
          earlier && reorder
            ? { ...before, order: earlier, peers: previousPeersOfReorder(reorder) }
            : before,
      });
    }
  });

  // Each replacement order is judged once for the pane it describes.
  const judgedOrders = new WeakMap<readonly NodeId[], object>();
  type Reordered = StoreEvents['node.reordered'];
  /** The first reorder of each container in the open transaction. */
  let reorders: Map<NodeId, Reordered> | undefined;
  const matchesReorder = (node: Node | undefined, event: Reordered): node is Node => {
    const before = focusBeforeReorder(event);
    return (
      !!node &&
      before?.id === node.id &&
      machineIdentity(before.lifecycle) === machineIdentity(node.lifecycle)
    );
  };
  const announceReorder = (event: Reordered, changes?: ArrangementChanges) => {
    const { parentId } = event;
    if (!bound || !speaksForFocus() || !shownBranch(store, parentId, geometry, undrawn)) return;
    const parent = store.truth.getNode(parentId);
    const finalOrder = parent?.container?.childOrder;
    const id = finalOrder?.find((child) => isFocusInside(store, child));
    const node = id === undefined ? undefined : store.truth.getNode(id);
    if (!parent || !finalOrder || !matchesReorder(node, event)) return;
    const identity = machineIdentity(node.lifecycle);
    const previous = previousOrderOfReorder(event);
    if (judgedOrders.get(finalOrder) === identity || (!previous && event.id !== node.id)) return;
    // The announcement waiting on its move gives the position it settles at.
    if (moved.has(node.id) || draining?.moves.has(node.id)) return;

    const before = changes && previousArrangement(parent, changes);
    const { order, oldOrder, comparisonOrder } = reorderedPeers(
      store,
      parent,
      previous && {
        order: previous,
        peers: previousPeersOfReorder(event),
        ...before?.projection,
      },
      geometry && undrawnGeometry(store, geometry, undrawn, true),
      before?.parent,
    );
    judgedOrders.set(finalOrder, identity);
    const index = order.indexOf(node.id);
    if (
      index < 0 ||
      (oldOrder &&
        comparisonOrder &&
        oldOrder.length === comparisonOrder.length &&
        oldOrder.indexOf(node.id) === comparisonOrder.indexOf(node.id))
    )
      return;
    say(`${accessibleName(store.truth, node.id)} moved to ${describePosition(order, node.id)}`);
  };
  const offReorderBegin = store.events.on('transaction.begin', (event) => {
    reorders = new Map();
    departures = new Map();
    const operation = historyOperationOf(event);
    transactionChanges = operation ? changesFor(operation) : createUndrawnChanges();
  });
  const offReorderEnd = store.events.on('transaction.end', () => {
    const ready = reorders;
    const changes = transactionChanges;
    transactionChanges = undefined;
    reorders = undefined;
    const left = departures;
    departures = undefined;
    if (left) for (const event of left.values()) guarded(() => announceDeparture(event));
    if (ready) for (const event of ready.values()) guarded(() => announceReorder(event, changes));
  });
  const offReordered = store.events.on('node.reordered', (event) => {
    const { parentId, fromIndex, toIndex } = event;
    if (reorderWasRaise(event) || fromIndex === toIndex) return;
    if (!reorders) {
      announceReorder(event);
      return;
    }
    if (reorders.has(parentId)) return;
    const focus = focusBeforeReorder(event);
    const node = focus && store.truth.getNode(focus.id);
    if (
      node &&
      matchesReorder(node, event) &&
      node.membership?.parentId === parentId &&
      isFocusInside(store, node.id)
    )
      reorders.set(parentId, event);
  });

  return () => {
    bound = false;
    moved.clear();
    reorders?.clear();
    departures?.clear();
    offReorderBegin();
    offReorderEnd();
    offStrategy();
    offChanges();
    offHistory();
    offConfig();
    offState();
    offHints();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
