import type {
  Affordance,
  LayoutEvent,
  LayoutItem,
  LayoutPlacement,
  LayoutResult,
  LayoutStrategy,
  Rect,
  Size,
  StatefulLayoutStrategy,
  StickyInset,
} from '../layout-types.js';
import { asNodeId } from '../node.js';
import { RAISE_MODES } from '../policies.js';
import { trace } from '../trace.js';
import { booleanOrList, listOf } from './config-check.js';
import {
  controlAffordances,
  DESKTOP_CONTROLS,
  DESKTOP_CONTROLS_SIDE,
  type DesktopControlsConfig,
  dispatchControl,
  iconRestore,
  parseControl,
  unzoomForDrag,
  windowControls,
  withControlConflicts,
  ZOOM_RECORD_KEY,
} from './desktop-controls.js';
import {
  forwardInner,
  forwardPreview,
  innerHidden,
  type LayoutInput,
  type RunInner,
  scopedAffordance,
} from './forward.js';
import { compositeSpec, innerConfig, innerConfigPatch } from './inner-config.js';
import { dragDelta, itemSize, itemWant } from './item-place.js';
import { onTopLayer } from './layer.js';

/** The values `container.config.minimize` accepts. */
export const DESKTOP_MINIMIZE = ['shade', 'icon'] as const;

/** The values `container.config.clamp` accepts. */
export const DESKTOP_CLAMP = ['bar', 'all'] as const;

/** The values `container.config.overflowMode` accepts. */
export const DESKTOP_OVERFLOW = ['clip', 'scroll'] as const;

/** The values `drag` accepts, in config or in a window's placement. */
export const DESKTOP_DRAG = [true, false, 'x', 'y'] as const;

/** The corners `container.config.iconFrom` accepts. */
export const DESKTOP_ICON_FROM = ['top-left', 'bottom-left', 'top-right', 'bottom-right'] as const;

/** `container.config` keys {@link desktopStrategy} reads. */
export interface DesktopConfig extends DesktopControlsConfig {
  /** `'shade'` rolls a minimized window up in place; `'icon'` hands it to the
   *  icon layer, and shades it when there is none. */
  minimize?: (typeof DESKTOP_MINIMIZE)[number];
  shadeHeight?: number;
  iconWidth?: number;
  iconHeight?: number;
  /** Offset between successive windows that carry no position. */
  cascade?: number;
  /** Move windows by their title band: `true` on both axes, `'x'` or `'y'` on
   *  one. A window's own `placement.drag` overrides it. */
  drag?: (typeof DESKTOP_DRAG)[number];
  /** Height of the title band a window is dragged by. */
  handleSize?: number;
  /** Keep windows reachable, on layout and after a drag: `'bar'` keeps the title
   *  band inside the container, `'all'` the whole window where it fits. */
  clamp?: (typeof DESKTOP_CLAMP)[number];
  /** `'scroll'` (the default) reports windows past any edge as `overflow`, so a
   *  host can scroll to them; `'clip'` reports none. */
  overflowMode?: (typeof DESKTOP_OVERFLOW)[number];
  /** @deprecated Renamed `overflowMode`; removed in 3.0. `overflowMode` outranks it. */
  overflow?: (typeof DESKTOP_OVERFLOW)[number];
  /** Resize windows from all edges and corners, or from the listed edges.
   *  A window's own `placement.resizable` overrides it. */
  resizable?: boolean | readonly Edge[];
  /** @deprecated Renamed `resizable`, in config and in placement; removed in 3.0. */
  resize?: boolean;
  /** Thickness of the edges `resizable` grabs; corners are twice it. */
  edgeSize?: number;
  /** The corner the icon layer fills from. `inner` lays icons out from the
   *  top-left as usual, and the desktop mirrors its result into this corner. */
  iconFrom?: (typeof DESKTOP_ICON_FROM)[number];
  /** Restart the cascade at the top-left once the next window would leave the
   *  container. */
  wrap?: boolean;
}

/** {@link desktopStrategy}'s state: only whatever the wrapped strategy keeps. */
export interface DesktopState<TInner = unknown> {
  inner: TInner;
}

