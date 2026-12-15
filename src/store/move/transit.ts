import { observeTransitions } from '../../fsm.js';
import type { TransitEvent } from '../../machines/transit.js';
import type { NodeId, TransitCap } from '../../node.js';
import { runStoreCallback, type StoreCore } from '../core.js';

export function advanceTransit(c: StoreCore, transit: TransitCap, event: TransitEvent): void {
  runStoreCallback(c, () => transit.send(event));
}

export function observeTransit(c: StoreCore, id: NodeId, transit: TransitCap): () => void {
  return observeTransitions(transit, (to, from, event) => {
    const live = c.nodes.get(id);
    if (live?.membership?.transit !== transit) return;
    c.nodes.set(id, { ...live });
    const reportPending = c.publisher.stageDirty(id, {
      machine: 'transit',
      bypass: event === 'settle',
    });
    c.store.events.emit('node.transitioned', { id, machine: 'transit', from, to });
    reportPending();
  });
}
