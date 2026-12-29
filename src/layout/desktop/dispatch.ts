import type { LayoutItem, LayoutStrategy, PlacementProposal, Rect } from '../../layout-types.js';
import { asNodeId, type NodeId } from '../../node.js';
import { paintOrderFor, paintRankOf } from '../../paint-rank.js';
import type { LayoutPoint } from '../../space.js';
import { trace } from '../../trace.js';
import {
  dispatchControl,
  moveDesktopRecords,
  parseControl,
  SHADE_POSITION_KEY,
  type ShadePosition,
  unzoomForDrag,
  ZOOM_RECORD_KEY,
  zoomOf,
} from '../desktop-controls.js';
import { dragDelta, itemSize, itemWant } from '../item-place.js';
import { onTopLayer } from '../layer.js';
import { placementOf, withPlacement } from '../placement-of.js';
import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
  REQUIRES_UNLOCKED_MOVE,
} from '../placement-proposal.js';
import {
  DEFAULT_HANDLE_SIZE,
  DEFAULT_SHADE_HEIGHT,
  DESKTOP_DRAG_PREFIX,
  DESKTOP_RESIZE_PREFIX,
  type DesktopConfig,
} from './config.js';
import { type desktopGeometry, dragAxes } from './layout.js';
import { clampWindow, placeWindows } from './place.js';
import { EDGES, type Edge, edgeRange, resizeEdges, sidesOf } from './resize.js';
import { desktopResizeAnchor } from './resize-edge.js';

type Dispatch = NonNullable<LayoutStrategy['dispatchAffordance']>;
type DispatchContext = Omit<Parameters<Dispatch>[0], 'state'>;
type DispatchResult = ReturnType<Dispatch>;
type PlacedWindows = ReturnType<typeof placeWindows>['windows'];
type WindowHolds = Map<NodeId, Partial<LayoutPoint>>;
export type DesktopGeometry = (
  changes?: readonly PlacementProposal[],
  held?: ReadonlyMap<NodeId, Partial<LayoutPoint>>,
) => Pick<ReturnType<typeof desktopGeometry>, 'placed' | 'shaded'>;

function holdWindowPositions(
  shown: PlacedWindows,
  arrange: (held: WindowHolds) => PlacedWindows,
  shouldHold: (item: LayoutItem, id: NodeId) => boolean,
  held: WindowHolds = new Map(),
) {
  const before = new Map(shown.map(({ item, rect }) => [asNodeId(item.id), rect]));
  // A hold removes a window from the cascade and may change later slots.
  let added: boolean;
  do {
    added = false;
    for (const { item, rect } of arrange(held)) {
      const id = asNodeId(item.id);
      const prior = before.get(id);
      if (!prior || held.has(id) || !shouldHold(item, id)) continue;
      if (prior.x === rect.x && prior.y === rect.y) continue;
      // An implicit position needs both coordinates to keep its cascade slot.
      const explicit = itemWant(item);
      held.set(id, {
        ...(!explicit || prior.x !== rect.x ? { x: prior.x } : {}),
        ...(!explicit || prior.y !== rect.y ? { y: prior.y } : {}),
      });
      added = true;
    }
  } while (added);
  return held;
}

function holdCascade(
  ctx: DispatchContext,
  shown: PlacedWindows,
  order: readonly NodeId[],
  moving?: PlacementProposal,
) {
  const { store, container, options } = ctx;
  const before = new Map(shown.map(({ item }) => [asNodeId(item.id), item]));
  const items = order.flatMap((id) => {
    const item = before.get(id);
    if (!item) return [];
    return moving?.id === id ? withPlacement(item, moving.patch) : item;
  });
  return holdWindowPositions(
    shown,
    (held) =>
      placeWindows(
        items.map((item) => {
          const hold = held.get(asNodeId(item.id));
          return hold ? withPlacement(item, { ...hold }) : item;
        }),
        options as DesktopConfig,
        container,
      ).windows,
    (item, id) => !itemWant(item) && (!moving || store.truth.isLocked(id, 'move')),
  );
}

