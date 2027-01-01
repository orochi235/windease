import type {
  Affordance,
  DepartureLayout,
  FloatHook,
  HiddenItem,
  LayoutEvent,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  Overflow,
  PlacedRect,
  Rect,
  Size,
  StickyInset,
} from '../layout-types.js';
import { drawnResizeLock } from '../layout-types.js';
import { RAISE_MODES } from '../policies.js';
import type { LayoutPoint } from '../space.js';
import { trace } from '../trace.js';
import {
  forwardInner,
  innerHidden,
  innerStateFor,
  type LayoutInput,
  scopedAffordance,
} from './forward.js';
import { copyWithLazyBounds } from './frame-fields.js';
import {
  compositeSpec,
  forwardDropConfig,
  innerConfig,
  innerConfigPatch,
  withInnerStrategy,
} from './inner-config.js';
import { dragDelta, tearSizeOf } from './item-place.js';
import { layerBaseline, onTopLayer } from './layer.js';
import { placementOf } from './placement-of.js';
import { withPreviewItem } from './preview-items.js';
import { stuckRect } from './sticky.js';
import { copyStickyTracks } from './sticky-track.js';

/** The four corners a floating item can anchor to. */
export const FLOATING_CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;

/** One of {@link FLOATING_CORNERS}. */
export type Corner = (typeof FLOATING_CORNERS)[number];

/** A rect a floating item can snap into: the container, or one tiled pane. */
export interface SnapTarget {
  /** The pane's item id, or null for the container itself. */
  id: string | null;
  rect: Rect;
  /** Where a sticky target is drawn, relative to its resting rect. */
  offset?: LayoutPoint;
}

/** Which target and corner an item is anchored to. */
export interface SnapHit {
  corner: Corner;
  to: string | null;
}

/** The whole container as a snap target. */
export function containerTarget(container: Size): SnapTarget {
  return { id: null, rect: { x: 0, y: 0, z: 0, w: container.w, h: container.h } };
}

/** Where an item of `size` rests when anchored to `corner` of `within`, `inset` px in. */
export function cornerOrigin(corner: Corner, size: Size, within: Rect, inset: number): LayoutPoint {
  const left = corner === 'top-left' || corner === 'bottom-left';
  const top = corner === 'top-left' || corner === 'top-right';
  return {
    x: left ? within.x + inset : within.x + within.w - size.w - inset,
    y: top ? within.y + inset : within.y + within.h - size.h - inset,
  };
}

/** What a block can be anchored to: a corner, or the middle of its target. */
export const ANCHORS = [...FLOATING_CORNERS, 'center'] as const;
/** One of {@link ANCHORS}. */
export type Anchor = (typeof ANCHORS)[number];

/** {@link cornerOrigin}, with `center` as well: centered on `within`, where the inset means nothing. */
export function anchorOrigin(anchor: Anchor, size: Size, within: Rect, inset: number): LayoutPoint {
  if (anchor !== 'center') return cornerOrigin(anchor, size, within, inset);
  return { x: within.x + (within.w - size.w) / 2, y: within.y + (within.h - size.h) / 2 };
}

/**
 * Nearest eligible corner of any target whose resting origin is within
 * `threshold` of `at` on BOTH axes, or null. Per-axis rather than by radius:
 * with inset and threshold both 12, a panel shoved into the corner sits at
 * (0,0), which is 12 away on each axis but 16.97 away by radius — the gesture
 * that most clearly means "snap here".
 */
export function snapCorner(
  at: LayoutPoint,
  size: Size,
  targets: readonly SnapTarget[],
  inset: number,
  threshold: number,
  eligible: readonly Corner[],
  container?: Size,
  overflow?: Overflow,
): SnapHit | null {
  let best: SnapHit | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const target of targets) {
    for (const corner of eligible) {
      const atCorner = cornerOrigin(corner, size, target.rect, inset);
      const origin = container
        ? clampToContent(atCorner, size, container, target.id === null ? undefined : overflow)
        : atCorner;
      const dx = Math.abs(origin.x + (target.offset?.x ?? 0) - at.x);
      const dy = Math.abs(origin.y + (target.offset?.y ?? 0) - at.y);
      if (dx > threshold || dy > threshold) continue;
      const distance = Math.max(dx, dy);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { corner, to: target.id };
      }
    }
  }
  return best;
}

/** The values floating's `config.snap` accepts. `'corner'` rests a dropped
 *  item on a corner at its own size; `'fill'` resizes it to fill the pane of
 *  the inner strategy it is dropped on, as FancyZones does. */
export const FLOATING_SNAP = ['corner', 'fill'] as const;

/** One of {@link FLOATING_SNAP}. */
export type FloatingSnap = (typeof FLOATING_SNAP)[number];

