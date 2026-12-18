import type { Node, NodeId } from '../node.js';
import type { NestedRehomes } from './options.js';

/** Where a read finds a record: the store's map, or a trial's records laid over it. */
export type NodeLookup = Pick<ReadonlyMap<NodeId, Node>, 'get'>;

/** What `Store.getContainerView` returns: a container's settings, defaults filled in. */
export interface ContainerView {
  childOrder: readonly NodeId[];
  config: unknown;
  allowsPinning: boolean;
  autoUnsplit: boolean;
  autoPrune: boolean;
}

export function getChildren(nodes: NodeLookup, parentId: NodeId): readonly Node[] {
  const parent = nodes.get(parentId);
  if (!parent?.container) return [];
  const out: Node[] = [];
  for (const cid of parent.container.childOrder) {
    const child = nodes.get(cid);
    if (child) out.push(child);
  }
  return out;
}

export function getParent(nodes: NodeLookup, id: NodeId): Node | undefined {
  const node = nodes.get(id);
  if (!node?.membership) return undefined;
  return nodes.get(node.membership.parentId);
}

export function getAncestors(nodes: NodeLookup, id: NodeId): readonly Node[] {
  const chain: Node[] = [];
  let current = nodes.get(id);
  while (current?.membership) {
    const parent = nodes.get(current.membership.parentId);
    if (!parent) break;
    chain.unshift(parent);
    current = parent;
  }
  const self = nodes.get(id);
  if (self) chain.push(self);
  return chain;
}

/** A nested target survives when a rehome carries its branch out of the cascade. */
export function rehomeKeepsTarget(
  nodes: NodeLookup,
  parent: NodeId,
  target: NodeId,
  rehome: NodeId | undefined,
  removed: ReadonlySet<NodeId>,
  nested?: NestedRehomes,
): boolean {
  const visited = new Set<NodeId>();
  const destinations = [target];
  const carries = (branch: Node | undefined, owned: ReadonlySet<NodeId>) =>
    branch !== undefined && branch.lifecycle.state !== 'destroyed' && !owned.has(branch.id);
  for (const destination of destinations) {
    if (visited.has(destination)) continue;
    visited.add(destination);
    const node = nodes.get(destination);
    if (!node?.container || node.lifecycle.state === 'destroyed') continue;
    const chain = getAncestors(nodes, destination);
    const index = chain.findIndex(({ id }) => id === parent);
    if (index < 0) return true;
    if (rehome !== undefined && carries(chain[index + 1], removed)) return true;

    for (let at = index + 1; at < chain.length - 1; at++) {
      const source = chain[at]!;
      const transfer = nested?.get(source.id);
      if (transfer && carries(chain[at + 1], transfer.owned)) destinations.push(transfer.to);
    }
  }
  return false;
}

export function getContainerView(nodes: NodeLookup, id: NodeId): ContainerView | null {
  const cap = nodes.get(id)?.container;
  if (!cap) return null;
  return {
    childOrder: cap.childOrder,
    config: cap.config,
    allowsPinning: cap.allowsPinning,
    autoUnsplit: cap.autoUnsplit ?? false,
    autoPrune: cap.autoPrune ?? false,
  };
}

export function isPinned(nodes: NodeLookup, id: NodeId): boolean {
  return nodes.get(id)?.membership?.placement.pinned === true;
}

/** The slot a pinned child holds, which is its place in its parent's order. */
export function getPinnedIndex(nodes: NodeLookup, id: NodeId): number | null {
  if (!isPinned(nodes, id)) return null;
  const at = getParent(nodes, id)?.container?.childOrder.indexOf(id) ?? -1;
  return at < 0 ? null : at;
}
