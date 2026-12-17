import type { LifecycleState } from './machines/lifecycle.js';
import type { Node, NodeId } from './node.js';
import type { Store } from './store/index.js';
import type { TruthReader } from './store/trial.js';

/**
 * The tree a layout is computed from: the store as published, or a trial's
 * outcome laid over it. `store` stays for what the tree does not hold: the
 * collapse policy, mounted hosts, and suspended locks.
 */
export interface LayoutTree {
  readonly store: Store;
  getNode(id: NodeId): Node | undefined;
  /** Every child in `childOrder`, whatever its lifecycle state. */
  getChildren(parentId: NodeId): readonly Node[];
  getPinnedIndex(id: NodeId): number | null;
  /** A node's lifecycle state. A trial's records hold the live machine, so read it here. */
  stateOf(node: Node): LifecycleState;
}

/** @internal Read child order and records from the same published tree. */
export function getPublishedChildren(store: Store, parentId: NodeId): Node[] {
  const order = store.getNode(parentId)?.container?.childOrder ?? [];
  const children: Node[] = [];
  for (const id of order) {
    const child = store.getNode(id);
    if (child) children.push(child);
  }
  return children;
}

/**
 * The store as its subscribers last saw it. Pins are read from truth, as
 * `store.getPinnedIndex` reads them.
 */
export function publishedTree(store: Store): LayoutTree {
  return {
    store,
    getNode: (id) => store.getNode(id),
    getChildren: (id) => getPublishedChildren(store, id),
    getPinnedIndex: (id) => store.getPinnedIndex(id),
    stateOf: (node) => node.lifecycle.state,
  };
}

/** @internal Live permission checks use truth even while a view is withheld. */
export function liveLayoutTree(store: Store): LayoutTree {
  return {
    store,
    getNode: (id) => store.getNodeTruth(id),
    getChildren: (id) => store.getChildrenTruth(id),
    getPinnedIndex: (id) => store.getPinnedIndex(id),
    stateOf: (node) => node.lifecycle.state,
  };
}

/** The store as a trial left it. */
export function outcomeTree(store: Store, reader: TruthReader): LayoutTree {
  return {
    store,
    getNode: (id) => reader.getNode(id),
    getChildren: (id) => reader.getChildren(id),
    getPinnedIndex: (id) => reader.getPinnedIndex(id),
    stateOf: (node) => reader.stateOf(node.lifecycle),
  };
}

/**
 * @internal What a drop's trial left: the tree to lay out, the ids it wrote,
 * the store version it read, the container the source joins or wraps a child
 * of, and the hovered one.
 */
export interface PreviewOutcome {
  readonly reader: TruthReader;
  readonly touched: ReadonlySet<NodeId>;
  readonly version: number;
  readonly targetId: NodeId;
  readonly hoveredId: NodeId;
}
