import type { DepartureReplacement } from '../drop-departure.js';
import type { NodeId } from '../node.js';
import type { Store } from '../store/index.js';

/**
 * A drop seam counts the children a host renders — layout places only
 * `visible` ones — with the dragged node left out. `childOrder` also holds
 * hidden and never-shown children, so the two indices part wherever one sits.
 * These convert between them, against `parentId`'s order with `sourceId`
 * removed: the list `moveNode`'s `at` indexes.
 */

function publishedVisibleOrder(store: Store, parentId: NodeId, sourceId?: NodeId): NodeId[] {
  return (store.getNode(parentId)?.container?.childOrder ?? []).filter(
    (id) => id !== sourceId && store.getNode(id)?.lifecycle.state === 'visible',
  );
}

/** The truth order index immediately before the drawn anchor, or after the
 * previous surviving anchor when the pane at that seam has since moved away. */
export function orderIndexOfSeam(
  store: Store,
  parentId: NodeId,
  sourceId: NodeId,
  seam: number,
): number {
  const visible = publishedVisibleOrder(store, parentId, sourceId);
  const truth = (store.getNodeTruth(parentId)?.container?.childOrder ?? []).filter(
    (id) => id !== sourceId,
  );
  return orderIndexOfVisibleSeam(visible, truth, seam);
}

/** Translate a visible seam into its slot among visible, hidden and mounted children. */
export function orderIndexOfVisibleSeam(
  visible: readonly NodeId[],
  order: readonly NodeId[],
  seam: number,
): number {
  if (visible.length === 0) return seam;
  const at = Math.max(0, Math.min(seam, visible.length));
  const indices = new Map(order.map((id, index) => [id, index]));
  const anchor = visible[at];
  const drawnIndex = anchor === undefined ? undefined : indices.get(anchor);
  if (drawnIndex !== undefined) return drawnIndex;
  for (const id of visible.slice(0, at).reverse()) {
    const index = indices.get(id);
    if (index !== undefined) return index + 1;
  }
  for (const id of visible.slice(at + 1)) {
    const index = indices.get(id);
    if (index !== undefined) return index;
  }
  return Math.min(at, order.length);
}

/** The published seam an insertion at a truth order index occupies. */
export function seamOfOrderIndex(
  store: Store,
  parentId: NodeId,
  sourceId: NodeId,
  index: number,
  order = store.getNodeTruth(parentId)?.container?.childOrder ?? [],
  replacement?: DepartureReplacement,
): number {
  const visible = new Set(publishedVisibleOrder(store, parentId, sourceId));
  if (replacement && visible.delete(replacement.group.id)) {
    if (replacement.survivor.lifecycle.state === 'visible') visible.add(replacement.survivor.id);
  }
  let seam = 0;
  let others = 0;
  for (const id of order) {
    if (id === sourceId) continue;
    if (others++ >= index) break;
    if (visible.has(id)) seam++;
  }
  return seam;
}

/**
 * A seam counted among `drawn` — the children a host actually drew, in order,
 * with the dragged node left out — as a seam among `parentId`'s visible
 * children, which is what a drop's index counts. The two part where a strategy
 * withholds visible children: other pages of a paged container, a stack's
 * hidden tabs, a grid's unplaced overflow.
 */
export function visibleSeamOf(
  store: Store,
  parentId: NodeId,
  sourceId: NodeId | undefined,
  drawn: readonly string[],
  seam: number,
): number {
  if (drawn.length === 0) return seam;
  const visible = publishedVisibleOrder(store, parentId, sourceId);
  if (visible.length === drawn.length && visible.every((id, i) => id === drawn[i])) return seam;
  const i = Math.max(0, Math.min(seam, drawn.length));
  const anchor = i < drawn.length ? drawn[i] : drawn[drawn.length - 1];
  const at = visible.indexOf(anchor as NodeId);
  if (at < 0) return seam;
  return i < drawn.length ? at : at + 1;
}
