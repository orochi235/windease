import { resolveLock } from '../lock.js';
import { createFocusMachine } from '../machines/focus.js';
import { createLifecycleMachine } from '../machines/lifecycle.js';
import { createTransitMachine } from '../machines/transit.js';
import { asNodeId, type Node } from '../node.js';
import type { Store } from '../store/index.js';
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

/** Registration listeners can remove, replace, or demote a snapshot parent. */
export function isLiveSnapshotContainer(store: Store, node: Node): boolean {
  const live = store.getNodeTruth(node.id);
  return (
    live?.lifecycle === node.lifecycle &&
    live.lifecycle.state !== 'destroyed' &&
    live.container !== undefined
  );
}
