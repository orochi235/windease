import { destroyBlockedBy } from './lock.js';
import type { NodeId } from './node.js';
import type { Store } from './store/index.js';
import { trace } from './trace.js';

/**
 * Ask the host to close `id` by emitting `node.closeRequested`. The store
 * changes nothing: a listener answers by hiding, unregistering, or asking the
 * user first. The request requires a visible node that can hide and a
 * subtree that can be destroyed, since the listener may answer either way.
 * Returns whether the request went out.
 *
 * @group Store
 */
export function requestClose(
  store: Pick<Store, 'getNodeTruth' | 'isLocked' | 'events'>,
  id: NodeId,
): boolean {
  const node = store.getNodeTruth(id);
  if (node?.lifecycle.state !== 'visible') {
    trace('store', `close ${id}: refused (${node?.lifecycle.state ?? 'not registered'})`);
    return false;
  }
  if (store.isLocked(id, 'hide')) {
    trace('store', `close ${id}: refused (lock.hide)`);
    return false;
  }
  const blocker = destroyBlockedBy(store, id);
  if (blocker !== null) {
    trace('store', `close ${id}: refused (lock.destroy on ${blocker})`);
    return false;
  }
  const parentId = node.membership?.parentId ?? null;
  trace('store', `close ${id}: requested (parent ${parentId ?? 'none'})`);
  store.events.emit('node.closeRequested', { id, parentId });
  return true;
}
