import type { NodeId } from '../node.js';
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
  parentId: NodeId,
  id: NodeId,
  geometry?: GeometrySource,
  order: readonly NodeId[] = store.getNodeTruth(parentId)?.container?.childOrder ?? [],
): NodeId[] {
  return order.filter(
    (cid) =>
      cid === id ||
      (store.getNodeTruth(cid)?.lifecycle.state === 'visible' &&
        (!geometry || hasReachableRect(store, geometry, cid))),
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

  const offMoved = store.events.on('node.moved', ({ id, toParentId }) => {
    if (!isFocusInside(store, id)) return;
    const parent = store.getNodeTruth(toParentId);
    const shown = parent && shownChildren(store, parent, { arrival: id });
    const order = shown?.has(id)
      ? (parent?.container?.childOrder.filter((child) => shown.has(child)) ?? [])
      : visibleOrder(store, toParentId, id, geometry);
    const where = `${announcementName(store, toParentId)}, ${describePosition(order, id)}`;
    say(`${announcementName(store, id)} moved to ${where}`);
  });

  const offReordered = store.events.on('node.reordered', (event) => {
    const { id, parentId, fromIndex, toIndex } = event;
    if (reorderWasRaise(event) || fromIndex === toIndex || !isFocusInside(store, id)) return;
    const order = visibleOrder(store, parentId, id, geometry);
    const previous = previousOrderOfReorder(event);
    if (
      previous &&
      visibleOrder(store, parentId, id, geometry, previous).indexOf(id) === order.indexOf(id)
    ) {
      return;
    }
    say(`${announcementName(store, id)} moved to ${describePosition(order, id)}`);
  });

  return () => {
    offTransition();
    offUnregistered();
    offSuccessor();
    offMoved();
    offReordered();
  };
}
