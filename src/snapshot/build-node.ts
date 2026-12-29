import { REGISTER_SNAPSHOT_NODE } from '../internal-snapshot-registration.js';
import { resolveLock } from '../lock.js';
import { createFocusMachine } from '../machines/focus.js';
import { createLifecycleMachine } from '../machines/lifecycle.js';
import { createTransitMachine } from '../machines/transit.js';
import { asNodeId, type Node, type NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import type { Store } from '../store/index.js';
import { arrange } from '../store/move/order.js';
import { mutate } from '../store/transaction.js';
import { writeRoots } from '../store/write.js';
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
): void {
  const core = coreOf(store);
  mutate(core, () => {
    const pending = [...roots].reverse();
    const rootOrder: NodeId[] = [];
    const orders: { parentId: NodeId; children: readonly string[] }[] = [];
    while (pending.length > 0) {
      const id = pending.pop()!;
      const saved = byId.get(id);
      if (!saved) continue;
      const node = buildNodeFromSerialized(saved, { emptyChildOrder: true });
      // A graft root joins an existing container outside the saved tree.
      const deferOrder = !saved.membership || byId.has(saved.membership.parentId);
      store[REGISTER_SNAPSHOT_NODE](node, false, deferOrder);
      if (!saved.membership) rootOrder.push(node.id);
      const children = saved.container?.childOrder;
      if (!children?.length) continue;
      orders.push({ parentId: node.id, children });
      for (let i = children.length - 1; i >= 0; i--) pending.push(children[i]!);
    }
    for (const { parentId, children } of orders) {
      arrange(core, parentId, { append: children.map(asNodeId) });
    }
    if (rootOrder.length > 0) writeRoots(core, [...core.rootIds, ...rootOrder]);
  });
}