/** Keep a shade where the window was and preserve locked neighbors through either layer's toggle. */
export function holdMinimizedWindows(
  ctx: DispatchContext,
  geometry: DesktopGeometry,
  proposals: DispatchResult,
): DispatchResult {
  if (!proposals) return proposals;
  const toggled = proposals.filter(({ patch }) => Object.hasOwn(patch, 'minimized'));
  if (toggled.length === 0) return proposals;
  const minimizing = new Set(
    toggled.filter(({ patch }) => patch.minimized === true).map(({ id }) => id),
  );
  const restoring = new Set(
    toggled.filter(({ patch }) => patch.minimized !== true).map(({ id }) => id),
  );
  const shown = geometry().placed.windows;
  const arrange = (held: WindowHolds) => geometry(proposals, held).placed.windows;
  // First pin the changed window. That alone can put a locked neighbor back
  // in its original cascade slot.
  const holds = holdWindowPositions(shown, arrange, (_item, id) => minimizing.has(id));
  holdWindowPositions(
    shown,
    arrange,
    (item, id) => !restoring.has(id) && !itemWant(item) && ctx.store.truth.isLocked(id, 'move'),
    holds,
  );
  if (holds.size === 0) return proposals;
  const changes = proposals.map(({ id, patch }) => {
    const position = holds.get(id);
    holds.delete(id);
    if (!position) return { id, patch };
    if (!minimizing.has(id)) return { id, patch: { ...patch, ...position } };
    const { x, y } = ctx.store.truth.getNode(id)?.membership?.placement ?? {};
    const prior: ShadePosition['prior'] = {};
    if (typeof x === 'number' && Number.isFinite(x)) prior.x = x;
    if (typeof y === 'number' && Number.isFinite(y)) prior.y = y;
    const record: ShadePosition = { wrote: position, prior };
    return { id, patch: { ...patch, ...position, [SHADE_POSITION_KEY]: record } };
  });
  for (const [id, position] of holds) changes.push({ id, patch: { ...position } });
  return groupPlacementHolds(changes, proposals);
}

function groupPlacementHolds(
  changes: PlacementProposal[],
  existing?: AtomicPlacementProposals,
): PlacementProposal[] {
  const atomic = existing?.[APPLY_ATOMIC_PLACEMENT];
  if (atomic || changes.length > 1) {
    Object.assign(changes, {
      [APPLY_ATOMIC_PLACEMENT]: atomic ?? ((write: () => void) => write()),
    });
  }
  const move = existing?.[REQUIRES_UNLOCKED_MOVE];
  if (move !== undefined) Object.assign(changes, { [REQUIRES_UNLOCKED_MOVE]: move });
  return changes;
}

function withCascadeHolds(
  ctx: DispatchContext,
  shown: PlacedWindows,
  item: LayoutItem,
  patch: Record<string, unknown>,
): PlacementProposal[] {
  const move = { id: asNodeId(item.id), patch };
  if (itemWant(item) && itemWant(withPlacement(item, patch))) return [move];
  const holds = holdCascade(
    ctx,
    shown,
    shown.map(({ item }) => asNodeId(item.id)),
    move,
  );
  const own = holds.get(move.id);
  holds.delete(move.id);
  const proposals = [
    own ? { ...move, patch: { ...patch, ...own } } : move,
    ...Array.from(holds, ([id, hold]) => ({ id, patch: { ...hold } })),
  ];
  return groupPlacementHolds(proposals);
}

/** How far a drag carries its handle. A pointer drag resolves against the
 *  pointer, so travel past a bound is given back before the window moves again.
 *  `band` is the rect a move was gripped in: an unzoom changes its width under
 *  the pointer, which then holds its fraction of it. */