/** Where one floating item rests. `anchor` is a sticky cache over `x`/`y`. */
export interface FloatingPlacement {
  x: number;
  y: number;
  anchor: Corner | null;
  /** The pane the anchor belongs to; absent means the container's own corner. */
  anchorTo?: string;
  /** The displayed anchor position when the drag last entered or moved within it. */
  anchoredAt?: LayoutPoint;
  /** Under `snap: 'fill'`, the pane this item fills. `x`/`y` stay its free
   *  position at its own size, which it returns to when it leaves the pane or
   *  the pane goes away. */
  fill?: string;
  /** Keyboard travel from the displayed center while it still fills the same pane. */
  fillNudge?: LayoutPoint;
  /** Size retained when a resize-locked float leaves a filled pane. */
  detachedSize?: Size;
}

export function isFloating(item: LayoutItem): boolean {
  return placementOf(item).floating === true;
}

export function eligibleCorners(item: LayoutItem): readonly Corner[] {
  const raw = placementOf(item).snapCorners;
  if (!Array.isArray(raw)) return FLOATING_CORNERS;
  const kept = raw.filter((c): c is Corner =>
    (FLOATING_CORNERS as readonly string[]).includes(c as string),
  );
  return kept.length > 0 ? kept : FLOATING_CORNERS;
}

/** The explicit tear size, else per axis the measured size, the preferred one, then a fixed
 *  `placement.size`, which a pane floated out of a tiling layout may be all it has. */
export function sizeOf(item: LayoutItem): Size {
  const preferred = item.hints?.preferredSize;
  const fixed = placementOf(item).size;
  const usable = (n: number | undefined): n is number =>
    n !== undefined && Number.isFinite(n) && n > 0;
  const w = item.natural?.w;
  const h = item.natural?.h;
  const tear = tearSizeOf(item);
  return (
    tear ?? {
      w: usable(w) ? w : (preferred?.w ?? fixed?.w ?? 0),
      h: usable(h) ? h : (preferred?.h ?? fixed?.h ?? 0),
    }
  );
}

/** The size a float hook's strategy draws a child at, for a deformation that places by it.
 *  A hook without one draws at `itemSize`. */
export const FLOAT_DRAWN_SIZE = Symbol('floatDrawnSize');

export interface SizedFloatHook<TState> extends FloatHook<TState> {
  [FLOAT_DRAWN_SIZE]?: (
    item: LayoutItem,
    options?: Record<string, unknown>,
    size?: Size,
    incoming?: boolean,
  ) => Size | null;
}

function usableSize(size: Size): boolean {
  return Number.isFinite(size.w) && size.w > 0 && Number.isFinite(size.h) && size.h > 0;
}

export function clampToContainer(at: LayoutPoint, size: Size, container: Size): LayoutPoint {
  return {
    x: Math.max(0, Math.min(at.x, container.w - size.w)),
    y: Math.max(0, Math.min(at.y, container.h - size.h)),
  };
}

function clampToContent(
  at: LayoutPoint,
  size: Size,
  viewport: Size,
  overflow: Overflow | undefined,
): LayoutPoint {
  const left = 0 - (overflow?.left ?? 0);
  const top = 0 - (overflow?.top ?? 0);
  return {
    x: Math.max(left, Math.min(at.x, viewport.w + (overflow?.w ?? 0) - size.w)),
    y: Math.max(top, Math.min(at.y, viewport.h + (overflow?.h ?? 0) - size.h)),
  };
}

/**
 * Where an item rests right now: its anchor's corner when it has one that still
 * resolves, and its free position otherwise. A pane anchor stops resolving when
 * the pane is gone, which falls back to the last stored anchor origin. Either way
 * the result is clamped into the container, top-left edge first.
 */
export function resolveOrigin(
  place: FloatingPlacement,
  size: Size,
  container: Size,
  inset: number,
  panes?: ReadonlyMap<string, Rect>,
  overflow?: Overflow,
): LayoutPoint {
  if (place.anchor === null) return clampToContent(place, size, container, overflow);
  const within =
    place.anchorTo === undefined ? containerTarget(container).rect : panes?.get(place.anchorTo);
  if (!within) return clampToContent(place.anchoredAt ?? place, size, container, overflow);
  return clampToContent(
    cornerOrigin(place.anchor, size, within, inset),
    size,
    container,
    place.anchorTo === undefined ? undefined : overflow,
  );
}

/** Floating items sit a layer above whatever the inner strategy tiled. */
const FLOATING_Z = 1;

const fillTarget = (place: FloatingPlacement, fill: boolean): string | undefined =>
  fill ? place.fill : undefined;

function filledPane(id: string | undefined, panes: ReadonlyMap<string, Rect> | undefined) {
  const pane = id === undefined ? undefined : panes?.get(id);
  return pane && usableSize(pane) ? pane : undefined;
}

