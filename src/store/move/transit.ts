import type { TransitEvent } from '../../machines/transit.js';
import type { NodeId, TransitCap } from '../../node.js';
import { replaceNode, runStoreCallback, type StoreCore } from '../core.js';

/** Send a transit event and report the change only if the machine accepted it. */
export function advanceTransit(c: StoreCore, id: NodeId, transit: TransitCap, event: TransitEvent) {
  const from = transit.state;
  if (!runStoreCallback(c, () => transit.send(event))) return;
  replaceNode(c, id);
  if (event === 'settle') c.publisher.markDirty(id, { machine: 'transit', bypass: true });
  c.store.events.emit('node.transitioned', { id, machine: 'transit', from, to: transit.state });
}
