import { layoutContextOf, layoutInput, layoutRow } from '../../../layout-node-adapter.js';
import type { LayoutStrategy, Size } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import { sameConfig, strategyOptions } from '../../../same-config.js';
import type { ScreenPoint } from '../../../space.js';
import { containerStateFor, type FloatInput } from '../../../tear.js';
import { toLayoutDelta, toLocalPoint } from '../../../view.js';
import { dropStackSelection, dropStrategyAt, sourceFloatStrategy } from '../tree.js';
import type { DropTarget, DropWorld } from '../types.js';

/** Geometry and sizing shared by the hover projection and the committed tear. */
export function tearInputAt(
  world: DropWorld,
  draggingId: NodeId,
  targetId: NodeId,
  cursor?: ScreenPoint,
): FloatInput | undefined {
  const target = world.dropTargets.get(targetId);
  const frame = layoutFrame(target);
  if (cursor && !frame) return undefined;
  const size = world.readTearSize();
  const from = sourceFloatStrategy(world, draggingId, targetId);
  let at: FloatInput['at'] = { x: 0, y: 0 };
  if (cursor && frame) {
    const { box, scale } = frame;
    at =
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
  }
  const drag = world.readCollapseDrag?.();
  return {
    at,
    ...(drag ? { drag } : {}),
    ...(frame ? { container: frame.container } : {}),
    ...(size ? { size } : {}),
    ...(from ? { from } : {}),
    ...(world.naturalSizeOf
      ? { naturalSizeOf: (id: NodeId) => world.naturalSizeOf?.(targetId, id) }
      : {}),
  };
}

function layoutFrame(target: DropTarget | undefined) {
  const box = target?.frame ? target.frame() : target?.bounds();
  if (!box) return undefined;
  const scale = target?.scale?.();
  const measured = target?.layoutExtent?.();
  if (measured) return { box, scale, container: measured };
  const extent = scale ? toLayoutDelta(box.w, box.h, scale) : { dx: box.w, dy: box.h };
  return { box, scale, container: { w: Math.abs(extent.dx), h: Math.abs(extent.dy) } };
}

/** Reuse a stack's body layout while its measured inputs are current. */
export function tearSizeReader(world: DropWorld, draggingId: NodeId): () => Size | undefined {
  const { store } = world;
  let previous:
    | {
        layout: LayoutStrategy<unknown>['layout'];
        /** What that layout ran with. Built fresh each time, so it holds still to compare. */
        input: Parameters<LayoutStrategy<unknown>['layout']>[0];
        size: Size | undefined;
        fallback: Size | undefined;
      }
    | undefined;

  return () => {
    const source = store.truth.getNode(draggingId);
    const stackId = source?.membership?.parentId;
    const stack = stackId === undefined ? undefined : store.truth.getNode(stackId);
    const container = stack?.container;
    if (stackId === undefined || !stack || !container) return undefined;
    const config = strategyOptions(container.config);
    const strategy = dropStrategyAt(world, stack);
    const fixed = dropStackSelection(world, stack)?.options.tearSize as Partial<Size> | undefined;
    if (typeof fixed?.w === 'number' && typeof fixed.h === 'number' && fixed.w > 0 && fixed.h > 0) {
      return { w: fixed.w, h: fixed.h };
    }
    const frame = layoutFrame(world.dropTargets.get(stackId));
    let fallback: Size | undefined;
    if (frame && strategy) {
      const extent = { ...frame.container };
      const host = layoutContextOf(store, stack);
      const ctx = {
        ...host,
        natural: (id: NodeId) => world.naturalSizeOf?.(stackId, id),
        drag: world.readCollapseDrag?.() ?? host.drag,
        // The size a tab floats at doesn't follow the pointer.
        pointer: undefined,
      };
      const row = layoutRow(store.truth, stackId, ctx);
      const input = layoutInput(row, ctx, {
        container: extent,
        state: containerStateFor(store.truth, stackId, strategy, {
          items: row.items,
          options: config,
        }),
        options: config,
      });
      if (previous?.layout !== strategy.layout || !sameConfig(previous.input, input)) {
        const { placements } = strategy.layout(input);
        const body = placements.get(draggingId);
        const alternate = placements.values().next().value;
        previous = {
          layout: strategy.layout,
          input,
          size: body && body.w > 0 && body.h > 0 ? { w: body.w, h: body.h } : undefined,
          fallback:
            alternate && alternate.w > 0 && alternate.h > 0
              ? { w: alternate.w, h: alternate.h }
              : undefined,
        };
      }
      if (previous.size) return previous.size;
      fallback = previous.fallback;
    }
    if (source?.hints?.sizing) {
      const measured = world.naturalSizeOf?.(stackId, draggingId);
      if (measured && measured.w > 0 && measured.h > 0) return measured;
    }
    return fallback;
  };
}
