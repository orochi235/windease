import type { Node, NodeId } from '../node.js';
import { ENTERABLE, withGeometry } from '../showing.js';
import {
  departedNameOf,
  focusBeforeReorder,
  moveOriginOf,
  previousOrderOfReorder,
  previousPlacementsOfReorder,
  reorderWasRaise,
} from '../store/events.js';
import type { Store, StoreEvents } from '../store/index.js';
import { trace } from '../trace.js';
import { reachableArrivals, reorderedPeers } from './announced-order.js';
import { accessibleName } from './name.js';
import {
  type ArrangementChanges,
  clearUndrawnChanges,
  createUndrawnChanges,
  previousArrangement,
  type UndrawnChanges,
  undrawnGeometry,
} from './revealed.js';
import { isShownInAncestors, isWithin } from './successor.js';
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
  const navigation = geometry && { drag: geometry.activeDrag?.() };
  if (!isShownInAncestors(store.truth, id, navigation && { navigation })) return false;
  if (!geometry) return true;
  const query = {
    view: store.truth,
    geometry: undrawnGeometry(store, geometry, undrawn),
    drag: navigation?.drag,
  };
  return store.truth
    .getAncestors(id)
    .every((node) => ENTERABLE[withGeometry(query, node.id, 'open')]);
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
  const noteChange = <T>(changes: Map<NodeId, T>, id: NodeId, from: T) => {
    if (changes.has(id)) return;
    changes.set(id, from);
    if (!expiring) queueMicrotask(expire);
    expiring = true;
  };
  const moved = new Map<
    NodeId,
    {
      parent: NodeId | null;
      index: number;
      lifecycle: Node['lifecycle'];
      before: ReturnType<typeof moveOriginOf>;
    }
  >();
  const offTransition = store.events.on('node.transitioned', ({ id, machine, to }) => {
    if (geometry && machine === 'lifecycle' && to === 'visible')
      noteChange(undrawn.shown, id, true);
  });
  let transactionChanges: ArrangementChanges | undefined;
  const noteArrangement = <T>(
    changes: Map<NodeId, T>,
    prior: Map<NodeId, T> | undefined,
    id: NodeId,
    from: T,
  ) => {
    if (prior && !prior.has(id)) prior.set(id, from);
    noteChange(changes, id, from);
  };
  const offStrategy = store.events.on('container.strategyChanged', ({ id, from }) =>
    noteArrangement(undrawn.strategies, transactionChanges?.strategies, id, from),
  );
  const offConfig = store.events.on('container.configChanged', ({ id, from }) =>
    noteArrangement(undrawn.configs, transactionChanges?.configs, id, from),
  );
  const offState = store.events.on('container.stateChanged', ({ id, from }) =>
    noteArrangement(undrawn.states, transactionChanges?.states, id, from),
  );
  const offPlacement = store.events.on('node.placementChanged', ({ id, changes }) => {
    const prior = transactionChanges?.placements;
    if (undrawn.placements.has(id) && (!prior || prior.has(id))) return;
    const placement = store.truth.getNode(id)?.membership?.placement;
    if (!placement) return;
    const before = { ...placement };
    for (const [key, { from }] of Object.entries(changes)) {
      if (from === undefined) delete before[key];
      else before[key] = from;
    }
    noteArrangement(undrawn.placements, prior, id, before);
  });
  const offUnregistered = store.events.on('node.unregistered', ({ id }) => {
    moved.delete(id);
    undrawn.arrivals.delete(id);
  });
  const offSuccessor = store.events.on('focus.successor', (event) => {
    const { from, to, reason, refused } = event;
    const name = departedNameOf(event) ?? accessibleName(store.truth, from);
    const what = `${name} ${DEPARTURE[reason]}`;
    // `to` is what the close itself found. Its operation may have focused another pane since.
    const emptied = to === null && !refused && store.truth.focusedId === null;
    say(emptied ? `${what}. Nothing left to focus` : what);
  });

  let queued = false;
  const offMoved = store.events.on('node.moved', (event) => {
    if (!bound || store.truth.focusedId === null) return;
    const { id, fromParentId, fromIndex, toParentId } = event;
    if (!queued) {
      queued = true;
      queueMicrotask(() => {
        queued = false;
        const ready = [...moved];
        const changes = undrawn;
        moved.clear();
        undrawn = createUndrawnChanges();
        for (const [child, origin] of ready) {
          if (!bound) break;
          if (
            store.truth.getNode(child)?.lifecycle !== origin.lifecycle ||
            !isFocusInside(store, child)
          )
            continue;
          guarded(() => {
            const parent = store.truth.getParent(child);
            if (!parent?.container || !shownBranch(store, parent.id, geometry, changes)) return;
            // Arrival handlers have now committed placement and active tab.
            const returned = parent.id === origin.parent ? child : undefined;
            const order = reachableArrivals(
              store,
              parent,
              geometry && undrawnGeometry(store, geometry, changes, returned),
            );
            if (
              parent.id === origin.parent &&
              parent.container.childOrder[origin.index] === child
            ) {
              if (!origin.before) return;
              const { oldOrder } = reorderedPeers(
                store,
                parent,
                {
                  order: origin.before.order,
                  placements: new Map([...(origin.before.placements ?? []), ...changes.placements]),
                },
                geometry,
                previousArrangement(parent, changes),
              );
              if (
                oldOrder?.length === order.length &&
                oldOrder.indexOf(child) === order.indexOf(child)
              )
                return;
            }
            const position = order.includes(child) ? `, ${describePosition(order, child)}` : '';
            const where = `${accessibleName(store.truth, parent.id)}${position}`;
            say(`${accessibleName(store.truth, child)} moved to ${where}`);
          });
        }
      });
    }
    undrawn.arrivals.set(id, toParentId);
    const before = moveOriginOf(event);
    if (!before?.containedFocus || !isFocusInside(store, id) || moved.has(id)) return;
    const lifecycle = store.truth.getNode(id)?.lifecycle;
    if (lifecycle)
      moved.set(id, {
        parent: fromParentId,
        index: fromIndex,
        lifecycle,
        before,
      });
  });

  // A bulk reorder describes the same previous order in several sibling events.
  const announcedOrders = new WeakSet<readonly NodeId[]>();
  type Reordered = StoreEvents['node.reordered'];
  type ReorderBatch = {
    event: Reordered;
    placements: Map<NodeId, Readonly<Record<string, unknown>>>;
  };
  let reorders: Map<NodeId, ReorderBatch> | undefined;
  const announceReorder = (
    event: Reordered,
    placements = previousPlacementsOfReorder(event),
    changes?: ArrangementChanges,
  ) => {
    const { parentId } = event;
    if (!bound || !shownBranch(store, parentId, geometry, undrawn)) return;
    const parent = store.truth.getNode(parentId);
    const id = parent?.container?.childOrder.find((child) => isFocusInside(store, child));
    if (!parent || id === undefined || id !== focusBeforeReorder(event)) return;
    const previous = previousOrderOfReorder(event);
    if (previous ? announcedOrders.has(previous) : event.id !== id) return;
    // The announcement waiting on its move gives the position it settles at.
    if (moved.has(id)) return;

    const priorPlacements = changes?.placements.size
      ? new Map([...(placements ?? []), ...changes.placements])
      : placements;
    const { order, oldOrder } = reorderedPeers(
      store,
      parent,
      previous && {
        order: previous,
        ...(priorPlacements ? { placements: priorPlacements } : {}),
      },
      geometry,
      changes && previousArrangement(parent, changes),
    );
    const index = order.indexOf(id);
    if (index < 0 || (oldOrder?.length === order.length && oldOrder.indexOf(id) === index)) return;
    if (previous) announcedOrders.add(previous);
    say(`${accessibleName(store.truth, id)} moved to ${describePosition(order, id)}`);
  };
  const offReorderBegin = store.events.on('transaction.begin', () => {
    reorders = new Map();
    transactionChanges = {
      strategies: new Map(),
      configs: new Map(),
      states: new Map(),
      placements: new Map(),
    };
  });
  const offReorderEnd = store.events.on('transaction.end', () => {
    const ready = reorders;
    const changes = transactionChanges;
    transactionChanges = undefined;
    reorders = undefined;
    if (ready)
      for (const { event, placements } of ready.values())
        guarded(() => announceReorder(event, placements, changes));
  });
  const offReordered = store.events.on('node.reordered', (event) => {
    const { parentId, fromIndex, toIndex } = event;
    if (reorderWasRaise(event) || fromIndex === toIndex) return;
    if (!reorders) {
      announceReorder(event);
      return;
    }
    let batch = reorders.get(parentId);
    if (!batch) {
      const parent = store.truth.getNode(parentId);
      const focus = focusBeforeReorder(event);
      if (
        focus === null ||
        store.truth.getNode(focus)?.membership?.parentId !== parent?.id ||
        !isFocusInside(store, focus)
      )
        return;
      batch = { event, placements: new Map() };
      reorders.set(parentId, batch);
    }
    for (const [id, placement] of previousPlacementsOfReorder(event) ?? []) {
      if (!batch.placements.has(id)) batch.placements.set(id, placement);
    }
  });

  return () => {
    bound = false;
    moved.clear();
    reorders?.clear();
    offReorderBegin();
    offReorderEnd();
    offTransition();
    offStrategy();
    offConfig();
    offState();
    offPlacement();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
