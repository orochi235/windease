import { placementOf } from '../../../layout/placement-of.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { NodeId } from '../../../node.js';
import { containerStateFor } from '../../../tear.js';
import type { DropIntent } from '../../dropIntent.js';
import { tearStrategyFor, wraps } from '../tree.js';
import type { AcceptItem, DropWorld } from '../types.js';

/** The children `targetId` would hold after the drop, as layout sees them:
 *  spans and placement carried, the source appended if it is new here. A
 *  torn-out source carries the placement its float would write, so a
 *  strategy that tiles some children does not count it among them. A drop
 *  that wraps the onto-child leaves the source out: it lands in the new
 *  group, which takes the onto-child's slot and placement. */
export function prospectiveItems(
  world: Pick<DropWorld, 'store' | 'getStrategy'>,
  targetId: NodeId,
  draggingId: NodeId,
  tear = false,
  intent?: DropIntent,
): AcceptItem[] {
  const { store } = world;
  const items: AcceptItem[] = [];
  const wrap = intent !== undefined && wraps(world, intent);
  let alreadyChild = wrap;
  for (const child of store.getChildren(targetId)) {
    if (child.id === draggingId) {
      if (wrap) continue;
      alreadyChild = true;
    }
    if (child.lifecycle.state !== 'visible') continue;
    const item = nodeToLayoutItem(child) as AcceptItem;
    if (child.id === draggingId && intent?.kind === 'cell') {
      item.placement = { ...placementOf(item), cell: intent.cell };
      item.meta = item.placement;
    }
    items.push(item);
  }
  if (!alreadyChild) {
    const source = store.getNode(draggingId);
    const item = (source ? nodeToLayoutItem(source) : { id: draggingId }) as AcceptItem;
    if (intent?.kind === 'cell') {
      item.placement = { ...placementOf(item), cell: intent.cell };
      item.meta = item.placement;
    } else if (item.placement?.cell !== undefined) {
      delete item.placement.cell;
    }
    const strategy = tear ? tearStrategyFor(world, draggingId, targetId) : undefined;
    if (strategy?.float) {
      const options = (store.getNode(targetId)?.container?.config ?? {}) as Record<string, unknown>;
      const { placement } = strategy.float.place({
        id: draggingId,
        at: { x: 0, y: 0 },
        state: containerStateFor(store, targetId, strategy),
        options,
      });
      item.placement = { ...placementOf(item), ...placement };
      item.meta = item.placement;
    }
    items.push(item);
  }
  return items;
}