export const DEFAULT_SHADE_HEIGHT = 28;
export const DEFAULT_ICON_SIZE = 64;
export const DEFAULT_CASCADE = 24;
export const DEFAULT_HANDLE_SIZE = 22;
export const DEFAULT_EDGE_SIZE = 6;

export {
  DESKTOP_CLOSE_PREFIX,
  DESKTOP_CONTROLS,
  DESKTOP_CONTROLS_SIDE,
  DESKTOP_MINIMIZE_PREFIX,
  DESKTOP_ZOOM_PREFIX,
  type DesktopControl,
  type DesktopControlsConfig,
  ZOOM_RECORD_KEY,
  type ZoomRecord,
} from './desktop-controls.js';

import { placementOf } from './placement-of.js';

/** Affordance id prefixes, so dispatch can route without knowing the inner strategy. */
export const DESKTOP_DRAG_PREFIX = 'desktop:drag:';
export const DESKTOP_RESIZE_PREFIX = 'desktop:resize:';

const DRAG_KIND = { xy: 'drag-xy', x: 'drag-x', y: 'drag-y' } as const;

function dragAxes(item: LayoutItem, cfg: DesktopConfig): keyof typeof DRAG_KIND | null {
  const own = placementOf(item).drag;
  const drag = own === undefined ? cfg.drag : own;
  if (drag === true) return 'xy';
  return drag === 'x' || drag === 'y' ? drag : null;
}

interface Point {
  x: number;
  y: number;
}

/** Top-left edge first on an axis the window cannot fit. */
function clampWindow(
  at: Point,
  size: Size,
  container: Size,
  mode: DesktopConfig['clamp'],
  band: number,
): Point {
  const h = mode === 'all' ? size.h : Math.min(band, size.h);
  return {
    x: Math.max(0, Math.min(at.x, container.w - size.w)),
    y: Math.max(0, Math.min(at.y, container.h - h)),
  };
}

function isOwnAffordance(id: string): boolean {
  return (
    id.startsWith(DESKTOP_DRAG_PREFIX) ||
    id.startsWith(DESKTOP_RESIZE_PREFIX) ||
    parseControl(id) !== null
  );
}

