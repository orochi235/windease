import { resolveLiveCollapse } from '../../../collapse.js';
import { effectiveStack } from '../../../focus/strategy-visibility.js';
import { nodeToLayoutItem } from '../../../layout-node-adapter.js';
import type { LayoutStrategy, Size } from '../../../layout-types.js';
import type { ContainerCap, Node, NodeId } from '../../../node.js';
import { strategyOptions } from '../../../same-config.js';
import { containerStateFor, type FloatInput, floatNode } from '../../../tear.js';
import { trace } from '../../../trace.js';
import { toLayoutDelta, toLocalPoint } from '../../../view.js';
import { checkAccept } from '../accept/check.js';
import { sourceFloatStrategy, tearStrategyFor } from '../tree.js';
import type { DropTarget, DropWorld, Point } from '../types.js';

/** Float the source in `targetId` with its top-left corner at the cursor. */
export function dropTear(
  world: DropWorld,
  draggingId: NodeId,
  targetId: NodeId,
  cursor: Point,
  live: () => boolean,
): void {
  try {
    if (!live() || world.dropTargets.get(targetId)?.getDropIntent?.(cursor)?.kind === 'reject') {
      return;
    }
    const strategy = tearStrategyFor(world, draggingId, targetId);
    const input = tearInputAt(world, draggingId, targetId, cursor);
    if (!strategy || !input) {
      trace('dnd', `drop failed: tear into ${targetId} lost its strategy or bounds`);
      return;
    }
    if (!checkAccept(world, draggingId, { targetId, tear: true, cursor }, input) || !live()) return;
    const { at } = input;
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
  const target = world.dropTargets.get(targetId);
  const frame = layoutFrame(target);
  if (cursor && !frame) return undefined;
  const size = world.readTearSize();
  const from = sourceFloatStrategy(world, draggingId, targetId);
  let at = { x: 0, y: 0 };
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
        container: ContainerCap;
        extent: Size;
        layout: LayoutStrategy<unknown>['layout'];
        initialState: LayoutStrategy<unknown>['initialState'];
        children: readonly Node[];
        measured: readonly (Size | undefined)[];
        collapsed: readonly (number | undefined)[];
        size: Size | undefined;
        fallback: Size | undefined;
      }
    | undefined;

  return () => {
    const source = store.getNodeTruth(draggingId);
    const stackId = source?.membership?.parentId;
    const stack = stackId === undefined ? undefined : store.getNodeTruth(stackId);
    const container = stack?.container;
    if (stackId === undefined || !stack || !container) return undefined;
    const config = strategyOptions(container.config);
    const strategy = world.getStrategy?.(container.strategyId);
    const fixed = effectiveStack(store, stack, config, strategy)?.options.tearSize as
      | Partial<Size>
      | undefined;
    if (typeof fixed?.w === 'number' && typeof fixed.h === 'number' && fixed.w > 0 && fixed.h > 0) {
      return { w: fixed.w, h: fixed.h };
    }
    const frame = layoutFrame(world.dropTargets.get(stackId));
    let fallback: Size | undefined;
    if (frame && strategy) {
      const extent = { ...frame.container };
      const children = store
        .getChildrenTruth(stackId)
        .filter((child) => child.lifecycle.state === 'visible');
      const measured = children.map((child) =>
        child.hints?.sizing ? world.naturalSizeOf?.(stackId, child.id) : undefined,
      );
      const drag = world.readCollapseDrag?.();
      const collapsed = children.map((child) =>
        resolveLiveCollapse({ store, id: child.id, parentId: stackId, ...(drag ? { drag } : {}) }),
      );
      if (
        previous?.container !== container ||
        previous.extent.w !== extent.w ||
        previous.extent.h !== extent.h ||
        previous.layout !== strategy.layout ||
        previous.initialState !== strategy.initialState ||
        previous.children.length !== children.length ||
        children.some((child, i) => previous?.children[i] !== child) ||
        collapsed.some((held, i) => held?.extent !== previous?.collapsed[i]) ||
        measured.some(
          (size, i) => size?.w !== previous?.measured[i]?.w || size?.h !== previous?.measured[i]?.h,
        )
      ) {
        const items = children.map((child, i) => {
          const item = nodeToLayoutItem(child);
          const natural = measured[i];
          if (natural) item.natural = natural;
          const held = collapsed[i];
          if (held) item.collapse = held;
          return item;
        });
        const { placements } = strategy.layout({
          items,
          container: extent,
          state: containerStateFor(store, stackId, strategy, { items, options: config }),
          options: config,
        });
        const body = placements.get(draggingId);
        const alternate = placements.values().next().value;
        previous = {
          container,
          extent,
          layout: strategy.layout,
          initialState: strategy.initialState,
          children,
          measured: measured.map((size) => size && { ...size }),
          collapsed: collapsed.map((held) => held?.extent),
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
