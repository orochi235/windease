import { NodeNotFoundError } from '../errors.js';
import type { Node, NodeId } from '../node.js';
import type { Store } from '../store/index.js';
import type { SerializedNode, SerializedStore } from './types.js';

function serializeNode(node: Node, turn: number | undefined): SerializedNode {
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
      childOrder: node.container.childOrder,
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
  return {
    version: 5,
    nodes: serializeTrees(store, store.rootIdsTruth, readTurn),
    rootIds: [...store.rootIdsTruth],
    focusedId: store.focusedIdTruth,
  };
}

function serializeTrees(
  store: Store,
  roots: readonly NodeId[],
  readTurn: (node: Node) => number | undefined,
): SerializedNode[] {
  const nodes: SerializedNode[] = [];
  const pending = [...roots].reverse();
  for (let id = pending.pop(); id !== undefined; id = pending.pop()) {
    const node = store.getNodeTruth(id);
    if (!node || node.lifecycle.state === 'destroyed') continue;
    nodes.push(serializeNode(node, readTurn(node)));
    const children = node.container?.childOrder ?? [];
    for (let i = children.length - 1; i >= 0; i--) pending.push(children[i]!);
  }
  return nodes;
}

function serializeSubtree(
  store: Store,
  rootId: NodeId,
  readTurn: (node: Node) => number | undefined,
): SerializedStore {
  const nodes = serializeTrees(store, [rootId], readTurn);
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
    focusedId: focusedId !== null && nodes.some((node) => node.id === focusedId) ? focusedId : null,
  };
  if (rootPlacement && Object.keys(rootPlacement).length > 0) out.rootPlacement = rootPlacement;
  return out;
}
