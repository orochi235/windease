import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import { announcementName } from './name.js';
import { hasNavigableRect } from './navigable.js';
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

/** Count the committed order, filtering out panes withheld by the binding. */
function positionIn(store: Store, parentId: NodeId, id: NodeId, geometry?: GeometrySource): string {
  const order = (store.getNodeTruth(parentId)?.container?.childOrder ?? []).filter(
    (cid) =>
      cid === id ||
      (store.getNodeTruth(cid)?.lifecycle.state === 'visible' &&
        (!geometry || hasNavigableRect(geometry, cid))),
  );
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

  // The departing node is still registered when `focus.successor` fires, so its
  // name must be read synchronously here — a deferred listener sees nothing.
  const offSuccessor = store.events.on('focus.successor', ({ from, to, reason, refused }) => {
    const what = `${announcementName(store, from)} ${DEPARTURE[reason]}`;
    say(to || refused ? what : `${what}. Nothing left to focus`);
  });

  const offMoved = store.events.on('node.moved', ({ id, toParentId }) => {
    if (!isFocusInside(store, id)) return;
    const where = `${announcementName(store, toParentId)}, ${positionIn(store, toParentId, id, geometry)}`;
    say(`${announcementName(store, id)} moved to ${where}`);
  });

  let raising = false;
  const offBegin = store.events.on('transaction.begin', ({ label }) => {
    raising = label === 'raise';
  });
  const offEnd = store.events.on('transaction.end', () => {
    raising = false;
  });
  const offReordered = store.events.on('node.reordered', ({ id, parentId, fromIndex, toIndex }) => {
    if (raising || fromIndex === toIndex || !isFocusInside(store, id)) return;
    say(`${announcementName(store, id)} moved to ${positionIn(store, parentId, id, geometry)}`);
  });

  return () => {
    offSuccessor();
    offMoved();
    offBegin();
    offEnd();
    offReordered();
  };
}