const EDGES = ['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const;
type Edge = (typeof EDGES)[number];
const EDGE_CURSOR: Record<Edge, string> = {
  n: 'ns-resize',
  s: 'ns-resize',
  w: 'ew-resize',
  e: 'ew-resize',
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
};

function resizeEdges(item: LayoutItem, cfg: DesktopConfig): readonly Edge[] {
  const own = placementOf(item).resizable ?? placementOf(item).resize;
  const value = own === undefined ? (cfg.resizable ?? cfg.resize) : own;
  if (value === true) return EDGES;
  return Array.isArray(value) ? EDGES.filter((edge) => value.includes(edge)) : [];
}

/** Which side an edge moves on each axis, or null where it moves none. */
function sidesOf(edge: Edge): { x: 'w' | 'e' | null; y: 'n' | 's' | null } {
  const x = edge.includes('w') ? 'w' : edge.includes('e') ? 'e' : null;
  const y = edge.startsWith('n') ? 'n' : edge.startsWith('s') ? 's' : null;
  return { x, y };
}

interface EdgeRange {
  now: number;
  min: number;
  max: number;
}

/**
 * Where one side of a window may go, as a position on its axis: far enough to
 * leave the window its floor, near enough to keep it under `maxSize`, and no
 * further out than the container unless it is already past it. Always contains
 * where the side is now.
 */
function edgeRange(
  side: 'w' | 'e' | 'n' | 's',
  rect: Rect,
  item: LayoutItem,
  container: Size,
  edgeSize: number,
): EdgeRange {
  const horizontal = side === 'w' || side === 'e';
  const start = horizontal ? rect.x : rect.y;
  const extent = horizontal ? rect.w : rect.h;
  const end = start + extent;
  const limit = horizontal ? container.w : container.h;
  const floor = horizontal ? item.hints?.minSize?.w : item.hints?.minSize?.h;
  const cap = horizontal ? item.hints?.maxSize?.w : item.hints?.maxSize?.h;
  const lo = Math.max(1, floor ?? 2 * edgeSize);
  const hi = cap ?? Number.POSITIVE_INFINITY;
  if (side === 'e' || side === 's') {
    const max = Math.min(start + hi, Math.max(limit, end));
    return { now: end, min: Math.min(start + lo, end), max: Math.max(max, end) };
  }
  const min = Math.max(end - hi, Math.min(0, start));
  return { now: start, min: Math.min(min, start), max: Math.max(end - lo, start) };
}

function edgeRect(edge: Edge, rect: Rect, edgeSize: number): Rect | null {
  const e = Math.min(edgeSize, rect.w / 2, rect.h / 2);
  const c = Math.min(2 * edgeSize, rect.w / 2, rect.h / 2);
  if (e <= 0) return null;
  const { x, y, z, w, h } = rect;
  const along = (len: number) => (len - 2 * c > 0 ? len - 2 * c : null);
  switch (edge) {
    case 'n':
    case 's': {
      const len = along(w);
      return len === null ? null : { x: x + c, y: edge === 'n' ? y : y + h - e, z, w: len, h: e };
    }
    case 'w':
    case 'e': {
      const len = along(h);
      return len === null ? null : { x: edge === 'w' ? x : x + w - e, y: y + c, z, w: e, h: len };
    }
    default:
      return {
        x: edge.endsWith('w') ? x : x + w - c,
        y: edge.startsWith('n') ? y : y + h - c,
        z,
        w: c,
        h: c,
      };
  }
}

function resizeAffordances(
  item: LayoutItem,
  rect: Rect,
  container: Size,
  edgeSize: number,
  edges: readonly Edge[],
): Affordance[] {
  const out: Affordance[] = [];
  for (const edge of edges) {
    const at = edgeRect(edge, rect, edgeSize);
    if (!at) continue;
    const { x: xSide, y: ySide } = sidesOf(edge);
    const x = item.lock?.move && xSide === 'w' ? null : xSide;
    const y = item.lock?.move && ySide === 'n' ? null : ySide;
    if (!x && !y) continue;
    const aff: Affordance = {
      id: `${DESKTOP_RESIZE_PREFIX}${edge}:${item.id}`,
      kind: x && y ? 'resize-xy' : x ? 'resize-x' : 'resize-y',
      rect: at,
      cursor: EDGE_CURSOR[x && y ? edge : (x ?? y)!],
      label: 'resize',
      childId: item.id,
      affects: [item.id],
    };
    const side = x ?? y;
    if (side && !(x && y)) {
      const r = edgeRange(side, rect, item, container, edgeSize);
      aff.bounds = {
        orientation: x ? 'horizontal' : 'vertical',
        valueNow: r.now,
        valueMin: r.min,
        valueMax: r.max,
        atMin: r.now <= r.min,
        atMax: r.now >= r.max,
      };
    }
    out.push(aff);
  }
  return out;
}

/** Which axes `iconFrom` flips the icon layer on; null when it flips none. */
interface Mirror {
  x: boolean;
  y: boolean;
}

function mirrorOf(cfg: DesktopConfig): Mirror | null {
  const x = cfg.iconFrom === 'top-right' || cfg.iconFrom === 'bottom-right';
  const y = cfg.iconFrom === 'bottom-left' || cfg.iconFrom === 'bottom-right';
  return x || y ? { x, y } : null;
}

const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' } as const;

function flipRect(r: Rect, m: Mirror | null, c: Size): Rect {
  if (!m) return r;
  return { ...r, x: m.x ? c.w - r.x - r.w : r.x, y: m.y ? c.h - r.y - r.h : r.y };
}

function flipPoint(p: Point, m: Mirror | null, c: Size): Point {
  if (!m) return p;
  return { x: m.x ? c.w - p.x : p.x, y: m.y ? c.h - p.y : p.y };
}

function flipSticky(inset: StickyInset, mirror: Mirror): StickyInset {
  return {
    ...inset,
    ...(mirror.x && inset.x !== undefined ? { trailingX: !inset.trailingX } : {}),
    ...(mirror.y && inset.y !== undefined ? { trailingY: !inset.trailingY } : {}),
  };
}

/** An affordance in the other frame. On a flipped axis a seam's value is
 *  reflected within its range, so it grows the way the seam moves on screen and
 *  Home / End reach the ends they name. Its own inverse, like the rect's flip. */
function flipAffordance(a: Affordance, m: Mirror | null, c: Size): Affordance {
  if (!m) return a;
  const out = { ...a, rect: flipRect(a.rect, m, c) };
  if (a.sticky) out.sticky = flipSticky(a.sticky, m);
  if (a.reveal && (a.kind === 'resize-x' ? m.x : m.y)) {
    out.reveal = { ...a.reveal, direction: a.reveal.direction === 1 ? -1 : 1 };
  }
  const b = a.bounds;
  if (b && (b.orientation === 'horizontal' ? m.x : m.y)) {
    out.bounds = {
      ...b,
      valueNow: b.valueMin + b.valueMax - b.valueNow,
      atMin: b.atMax,
      atMax: b.atMin,
    };
    if (a.bury) {
      const { atMin, atMax, ...bury } = a.bury;
      out.bury = {
        ...bury,
        ...(atMax !== undefined ? { atMin: atMax } : {}),
        ...(atMin !== undefined ? { atMax: atMin } : {}),
      };
    }
  }
  return out;
}

/** A mirror is its own inverse, so this maps the inner strategy's frame to the
 *  desktop's and back. */
function flipResult(r: LayoutResult<string>, m: Mirror | null, c: Size): LayoutResult<string> {
  if (!m) return r;
  const out: LayoutResult<string> = {
    ...r,
    placements: new Map([...r.placements].map(([id, rect]) => [id, flipRect(rect, m, c)])),
    affordances: r.affordances.map((a) => flipAffordance(a, m, c)),
  };
  if (r.sticky) {
    out.sticky = new Map([...r.sticky].map(([id, inset]) => [id, flipSticky(inset, m)]));
  }
  if (r.overflow) {
    const { w, h, left = 0, top = 0 } = r.overflow;
    const over = { w: m.x ? left : w, h: m.y ? top : h };
    const near = { left: m.x ? w : left, top: m.y ? h : top };
    out.overflow = over;
    if (near.left > 0) out.overflow.left = near.left;
    if (near.top > 0) out.overflow.top = near.top;
  }
  return out;
}

function flipEvent(e: LayoutEvent, m: Mirror | null, c: Size): LayoutEvent {
  if (!m) return e;
  const { dx, dy, point } = e.payload;
  const payload: LayoutEvent['payload'] = {};
  if (dx !== undefined) payload.dx = m.x ? -dx : dx;
  if (dy !== undefined) payload.dy = m.y ? -dy : dy;
  if (point) payload.point = flipPoint(point, m, c);
  return { ...e, payload };
}

interface Layers {
  icons: LayoutItem[];
  windows: LayoutItem[];
}

function isIcon(placement: LayoutPlacement | undefined, config: DesktopConfig): boolean {
  return placement?.icon === true || (config.minimize === 'icon' && placement?.minimized === true);
}

function layers(
  items: readonly LayoutItem[],
  options: Record<string, unknown> | undefined,
  hasInner: boolean,
): Layers {
  const cfg = (options ?? {}) as DesktopConfig;
  const iconify = cfg.minimize === 'icon' && hasInner;
  const icon: Size = {
    w: cfg.iconWidth ?? DEFAULT_ICON_SIZE,
    h: cfg.iconHeight ?? DEFAULT_ICON_SIZE,
  };
  const out: Layers = { icons: [], windows: [] };
  for (const item of items) {
    if (placementOf(item).icon === true) out.icons.push(item);
    else if (iconify && placementOf(item).minimized === true) {
      // Its own size is the window's; only the icon size applies down there.
      const asIcon: LayoutItem = { id: item.id, natural: icon };
      if (item.lock) asIcon.lock = item.lock;
      if (item.placement || item.meta) {
        const {
          size: _size,
          span: _span,
          share: _share,
          cell: _cell,
          ...flags
        } = placementOf(item);
        asIcon.placement = flags;
      }
      out.icons.push(asIcon);
    } else out.windows.push(item);
  }
  return out;
}

interface PlacedWindow {
  item: LayoutItem;
  rect: Rect;
  minimized: boolean;
}

/** Where each window shows, and the ones with no size to show at. Shared by
 *  `layout` and the resize dispatch, which works from where a window shows. */
function placeWindows(
  windows: readonly LayoutItem[],
  cfg: DesktopConfig,
  container: Size,
): { windows: PlacedWindow[]; unplaced: string[] } {
  const shadeHeight = cfg.shadeHeight ?? DEFAULT_SHADE_HEIGHT;
  const cascade = cfg.cascade ?? DEFAULT_CASCADE;
  const handleSize = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
  const out: PlacedWindow[] = [];
  const unplaced: string[] = [];
  let slot = 0;
  for (const item of windows) {
    const size = itemSize(item);
    if (!size) {
      trace('layout', `desktop: ${item.id} has no size, unplaced`);
      unplaced.push(item.id);
      continue;
    }
    const minimized = placementOf(item).minimized === true;
    if (minimized && cfg.minimize === 'icon') {
      trace('layout', `desktop: ${item.id} minimized to an icon with no icon layer, shaded`);
    }
    const h = minimized ? shadeHeight : size.h;
    const wanted = itemWant(item);
    let at: Point;
    if (wanted) at = wanted;
    else {
      const { x, y } = placementOf(item);
      const bad = (n: unknown) => typeof n === 'number' && !Number.isFinite(n);
      if (bad(x) || bad(y)) {
        trace('layout', `desktop: ${item.id} at non-finite (${x}, ${y}), cascaded`);
      }
      at = { x: slot * cascade, y: slot * cascade };
      slot++;
      const leaves = at.x + size.w > container.w || at.y + h > container.h;
      if (cfg.wrap && slot > 1 && leaves) {
        trace('layout', `desktop: cascade wrapped at ${item.id}`);
        at = { x: 0, y: 0 };
        slot = 1;
      }
    }
    if (cfg.clamp) {
      const kept = clampWindow(at, { w: size.w, h }, container, cfg.clamp, handleSize);
      if (kept.x !== at.x || kept.y !== at.y) {
        trace('layout', `desktop: ${item.id} clamped (${at.x}, ${at.y}) → (${kept.x}, ${kept.y})`);
        at = kept;
      }
    }
    out.push({ item, rect: { x: at.x, y: at.y, z: 0, w: size.w, h }, minimized });
  }
  let z = 0;
  for (const top of [false, true]) {
    for (const p of out) if (onTopLayer(p.item) === top) p.rect.z = ++z;
  }
  return { windows: out, unplaced };
}

type DispatchContext = Parameters<NonNullable<LayoutStrategy['dispatchAffordance']>>[0];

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

/**
 * Lays windows out the way a desktop does: each at the `x` / `y` its placement
 * carries, overlapping freely, stacked in item order — later is nearer, `z`
 * counting up above the icon layer — and shaded or iconified when
 * `minimized`. Items marked `icon` are tiled underneath by `inner`.
 *
 * Nothing is dragged and nothing is kept: every position is the host's to
 * write, and raising a window is moving it to the end of `childOrder`.
 * @group Strategies
 */
export function desktopStrategy<TInner>(
  inner?: LayoutStrategy<TInner, string, unknown>,
): StatefulLayoutStrategy<DesktopState<TInner | undefined>, string> {
  const hasInner = inner !== undefined;
  const fwd = forwardInner<DesktopState<TInner | undefined>, TInner>(inner, {
    items: ({ items, options }) => layers(items, options, hasInner).icons,
    options: (o) => innerConfig(o, true),
    writeOptions: (patch, options) => innerConfigPatch(patch, options, true),
    owns: isOwnAffordance,
    scopedAffordances: true,
    point: (p, { options, container }) => flipPoint(p, mirrorOf(options), container),
    event: (e, { options, container }) => flipEvent(e, mirrorOf(options), container),
    affordance: (a, { options, container }) => flipAffordance(a, mirrorOf(options), container),
    direction: (d, o) => {
      const mirror = mirrorOf(o);
      const across = d === 'left' || d === 'right' ? mirror?.x : mirror?.y;
      return across ? OPPOSITE[d] : d;
    },
    state: { inner: (s) => s.inner as TInner, wrap: (s, next) => ({ ...s, inner: next }) },
  });
  const initialState = (
    items: LayoutItem[],
    options?: Record<string, unknown>,
  ): DesktopState<TInner | undefined> => {
    const icons = layers(items, options, hasInner).icons;
    return { inner: inner?.initialState?.(icons, innerConfig(options, true)) };
  };

  const compose = (
    {
      items,
      container,
      state,
      options,
      preview,
      hidden,
      pointer,
    }: LayoutInput<DesktopState<TInner | undefined>>,
    run: RunInner<TInner>,
  ): LayoutResult<string> => {
    const cfg = options as DesktopConfig;
    const handleSize = cfg.handleSize ?? DEFAULT_HANDLE_SIZE;
    const { icons, windows } = layers(items, options, hasInner);

    const mirror = mirrorOf(cfg);
    const localHidden =
      hidden && innerHidden(hidden, items, icons, (item) => isIcon(item.placement, cfg));
    const innerInput = {
      items: icons,
      container,
      state: state.inner as TInner,
      options: innerConfig(options, true),
      ...(localHidden?.length ? { hidden: localHidden } : {}),
      ...(pointer ? { pointer: flipPoint(pointer, mirror, container) } : {}),
    };
    const innerPreview =
      preview && icons.some((icon) => icon.id === preview.insertId)
        ? { ...preview, cursor: flipPoint(preview.cursor, mirror, container) }
        : undefined;
    const result: LayoutResult<string> = inner
      ? flipResult(
          run(innerPreview ? { ...innerInput, preview: innerPreview } : innerInput),
          mirror,
          container,
        )
      : { placements: new Map(), affordances: [] };

    // Keep the inner stack's relative order below every window, including
    // sticky icons that the inner strategy placed at a positive depth.
    let topIcon = 0;
    for (const rect of result.placements.values()) topIcon = Math.max(topIcon, rect.z);
    for (const affordance of result.affordances) topIcon = Math.max(topIcon, affordance.rect.z);
    const windowLayer = Math.ceil(topIcon);
    const placements = new Map(result.placements);
    const projected = new Set(
      icons.filter((icon) => placementOf(icon).icon !== true).map((icon) => icon.id),
    );
    const affordances = result.affordances
      .filter(
        (a) =>
          !a.kind.startsWith('resize-') ||
          ![...(a.affects ?? []), ...(a.childId ? [a.childId] : [])].some((id) =>
            projected.has(id),
          ),
      )
      .map((a) => scopedAffordance(a, isOwnAffordance));
    const shaded = new Set([...projected].filter((id) => !placements.has(id)));
    const unplaced = (result.unplaced ?? []).filter((id) => !shaded.has(id));
    if (!inner) for (const icon of icons) unplaced.push(icon.id);
    for (const icon of icons) {
      const flags = placementOf(icon);
      if (flags.icon === true || flags.minimized !== true) continue;
      const rect = placements.get(icon.id);
      if (rect && windowControls(icon, cfg).includes('minimize')) {
        const restore = iconRestore(icon, rect);
        const sticky = result.sticky?.get(icon.id);
        if (sticky) restore.sticky = sticky;
        affordances.push(restore);
      }
    }

    const edgeSize = cfg.edgeSize ?? DEFAULT_EDGE_SIZE;
    const placed = placeWindows(
      shaded.size === 0
        ? windows
        : items.filter((item) => shaded.has(item.id) || windows.includes(item)),
      cfg,
      container,
    );
    unplaced.push(...placed.unplaced);
    let overW = result.overflow?.w ?? 0;
    let overH = result.overflow?.h ?? 0;
    let overLeft = result.overflow?.left ?? 0;
    let overTop = result.overflow?.top ?? 0;
    for (const { item, rect: geometry, minimized } of placed.windows) {
      const rect = windowLayer === 0 ? geometry : { ...geometry, z: geometry.z + windowLayer };
      placements.set(item.id, rect);
      const axes = dragAxes(item, cfg);
      if (axes) {
        affordances.push({
          id: `${DESKTOP_DRAG_PREFIX}${item.id}`,
          kind: DRAG_KIND[axes],
          rect: { ...rect, h: Math.min(handleSize, rect.h) },
          cursor: 'grab',
          label: 'move',
          childId: item.id,
          travel: { x: axes !== 'y', y: axes !== 'x' },
        });
      }
      if (!minimized) {
        affordances.push(
          ...resizeAffordances(item, rect, container, edgeSize, resizeEdges(item, cfg)),
        );
      }
      const controls = controlAffordances(item, rect, minimized, cfg, handleSize);
      // With no icon slot the window stays shaded, so its configured restore
      // control is still available. It belongs to the outer desktop.
      affordances.push(
        ...(shaded.has(item.id)
          ? controls.filter((control) => parseControl(control.id)?.control !== 'zoom')
          : controls),
      );
      overW = Math.max(overW, rect.x + rect.w - container.w);
      overH = Math.max(overH, rect.y + rect.h - container.h);
      overLeft = Math.max(overLeft, -rect.x);
      overTop = Math.max(overTop, -rect.y);
    }
    const rank = placed.windows.length;

    trace(
      'layout',
      `desktop: ${rank} windows over ${icons.length} icons in ${inner?.name ?? 'nothing'}`,
    );
    const out: LayoutResult<string> = { ...result, placements, affordances };
    delete out.unplaced;
    delete out.overflow;
    if (unplaced.length > 0) out.unplaced = unplaced;
    const over =
      (cfg.overflowMode ?? cfg.overflow) !== 'clip' &&
      (overW > 0 || overH > 0 || overLeft > 0 || overTop > 0);
    if (over) {
      out.overflow = { w: Math.max(0, overW), h: Math.max(0, overH) };
      if (overLeft > 0) out.overflow.left = overLeft;
      if (overTop > 0) out.overflow.top = overTop;
    }
    return out;
  };

  const strategy: StatefulLayoutStrategy<DesktopState<TInner | undefined>, string> = {
    name: inner ? `desktop(${inner.name})` : 'desktop',

    ...withControlConflicts(
      compositeSpec(
        {
          minimize: DESKTOP_MINIMIZE,
          shadeHeight: 'number',
          iconWidth: 'number',
          iconHeight: 'number',
          cascade: 'number',
          raise: RAISE_MODES,
          drag: DESKTOP_DRAG,
          handleSize: 'number',
          clamp: DESKTOP_CLAMP,
          overflowMode: DESKTOP_OVERFLOW,
          overflow: DESKTOP_OVERFLOW,
          minimizable: 'boolean',
          controls: listOf(DESKTOP_CONTROLS),
          controlsSide: DESKTOP_CONTROLS_SIDE,
          resizable: booleanOrList(EDGES),
          resize: 'boolean',
          edgeSize: 'number',
          iconFrom: DESKTOP_ICON_FROM,
          wrap: 'boolean',
        },
        inner,
      ),
    ),

    initialState,

    layout: (input) => compose(input, (i) => inner!.layout(i)),

    ...forwardPreview(inner, compose, initialState),

    ...fwd,

    dispatchAffordance(ctx) {
      const { event, affordance, store } = ctx;
      if (!isOwnAffordance(event.affordanceId)) {
        return fwd.dispatchAffordance?.(ctx);
      }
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
    },

    float: {
      keys: ['x', 'y'],
      place: ({ at }) => ({ placement: { x: at.x, y: at.y } }),
    },
  };

  const { land, canAccept, cellAt } = fwd;
  if (land) {
    strategy.land = (ctx) => {
      const icons = new Set(layers(ctx.items, ctx.options, hasInner).icons.map((item) => item.id));
      const ids = ctx.ids.filter((id) => icons.has(id));
      return ids.length > 0 ? land({ ...ctx, ids }) : ctx.state;
    };
  }
  if (canAccept) {
    strategy.canAccept = (items, options, context) => {
      const source = items.find((item) => item.id === context?.sourceId);
      if (source && !isIcon(placementOf(source), options as DesktopConfig)) return true;
      return canAccept(items, options, context);
    };
  }
  if (cellAt) {
    strategy.cellAt = (input) => {
      const source = input.insertItem ?? input.items.find((item) => item.id === input.sourceId);
      if (source && !isIcon(placementOf(source), input.options as DesktopConfig)) return undefined;
      return cellAt(input);
    };
  }
  return strategy;
}
