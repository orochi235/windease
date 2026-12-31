import { layoutContextOf, layoutInput, layoutRow } from '../../../layout-node-adapter.js';
import type { LayoutStrategy, Size } from '../../../layout-types.js';
import type { NodeId } from '../../../node.js';
import { sameConfig, strategyOptions } from '../../../same-config.js';
import type { ScreenPoint } from '../../../space.js';
import { capturingTrialInputs, recordTrialInput } from '../../../store/trial.js';
import type { DragFloatInput } from '../../../tear/types.js';
import { containerStateFor, drawnPlacements } from '../../../tear.js';
import { toLayoutDelta, toLocalPoint } from '../../../view.js';
import { sourceFloatStrategy, stackArrangementFor } from '../tree.js';
import type { DropTarget, DropWorld } from '../types.js';

/** Geometry and sizing shared by the hover projection and the committed tear. */
export function tearInputAt(
  world: DropWorld,
  draggingId: NodeId,
  targetId: NodeId,
  cursor?: ScreenPoint,
): DragFloatInput | undefined {
  const geometry = tearGeometry(world.dropTargets.get(targetId), cursor);
  if (capturingTrialInputs(world.store)) {
    const x = geometry?.at.x;
    const y = geometry?.at.y;
    const w = geometry?.container?.w;
    const h = geometry?.container?.h;
    recordTrialInput(world.store, () => {
      const current = tearGeometry(world.dropTargets.get(targetId), cursor);
      return (
        current?.at.x === x &&
        current?.at.y === y &&
        current?.container?.w === w &&
        current?.container?.h === h
      );
    });
  }
  if (!geometry) return undefined;
  const size = world.readTearSize();
  const from = sourceFloatStrategy(world, draggingId, targetId);
  const drag = world.readCollapseDrag?.();
  const input: DragFloatInput = geometry;
  if (drag !== undefined) input.drag = drag;
  if (size) input.size = size;
  if (from) input.from = from;
  input.naturalSizeOf = world.naturalSizeOf;
  return input;
}

function tearGeometry(
  target: DropTarget | undefined,
  cursor: ScreenPoint | undefined,
): Pick<DragFloatInput, 'at' | 'container'> | undefined {
  const frame = layoutFrame(target);
  if (cursor && !frame) return undefined;
  let at: DragFloatInput['at'] = { x: 0, y: 0 };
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
  return { at, ...(frame ? { container: frame.container } : {}) };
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

/** The torn tab's own body, else the first one drawn, for a tab the stack withholds. Undefined where
 *  neither has an area, as before the stack is measured. */
function bodySize(
  placements: ReadonlyMap<string, Size>,
  id: NodeId,
  isTab: (id: NodeId) => boolean,
): Size | undefined {
  const own = placements.get(id);
  if (own && own.w > 0 && own.h > 0) return { w: own.w, h: own.h };
  for (const [child, rect] of placements) {
    if (rect.w > 0 && rect.h > 0 && isTab(child as NodeId)) return { w: rect.w, h: rect.h };
  }
  return undefined;
}

/**
 * The size a torn tab floats at: what its mounted stack draws it at, else,
 * where that gives no body, a layout run here and reused while its inputs are current.
 */
export function tearSizeReader(world: DropWorld, draggingId: NodeId): () => Size | undefined {
  const { store } = world;
  let previous:
    | {
        strategy: LayoutStrategy<unknown>;
        layout: LayoutStrategy<unknown>['layout'];
        /** What that layout ran with. Built fresh each time, so it holds still to compare. */
        input: Parameters<LayoutStrategy<unknown>['layout']>[0];
        body: Size | undefined;
      }
    | undefined;

  return () => {
    const source = store.truth.getNode(draggingId);
    const stackId = source?.membership?.parentId;
    const stack = stackId === undefined ? undefined : store.truth.getNode(stackId);
    const container = stack?.container;
    if (stackId === undefined || !stack || !container) return undefined;
    const config = strategyOptions(container.config);
    const arrangement = stackArrangementFor(world, stack);
    const strategy = arrangement?.strategy;
    const fixed = arrangement?.stack.options.tearSize as Partial<Size> | undefined;
    if (typeof fixed?.w === 'number' && typeof fixed.h === 'number' && fixed.w > 0 && fixed.h > 0) {
      return { w: fixed.w, h: fixed.h };
    }
    const preferred = world.readSourceTarget?.(stackId);
    const target =
      preferred === undefined ? world.dropTargets.get(stackId) : (preferred ?? undefined);
    const readNatural = preferred === undefined ? world.naturalSizeOf : world.readSourceNaturalSize;
    const readPlacements = target?.drawnPlacements;
    const drawn = readPlacements
      ? readPlacements.call(target)
      : preferred !== undefined
        ? undefined
        : drawnPlacements(store, stackId);
    // Any laid-out tab body sets the default size, including for inactive tabs.
    const isTab = (id: NodeId) => {
      const child = store.truth.getNode(id);
      return Boolean(child && arrangement?.stack.includes(child));
    };
    let body = drawn && bodySize(drawn, draggingId, isTab);
    const frame = body ? undefined : layoutFrame(target);
    if (frame && strategy) {
      const extent = { ...frame.container };
      const host = layoutContextOf(store, stack);
      const ctx = {
        ...host,
        natural: (id: NodeId) => readNatural?.(stackId, id),
        drag: world.readCollapseDrag ? (world.readCollapseDrag() ?? undefined) : host.drag,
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
      if (
        previous?.layout !== strategy.layout ||
        !sameConfig(previous.strategy, strategy) ||
        !sameConfig(previous.input, input)
      ) {
        previous = {
          strategy,
          layout: strategy.layout,
          input,
          body: bodySize(strategy.layout(input).placements, draggingId, isTab),
        };
      }
      body = previous.body;
    }
    if (body) return body;
    if (source?.hints?.sizing) {
      const measured = readNatural?.(stackId, draggingId);
      if (measured && measured.w > 0 && measured.h > 0) return measured;
    }
    return undefined;
  };
}
