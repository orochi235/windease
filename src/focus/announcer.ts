import type { Node, NodeId } from '../node.js';
import { previousOrderOfReorder, reorderWasRaise } from '../store/events.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { announcementName } from './name.js';
import { hasReachableRect } from './navigable.js';
import { shownChildren } from './strategy-visibility.js';
import { isWithin } from './successor.js';
import type { FocusAdapter, GeometrySource } from './types.js';

const DEPARTURE: Record<'destroyed' | 'hidden' | 'moved', string> = {
  destroyed: 'closed',
  hidden: 'hidden',
  moved: 'moved',
};

function isFocusInside(store: Store, id: NodeId): boolean {
  const focused = store.focusedIdTruth;
  return focused !== null && isWithin(store, focused, id);
}

/** Count siblings still visible in the store and placed by the binding. */
function visibleOrder(
  store: Store,
  parent: Node | undefined,
  geometry?: GeometrySource,
  projection: { order?: readonly NodeId[] } = {},
): NodeId[] {
  const order = projection.order ?? parent?.container?.childOrder ?? [];
  const shown = parent && shownChildren(store, parent, projection);

  return order.filter(
    (cid) =>
      (!shown || shown.has(cid)) &&
      store.getNodeTruth(cid)?.lifecycle.state === 'visible' &&
      (!geometry || hasReachableRect(store, geometry, cid)),
  );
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
  const say = (text: string) => {
    trace('store', `announce: ${text}`);
    adapter.announce(text);
  };

  const blurredNames = new Map<NodeId, string>();
  const offTransition = store.events.on('node.transitioned', ({ id, machine, from, to }) => {
    if (machine !== 'focus') return;
    // A successor can raise itself and change the old pane's ordinal name.
    if (from === 'focused' && to === 'blurred') blurredNames.set(id, announcementName(store, id));
    else if (to === 'focused') blurredNames.delete(id);
  });
  const offUnregistered = store.events.on('node.unregistered', ({ id }) => blurredNames.delete(id));
  const offSuccessor = store.events.on('focus.successor', ({ from, to, reason, refused }) => {
    const name = blurredNames.get(from) ?? announcementName(store, from);
    blurredNames.delete(from);
    const what = `${name} ${DEPARTURE[reason]}`;
    say(to !== null || refused ? what : `${what}. Nothing left to focus`);
  });

  const moved = new Set<NodeId>();
  const offMoved = store.events.on('node.moved', ({ id }) => {
    if (!isFocusInside(store, id)) return;
    if (moved.size === 0) {
      queueMicrotask(() => {
        const ready = [...moved];
        moved.clear();
        for (const child of ready) {
          if (!isFocusInside(store, child)) continue;
          const parent = store.getParentTruth(child);
          if (!parent) continue;
          // Arrival handlers have now committed placement and active tab.
          const order = visibleOrder(store, parent);
          const position = order.includes(child) ? `, ${describePosition(order, child)}` : '';
          const where = `${announcementName(store, parent.id)}${position}`;
          say(`${announcementName(store, child)} moved to ${where}`);
        }
      });
    }
    moved.add(id);
  });

  // A bulk reorder describes the same previous order in several sibling events.
  const announcedOrders = new WeakSet<readonly NodeId[]>();
  const offReordered = store.events.on('node.reordered', (event) => {
    const { parentId, fromIndex, toIndex } = event;
    if (reorderWasRaise(event) || fromIndex === toIndex) return;
    const parent = store.getNodeTruth(parentId);
    const id = parent?.container?.childOrder.find((child) => isFocusInside(store, child));
    if (id === undefined) return;
    const order = visibleOrder(store, parent, geometry);
    const index = order.indexOf(id);
    if (index < 0) return;
    const previous = previousOrderOfReorder(event);
    if (previous) {
      if (announcedOrders.has(previous)) return;
      const before = visibleOrder(store, parent, geometry, { order: previous });
      if (before.indexOf(id) === index && before.length === order.length) return;
      announcedOrders.add(previous);
    } else if (event.id !== id) {
      return;
    }
    say(`${announcementName(store, id)} moved to ${describePosition(order, id)}`);
  });

  return () => {
    moved.clear();
    offTransition();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
