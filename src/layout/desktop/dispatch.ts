import type { LayoutItem, LayoutStrategy } from '../../layout-types.js';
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
  DEFAULT_EDGE_SIZE,
  DEFAULT_HANDLE_SIZE,
  DEFAULT_SHADE_HEIGHT,
  DESKTOP_DRAG_PREFIX,
  DESKTOP_RESIZE_PREFIX,
  type DesktopConfig,
} from './config.js';
import { clampWindow, layers, placeWindows } from './place.js';
import { EDGES, type Edge, edgeRange, resizeEdges, sidesOf } from './resize.js';

type Dispatch = NonNullable<LayoutStrategy['dispatchAffordance']>;
type DispatchContext = Omit<Parameters<Dispatch>[0], 'state'>;
type DispatchResult = ReturnType<Dispatch>;

/** Moves one or two sides of a window within {@link edgeRange}, writing
 *  `placement.size` and, for the left and top sides, `x` / `y`. */
function resizeWindow(ctx: DispatchContext, windows: readonly LayoutItem[]) {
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
  const shown = placeWindows(windows, cfg, container).windows.find((p) => p.item.id === id);
  if (!shown || shown.minimized || !resizeEdges(shown.item, cfg).includes(edge)) return;
  const { item, rect } = shown;
  const edgeSize = cfg.edgeSize ?? DEFAULT_EDGE_SIZE;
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
    const r = edgeRange(side, rect, item, container, edgeSize);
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
  const size = { ...(item.placement?.size ?? {}) };
  if (next.w !== rect.w) size.w = next.w;
  if (next.h !== rect.h) size.h = next.h;
  // A resized window is no longer the zoomed rect, so it has nothing to restore.
  const patch: Record<string, unknown> = { size, [ZOOM_RECORD_KEY]: undefined };
  const wanted = itemWant(item);
  if (
    next.x !== rect.x ||
    next.y !== rect.y ||
    (cfg.clamp && wanted && (wanted.x !== rect.x || wanted.y !== rect.y))
  ) {
    patch.x = next.x;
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
export function dispatchDesktop(ctx: DispatchContext, hasInner: boolean): DispatchResult {
  const { event, affordance, store } = ctx;
  const control = parseControl(event.affordanceId);
  if (control) {
    if (event.kind !== 'click') return;
    const windows = layers(ctx.items, ctx.options, hasInner).windows;
    if (control.control === 'depth') {
      const id = asNodeId(control.id);
      const window = windows.find((item) => item.id === id);
      const parent = store.getNodeTruth(ctx.parentId)?.container;
      if (
        !window ||
        !parent ||
        store.isLocked(ctx.parentId, 'arrange') ||
        store.isLocked(id, 'move') ||
        store.getPinnedIndex(id) !== null
      )
        return;
      const peers = windows.filter((item) => onTopLayer(item) === onTopLayer(window));
      const back = peers[0];
      const front = peers.at(-1);
      if (!back || !front || back === front) return;
      const to = front === window ? back : front;
      const index = parent.childOrder.indexOf(asNodeId(to.id));
      if (index >= 0) store.reorderInParent(id, index);
      return;
    }
    const shown = (id: string) =>
      placeWindows(windows, ctx.options as DesktopConfig, ctx.container).windows.find(
        (p) => p.item.id === id,
      )?.rect;
    return dispatchControl(store, event.affordanceId, shown, ctx.container);
  }
  if (event.kind !== 'drag') return;
  if (event.affordanceId.startsWith(DESKTOP_RESIZE_PREFIX)) {
    return resizeWindow(ctx, layers(ctx.items, ctx.options, hasInner).windows);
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
  const item = ctx.items.find((i) => i.id === id);
  const point = event.payload.point;
  const pointer =
    affordance.kind !== 'drag-y' && point ? { x: point.x, startX: point.x - dx } : undefined;
  const unzoom = item && unzoomForDrag(store, item, affordance.rect, next, pointer);
  if (unzoom) next = unzoom.at;
  const size = unzoom ? unzoom.size : item && itemSize(item);
  if (cfg.clamp && item && size) {
    const h =
      placementOf(item).minimized === true ? (cfg.shadeHeight ?? DEFAULT_SHADE_HEIGHT) : size.h;
    const band = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
    next = clampWindow(next, { w: size.w, h }, ctx.container, cfg.clamp, band);
  }
  trace('layout', `desktop: ${id} dragged to ${next.x},${next.y}`);
  return [{ id, patch: unzoom ? { ...unzoom.patch, ...next } : next }];
}
