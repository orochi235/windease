import { NodeNotFoundError } from '../errors.js';
import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { SerializedNode, SerializedStore } from './types.js';

function serializeNode(
  node: Node,
  turn: number | undefined,
  included: ReadonlySet<NodeId>,
): SerializedNode {
  const out: SerializedNode = {
    id: node.id,
    lifecycle: node.lifecycle.state as 'mounted' | 'visible' | 'hidden',
  };
  if (node.kind !== undefined) out.kind = node.kind;
  if (node.meta && Object.keys(node.meta).length > 0) out.meta = node.meta;
  if (node.activity && Object.keys(node.activity).length > 0) out.activity = node.activity;
  if (node.hints) {
    const hints = { ...node.hints };
    if (turn === undefined) delete hints.turn;
    else hints.turn = turn;
    if (Object.keys(hints).length > 0) out.hints = hints;
  }
  if (node.order !== undefined) out.order = node.order;
  if (node.container) {
    const c: SerializedNode['container'] = {
      strategyId: node.container.strategyId,
      config: node.container.config,
      childOrder: node.container.childOrder.filter((id) => included.has(id)),
      allowsPinning: node.container.allowsPinning,
    };
    // Written only when on, so an old snapshot and a default container read
    // the same on the way back in.
    if (node.container.autoUnsplit) c.autoUnsplit = true;
    if (node.container.autoPrune) c.autoPrune = true;
    if (node.container.state !== undefined) c.state = node.container.state;
    out.container = c;
  }
  if (node.membership) {
    out.membership = {
      parentId: node.membership.parentId,
      placement: node.membership.placement,
    };
  }
  if (node.focus) {
    out.focus = { state: node.focus.state };
  }
  if (node.lock && Object.keys(node.lock).length > 0) out.lock = node.lock;
  return structuredClone(out);
}

/** Direct lifecycle destruction leaves the record and its links in truth. */
function retainedNodes(store: Store, roots: readonly NodeId[]): Map<NodeId, Node> {
  const retained = new Map<NodeId, Node>();
  const stack = [...roots].reverse();
  for (let id = stack.pop(); id !== undefined; id = stack.pop()) {
    const node = store.getNodeTruth(id);
    if (!node || node.lifecycle.state === 'destroyed' || retained.has(id)) continue;
    retained.set(id, node);
    const children = node.container?.childOrder ?? [];
    for (let index = children.length - 1; index >= 0; index--) stack.push(children[index]!);
  }
  return retained;
}

/** Options for {@link serialize}.
 *  @group Snapshots */
export interface SerializeOptions {
  /** Serialize only this node and its descendants. */
  root?: NodeId;
  /** Capture completed turn angles only. Use for undo snapshots. */
  settledTurns?: boolean;
}

/**
 * Serialize a Store into a v5 snapshot. Destroyed nodes and
 * transit state are deliberately not included — see spec section 8.
 * Pass `{ root }` to serialize only that node's subtree.
 * Nodes follow root and child order, and their data is copied from the store.
 *
 * @group Snapshots
 */
export function serialize(store: Store, opts?: SerializeOptions): SerializedStore {
  const readTurn = (node: Node) =>
    opts?.settledTurns ? store.getCommittedTurn(node.id) : node.hints?.turn;
  if (opts?.root !== undefined) return serializeSubtree(store, opts.root, readTurn);
  const { nodes, included } = serializeTrees(store, store.rootIdsTruth, readTurn);
  const focused = store.focusedIdTruth;
  return {
    version: 5,
    nodes,
    rootIds: store.rootIdsTruth.filter((id) => included.has(id)),
    focusedId: focused !== null && included.has(focused) ? focused : null,
  };
}

function serializeTrees(
  store: Store,
  roots: readonly NodeId[],
  readTurn: (node: Node) => number | undefined,
): { nodes: SerializedNode[]; included: ReadonlySet<NodeId> } {
  const retained = retainedNodes(store, roots);
  const included = new Set(retained.keys());
  const nodes = Array.from(retained.values(), (node) =>
    serializeNode(node, readTurn(node), included),
  );
  // Removing destroyed records from the saved order can shift a surviving pin.
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const parent of nodes) {
    for (const [index, id] of (parent.container?.childOrder ?? []).entries()) {
      const placement = byId.get(id)?.membership?.placement;
      if (placement && typeof placement.pinned === 'number') placement.pinned = index;
    }
  }
  return { nodes, included };
}

function serializeSubtree(
  store: Store,
  rootId: NodeId,
  readTurn: (node: Node) => number | undefined,
): SerializedStore {
  const { nodes, included } = serializeTrees(store, [rootId], readTurn);
  const rootEntry = nodes[0];
  if (!rootEntry) throw new NodeNotFoundError(rootId);

  // Within this snapshot the subtree root IS a root: its parent is not here.
  const rootPlacement = rootEntry.membership?.placement;
  delete rootEntry.membership;

  const focusedId = store.focusedIdTruth;
  const out: SerializedStore = {
    version: 5,
    nodes,
    rootIds: [rootId],
    focusedId: focusedId !== null && included.has(focusedId) ? focusedId : null,
  };
  if (rootPlacement && Object.keys(rootPlacement).length > 0) out.rootPlacement = rootPlacement;
  return out;
}