function gripDelta(label: string, { event, affordance }: DispatchContext, band?: Rect) {
  const delta = dragDelta(label, event.payload);
  const { point, grabOffset, grabRatio, handleGrabRatioY } = event.payload;
  if (!point || !grabOffset) return delta;
  const at = affordance.rect;
  const x = band && grabRatio ? band.x + grabRatio.x * band.w : at.x + at.w / 2 + grabOffset.x;
  const y =
    band && handleGrabRatioY !== undefined
      ? at.y + at.h * handleGrabRatioY
      : at.y + at.h / 2 + grabOffset.y;
  // A handle that kept up with the pointer moves by exactly the delta.
  const settle = (want: number, by: number) =>
    Number.isFinite(want) && Math.abs(want - by) > 1e-6 ? want : by;
  return { dx: settle(point.x - x, delta.dx), dy: settle(point.y - y, delta.dy) };
}

/** Moves one or two sides of a window within {@link edgeRange}, writing
 *  `placement.size` and, for the left and top sides, `x` / `y`. */
function resizeWindow(ctx: DispatchContext, windows: PlacedWindows) {
  const { event, store, container } = ctx;
  const rest = event.affordanceId.slice(DESKTOP_RESIZE_PREFIX.length);
  const cut = rest.indexOf(':');
  const edge = rest.slice(0, cut) as Edge;
  const id = asNodeId(rest.slice(cut + 1));
  if (!EDGES.includes(edge)) return;
  if (store.truth.isLocked(id, 'resize')) {
    trace('layout', `desktop: ${id} resize refused (lock.resize)`);
    return;
  }
  const cfg = ctx.options as DesktopConfig;
  const shown = windows.find((p) => p.item.id === id);
  if (!shown || shown.minimized || !resizeEdges(shown.item, cfg).includes(edge)) return;
  const { item, rect } = shown;
  const moveLocked = store.truth.isLocked(id, 'move');
  const { point, edgeGrabOffset } = event.payload;
  const anchor = point && edgeGrabOffset ? desktopResizeAnchor(edge, rect) : undefined;
  const delta =
    point && edgeGrabOffset && anchor
      ? { dx: point.x - anchor.x - edgeGrabOffset.x, dy: point.y - anchor.y - edgeGrabOffset.y }
      : gripDelta(`desktop: ${id} resize`, ctx);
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
    const r = edgeRange(side, rect, item, container, cfg, moveLocked);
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
  const placement = placementOf(item);
  const size = zoomOf(placement) ? { w: rect.w, h: rect.h } : { ...placement.size };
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
  return withCascadeHolds(ctx, windows, item, patch);
}

/** `desktopStrategy.dispatchAffordance` for the desktop's own affordances: a
 *  control click, an edge resize, or a title-band drag. */
