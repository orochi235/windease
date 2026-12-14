import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { Size } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import { containerStateFor, floatNode } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { toLayoutDelta, toLocalPoint } from '../../../view.js';
import { sourceFloatStrategy, tearStrategyFor } from '../tree.js';
import type { DropWorld, Point } from '../types.js';

/** Float the source in `targetId` with its top-left corner at the cursor. */
export function dropTear(
  world: DropWorld,
  draggingId: NodeId,
  targetId: NodeId,
  cursor: Point,
): void {
  const strategy = tearStrategyFor(world, draggingId, targetId);
  const target = world.dropTargets.get(targetId);
  const box = target?.bounds();
  if (!strategy || !box) {
    trace('dnd', `drop failed: tear into ${targetId} lost its strategy or bounds`);
    return;
  }
  const scale = target?.scale?.();
  const at = scale
    ? toLocalPoint(cursor, box, scale)
    : { x: cursor.x - box.x, y: cursor.y - box.y };
  const size = tornSize(world, draggingId);
  try {
    const extent = scale ? toLayoutDelta(box.w, box.h, scale) : { dx: box.w, dy: box.h };
    const from = sourceFloatStrategy(world, draggingId, targetId);
    floatNode(world.store, strategy, draggingId, targetId, {
      at,
      container: { w: extent.dx, h: extent.dy },
      ...(size ? { size } : {}),
      ...(from ? { from } : {}),
    });
    trace('dnd', `drop: tear ${draggingId} → ${targetId} at (${at.x}, ${at.y})`);
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}

/**
 * The size a torn-out tab floats at: the stack's `tearSize`, else the rect
 * the stack's strategy gives its body at the stack's registered bounds.
 * Undefined when the stack has neither, which leaves the node's hints alone.
 */
function tornSize(world: DropWorld, draggingId: NodeId): Size | undefined {
  const { store } = world;
  const stackId = store.getNode(draggingId)?.membership?.parentId;
  const container = stackId === undefined ? undefined : store.getNode(stackId)?.container;
  if (stackId === undefined || !container) return undefined;
  const config = (container.config ?? {}) as Record<string, unknown>;
  const fixed = config.tearSize as Partial<Size> | undefined;
  if (typeof fixed?.w === 'number' && typeof fixed.h === 'number' && fixed.w > 0 && fixed.h > 0) {
    return { w: fixed.w, h: fixed.h };
  }
  const target = world.dropTargets.get(stackId);
  const box = target?.bounds();
  const strategy = world.getStrategy?.(container.strategyId);
  if (!box || !strategy) return undefined;
  const scale = target?.scale?.();
  const extent = scale ? toLayoutDelta(box.w, box.h, scale) : { dx: box.w, dy: box.h };
  const items = store
    .getChildren(stackId)
    .filter((c) => c.lifecycle.state === 'visible')
    .map(nodeToLayoutItem);
  const { placements } = strategy.layout({
    items,
    container: { w: extent.dx, h: extent.dy },
    state: containerStateFor(store, stackId, strategy),
    options: config,
  });
  const body = placements.get(draggingId) ?? placements.values().next().value;
  return body && body.w > 0 && body.h > 0 ? { w: body.w, h: body.h } : undefined;
}
