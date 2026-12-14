import type { LayoutStrategy } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { trace } from '../../trace.js';
import {
  dispatchControl,
  parseControl,
  unzoomForDrag,
  ZOOM_RECORD_KEY,
} from '../desktop-controls.js';
import { dragDelta, itemSize, itemWant } from '../item-place.js';
import { onTopLayer } from '../layer.js';
import { placementOf } from '../placement-of.js';
import {
  DEFAULT_HANDLE_SIZE,
  DEFAULT_SHADE_HEIGHT,
  DESKTOP_DRAG_PREFIX,
  DESKTOP_RESIZE_PREFIX,
  type DesktopConfig,
} from './config.js';
import { clampWindow, type placeWindows } from './place.js';
import { EDGES, type Edge, edgeRange, resizeEdges, sidesOf } from './resize.js';

type Dispatch = NonNullable<LayoutStrategy['dispatchAffordance']>;
type DispatchContext = Omit<Parameters<Dispatch>[0], 'state'>;
type DispatchResult = ReturnType<Dispatch>;
type PlacedWindows = ReturnType<typeof placeWindows>['windows'];

/** Moves one or two sides of a window within {@link edgeRange}, writing
 *  `placement.size` and, for the left and top sides, `x` / `y`. */
function resizeWindow(ctx: DispatchContext, windows: PlacedWindows) {
  const { event, store, container } = ctx;
  const rest = event.affordanceId.slice(DESKTOP_RESIZE_PREFIX.length);
  const cut = rest.indexOf(':');
  const edge = rest.slice(0, cut) as Edge;
  const id = asNodeId(rest.slice(cut + 1));
  if (!EDGES.includes(edge)) return;
  if (store.isLocked(id, 'resize')) {
    trace('layout', `desktop: ${id} resize refused (lock.resize)`);
    return;
  }
  const cfg = ctx.options as DesktopConfig;
  const shown = windows.find((p) => p.item.id === id);
  if (!shown || shown.minimized || !resizeEdges(shown.item, cfg).includes(edge)) return;
  const { item, rect } = shown;
  const moveLocked = store.isLocked(id, 'move');
  const delta = dragDelta(`desktop: ${id} resize`, event.payload);
  const sides = sidesOf(edge);
  const next = { ...rect };
  for (const side of [sides.x, sides.y]) {
    if (!side) continue;
    if (moveLocked && (side === 'w' || side === 'n')) {
      trace('layout', `desktop: ${id} ${side} side refused (lock.move)`);
      continue;
    }
    const horizontal = side === 'w' || side === 'e';
    const raw = horizontal ? delta.dx : delta.dy;
    if (raw === 0) continue;
    const r = edgeRange(side, rect, item, container, cfg);
    const to = Math.max(r.min, Math.min(r.max, r.now + raw));
    if (side === 'e') next.w = to - rect.x;
    else if (side === 's') next.h = to - rect.y;
    else if (side === 'w') {
      next.x = to;
      next.w = rect.x + rect.w - to;
    } else {
      next.y = to;
      next.h = rect.y + rect.h - to;
    }
  }
  if (next.w === rect.w && next.h === rect.h) return;
  const size = { ...placementOf(item).size };
  if (next.w !== rect.w) size.w = next.w;
  if (next.h !== rect.h) size.h = next.h;
  // A resized window is no longer the zoomed rect, so it has nothing to restore.
  const patch: Record<string, unknown> = { size, [ZOOM_RECORD_KEY]: undefined };
  const wanted = itemWant(item);
  if (!moveLocked) {
    if (!wanted || next.x !== rect.x || (next.w !== rect.w && cfg.clamp && wanted.x !== rect.x))
      patch.x = next.x;
    if (!wanted || next.y !== rect.y || (next.h !== rect.h && cfg.clamp && wanted.y !== rect.y))
      patch.y = next.y;
  }
  trace(
    'layout',
    `desktop: ${id} resized from ${edge} to ${next.w}x${next.h} at ${next.x},${next.y}`,
  );
  return [{ id, patch }];
}

/** `desktopStrategy.dispatchAffordance` for the desktop's own affordances: a
 *  control click, an edge resize, or a title-band drag. */
