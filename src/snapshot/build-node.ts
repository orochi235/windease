import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import { resolveLock } from '../lock.js';
import { createFocusMachine } from '../machines/focus.js';
import { createLifecycleMachine } from '../machines/lifecycle.js';
import { createTransitMachine } from '../machines/transit.js';
import { asNodeId, type Node } from '../node.js';
import { captureContainerInstallation } from '../store/container.js';
import type { Store } from '../store/index.js';
import { trace } from '../trace.js';
import type { SerializedNode } from './types.js';

export function buildNodeFromSerialized(
  sn: SerializedNode,
  opts: { emptyChildOrder: boolean },
): Node {
  const lifecycle = createLifecycleMachine();
  if (sn.lifecycle === 'visible') lifecycle.send('show');
  else if (sn.lifecycle === 'hidden') {
    lifecycle.send('show');
    lifecycle.send('hide');
  }

  const node: Node = {
    id: asNodeId(sn.id),
    lifecycle,
  };
  if (sn.kind !== undefined) node.kind = sn.kind;
  if (sn.meta) node.meta = { ...sn.meta };
  if (sn.activity) node.activity = { ...sn.activity };
  if (sn.hints) node.hints = { ...sn.hints };
  if (sn.order !== undefined) node.order = sn.order;
  if (sn.container) {
    node.container = {
      strategyId: sn.container.strategyId,
      config: sn.container.config,
      childOrder: opts.emptyChildOrder ? [] : sn.container.childOrder.map(asNodeId),
      allowsPinning: sn.container.allowsPinning,
    };
    if (sn.container.autoUnsplit) node.container.autoUnsplit = true;
    if (sn.container.autoPrune) node.container.autoPrune = true;
    if (sn.container.state !== undefined) {
      node.container.state = sn.container.state;
    }
  }
  if (sn.membership) {
    node.membership = {
      parentId: asNodeId(sn.membership.parentId),
      placement: { ...sn.membership.placement },
      transit: createTransitMachine(),
    };
  }
  if (sn.focus) {
    // Focus state is restored via store.focusNode after registration to keep
    // focusedId in sync; here we always init blurred.
    node.focus = createFocusMachine();
  }
  if (sn.lock) {
    // Capability-filtered even for a native v4 lock: a hand-crafted or
    // corrupted snapshot must not smuggle in an axis this node doesn't support.
    const resolved = resolveLock(node, sn.lock);
    if (Object.keys(resolved).length > 0) node.lock = resolved;
  }
  return node;
}

/** Register in saved tree order without adding a call frame for every level. */
export function registerSnapshotTree(
  store: Store,
  byId: ReadonlyMap<string, SerializedNode>,
  roots: readonly string[],
  label: 'deserialize' | 'graft',
): Map<string, Node> {
  const registered = new Map<string, Node>();
  const pending: { id: string; parentIsLive?: () => boolean }[] = [...roots]
    .reverse()
    .map((id) => ({ id }));
  while (pending.length > 0) {
    const { id, parentIsLive } = pending.pop()!;
    if (parentIsLive && !parentIsLive()) {
      trace(
        'store',
        `${label}: skipped saved subtree ${id} after a registration callback removed its container`,
      );
      continue;
    }
    const saved = byId.get(id);
    if (!saved) continue;
    if (store.getNodeTruth(asNodeId(id))) {
      trace('store', `${label}: skipped saved subtree ${id}; a registration callback used its ID`);
      continue;
    }
    const node = buildNodeFromSerialized(saved, { emptyChildOrder: true });
    const childrenAreLive = captureContainerInstallation(store, node);
    store[REGISTER_SNAPSHOT_NODE](node, label === 'graft' && parentIsLive === undefined);
    registered.set(id, node);
    const children = saved.container?.childOrder ?? [];
    for (let i = children.length - 1; i >= 0; i--) {
      pending.push({ id: children[i]!, parentIsLive: childrenAreLive });
    }
  }
  return registered;
}