export function rectOf(
  item: LayoutItem,
  place: FloatingPlacement,
  container: Size,
  inset: number,
  panes?: ReadonlyMap<string, Rect>,
  fill = false,
  overflow?: Overflow,
): Rect {
  const filled = fill ? filledPane(place.fill, panes) : undefined;
  if (filled) return { x: filled.x, y: filled.y, z: FLOATING_Z, w: filled.w, h: filled.h };
  const size = ((item[drawnResizeLock] ?? item.lock?.resize) && place.detachedSize) || sizeOf(item);
  // The seed has a corner and has never acquired free coordinates.
  const seeded =
    place.anchor !== null && place.anchoredAt === undefined && place.x === 0 && place.y === 0;
  const origin =
    !fill || seeded
      ? resolveOrigin(place, size, container, inset, panes, overflow)
      : clampToContent(place, size, container, overflow);
  return { x: origin.x, y: origin.y, z: FLOATING_Z, w: size.w, h: size.h };
}

function relativeSticky(rect: Rect, owner: Rect, inset: StickyInset): StickyInset {
  const nearX = rect.x - owner.x;
  const nearY = rect.y - owner.y;
  return copyStickyTracks(inset, {
    ...inset,
    ...(inset.x === undefined
      ? {}
      : { x: inset.x + (inset.trailingX ? owner.w - rect.w - nearX : nearX) }),
    ...(inset.y === undefined
      ? {}
      : { y: inset.y + (inset.trailingY ? owner.h - rect.h - nearY : nearY) }),
  });
}

function usesPaneGeometry(cfg: FloatingConfig) {
  return cfg.snapToPanes || cfg.snap === 'fill';
}

function configuredRect(
  item: LayoutItem,
  place: FloatingPlacement,
  container: Size,
  cfg: FloatingConfig,
  layout: LayoutResult<string> | undefined,
): Rect {
  const panes = usesPaneGeometry(cfg) ? layout : undefined;
  return rectOf(
    item,
    place,
    container,
    cfg.inset ?? DEFAULT_INSET,
    panes?.placements,
    cfg.snap === 'fill',
    panes?.overflow,
  );
}

function paneOwner(
  id: string | undefined,
  fill: boolean,
  panes: ReadonlyMap<string, Rect> | undefined,
) {
  return fill ? filledPane(id, panes) : id === undefined ? undefined : panes?.get(id);
}

function paneAt(
  point: LayoutPoint,
  panes: ReadonlyMap<string, Rect>,
  tiled: readonly LayoutItem[],
): string | undefined {
  let hit: string | undefined;
  let rank = Number.NEGATIVE_INFINITY;
  for (const { id } of tiled) {
    const r = panes.get(id);
    if (!r) continue;
    const depth = r.z;
    if (
      depth >= rank &&
      point.x >= r.x &&
      point.x < r.x + r.w &&
      point.y >= r.y &&
      point.y < r.y + r.h
    ) {
      hit = id;
      rank = depth;
    }
  }
  return hit;
}

/** Hit-testing from an enclosing deformation, in its drawn pane geometry. */
export const FLOAT_FILL_TARGET = Symbol('floatFillTarget');

type FloatFillEvent = LayoutEvent['payload'] & {
  [FLOAT_FILL_TARGET]?: string | null;
  dx: number;
  dy: number;
};

/**
 * One drag event under `snap: 'fill'`. The free position follows the pointer
 * at the item's own size, holding the grab point in proportion when a filled
 * item shrinks back; the item fills whichever pane the pointer is over (its
 * center, for a keyboard move that carries no pointer).
 */
function dragFill(
  item: LayoutItem,
  place: FloatingPlacement,
  { dx, dy, point, rawPoint, grabRatio, [FLOAT_FILL_TARGET]: target }: FloatFillEvent,
  ctx: {
    container: Size;
    inset: number;
    panes: ReadonlyMap<string, Rect>;
    tiled: readonly LayoutItem[];
    overflow: Overflow | undefined;
  },
): FloatingPlacement {
  const shown = rectOf(item, place, ctx.container, ctx.inset, ctx.panes, true, ctx.overflow);
  const filled = filledPane(place.fill, ctx.panes) !== undefined;
  const size = item.lock?.resize ? { w: shown.w, h: shown.h } : sizeOf(item);
  let hit = rawPoint ?? point;
  const panes = ctx.panes;
  let free: LayoutPoint;
  let fillNudge: LayoutPoint | undefined;
  if (point) {
    const origin = rawPoint ?? point;
    const ratio = grabRatio ?? {
      x: shown.w > 0 ? (origin.x - dx - shown.x) / shown.w : 0,
      y: shown.h > 0 ? (origin.y - dy - shown.y) / shown.h : 0,
    };
    free = { x: origin.x - ratio.x * size.w, y: origin.y - ratio.y * size.h };
  } else if (filled && !item.lock?.resize) {
    const center = { x: shown.x + shown.w / 2, y: shown.y + shown.h / 2 };
    hit = {
      x: center.x + (place.fillNudge?.x ?? 0) + dx,
      y: center.y + (place.fillNudge?.y ?? 0) + dy,
    };
    fillNudge = { x: hit.x - center.x, y: hit.y - center.y };
    free = { x: hit.x - size.w / 2, y: hit.y - size.h / 2 };
  } else {
    free = { x: shown.x + dx, y: shown.y + dy };
  }
  const next = clampToContent(free, size, ctx.container, ctx.overflow);
  if (item.lock?.resize) {
    return {
      ...next,
      anchor: null,
      ...(filled || place.detachedSize ? { detachedSize: size } : {}),
    };
  }
  const pane =
    target === undefined
      ? paneAt(hit ?? { x: next.x + size.w / 2, y: next.y + size.h / 2 }, panes, ctx.tiled)
      : target !== null && filledPane(target, panes)
        ? target
        : undefined;
  const placed: FloatingPlacement = { ...next, anchor: null };
  if (pane !== undefined) placed.fill = pane;
  if (fillNudge && pane === place.fill) placed.fillNudge = fillNudge;
  return placed;
}

