import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { Size } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import { containerStateFor, type FloatInput, floatNode } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { toLayoutDelta, toLocalPoint } from '../../../view.js';
import { sourceFloatStrategy, tearStrategyFor } from '../tree.js';
import type { DropTarget, DropWorld, Point } from '../types.js';

/** Float the source in `targetId` with its top-left corner at the cursor. */
export function dropTear(
  world: DropWorld,
  draggingId: NodeId,
  targetId: NodeId,
  cursor: Point,
): void {
  const strategy = tearStrategyFor(world, draggingId, targetId);
  const input = tearInputAt(world, draggingId, targetId, cursor);
  if (!strategy || !input) {
    trace('dnd', `drop failed: tear into ${targetId} lost its strategy or bounds`);
    return;
  }
  const { at } = input;
  try {
    floatNode(world.store, strategy, draggingId, targetId, input);
    trace('dnd', `drop: tear ${draggingId} → ${targetId} at (${at.x}, ${at.y})`);
  } catch (err) {
    trace('dnd', `drop failed: ${(err as Error).message}`);
  }
}

/** Geometry and sizing shared by the hover projection and the committed tear. */
export function tearInputAt(
  world: DropWorld,
  draggingId: NodeId,
  targetId: NodeId,
  cursor?: Point,
): FloatInput | undefined {
  if (!cursor) return { at: { x: 0, y: 0 } };
  const target = world.dropTargets.get(targetId);
  const frame = layoutFrame(target);
  if (!frame) return undefined;
  const { box, scale, container } = frame;
  const at =
    target?.contentPoint?.(cursor) ??
    (scale
      ? toLocalPoint(
          cursor,
          {
            x: scale.x < 0 ? box.x + box.w : box.x,
            y: scale.y < 0 ? box.y + box.h : box.y,
          },
          scale,
        )
      : { x: cursor.x - box.x, y: cursor.y - box.y });
  const size = world.readTearSize();
  const from = sourceFloatStrategy(world, draggingId, targetId);
  return { at, container, ...(size ? { size } : {}), ...(from ? { from } : {}) };
}

function layoutFrame(target: DropTarget | undefined) {
  const box = target?.frame?.() ?? target?.bounds();
  if (!box) return undefined;
  const scale = target?.scale?.();
  const extent = scale ? toLayoutDelta(box.w, box.h, scale) : { dx: box.w, dy: box.h };
  return { box, scale, container: { w: Math.abs(extent.dx), h: Math.abs(extent.dy) } };
}

/**
 * The size a torn-out tab floats at: the stack's `tearSize`, else the rect
 * the stack's strategy gives its body at the stack's registered bounds.
 * Undefined when the stack has neither, which leaves the node's hints alone.
 */
export function tornSize(world: DropWorld, draggingId: NodeId): Size | undefined {
  const { store } = world;
  const stackId = store.getNodeTruth(draggingId)?.membership?.parentId;
  const container = stackId === undefined ? undefined : store.getNodeTruth(stackId)?.container;
  if (stackId === undefined || !container) return undefined;
  const config = (container.config ?? {}) as Record<string, unknown>;
  const fixed = config.tearSize as Partial<Size> | undefined;
  if (typeof fixed?.w === 'number' && typeof fixed.h === 'number' && fixed.w > 0 && fixed.h > 0) {
    return { w: fixed.w, h: fixed.h };
  }
  const frame = layoutFrame(world.dropTargets.get(stackId));
  const strategy = world.getStrategy?.(container.strategyId);
  if (!frame || !strategy) return undefined;
  const items = store
    .getChildren(stackId)
    .filter((c) => c.lifecycle.state === 'visible')
    .map(nodeToLayoutItem);
  const { placements } = strategy.layout({
    items,
    container: frame.container,
    state: containerStateFor(store, stackId, strategy, { items, options: config }),
    options: config,
  });
  const body = placements.get(draggingId) ?? placements.values().next().value;
  return body && body.w > 0 && body.h > 0 ? { w: body.w, h: body.h } : undefined;
}
