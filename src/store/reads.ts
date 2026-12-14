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

export function getChildren(c: StoreCore, parentId: NodeId): readonly Node[] {
  const parent = c.nodes.get(parentId);
  if (!parent?.container) return [];
  const out: Node[] = [];
  for (const cid of parent.container.childOrder) {
    const child = c.nodes.get(cid);
    if (child) out.push(child);
  }
  return out;
}

export function getParent(c: StoreCore, id: NodeId): Node | undefined {
  const node = c.nodes.get(id);
  if (!node?.membership) return undefined;
  return c.nodes.get(node.membership.parentId);
}

export function getAncestors(c: StoreCore, id: NodeId): readonly Node[] {
  const chain: Node[] = [];
  let current = c.nodes.get(id);
  while (current?.membership) {
    const parent = c.nodes.get(current.membership.parentId);
    if (!parent) break;
    chain.unshift(parent);
    current = parent;
  }
  const self = c.nodes.get(id);
  if (self) chain.push(self);
  return chain;
}

export function getContainerView(c: StoreCore, id: NodeId): ContainerView | null {
  const cap = c.nodes.get(id)?.container;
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
