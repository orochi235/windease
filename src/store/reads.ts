import type { Node, NodeId } from '../node.js';
import type { StoreCore } from './core.js';

/** What `Store.getContainerView` returns: a container's settings, defaults filled in. */
export interface ContainerView {
  childOrder: readonly NodeId[];
  config: unknown;
  allowsPinning: boolean;
  autoUnsplit: boolean;
  autoPrune: boolean;
}

export function getChildren(nodes: ReadonlyMap<NodeId, Node>, parentId: NodeId): readonly Node[] {
  const parent = nodes.get(parentId);
  if (!parent?.container) return [];
  const out: Node[] = [];
  for (const cid of parent.container.childOrder) {
    const child = nodes.get(cid);
    if (child) out.push(child);
  }
  return out;
}

export function getParent(nodes: ReadonlyMap<NodeId, Node>, id: NodeId): Node | undefined {
  const node = nodes.get(id);
  if (!node?.membership) return undefined;
  return nodes.get(node.membership.parentId);
}

export function getAncestors(nodes: ReadonlyMap<NodeId, Node>, id: NodeId): readonly Node[] {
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
  nodes: ReadonlyMap<NodeId, Node>,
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

export function getContainerView(
  nodes: ReadonlyMap<NodeId, Node>,
  id: NodeId,
): ContainerView | null {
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

export function getPinnedIndex(c: StoreCore, id: NodeId): number | null {
  const raw = c.nodes.get(id)?.membership?.placement?.pinned;
  return typeof raw === 'number' ? raw : null;
}