/** {@link floatingStrategy}'s state: where the floating items rest, plus
 *  whatever state the wrapped strategy keeps for the tiled ones. */
export interface FloatingState<TInner = unknown> {
  /** Where each floating item rests, by item id. */
  at: Record<string, FloatingPlacement>;
  /** The wrapped strategy's own state, or undefined when nothing is wrapped. */
  inner: TInner;
}

/** `container.config` keys {@link floatingStrategy} reads. */
export interface FloatingConfig {
  /** Options for the wrapped layout strategy. */
  inner?: Record<string, unknown>;
  inset?: number;
  snapThreshold?: number;
  defaultAnchor?: Corner;
  /** Height of the drag band at the top of a floating item. `0` makes the whole
   *  item the handle, which covers its content. */
  handleSize?: number;
  /** Also snap to the corners of the panes the inner strategy placed, not only
   *  the container's own. Costs one extra inner layout pass per drag event. */
  snapToPanes?: boolean;
  /** What a drag rests on. Default `'corner'`. */
  snap?: FloatingSnap;
}

/** Pixels between a snapped item and its target's edges. */
export const DEFAULT_INSET = 12;
/** How near a corner a drag must end to snap to it, in pixels. */
export const DEFAULT_SNAP_THRESHOLD = 12;
/** The corner a floating item takes when nothing says otherwise. */
export const DEFAULT_ANCHOR: Corner = 'bottom-left';

/** The tiles a fill drag can land on, carried by its handle for an enclosing deformation. */
export const FLOAT_FILL_PANES = Symbol('floatFillPanes');
export type FloatDragAffordance = Affordance & {
  [FLOAT_FILL_PANES]?: ReadonlyMap<string, PlacedRect>;
};

/** Affordance id prefix, so `reduce` can route without knowing the inner strategy. */
export const FLOATING_DRAG_PREFIX = 'floating:drag:';

function seed(options: Record<string, unknown> | undefined): FloatingPlacement {
  const anchor = (options as FloatingConfig | undefined)?.defaultAnchor ?? DEFAULT_ANCHOR;
  return { x: 0, y: 0, anchor };
}

function savedPlacement(
  at: Record<string, FloatingPlacement>,
  id: string,
  options: Record<string, unknown>,
): FloatingPlacement {
  return (Object.hasOwn(at, id) ? at[id] : undefined) ?? seed(options);
}

/** `at` with `from` renamed to `to`, as the resting child and as the pane others rest on. */
function renamePositions(
  at: Record<string, FloatingPlacement>,
  from: string,
  to: string,
): Record<string, FloatingPlacement> {
  return Object.fromEntries(
    Object.entries(at).map(([id, place]) => [
      id === from ? to : id,
      place.anchorTo === from || place.fill === from
        ? {
            ...place,
            ...(place.anchorTo === from ? { anchorTo: to } : {}),
            ...(place.fill === from ? { fill: to } : {}),
          }
        : place,
    ]),
  );
}

/**
 * Wraps another strategy so items marked `placement.floating` are dragged freely
 * and corner-snapped, while the rest are tiled by `inner` as usual. Called
 * with no argument, every item floats, marked or not.
 *
 * Anchors are sticky: a snapped item keeps its corner across container
 * resizes rather than holding the pixel position it happened to land on.
 * @group Strategies
 */
