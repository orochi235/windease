import { placementOf } from '../../../layout/placement-of.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { Size } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import { placeRespectingPins } from '../../../pinning.js';
import { orderIndexFor, wraps } from '../tree.js';
import type { AcceptItem, DropCandidate, DropWorld } from '../types.js';

export interface PlacementProjection {
  patch: Record<string, unknown>;
  preferredSize?: Size | null;
}

/** The visible children in the order and placement the committed drop would use. */
export function prospectiveItems(
  world: Pick<DropWorld, 'store' | 'naturalSizeOf'>,
  targetId: NodeId,
  draggingId: NodeId,
  drop?: DropCandidate,
  projection?: PlacementProjection,
): AcceptItem[] {
  const { store } = world;
  const container = store.getNodeTruth(targetId)?.container;
  const order = [...(container?.childOrder ?? [])];
  const intent = drop?.intent;
  const wrap = intent !== undefined && wraps(world, intent);
  const currentIndex = order.indexOf(draggingId);
  if (currentIndex !== -1) order.splice(currentIndex, 1);
  let projected = order;
  if (!wrap) {
    const requested =
      intent?.kind === 'cell' && currentIndex !== -1
        ? currentIndex
        : (drop?.orderIndex ?? orderIndexFor(world, draggingId, targetId, drop?.asked));
    const at = Math.min(Math.max(requested ?? order.length, 0), order.length);
    order.splice(at, 0, draggingId);
    if (intent?.kind !== 'cell' || currentIndex === -1) {
      projected = placeRespectingPins(order, draggingId, at, (id) => store.getPinnedIndex(id));
    }
  }

  const items: AcceptItem[] = [];
  for (const [index, id] of projected.entries()) {
    const child = store.getNodeTruth(id);
    if (child?.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    if (id === draggingId) {
      const parentId = child.membership?.parentId;
      if (parentId !== undefined && item.hints?.sizing && !drop?.tear) {
        const natural = world.naturalSizeOf?.(parentId, id);
        if (natural) item.natural = natural;
      }
      const placement = { ...placementOf(item) };
      // Ordinary flow moves release the old grid cell, even in the same parent.
      delete placement.cell;
      if (intent?.kind === 'cell') placement.cell = intent.cell;
      if (store.getPinnedIndex(draggingId) !== null && container?.allowsPinning)
        placement.pinned = index;
      else delete placement.pinned;
      for (const [key, value] of Object.entries(projection?.patch ?? {})) {
        if (value === undefined) delete placement[key];
        else placement[key] = value;
      }
      if (Object.keys(placement).length > 0) {
        item.placement = placement;
        item.meta = placement;
      } else {
        delete item.placement;
        delete item.meta;
      }
      if (projection?.preferredSize === null) {
        delete item.hints?.preferredSize;
        if (item.hints && Object.keys(item.hints).length === 0) delete item.hints;
      } else if (projection?.preferredSize) {
        item.hints = { ...item.hints, preferredSize: projection.preferredSize };
      }
    }
    items.push(item);
  }
  return items;
}
