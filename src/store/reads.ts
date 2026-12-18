import type { Node, NodeId } from '../node.js';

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

/** A nested rehome can target a pane whose top-level branch will itself move
 * out of the enclosing removal. */
export function rehomeKeepsTarget(
  nodes: NodeLookup,
  parent: NodeId,
  target: NodeId,
  rehome: NodeId | undefined,
  removed: ReadonlySet<NodeId>,
): boolean {
  const chain = getAncestors(nodes, target);
  const index = chain.findIndex(({ id }) => id === parent);
  if (index < 0) return true;
  const branch = chain[index + 1];
  return rehome !== undefined && branch !== undefined && !removed.has(branch.id);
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