export function dispatchDesktop(ctx: DispatchContext, geometry: DesktopGeometry): DispatchResult {
  const { event, affordance, store } = ctx;
  const control = parseControl(event.affordanceId);
  if (control) {
    if (event.kind !== 'click') return;
    if (control.control === 'depth') {
      const id = asNodeId(control.id);
      const {
        placed: { windows: shown },
        shaded,
      } = geometry();
      if (shaded.has(id)) {
        trace('layout', `desktop: ${id} depth refused (shaded icon fallback)`);
        return;
      }
      const window = shown.find(({ item }) => item.id === id);
      if (
        !window ||
        store.truth.isLocked(ctx.parentId, 'arrange') ||
        store.truth.getPinnedIndex(id) !== null
      )
        return;
      const childOrder = store.truth.getNode(ctx.parentId)?.container?.childOrder;
      if (!childOrder) return;
      const windowIds = new Set(
        shown
          .filter(
            ({ item }) => !shaded.has(item.id) && onTopLayer(item) === onTopLayer(window.item),
          )
          .map(({ item }) => item.id),
      );
      const rankOf = (child: NodeId) => paintRankOf(store.truth.getNode(child));
      const peers = paintOrderFor(
        childOrder.filter((child) => windowIds.has(child)),
        rankOf,
      );
      const back = peers[0];
      const front = peers.at(-1);
      if (!back || !front || back === front || !peers.includes(id)) return;
      const direction = front === id ? -1 : 1;
      const edge = direction < 0 ? back : front;
      return [{ id, patch: { rank: rankOf(edge) + direction } }];
    }
    if (control.control === 'minimize') {
      return holdMinimizedWindows(
        ctx,
        geometry,
        dispatchControl(store, event.affordanceId, () => undefined, ctx.container),
      );
    }
    const windows = control.control === 'zoom' ? geometry().placed.windows : undefined;
    const shown = (id: string) =>
      (windows ?? geometry().placed.windows).find((p) => p.item.id === id)?.rect;
    const item = ctx.items.find(({ id }) => id === control.id);
    const hints = item?.hints;
    const contentSize =
      item && (hints?.sizing?.w === 'content' || hints?.sizing?.h === 'content')
        ? itemSize(item)
        : undefined;
    const proposals = dispatchControl(
      store,
      event.affordanceId,
      shown,
      ctx.container,
      hints?.maxSize,
      contentSize ?? undefined,
    );
    const zoom = proposals?.[0];
    const window = windows?.find(({ item }) => item.id === control.id);
    return windows && zoom && window
      ? withCascadeHolds(ctx, windows, window.item, zoom.patch)
      : proposals;
  }
  if (event.kind !== 'drag') return;
  const {
    placed: { windows },
  } = geometry();
  if (event.affordanceId.startsWith(DESKTOP_RESIZE_PREFIX)) {
    return resizeWindow(ctx, windows);
  }
  const id = asNodeId(event.affordanceId.slice(DESKTOP_DRAG_PREFIX.length));
  if (store.truth.isLocked(id, 'move')) {
    trace('layout', `desktop: ${id} drag refused (lock.move)`);
    return;
  }
  const shown = windows.find((window) => window.item.id === id);
  if (!shown) return;
  const { item, rect } = shown;
  const cfg = ctx.options as DesktopConfig;
  const axes = dragAxes(item, cfg);
  if (!axes) return;
  const movesX = axes !== 'y' && affordance.kind !== 'drag-y';
  const movesY = axes !== 'x' && affordance.kind !== 'drag-x';
  const delta = gripDelta(`desktop: ${id}`, ctx, rect);
  const dx = movesX ? delta.dx : 0;
  const dy = movesY ? delta.dy : 0;
  if (dx === 0 && dy === 0) return;
  // Use current placement while publication is pending, including cascade and clamp.
  let next = { x: rect.x + dx, y: rect.y + dy };
  const point = event.payload.point;
  const pointer = point
    ? {
        ...(movesX ? { x: { point: point.x, start: point.x - dx } } : {}),
        ...(movesY ? { y: { point: point.y, start: point.y - dy } } : {}),
      }
    : undefined;
  const handleSize = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
  const shadeHeight =
    placementOf(item).minimized === true ? (cfg.shadeHeight ?? DEFAULT_SHADE_HEIGHT) : undefined;
  const band = { ...rect, h: Math.min(handleSize, rect.h) };
  const unzoom = unzoomForDrag(
    store,
    item,
    band,
    next,
    handleSize,
    shadeHeight,
    pointer,
    event.payload.handleGrabRatioY,
  );
  if (unzoom) next = unzoom.at;
  const size = unzoom ? unzoom.size : rect;
  if (cfg.clamp && size) {
    next = clampWindow(
      next,
      { w: size.w, h: shadeHeight ?? size.h },
      ctx.container,
      cfg.clamp,
      handleSize,
    );
  }
  trace('layout', `desktop: ${id} dragged to ${next.x},${next.y}`);
  const wanted = itemWant(item);
  const moved = {
    ...(!wanted || movesX ? { x: next.x } : {}),
    ...(!wanted || movesY ? { y: next.y } : {}),
  };
  const patch = unzoom
    ? { ...unzoom.patch, ...moved }
    : { ...moved, ...moveDesktopRecords(item, moved) };
  return Object.assign(withCascadeHolds(ctx, windows, item, patch), {
    [REQUIRES_UNLOCKED_MOVE]: id,
  });
}