export function dispatchDesktop(
  ctx: DispatchContext,
  shownWindows: () => PlacedWindows,
): DispatchResult {
  const { event, affordance, store } = ctx;
  const control = parseControl(event.affordanceId);
  if (control) {
    if (event.kind !== 'click') return;
    if (control.control === 'depth') {
      const id = asNodeId(control.id);
      const windows = shownWindows().map(({ item }) => item);
      const window = windows.find((item) => item.id === id);
      const parent = store.getNodeTruth(ctx.parentId)?.container;
      if (
        !window ||
        !parent ||
        store.isLocked(ctx.parentId, 'arrange') ||
        store.getPinnedIndex(id) !== null
      )
        return;
      const peers = windows.filter((item) => onTopLayer(item) === onTopLayer(window));
      const back = peers[0];
      const front = peers.at(-1);
      if (!back || !front || back === front) return;
      const direction = front === window ? -1 : 1;
      const target = direction < 0 ? back : front;
      const order = parent.childOrder;
      let index = order.indexOf(asNodeId(target.id));
      while (index >= 0 && index < order.length && store.getPinnedIndex(order[index]!) !== null) {
        index += direction;
      }
      if (index >= 0 && index < order.length) {
        const placement = store.getNodeTruth(id)?.membership?.placement;
        store.reorderInParent(id, index, {
          force: true,
          ...(placement && 'cell' in placement
            ? { arrivalPlacement: { cell: placement.cell } }
            : {}),
        });
      }
      return;
    }
    const shown = (id: string) => shownWindows().find((p) => p.item.id === id)?.rect;
    return dispatchControl(store, event.affordanceId, shown, ctx.container);
  }
  if (event.kind !== 'drag') return;
  if (event.affordanceId.startsWith(DESKTOP_RESIZE_PREFIX)) {
    return resizeWindow(ctx, shownWindows());
  }
  const id = asNodeId(event.affordanceId.slice(DESKTOP_DRAG_PREFIX.length));
  if (store.isLocked(id, 'move')) {
    trace('layout', `desktop: ${id} drag refused (lock.move)`);
    return;
  }
  const delta = dragDelta(`desktop: ${id}`, event.payload);
  const dx = affordance.kind === 'drag-y' ? 0 : delta.dx;
  const dy = affordance.kind === 'drag-x' ? 0 : delta.dy;
  if (dx === 0 && dy === 0) return;
  // From where it shows, not the stored value: a cascaded window has none.
  let next = { x: affordance.rect.x + dx, y: affordance.rect.y + dy };
  const cfg = ctx.options as DesktopConfig;
  const shownItem = ctx.items.find((i) => i.id === id);
  const actual = store.getNodeTruth(id)?.membership?.placement;
  const item = shownItem && actual ? { ...shownItem, placement: actual, meta: actual } : shownItem;
  const point = event.payload.point;
  const pointer = point
    ? {
        ...(affordance.kind !== 'drag-y' ? { x: { point: point.x, start: point.x - dx } } : {}),
        ...(affordance.kind !== 'drag-x' ? { y: { point: point.y, start: point.y - dy } } : {}),
      }
    : undefined;
  const handleSize = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
  const unzoom = item && unzoomForDrag(store, item, affordance.rect, next, handleSize, pointer);
  if (unzoom) next = unzoom.at;
  const size = unzoom ? unzoom.size : item && itemSize(item);
  if (cfg.clamp && item && size) {
    const h =
      placementOf(item).minimized === true ? (cfg.shadeHeight ?? DEFAULT_SHADE_HEIGHT) : size.h;
    next = clampWindow(next, { w: size.w, h }, ctx.container, cfg.clamp, handleSize);
  }
  trace('layout', `desktop: ${id} dragged to ${next.x},${next.y}`);
  if (unzoom && Object.hasOwn(unzoom.patch, 'size')) {
    return [{ id, patch: { ...unzoom.patch, ...next } }];
  }
  const wanted = item && itemWant(item);
  return [
    {
      id,
      patch: {
        ...unzoom?.patch,
        ...(!wanted || affordance.kind !== 'drag-y' ? { x: next.x } : {}),
        ...(!wanted || affordance.kind !== 'drag-x' ? { y: next.y } : {}),
      },
    },
  ];
}
