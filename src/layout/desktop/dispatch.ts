import type { LayoutItem, LayoutStrategy, PlacementProposal, Rect } from '../../layout-types.js';
import { asNodeId, type NodeId } from '../../node.js';
import { paintOrderFor, paintRankOf } from '../../paint-rank.js';
import type { LayoutPoint } from '../../space.js';
import { trace } from '../../trace.js';
import {
  CASCADE_FOOTPRINT,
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
import { placementOf } from '../placement-of.js';
import {
  APPLY_ATOMIC_PLACEMENT,
  type AtomicPlacementProposals,
  HAND_OFF_COMMITTED_PLACEMENT,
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
import { cascadeFootprint, clampWindow, type placeWindows } from './place.js';
import {
  applyResizeAxis,
  EDGES,
  type Edge,
  limitResize,
  resizeEdges,
  resizePlan,
} from './resize.js';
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
  const reserved = new Map<NodeId, { w: number; h: number }>();
  const arrange = (held: WindowHolds) => {
    const slots: PlacementProposal[] = [];
    for (const { item, rect } of shown) {
      const id = asNodeId(item.id);
      if (held.has(id) && minimizing.has(id) && needsCascadeSlot(item)) {
        const footprint = { w: rect.w, h: rect.h };
        reserved.set(id, footprint);
        slots.push({ id, patch: { [CASCADE_FOOTPRINT]: footprint } });
      }
    }
    return geometry([...proposals, ...slots], held).placed.windows;
  };
  // First pin the changed window. That alone can put a locked neighbor back
  // in its original cascade slot.
  const holds = holdWindowPositions(shown, arrange, (_item, id) => minimizing.has(id));
  holdWindowPositions(
    shown,
    arrange,
    (item, id) => !restoring.has(id) && !itemWant(item) && ctx.store.truth.isLocked(id, 'move'),
    holds,
  );

  const changes = proposals.map(({ id, patch }) => {
    const position = holds.get(id);
    holds.delete(id);
    if (!position) return { id, patch };
    if (!minimizing.has(id)) return { id, patch: { ...patch, ...position } };
    const { x, y } = ctx.store.truth.getNode(id)?.membership?.placement ?? {};
    const prior: ShadePosition['prior'] = {};
    if (typeof x === 'number' && Number.isFinite(x)) prior.x = x;
    if (typeof y === 'number' && Number.isFinite(y)) prior.y = y;
    const footprint = reserved.get(id);
    const record: ShadePosition = {
      wrote: position,
      prior,
      ...(footprint ? { reservedCascade: true } : {}),
    };
    return {
      id,
      patch: {
        ...patch,
        ...position,
        ...(footprint ? { [CASCADE_FOOTPRINT]: footprint } : {}),
        [SHADE_POSITION_KEY]: record,
      },
    };
  });
  for (const [id, position] of holds) {
    const prior = ctx.store.truth.getNode(id)?.membership?.placement;
    const record: ShadePosition = {
      wrote: position,
      prior: {
        ...(typeof prior?.x === 'number' ? { x: prior.x } : {}),
        ...(typeof prior?.y === 'number' ? { y: prior.y } : {}),
      },
      neighbor: true,
    };
    changes.push({ id, patch: { ...position, [SHADE_POSITION_KEY]: record } });
  }
  if (restoring.size > 0) {
    for (const { item, rect } of shown) {
      const id = asNodeId(item.id);
      const placement = placementOf(item);
      const record = placement[SHADE_POSITION_KEY] as ShadePosition | undefined;
      if (!record?.neighbor || restoring.has(id) || minimizing.has(id)) continue;
      const unchanged = placement.x === record.wrote.x && placement.y === record.wrote.y;
      const release = {
        id,
        patch: {
          ...(unchanged ? { x: record.prior.x, y: record.prior.y } : {}),
          [SHADE_POSITION_KEY]: undefined,
        },
      };
      if (unchanged) {
        const next = geometry([...changes, release]).placed.windows.find((p) => p.item.id === id);
        if (next?.rect.x !== rect.x || next.rect.y !== rect.y) continue;
      }
      changes.push(release);
    }
  }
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
  if (existing?.[HAND_OFF_COMMITTED_PLACEMENT])
    Object.assign(changes, { [HAND_OFF_COMMITTED_PLACEMENT]: true });
  const move = existing?.[REQUIRES_UNLOCKED_MOVE];
  if (move !== undefined) Object.assign(changes, { [REQUIRES_UNLOCKED_MOVE]: move });
  return changes;
}

function needsCascadeSlot(item: LayoutItem): boolean {
  return !itemWant(item) && !cascadeFootprint(placementOf(item)[CASCADE_FOOTPRINT]);
}

/** A changed automatic window still consumes the same part of the cascade. */
function withCascadeSlot(
  { item, rect }: PlacedWindows[number],
  patch: Record<string, unknown>,
): PlacementProposal[] {
  const id = asNodeId(item.id);
  if (!needsCascadeSlot(item)) return [{ id, patch }];
  // Hand off the first explicit placement and its reserved slot as one write.
  patch[CASCADE_FOOTPRINT] = { w: rect.w, h: rect.h };
  return Object.assign([{ id, patch }], {
    [HAND_OFF_COMMITTED_PLACEMENT]: true,
  });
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

/** Moves one or two sides of a window within its resize plan, writing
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
  const plan = resizePlan(edge, rect, item, container, cfg, shown.requested, moveLocked);
  const next = { ...rect };
  applyResizeAxis(next, plan.x, limitResize(plan.x, delta.dx));
  applyResizeAxis(next, plan.y, limitResize(plan.y, delta.dy));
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
  return withCascadeSlot(shown, patch);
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
    if (!windows || !zoom || !window) return proposals;
    const changes = withCascadeSlot(window, zoom.patch);
    return holdMinimizedWindows(ctx, geometry, changes);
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
  const patch = {
    ...unzoom?.patch,
    ...moved,
    ...moveDesktopRecords(item, moved, !unzoom),
  };
  return Object.assign(withCascadeSlot(shown, patch), {
    [REQUIRES_UNLOCKED_MOVE]: id,
  });
}
