import type { NodeId, Store } from '../../index.js';

/** Locks take effect at commit even while publication of the store is throttled. */
export function watchDragLocks(
  store: Store,
  relevant: (id: NodeId) => boolean,
  changed: () => void,
): () => void {
  return store.events.on('node.lockChanged', ({ id, from, to }) => {
    if ((from.move !== to.move || from.dragOut !== to.dragOut) && relevant(id)) changed();
  });
}
