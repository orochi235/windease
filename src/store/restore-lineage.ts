import { machineIdentity } from '../fsm.js';
import type { LifecycleCap, Node, NodeId } from '../node.js';
import type { StoreCore } from './core.js';

/** Each store slot shares one token across departed and restored identities.
 * The slot only remembers the token while a lifecycle identity holds it. */
const identities = new WeakMap<object, object>();
const histories = new WeakMap<StoreCore, Map<NodeId, WeakRef<object>>>();
const released = new FinalizationRegistry<{
  core: WeakRef<StoreCore>;
  id: NodeId;
  entry: WeakRef<object>;
}>(({ core, id, entry }) => {
  const owner = core.deref();
  const history = owner && histories.get(owner);
  if (history?.get(id) === entry) history.delete(id);
});

function link(c: StoreCore, identity: object, token: object): void {
  const prior = identities.get(identity);
  if (prior === token) return;
  if (c.journal.keeping) {
    c.journal.note(identities, identity, () => {
      if (prior) identities.set(identity, prior);
      else identities.delete(identity);
    });
  }
  identities.set(identity, token);
}

export function rememberDeparture(c: StoreCore, node: Node): void {
  let history = histories.get(c);
  if (!history) {
    history = new Map();
    histories.set(c, history);
  }
  const prior = history.get(node.id);
  const identity = machineIdentity(node.lifecycle);
  let token = prior?.deref();
  if (!token) {
    token = {};
    const entry = new WeakRef(token);
    history.set(node.id, entry);
    released.register(token, { core: new WeakRef(c), id: node.id, entry });
    if (c.journal.keeping) {
      c.journal.note(history, node.id, () => {
        if (prior) history.set(node.id, prior);
        else history.delete(node.id);
      });
    }
  }
  link(c, identity, token);
}

export function linkRestoredNode(c: StoreCore, node: Node): void {
  const token = histories.get(c)?.get(node.id)?.deref();
  if (token) link(c, machineIdentity(node.lifecycle), token);
}

/** @internal Whether both lifecycles belong to the same lineage of snapshot restores. */
export function followsSnapshotRestore(previous: LifecycleCap, current: LifecycleCap): boolean {
  const from = machineIdentity(previous);
  const to = machineIdentity(current);
  if (from === to) return true;
  const token = identities.get(from);
  return token !== undefined && token === identities.get(to);
}