export function floatingStrategy<TInner>(
  inner?: LayoutStrategy<TInner, string, unknown>,
): LayoutStrategy<FloatingState<TInner | undefined>, string> {
  const floats = inner ? isFloating : () => true;
  const owns = (id: string) => id.startsWith(FLOATING_DRAG_PREFIX);
  const tiledItems = (items: LayoutItem[]) => items.filter((item) => !isFloating(item));
  const tiledHidden = (hidden: HiddenItem[], items: LayoutItem[], tiled: LayoutItem[]) =>
    innerHidden(hidden, items, tiled, (item) => item.placement?.floating !== true);
  const innerOptions = (options: Record<string, unknown> = {}) =>
    forwardDropConfig(options, innerConfig(options, true));
  const fwd = forwardInner<FloatingState<TInner | undefined>, TInner>(inner, {
    items: ({ items }) => tiledItems(items),
    hidden: (hidden, { items }, shown) => tiledHidden(hidden, items, shown),
    options: innerOptions,
    writeOptions: (patch, options) => innerConfigPatch(patch, options, true),
    owns,
    scopedAffordances: true,
    state: {
      inner: (s) => s?.inner as TInner,
      wrap: (s, next) => ({ at: s?.at ?? {}, inner: next }),
    },
  });
  const initialState = (
    items: LayoutItem[],
    options?: Record<string, unknown>,
  ): FloatingState<TInner | undefined> => {
    const at = Object.fromEntries(items.filter(floats).map((item) => [item.id, seed(options)]));
    const tiled = items.filter((i) => !floats(i));
    return { at, inner: inner?.initialState?.(tiled, innerOptions(options)) };
  };
  const forgetPosition = (id: string, state: FloatingState<TInner | undefined>) => {
    if (!state || !Object.hasOwn(state.at, id)) return state;
    const { [id]: _gone, ...at } = state.at;
    return { ...state, at };
  };
  /** Drop `id`'s position, and let go of it every pane that fills or is anchored to it. */
  const detach = (
    id: string,
    state: FloatingState<TInner | undefined>,
    context?: DepartureLayout,
  ) => {
    const next = forgetPosition(id, state);
    if (!next) return next;
    const cfg = (context?.options ?? {}) as FloatingConfig;
    const fill = cfg.snap === 'fill';
    let layout: LayoutResult<string> | undefined;
    let at = next.at;
    for (const [child, place] of Object.entries(at)) {
      if (place.fill !== id && place.anchorTo !== id) continue;
      if (at === next.at) at = { ...at };
      const released = { ...place };
      const filled = place.fill === id;
      const anchored = place.anchorTo === id;
      const item = context?.items.find((item) => item.id === child);
      const paneId = fill ? place.fill : place.anchorTo;
      let shown: Rect | undefined;
      let owner: Rect | undefined;
      if (context && item && (anchored || (fill && item.lock?.resize))) {
        if (usesPaneGeometry(cfg) && inner && !layout) {
          const tiled = tiledItems(context.items);
          const hidden = context.hidden && tiledHidden(context.hidden, context.items, tiled);
          const localOptions = innerOptions(context.options);
          layout = inner.layout({
            container: context.container,
            ...(context.pointer ? { pointer: context.pointer } : {}),
            items: tiled,
            options: localOptions,
            state: innerStateFor(inner, state.inner, tiled, localOptions),
            ...(hidden?.length ? { hidden } : {}),
          });
        }
        shown = configuredRect(item, place, context.container, cfg, layout);
        owner = paneOwner(paneId, fill, layout?.placements);
        const inset = paneId === undefined ? undefined : layout?.sticky?.get(paneId);
        if (owner && inset && context.layoutViewport)
          shown = stuckRect(shown, relativeSticky(shown, owner, inset), context.layoutViewport);
      }
      if (filled) {
        delete released.fill;
        delete released.fillNudge;
        if (fill && owner && shown && item?.lock?.resize) {
          released.x = shown.x;
          released.y = shown.y;
          released.anchor = null;
          released.detachedSize = { w: shown.w, h: shown.h };
        }
      }
      if (anchored) {
        const origin = shown ?? place.anchoredAt ?? place;
        released.x = origin.x;
        released.y = origin.y;
        released.anchor = null;
        delete released.anchorTo;
        delete released.anchoredAt;
      }
      at[child] = released;
    }
    return at === next.at ? next : { ...next, at };
  };

  const compose = ({
    items,
    container,
    state: savedState,
    options,
    preview,
    pointer,
    hidden,
  }: LayoutInput<FloatingState<TInner | undefined>>): LayoutResult<string> => {
    const state = savedState ?? initialState(items, options);
    const cfg = options as FloatingConfig;
    const handleSize = cfg.handleSize ?? 0;
    const resident = preview && items.find((item) => item.id === preview.insertId);
    const arrival = preview && !resident && { ...preview.insertItem, id: preview.insertId };
    const ownPreview = resident ? floats(resident) : arrival && floats(arrival);
    const shownItems = ownPreview && !resident && preview ? withPreviewItem(items, preview) : items;
    const floating = shownItems.filter(floats);
    const tiled = items.filter((i) => !floats(i));
    let tiledPreview = ownPreview ? undefined : preview;
    if (tiledPreview?.insertIndex !== undefined) {
      const { insertId, insertIndex } = tiledPreview;
      const landed = tiled.findIndex((item) => item.id === insertId);
      const index =
        landed >= 0 ? landed : items.slice(0, insertIndex).filter((item) => !floats(item)).length;
      tiledPreview = { ...tiledPreview, insertIndex: index };
    }
    const localHidden = hidden && tiledHidden(hidden, items, tiled);

    const localOptions = innerOptions(options);
    const innerInput = {
      items: tiled,
      container,
      state: innerStateFor(inner, state.inner, tiled, localOptions),
      options: localOptions,
      ...(pointer ? { pointer } : {}),
      ...(tiledPreview ? { preview: tiledPreview } : {}),
      ...(localHidden?.length ? { hidden: localHidden } : {}),
    };
    const result: LayoutResult<string> = inner
      ? inner.layout(innerInput)
      : { placements: new Map(), affordances: [] };

    const placements = new Map(result.placements);
    // The panes are the inner strategy's own placements; a floating item is
    // never one of them, so this cannot anchor an item to itself.
    const panes = usesPaneGeometry(cfg) ? result.placements : undefined;
    const affordances: FloatDragAffordance[] = result.affordances.map((aff) =>
      scopedAffordance(aff, owns),
    );
    let filledBy: Map<string, string[]> | undefined;
    const unplaced = [...(result.unplaced ?? [])];
    const sticky = new Map(result.sticky);
    const overflow: Overflow = { w: 0, h: 0, ...result.overflow };
    const innerRank = layerBaseline(result.placements, affordances);
    const baseOfTop = innerRank + Math.max(1, floating.filter((item) => !onTopLayer(item)).length);
    let normalRank = 0;
    let topRank = 0;
    for (const item of floating) {
      const size = sizeOf(item);
      // A 0x0 rect renders as a panel that vanished. `natural` arrives only
      // after a measurement, so withhold it until one does.
      if (!usableSize(size)) {
        trace('layout', `floating: ${item.id} has no usable size (${size.w}x${size.h}), withheld`);
        unplaced.push(item.id);
        continue;
      }
      const place = savedPlacement(state.at, item.id, options);
      const fill = cfg.snap === 'fill';
      const rect = configuredRect(item, place, container, cfg, result);
      const target = fillTarget(place, fill);
      if (target !== undefined && panes?.has(target) && result.affordances.length) {
        filledBy ??= new Map();
        const dependents = filledBy.get(target);
        if (dependents) dependents.push(item.id);
        else filledBy.set(target, [item.id]);
      }
      rect.z = onTopLayer(item) ? baseOfTop + ++topRank : innerRank + ++normalRank;
      placements.set(item.id, rect);
      overflow.w = Math.max(overflow.w, rect.x + rect.w - container.w);
      overflow.h = Math.max(overflow.h, rect.y + rect.h - container.h);
      if (rect.x < 0) overflow.left = Math.max(overflow.left ?? 0, -rect.x);
      if (rect.y < 0) overflow.top = Math.max(overflow.top ?? 0, -rect.y);

      const handle = handleSize > 0 ? { ...rect, h: Math.min(handleSize, rect.h) } : rect;
      const paneId = fill ? place.fill : place.anchorTo;
      const owner = paneOwner(paneId, fill, panes);
      const ownerInset = paneId === undefined ? undefined : result.sticky?.get(paneId);
      const handleInset =
        owner && ownerInset ? relativeSticky(handle, owner, ownerInset) : undefined;
      if (owner && ownerInset) sticky.set(item.id, relativeSticky(rect, owner, ownerInset));
      if (item.lock?.move) continue;
      const affordance: FloatDragAffordance = {
        id: `${FLOATING_DRAG_PREFIX}${item.id}`,
        ...(fill && panes ? { [FLOAT_FILL_PANES]: panes } : {}),
        kind: 'drag-xy',
        rect: handle,
        ...(handleInset ? { sticky: handleInset } : {}),
        cursor: 'grab',
        label: 'move',
        childId: item.id,
        travel: { x: true, y: true },
      };
      affordances.push(affordance);
    }

    if (filledBy?.size) {
      for (let i = 0; i < result.affordances.length; i++) {
        const aff = affordances[i]!;
        if (!aff.affects) continue;
        let affects: string[] | undefined;
        for (const id of aff.affects) {
          const dependents = filledBy.get(id);
          if (dependents) {
            affects ??= [...aff.affects];
            affects.push(...dependents);
          }
        }
        if (affects) {
          const copy = copyWithLazyBounds(aff);
          copy.affects = affects;
          affordances[i] = copy;
        }
      }
    }

    trace('layout', `floating: ${floating.length} over ${inner?.name ?? 'nothing'}`);
    const out: LayoutResult<string> = { ...result, placements, affordances };
    if (unplaced.length > 0) out.unplaced = unplaced;
    if (sticky.size > 0) out.sticky = sticky;
    if (overflow.w > 0 || overflow.h > 0 || overflow.left || overflow.top) out.overflow = overflow;
    if (ownPreview && preview && !preview.cell) out.isPreview = placements.has(preview.insertId);
    return out;
  };

  const float: SizedFloatHook<FloatingState<TInner | undefined>> = {
    keys: ['floating'],
    floats,
    // Tiles reflow on reorder and floating positions already live in state.
    hasImplicitPosition: () => false,
    place: ({ id, at, state: savedState, items, options }) => {
      const state = savedState ?? initialState(items ?? [], options);
      return {
        placement: { floating: true },
        state: { ...state, at: { ...state.at, [id]: { x: at.x, y: at.y, anchor: null } } },
      };
    },
    // Nothing calls `depart` for a container no host draws.
    release: ({ id, state }) => detach(id, state),
    [FLOAT_DRAWN_SIZE]: (item, _options, size) => size ?? sizeOf(item),
  };

  const strategy: LayoutStrategy<FloatingState<TInner | undefined>, string> = {
    name: inner ? `floating(${inner.name})` : 'floating',

    ...compositeSpec(
      {
        inset: 'number',
        snapThreshold: 'number',
        handleSize: 'number',
        snapToPanes: 'boolean',
        snap: FLOATING_SNAP,
        defaultAnchor: FLOATING_CORNERS,
        raise: RAISE_MODES,
      },
      inner,
    ),

    initialState,

    shownChildren({ items, container, state, options, pointer, hidden }) {
      const floating = items.filter((item) => floats(item) && usableSize(sizeOf(item)));
      const floatingIds = floating.map(({ id }) => id);
      const tiled = items.filter((item) => !floats(item));
      if (!inner || tiled.length === 0) return floatingIds;
      const localHidden = hidden && tiledHidden(hidden, items, tiled);
      const localOptions = innerOptions(options);
      const shown = inner.shownChildren?.({
        items: tiled,
        state: innerStateFor(inner, state?.inner, tiled, localOptions),
        options: localOptions,
        ...(container ? { container } : {}),
        ...(pointer ? { pointer } : {}),
        ...(localHidden?.length ? { hidden: localHidden } : {}),
      });
      return shown === undefined ? undefined : [...shown, ...floatingIds];
    },

    ...(inner?.limits && {
      limits: ({ items, options }) =>
        inner.limits!({ items: tiledItems(items), options: innerOptions(options) }),
    }),
    layout: compose,

    ...fwd,
    ...(fwd.navigate && {
      navigate: (input) =>
        input.items.some((item) => item.id === input.from && !floats(item))
          ? fwd.navigate?.(input)
          : undefined,
    }),
    canAccept(items, options, context) {
      const source = items.find((item) => item.id === context?.sourceId);
      if (source && floats(source)) return usableSize(sizeOf(source));
      return fwd.canAccept?.(items, options, context) ?? true;
    },
    ...(fwd.land
      ? {
          land: (context) => {
            const ids = context.ids.filter(
              (id) => context.store.truth.getNode(id)?.membership?.placement.floating !== true,
            );
            return ids.length > 0 ? fwd.land!({ ...context, ids }) : context.state;
          },
        }
      : {}),
    cellAt(input) {
      const source = input.items.find((item) => item.id === input.sourceId) ?? input.insertItem;
      return source && floats(source) ? null : fwd.cellAt?.(input);
    },

    depart(id, state, context) {
      const released = detach(id, state, context);
      return fwd.depart?.(id, released, context) ?? released;
    },

    renameChild(input) {
      const { from, to, items, options } = input;
      const renamed = fwd.renameChild?.(input) ?? {};
      const kept = 'state' in renamed ? renamed.state : input.state;
      const state = kept ?? initialState(items, options);
      const at = renamePositions(state.at, from, to);
      const self = items.find((item) => item.id === from);
      // A child resting at its default corner has nothing stored to rename.
      if (self && floats(self) && !Object.hasOwn(at, to)) {
        Object.defineProperty(at, to, {
          value: seed(options),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      const changed = Object.keys(at).some(
        (id) => !Object.hasOwn(state.at, id) || at[id] !== state.at[id],
      );
      return changed ? { ...renamed, state: { ...state, at } } : renamed;
    },

    reduce(savedState, event, context) {
      const state = savedState ?? initialState(context.items, context.options);
      if (!owns(event.affordanceId)) {
        return fwd.reduce ? fwd.reduce(state, event, context) : state;
      }

      const id = event.affordanceId.slice(FLOATING_DRAG_PREFIX.length);
      const item = context.items.find((i) => i.id === id);
      const { dx, dy } = dragDelta(`floating: ${id}`, event.payload);
      if (event.kind !== 'drag' || !item || item.lock?.move || (dx === 0 && dy === 0)) return state;

      const cfg = context.options as FloatingConfig;
      const inset = cfg.inset ?? DEFAULT_INSET;
      const threshold = cfg.snapThreshold ?? DEFAULT_SNAP_THRESHOLD;
      const place = savedPlacement(state.at, id, context.options);
      const size =
        ((item[drawnResizeLock] ?? item.lock?.resize) && place.detachedSize) || sizeOf(item);
      const fill = cfg.snap === 'fill';

      // Pane corners are the inner strategy's placements, which only it can
      // produce — so ask it, at the cost of one layout pass per drag event.
      const tiled = (cfg.snapToPanes || fill) && inner ? tiledItems(context.items) : [];
      const hidden = context.hidden && tiledHidden(context.hidden, context.items, tiled);
      const localOptions =
        inner && usesPaneGeometry(cfg) ? innerOptions(context.options) : undefined;
      const innerLayout =
        inner && localOptions
          ? inner.layout({
              items: tiled,
              container: context.container,
              state: innerStateFor(inner, state.inner, tiled, localOptions),
              options: localOptions,
              ...(event.layoutPointer ? { pointer: event.layoutPointer } : {}),
              ...(hidden?.length ? { hidden } : {}),
            })
          : undefined;
      const overflow = innerLayout?.overflow;
      let panes = innerLayout?.placements;
      if (fill && panes && event.layoutViewport && innerLayout?.sticky?.size) {
        for (const [id, inset] of innerLayout.sticky) {
          const pane = panes.get(id);
          if (!pane) continue;
          const shown = stuckRect(pane, inset, event.layoutViewport);
          if (shown === pane) continue;
          if (panes === innerLayout.placements) panes = new Map(panes);
          panes.set(id, shown);
        }
      }
      if (fill) {
        const placed = dragFill(
          item,
          place,
          { ...event.payload, dx, dy },
          {
            container: context.container,
            inset,
            panes: panes ?? new Map(),
            tiled,
            overflow,
          },
        );
        trace('layout', `floating: ${id} -> ${placed.fill ?? `${placed.x},${placed.y}`}`);
        return { ...state, at: { ...state.at, [id]: placed } };
      }

      const targets: SnapTarget[] = [containerTarget(context.container)];
      if (panes) {
        for (const [paneId, rect] of panes) {
          const shown = event.layoutViewport
            ? stuckRect(rect, innerLayout?.sticky?.get(paneId), event.layoutViewport)
            : rect;
          targets.push({
            id: paneId,
            rect,
            ...(shown !== rect ? { offset: { x: shown.x - rect.x, y: shown.y - rect.y } } : {}),
          });
        }
      }

      // A snapped drag accumulates movement from its cached anchor origin
      // only while the layout still draws the pane there. Seeded anchors and
      // anchors repositioned by layout start at their displayed coordinates.
      const { container } = context;
      const displayed = (position: FloatingPlacement): LayoutPoint => {
        const id = position.anchorTo;
        const owner = paneOwner(id, false, innerLayout?.placements);
        const viewport = event.layoutViewport;
        const sticky = id === undefined || !viewport ? undefined : innerLayout?.sticky?.get(id);
        if (!owner || !sticky || !viewport)
          return resolveOrigin(position, size, container, inset, innerLayout?.placements, overflow);
        const rect = configuredRect(item, position, container, cfg, innerLayout);
        return stuckRect(rect, relativeSticky(rect, owner, sticky), viewport);
      };
      const { point, rawPoint, grabRatio } = event.payload;
      const pointer = rawPoint ?? point;
      let requested: LayoutPoint;
      if (pointer && grabRatio) {
        requested = { x: pointer.x - grabRatio.x * size.w, y: pointer.y - grabRatio.y * size.h };
      } else {
        const shown = displayed(place);
        const base =
          place.anchor !== null && place.anchoredAt?.x === shown.x && place.anchoredAt.y === shown.y
            ? place
            : shown;
        requested = { x: base.x + dx, y: base.y + dy };
      }
      const next = clampToContent(requested, size, container, overflow);
      const hit = snapCorner(
        next,
        size,
        targets,
        inset,
        threshold,
        eligibleCorners(item),
        context.container,
        overflow,
      );

      trace(
        'layout',
        `floating: ${id} -> ${hit ? `${hit.corner} of ${hit.to ?? 'container'}` : `${next.x},${next.y}`}`,
      );
      const placed: FloatingPlacement = {
        ...next,
        anchor: hit?.corner ?? null,
        ...(item.lock?.resize && place.detachedSize ? { detachedSize: place.detachedSize } : {}),
      };
      if (hit?.to != null) placed.anchorTo = hit.to;
      if (hit) placed.anchoredAt = displayed(placed);
      return { ...state, at: { ...state.at, [id]: placed } };
    },

    float,
  };
  return withInnerStrategy(
    strategy,
    inner,
    'flat',
    tiledItems,
    undefined,
    undefined,
    (options, value) => {
      const state = value as FloatingState | undefined;
      if ((options as FloatingConfig).snap !== 'fill' || !state?.at) return undefined;
      return (item) => {
        if (!floats(item) || !Object.hasOwn(state.at, item.id)) return undefined;
        const target = fillTarget(state.at[item.id]!, true);
        return target !== undefined && usableSize(sizeOf(item)) ? target : undefined;
      };
    },
  );
}
