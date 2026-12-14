import type {
  Affordance,
  AffordanceBury,
  HiddenItem,
  LayoutItem,
  LayoutResult,
  LayoutStrategy,
  PlacedRect,
  Rect,
  Size,
  StickyInset,
} from '../layout-types.js';
import { trace } from '../trace.js';
import { readCount, selectByCapacity } from './capacity.js';
import { PACK_EPSILON } from './pack.js';
import { placementOf, withPlacement } from './placement-of.js';
import { clampExplicitSizes } from './resize.js';
import { DEFAULT_BURY_THRESHOLD, SEAM_SIZE } from './seam-bury.js';
import { turnedExtent, turns } from './turn.js';
import { zoomedOf, zoomLayout } from './zoom.js';

interface StripConfig {
  axis?: 'x' | 'y';
  gap?: number;
  padding?: number;
  /**
   * When true, items without a preferredSize along the main axis share any
   * leftover space. When false (default), hintless items use defaultItemSize.
   */
  fill?: boolean;
  /**
   * Main-axis size assigned to items without preferredSize when fill=false.
   * Defaults to 0, so such an item is placed with no extent: right for a
   * toolbar whose every item states a size, and an invisible pane otherwise.
   * Ignored when fill=true.
   */
  defaultItemSize?: number;
  /**
   * When true (default), trailing-edge resize affordances are emitted on
   * every non-last child. Consumers can set false to disable.
   */
  resizable?: boolean;
  /**
   * How a resize affordance distributes its delta.
   *
   * `'redistribute'` (default) writes only the dragged child; the delta is
   * absorbed by whichever siblings are unconstrained, spread across all of
   * them. Right for a fill row.
   *
   * `'neighbor'` writes the dragged child and the one after it, leaving the
   * rest alone — the seam moves and nothing beyond it does, which is how a
   * splitter behaves. Total extent is conserved.
   */
  resizeMode?: 'redistribute' | 'neighbor';
  /**
   * What pushing a seam past a pane's floor does: it arms a bury, and releasing
   * there buries the pane. `'destroy'` unregisters it, with no confirmation
   * step. `'hide'` hides it instead, as VS Code does with a sidebar dragged
   * shut, and the pane's size is kept for `showNode`; a pane with `lock.hide`
   * never arms, and its seam clamps. Unset, seams only resize.
   *
   * What becomes of a destroyed pane's extent is ordinary re-layout, so panes
   * carrying an explicit `placement.size` under `fill: false` leave it empty
   * rather than absorbing it. Ignored unless `resizeMode: 'neighbor'`; a
   * redistribute seam spreads its delta across every sibling and so has no
   * single pane to name.
   *
   * `'join'` is the deprecated name for `'destroy'`, removed in 3.0.
   */
  overshoot?: 'destroy' | 'hide' | 'join';
  /** @deprecated `overshoot: 'destroy'`; removed in 3.0. `overshoot` outranks it. */
  joinOnOvershoot?: boolean;
  /** Main-axis pixels past the floor before a bury arms, and of travel before
   *  a hidden pane's handle shows it. Defaults to 24. */
  buryThreshold?: number;
  /** @deprecated Renamed `buryThreshold`; removed in 3.0. */
  joinThreshold?: number;
  /**
   * Absolute cap on the number of items the zone accepts. Items beyond this
   * count go to `unplaced` and the default `canAccept` rejects drops that
   * would overflow it.
   */
  maxItems?: number;
  /**
   * What to do when the panes ask for more main-axis extent than the container
   * has.
   *
   * `'squeeze'` (default) scales them down until floors bind, then reports the
   * remainder as `overflow`.
   *
   * `'scroll'` lays out at the extent the panes asked for and reports the
   * whole excess as `overflow`, for a host that sizes a scrolling box to it.
   * A measured pane holds at its measurement rather than shrinking below it.
   * A pane whose placement sets `sticky: true` is reported in
   * `LayoutResult.sticky`, so a host holds it at the leading edge while the
   * rest scroll (Firefox's pinned tabs).
   *
   * `'unplaced'` places what fits at full extent and sends the rest to
   * `unplaced`. Composes with `maxItems`, which caps by count instead.
   *
   * `'overlap'` keeps every pane at full extent and shortens the step between
   * them until the row fits, so panes slide over each other — a hand of cards,
   * a dock that has run out of dock. `peek` floors the step; what the floor
   * will not absorb is reported as `overflow`, as under `'squeeze'`. Panes
   * overlap in child order, so a host paints in that order and the
   * last-painted takes the pointer.
   */
  overflowMode?: 'squeeze' | 'scroll' | 'unplaced' | 'overlap';
  /**
   * Under `overflowMode: 'unplaced'`, what the first pane does when it alone
   * is longer than the container. It is placed either way, so the container
   * never renders empty. `'clamp'` (default) holds it to the container;
   * `'overflow'` lays it out at the extent it asked for and reports the excess
   * as `overflow`, for a host that would sooner scroll to it than crop it.
   */
  oversize?: 'clamp' | 'overflow';
  /**
   * Under `overflowMode: 'overlap'`, how much of each covered pane stays
   * visible, in px. Defaults to 24. The analogue of `squeeze`'s `minSize`
   * floor and for the same reason: below it a pane stops being separately
   * clickable. Read as absent when it is not a positive finite number, or
   * when it exceeds the pane it would floor.
   */
  peek?: number;
  /**
   * Where main-axis space the panes leave goes: `'start'` (default) packs them
   * at the leading edge, `'center'` and `'end'` shift the row, and `'between'`
   * spreads the space into the gaps, leaving a lone pane at the start. Nothing
   * moves when the panes fill or overflow the row.
   */
  justify?: 'start' | 'center' | 'end' | 'between';
  /**
   * Main-axis quantum, the way tmux and Emacs size panes in character cells.
   * Each pane's extent rounds to the nearest multiple, never under a floor it
   * was not stored under, and the rounding remainder goes to the last pane that
   * does not ask for pixels (else the last pane), so the row fills exactly as
   * it would unstepped. Seam drags snap to the step nearest the pointer, and a
   * seam's bounds narrow to whole steps. `gap` and `padding` are not stepped.
   */
  step?: number;
  /**
   * The child that fills the container, inside `padding`, while the rest are
   * withheld as `unplaced` and keep their placement to return to (tmux's
   * prefix-z). No seams are emitted while zoomed. An id naming no visible
   * child is ignored.
   */
  zoom?: string;
  /**
   * What a child that declares a shape does with the cross axis. A child
   * declares one with `hints.aspect` or `hints.turn`; every other child fills
   * the cross axis whatever this says.
   *
   * `'stretch'` (default) ignores the shape and fills, which is what the row
   * has always done. The other three derive the child's cross extent from its
   * shape and put the slack at the far edge (`'start'`), the near edge
   * (`'end'`), or split it (`'center'`).
   */
  crossAlign?: 'stretch' | 'center' | 'start' | 'end';
}

/** A size input as the row may use it: finite and non-negative. Anything else
 *  (a corrupt persisted size, a NaN from a consumer's arithmetic) is treated
 *  as absent rather than rendered, and traced so it can be found. */
function sane(v: unknown, item: LayoutItem, field: string): number | undefined {
  if (typeof v !== 'number') return undefined;
  if (Number.isFinite(v) && v >= 0) return v;
  trace('layout', `strip: ignoring ${field} ${v} on ${item.id}`);
  return undefined;
}

/** The extent a collapse policy chose for this item, when it chose one. */
function collapseOf(item: LayoutItem): number | undefined {
  return sane(item.collapse?.extent, item, 'collapse.extent');
}

function explicitAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const size = item.placement?.size;
  return sane(axis === 'x' ? size?.w : size?.h, item, `placement.size.${axis === 'x' ? 'w' : 'h'}`);
}

/** A measured content extent, honored only on an axis the item asked to be
 *  sized by content. Absent until an adapter has measured — the first layout
 *  pass always runs without it.
 *
 *  Floored at `minSize` here, unlike an explicit `placement.size`, which
 *  `clampExplicitSizes` renders as written even below the item's own minimum.
 *  That exemption exists so a consumer can deliberately collapse a pane; a
 *  measurement states no such intent. */
function naturalAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const asked = axis === 'x' ? item.hints?.sizing?.w : item.hints?.sizing?.h;
  if (asked !== 'content') return undefined;
  const v = sane(axis === 'x' ? item.natural?.w : item.natural?.h, item, 'natural');
  return v !== undefined ? Math.max(v, effectiveMinAxis(item, axis)) : undefined;
}

/** The extent this item is asking for, whatever it asked with. A measurement
 *  is a stated size like any other: it scales under pressure and it loses to
 *  an explicit `placement.size`, which is how a gutter drag pins a pane. */
function requestedAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  return collapseOf(item) ?? explicitAxis(item, axis) ?? naturalAxis(item, axis);
}

/** The fraction of the row this item asks for, when it states one and no
 *  pixel size outranks it. Zero is refused with the rest: a pane that shares
 *  nothing is the fill pane it would otherwise be. */
function shareAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  if (requestedAxis(item, axis) !== undefined) return undefined;
  const share = item.placement?.share;
  const v = typeof share === 'object' && share !== null ? share[axisKey(axis)] : share;
  if (v === undefined) return undefined;
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  trace('layout', `strip: ignoring placement.share ${v} on ${item.id}`);
  return undefined;
}

const axisKey = (axis: 'x' | 'y') => (axis === 'x' ? 'w' : 'h');

type Share = NonNullable<NonNullable<LayoutItem['placement']>['share']>;

/** `share` with `axis` set to `v`, leaving the other axis as it was. */
function withShare(share: unknown, axis: 'x' | 'y', v: number): Share {
  const kept =
    typeof share === 'number'
      ? { w: share, h: share }
      : typeof share === 'object' && share !== null
        ? share
        : {};
  return { ...(kept as { w?: number; h?: number }), [axisKey(axis)]: v };
}

function effectiveMinAxis(item: LayoutItem, axis: 'x' | 'y'): number {
  const held = collapseOf(item);
  if (held !== undefined) return held;
  const m = item.hints?.minSize;
  return sane(axis === 'x' ? m?.w : m?.h, item, 'minSize') ?? 0;
}

function effectiveMaxAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const held = collapseOf(item);
  if (held !== undefined) return held;
  const m = item.hints?.maxSize;
  return sane(axis === 'x' ? m?.w : m?.h, item, 'maxSize');
}

/** The row's `step`, when it is a usable one. */
function stepOf(cfg: StripConfig): number | undefined {
  const v = cfg.step;
  if (v === undefined) return undefined;
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  trace('layout', `strip: ignoring step ${String(v)}`);
  return undefined;
}

const EPS = 1e-9;
const stepDown = (v: number, step: number) => Math.floor(v / step + EPS) * step;
const stepUp = (v: number, step: number) => Math.ceil(v / step - EPS) * step;

/** `v` at the nearest whole step inside the item's limits. A pane stored
 *  under its floor stays under it, as it does unstepped. */
function snapAxis(v: number, item: LayoutItem, axis: 'x' | 'y', step: number): number {
  let out = Math.round(v / step) * step;
  const min = effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis);
  if (v >= min - EPS && out < min) out = stepUp(min, step);
  if (max !== undefined && out > max) {
    out = stepDown(max, step);
    if (out < min) out = Math.min(v, max);
  }
  return out;
}

/** `sizes` snapped to `step`, the rounding remainder given to one pane so the
 *  row's total is unchanged. */
function stepped(items: LayoutItem[], sizes: number[], axis: 'x' | 'y', step: number): number[] {
  const out = sizes.map((v, i) => snapAxis(v, items[i]!, axis, step));
  let drift = sizes.reduce((s, v) => s + v, 0) - out.reduce((s, v) => s + v, 0);
  if (Math.abs(drift) <= EPS) return out;
  const adjustable = items
    .flatMap((item, index) => (collapseOf(item) === undefined ? [index] : []))
    .reverse();
  const automatic = adjustable.filter((index) => requestedAxis(items[index]!, axis) === undefined);
  const explicit = adjustable.filter((index) => requestedAxis(items[index]!, axis) !== undefined);
  for (const index of [...automatic, ...explicit]) {
    const item = items[index]!;
    const size = out[index]!;
    const min = Math.min(sizes[index]!, effectiveMinAxis(item, axis));
    const max = effectiveMaxAxis(item, axis) ?? Number.POSITIVE_INFINITY;
    const adjusted =
      drift > 0
        ? Math.max(size, Math.min(max, size + drift))
        : Math.min(size, Math.max(min, size + drift));
    out[index] = adjusted;
    drift -= adjusted - size;
    if (Math.abs(drift) <= EPS) break;
  }
  return out;
}

/** `bounds` narrowed to whole steps, never so far that the range excludes
 *  where the seam sits. */
function stepBounds(
  b: NonNullable<Affordance['bounds']>,
  step: number,
): NonNullable<Affordance['bounds']> {
  const valueMin = Math.min(stepUp(b.valueMin, step), b.valueNow);
  const valueMax = Math.max(stepDown(b.valueMax, step), b.valueNow);
  return {
    ...b,
    valueMin,
    valueMax,
    atMin: b.valueNow <= valueMin + EPS,
    atMax: b.valueNow >= valueMax - EPS,
    step,
  };
}

/** Effective reach of a resize affordance on `item`, given what siblings'
 *  minimums already claim. Mirrors `dispatchAffordance`'s clamp order.
 *
 *  `pair` is the neighbor under `resizeMode: 'neighbor'`, where the two panes
 *  conserve their total and the reach is bounded by the neighbor's limits
 *  rather than by every sibling's. Without it the affordance advertises a
 *  maximum the drag refuses to reach — which a DOM adapter publishes as
 *  `aria-valuemax`, promising a screen-reader user an extent that does not
 *  exist. */
function boundsFor(
  item: LayoutItem,
  valueNow: number,
  placedItems: LayoutItem[],
  axis: 'x' | 'y',
  usableMain: number,
  pair?: { item: LayoutItem; extent: number },
  step?: number,
): NonNullable<Affordance['bounds']> {
  const b = rawBoundsFor(item, valueNow, placedItems, axis, usableMain, pair);
  return step === undefined ? b : stepBounds(b, step);
}

function rawBoundsFor(
  item: LayoutItem,
  valueNow: number,
  placedItems: LayoutItem[],
  axis: 'x' | 'y',
  usableMain: number,
  pair?: { item: LayoutItem; extent: number },
): NonNullable<Affordance['bounds']> {
  const own = effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis);

  if (pair) {
    const { lo, hi } = neighborRange(item, valueNow, pair.item, pair.extent, axis);
    return finishBounds(axis, valueNow, valueNow + lo, valueNow + hi);
  }
  const otherMinSum = placedItems
    .filter((it) => it.id !== item.id)
    .reduce((s, it) => s + effectiveMinAxis(it, axis), 0);
  let valueMax = usableMain - otherMinSum;
  if (max !== undefined && max < valueMax) valueMax = max;
  if (valueMax < own) valueMax = own;
  // A pane sized under its own min (a collapsed palette) would otherwise
  // advertise a range that excludes where it currently sits.
  const valueMin = Math.min(own, valueNow);
  if (valueMax < valueMin) valueMax = valueMin;

  return finishBounds(axis, valueNow, valueMin, valueMax, max);
}

function finishBounds(
  axis: 'x' | 'y',
  valueNow: number,
  valueMin: number,
  valueMax: number,
  ownMax?: number,
): NonNullable<Affordance['bounds']> {
  let hi = ownMax !== undefined && ownMax < valueMax ? ownMax : valueMax;
  if (hi < valueMin) hi = valueMin;
  return {
    orientation: axis === 'x' ? 'horizontal' : 'vertical',
    valueNow,
    valueMin,
    valueMax: hi,
    atMin: valueNow <= valueMin,
    atMax: valueNow >= hi,
  };
}

/** How far a neighbor seam may move from where it sits: `lo <= 0 <= hi`, in
 *  main-axis pixels added to `a` and taken from `b`. A pane already past one of
 *  its limits (a sliver stored under its min) may not move further past it, but
 *  is never pushed back inside it either, so a drag can stall and never reverse. */
function neighborRange(
  a: LayoutItem,
  baseA: number,
  b: LayoutItem,
  baseB: number,
  axis: 'x' | 'y',
): { lo: number; hi: number } {
  const maxA = effectiveMaxAxis(a, axis);
  const maxB = effectiveMaxAxis(b, axis);
  const lo = Math.max(
    Math.min(0, effectiveMinAxis(a, axis) - baseA),
    maxB === undefined ? Number.NEGATIVE_INFINITY : Math.min(0, baseB - maxB),
  );
  const hi = Math.min(
    maxA === undefined ? Number.POSITIVE_INFINITY : Math.max(0, maxA - baseA),
    Math.max(0, baseB - effectiveMinAxis(b, axis)),
  );
  return { lo, hi };
}

/** The main-axis extent every placed item receives. `layout` writes these into
 *  the rects and `dispatchAffordance` resizes from them; computing the row
 *  twice is how a seam came to advertise a base its pane never rendered at. */
function mainSizes(
  placedItems: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): number[] {
  const { sizes } = resolveRow(placedItems, cfg, axis, usableMain);
  const step = stepOf(cfg);
  return step === undefined ? sizes : stepped(placedItems, sizes, axis, step);
}

/** `mainSizes`, plus the extent the pixel-sized panes leave, which is what a
 *  share is a fraction of. */
function resolveRow(
  placedItems: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): { sizes: number[]; shareSpace: number } {
  // Under `scroll` the row is laid out against what it asked for rather than
  // what it has, so nothing scales and the excess is reported instead. A
  // measured pane holds at its measurement for the same reason an explicit
  // one does: it is what the pane asked for.
  const hinted = sizedByHints(placedItems, axis);
  const intrinsicMain = placedItems.reduce(
    (sum, it) => sum + intrinsicAxis(it, axis, cfg, hinted),
    0,
  );
  // `overlap` shortens the step rather than the panes, so like `scroll` it
  // sizes against what the row asked for.
  const asked =
    cfg.overflowMode === 'scroll' ||
    cfg.overflowMode === 'overlap' ||
    (cfg.overflowMode === 'unplaced' && cfg.oversize === 'overflow');
  const budget = asked ? Math.max(usableMain, intrinsicMain) : usableMain;

  // Once any child states a size, every child without one shares the rest and
  // preferredSize is not consulted; otherwise preferredSize (or, under
  // `fill: false`, defaultItemSize) is what each child states.
  const clamp = clampExplicitSizes({
    available: budget,
    items: placedItems.map((it) => ({
      id: it.id,
      explicit: hinted ? hintedAxis(it, axis, cfg) : requestedAxis(it, axis),
      share: hinted ? undefined : shareAxis(it, axis),
      min: effectiveMinAxis(it, axis),
      max: effectiveMaxAxis(it, axis),
    })),
  });
  const sizes = placedItems.map((it) => clamp.get(it.id) ?? 0);
  if (
    cfg.overflowMode === 'unplaced' &&
    cfg.oversize !== 'overflow' &&
    placedItems.length === 1 &&
    collapseOf(placedItems[0]!) === undefined
  ) {
    sizes[0] = Math.min(sizes[0]!, Math.max(0, usableMain));
  }
  const pixels = placedItems.reduce(
    (sum, it, i) => sum + (requestedAxis(it, axis) !== undefined ? (sizes[i] ?? 0) : 0),
    0,
  );
  return { sizes, shareSpace: Math.max(0, budget - pixels) };
}

/** Whether the row is sized by hints, because no child states a size. A
 *  collapsed child states none: its extent is the policy's, and must not move
 *  its siblings off their preferredSize. */
function sizedByHints(items: LayoutItem[], axis: 'x' | 'y'): boolean {
  return !items.some(
    (it) =>
      collapseOf(it) === undefined &&
      (requestedAxis(it, axis) !== undefined || shareAxis(it, axis) !== undefined),
  );
}

/** The angle this child declares, or undefined when it does not turn. */
function turnOf(item: LayoutItem): number | undefined {
  if (collapseOf(item) !== undefined) return undefined;
  const deg = item.hints?.turn;
  return turns(deg) ? deg : undefined;
}

/** The box a child is drawn at, before any turn — its preferredSize, else what
 *  the adapter measured. Undefined when it states neither, which is what makes
 *  a turn inert on a child whose size the row decides. */
function drawnBox(item: LayoutItem): Size | undefined {
  const p = item.hints?.preferredSize;
  const w = sane(p?.w, item, 'preferredSize') ?? item.natural?.w;
  const h = sane(p?.h, item, 'preferredSize') ?? item.natural?.h;
  if (w === undefined || h === undefined || w <= 0 || h <= 0) return undefined;
  return { w, h };
}

/** What a child asks for along `axis` — its preferredSize, grown to the box a
 *  turn needs. A turned child reserves the rotated extent on both axes, which
 *  is why the row makes room for a card as it turns rather than after. */
function preferredAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const deg = turnOf(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box !== undefined && deg !== undefined) {
    const turned = turnedExtent(box.w, box.h, deg);
    return axis === 'x' ? turned.w : turned.h;
  }
  const p = item.hints?.preferredSize;
  const v = sane(axis === 'x' ? p?.w : p?.h, item, 'preferredSize');
  return v !== undefined && v > 0 ? v : undefined;
}

/** A child's cross extent and the offset that aligns it, given the row's full
 *  cross extent and the main extent the row settled on.
 *
 *  A child fills the cross axis unless it declares a shape — a `turn`, whose
 *  rotated box is concrete, or an `aspect`, which derives the cross from the
 *  main the row just decided. `'stretch'` declines to read either. */
function crossOf(
  item: LayoutItem,
  cfg: StripConfig,
  axis: 'x' | 'y',
  mainExtent: number,
  fullCross: number,
): { extent: number; offset: number } {
  const align = cfg.crossAlign ?? 'stretch';
  const fill = { extent: fullCross, offset: 0 };
  if (align === 'stretch') return fill;

  let wanted: number | undefined;
  const deg = turnOf(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box !== undefined && deg !== undefined) {
    const turned = turnedExtent(box.w, box.h, deg);
    wanted = axis === 'x' ? turned.h : turned.w;
  } else {
    const aspect = sane(item.hints?.aspect, item, 'aspect');
    if (aspect !== undefined && aspect > 0) {
      wanted = axis === 'x' ? mainExtent / aspect : mainExtent * aspect;
    }
  }
  if (wanted === undefined) return fill;

  const extent = Math.min(wanted, fullCross);
  const slack = fullCross - extent;
  const offset = align === 'center' ? slack / 2 : align === 'end' ? slack : 0;
  return { extent, offset };
}

/** The rect a child is placed at, carrying the box it is drawn at when the row
 *  reserved more than that for a turn. */
function placedRect(item: LayoutItem, rect: Rect): PlacedRect {
  if (collapseOf(item) !== undefined) return { ...rect, collapsed: true };
  const deg = turnOf(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  if (box === undefined || deg === undefined) return rect;
  const drawn = turnedExtent(box.w, box.h, deg);
  const scale = Math.min(1, rect.w / drawn.w, rect.h / drawn.h);
  return { ...rect, turn: { deg, w: box.w * scale, h: box.h * scale } };
}

/** What a child of a hint-sized row asks for: its preferredSize, else the
 *  row's defaultItemSize under `fill: false`, floored at its min. Undefined for
 *  a child that shares whatever the others leave. */
function hintedAxis(item: LayoutItem, axis: 'x' | 'y', cfg: StripConfig): number | undefined {
  const held = collapseOf(item);
  if (held !== undefined) return held;
  const fallback = (cfg.fill ?? false) ? undefined : (cfg.defaultItemSize ?? 0);
  const v = preferredAxis(item, axis) ?? fallback;
  return v === undefined ? undefined : Math.max(v, effectiveMinAxis(item, axis));
}

/** How far a seam travels before it arms, under either threshold name. */
const thresholdOf = (cfg: StripConfig) =>
  cfg.buryThreshold ?? cfg.joinThreshold ?? DEFAULT_BURY_THRESHOLD;

/** The bury a seam between `item` and `next` declares, or undefined when this
 *  container has not opted in. */
function buryFor(
  cfg: StripConfig,
  item: LayoutItem,
  next: LayoutItem | undefined,
): AffordanceBury | undefined {
  if (!next) return undefined;
  if (cfg.resizeMode !== 'neighbor') return undefined;
  const mode = cfg.overshoot ?? (cfg.joinOnOvershoot ? 'destroy' : undefined);
  if (mode === 'destroy' || mode === 'join') {
    return { atMin: item.id, atMax: next.id, threshold: thresholdOf(cfg) };
  }
  if (mode !== 'hide') return undefined;
  const minHides = item.lock?.hide !== true;
  const maxHides = next.lock?.hide !== true;
  if (!minHides && !maxHides) return undefined;
  return {
    ...(minHides ? { atMin: item.id } : {}),
    ...(maxHides ? { atMax: next.id } : {}),
    threshold: thresholdOf(cfg),
    action: 'hide',
  };
}

/**
 * A handle over each hidden child's slot, under `overshoot: 'hide'`: what a
 * seam dragged shut leaves behind to drag open again. One sits just past the
 * seam before its slot, so that seam can still be grabbed; a pane hidden at the
 * end of a full row opens back from the end instead.
 */
function revealHandles(
  cfg: StripConfig,
  axis: 'x' | 'y',
  container: Size,
  hidden: HiddenItem[] | undefined,
  items: LayoutItem[],
  placed: LayoutItem[],
  starts: number[],
  end: number,
): Affordance[] {
  if (!hidden || hidden.length === 0) return [];
  if (cfg.overshoot !== 'hide' || cfg.resizeMode !== 'neighbor') return [];
  if (!(cfg.resizable ?? true)) return [];
  const padding = cfg.padding ?? 0;
  const gap = cfg.gap ?? 0;
  const main = axis === 'x' ? container.w : container.h;
  const cross = Math.max(0, (axis === 'x' ? container.h : container.w) - 2 * padding);
  const threshold = thresholdOf(cfg);

  const slotOf = (h: HiddenItem): number => {
    for (let i = Math.max(0, h.before); i < items.length; i++) {
      const at = placed.indexOf(items[i]!);
      if (at !== -1) return at;
    }
    return -1;
  };
  const slots = hidden.map(slotOf);
  const out: Affordance[] = [];
  hidden.forEach((h, i) => {
    const slot = slots[i]!;
    const peers = slots.filter((s) => s === slot).length;
    const nth = slots.slice(0, i).filter((s) => s === slot).length;
    let at: number;
    let thickness = SEAM_SIZE;
    let direction: 1 | -1 = 1;
    if (placed.length === 0) {
      thickness = Math.min(SEAM_SIZE, Math.max(0, main - 2 * padding) / peers);
      at = padding + thickness * nth;
    } else if (slot !== -1) {
      at = starts[slot]! + (slot > 0 ? Math.max(0, SEAM_SIZE / 2 - gap) : 0) + SEAM_SIZE * nth;
    } else if (end + SEAM_SIZE * peers <= main - padding) {
      at = end + SEAM_SIZE * nth;
    } else {
      at = end - SEAM_SIZE * (peers - nth);
      direction = -1;
    }
    out.push({
      id: `reveal-${axis}-${h.id}`,
      kind: axis === 'x' ? 'resize-x' : 'resize-y',
      rect:
        axis === 'x'
          ? { x: at, y: padding, z: 0, w: thickness, h: cross }
          : { x: padding, y: at, z: 0, w: cross, h: thickness },
      cursor: axis === 'x' ? 'ew-resize' : 'ns-resize',
      label: 'show',
      childId: h.id,
      affects: [h.id],
      reveal: { id: h.id, threshold, direction },
    });
  });
  return out;
}

/** What a drag stores for one pane: a pixel size, or a share of the row. */
type Stored = { size: number } | { share: number };

function writeStored(store: unknown, id: string, axis: 'x' | 'y', value: Stored): void {
  const s = store as {
    getNode: (id: string) => { membership?: { placement?: Record<string, unknown> } } | undefined;
    patchPlacement: (id: string, patch: Record<string, unknown>) => void;
  };
  if ('share' in value) {
    const existing = s.getNode(id)?.membership?.placement?.share;
    s.patchPlacement(id, { share: withShare(existing, axis, value.share) });
    return;
  }
  const existing = (s.getNode(id)?.membership?.placement?.size ?? {}) as { w?: number; h?: number };
  s.patchPlacement(id, {
    size: axis === 'x' ? { ...existing, w: value.size } : { ...existing, h: value.size },
  });
}

/** Store what `writes` asks for, skipping every collapsed pane: its stored size
 *  is what it returns to once it holds a child again. */
function storeWrites(
  store: unknown,
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): void {
  const held = new Set(items.filter((it) => collapseOf(it) !== undefined).map((it) => it.id));
  for (const [id, v] of toStored(items, writes, cfg, axis, usableMain)) {
    if (!held.has(id)) writeStored(store, id, axis, v);
  }
}

/**
 * What each pane in `writes` stores to render at its new extent. A row holding
 * any share stays proportional: every pane written that does not already ask
 * for pixels (an explicit size or a measurement) stores a share of the extent
 * the pixel panes leave once their own writes land. A pane dragged to nothing
 * stores a 0px size rather than a zero share, which is refused.
 */
function toStored(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): Map<string, Stored> {
  const out = new Map<string, Stored>();
  const proportional = items.some((it) => shareAxis(it, axis) !== undefined);
  const byPixels = (it: LayoutItem) => !proportional || requestedAxis(it, axis) !== undefined;
  const pixelWrites = new Map<string, number>();
  for (const it of items) {
    const v = writes.get(it.id);
    if (v !== undefined && byPixels(it)) pixelWrites.set(it.id, v);
  }
  for (const [id, v] of pixelWrites) out.set(id, { size: v });
  if (pixelWrites.size === writes.size) return out;

  const { shareSpace } = resolveRow(applyStored(items, out, axis), cfg, axis, usableMain);
  for (const it of items) {
    const v = writes.get(it.id);
    if (v === undefined || byPixels(it)) continue;
    // With nothing to be a fraction of, pixels are the only faithful record. A
    // pane dragged to nothing stores 0px: cleared, it would take the mean share.
    if (shareSpace <= 0 || v <= 0) out.set(it.id, { size: Math.max(0, v) });
    else out.set(it.id, { share: v / shareSpace });
  }
  return out;
}

/** `items` as they will read once `stored` lands in their placement. */
function applyStored(
  items: LayoutItem[],
  stored: ReadonlyMap<string, Stored>,
  axis: 'x' | 'y',
): LayoutItem[] {
  return items.map((it) => {
    const v = stored.get(it.id);
    if (v === undefined) return it;
    if ('share' in v) {
      return withPlacement(it, { share: withShare(it.placement?.share, axis, v.share) });
    }
    const size = { ...it.placement?.size, [axis === 'x' ? 'w' : 'h']: v.size };
    return withPlacement(it, { size });
  });
}

/** `items` as they will read once `writes`, in main-axis pixels, are stored. */
function withWrites(
  items: LayoutItem[],
  writes: ReadonlyMap<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): LayoutItem[] {
  return applyStored(items, toStored(items, writes, cfg, axis, usableMain), axis);
}

/**
 * New sizes for every pane but `index` that together give up `delta` — take it
 * when positive, absorb it when negative. The panes after the seam go first, so
 * the seam follows the pointer and the panes before it stay put; those reach
 * in only for what the rest cannot give. Each pane moves in proportion to its
 * rendered `sizes`, none past its own floor or cap, or past where it already was.
 */
function shareOut(
  items: LayoutItem[],
  sizes: number[],
  index: number,
  delta: number,
  axis: 'x' | 'y',
): Map<string, number> {
  const out = new Map<string, number>();
  items.forEach((it, i) => {
    if (i !== index) out.set(it.id, sizes[i] ?? 0);
  });
  const spread = (indices: number[], amount: number): number => {
    let open = indices;
    let remaining = amount;
    for (let pass = 0; pass < items.length && Math.abs(remaining) > 1e-9 && open.length; pass++) {
      const total = open.reduce((s, i) => s + (out.get(items[i]!.id) ?? 0), 0);
      if (total <= 0) break;
      const still: number[] = [];
      let moved = 0;
      for (const i of open) {
        const it = items[i]!;
        const now = out.get(it.id) ?? 0;
        const floor = Math.min(effectiveMinAxis(it, axis), now);
        const cap = Math.max(effectiveMaxAxis(it, axis) ?? Number.POSITIVE_INFINITY, now);
        let want = now - (remaining * now) / total;
        if (want < floor) want = floor;
        else if (want > cap) want = cap;
        else still.push(i);
        moved += now - want;
        out.set(it.id, want);
      }
      remaining -= moved;
      open = still;
    }
    return remaining;
  };
  const after = items.map((_, i) => i).filter((i) => i > index);
  const before = items.map((_, i) => i).filter((i) => i < index);
  spread(before, spread(after, delta));
  return out;
}

/** What this item asks to occupy on the main axis when nothing compresses it. */
function intrinsicAxis(
  item: LayoutItem,
  axis: 'x' | 'y',
  cfg: StripConfig,
  hinted: boolean,
): number {
  const v =
    requestedAxis(item, axis) ??
    (hinted ? hintedAxis(item, axis, cfg) : undefined) ??
    effectiveMinAxis(item, axis);
  const max = effectiveMaxAxis(item, axis);
  return max !== undefined && v > max ? max : v;
}

/** The offset of the first pane and the step between panes once `justify`
 *  has placed `free` pixels of unused main axis. */
function justified(
  cfg: StripConfig,
  free: number,
  gap: number,
  count: number,
): { lead: number; spacing: number } {
  if (!(free > 0)) return { lead: 0, spacing: gap };
  switch (cfg.justify) {
    case 'center':
      return { lead: free / 2, spacing: gap };
    case 'end':
      return { lead: free, spacing: gap };
    case 'between':
      return { lead: 0, spacing: count > 1 ? gap + free / (count - 1) : gap };
    default:
      return { lead: 0, spacing: gap };
  }
}

/** Whether a seam resizes the pane after it. An `end` row with room to spare
 *  is anchored at its trailing edge, so a pane's own size cannot move the seam
 *  on that edge: only the panes after it can. */
function resizesTrailing(cfg: StripConfig, free: number): boolean {
  return cfg.justify === 'end' && cfg.resizeMode !== 'neighbor' && free > PACK_EPSILON;
}

/** The fraction of the row's free space `justify` places before the seam after
 *  pane `index`: how far that seam falls back for each pixel its pane takes
 *  from the free space, or gains for each pixel the pane gives back. */
function leadShare(cfg: StripConfig, index: number, count: number): number {
  switch (cfg.justify) {
    case 'center':
      return 1 / 2;
    case 'end':
      return 1;
    case 'between':
      return count > 1 ? index / (count - 1) : 0;
    default:
      return 0;
  }
}

/** The main axis `items` leave unused once laid out. */
function freeOf(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): number {
  return usableMain - mainSizes(items, cfg, axis, usableMain).reduce((s, v) => s + v, 0);
}

/** How much a pane grows for its trailing seam to travel `travel` while every
 *  other pane holds, `share` of each free pixel landing before the seam. Past
 *  the free space the row is full, and growth goes one for one. */
function seamGrowth(travel: number, free: number, share: number): number {
  const k = 1 - share;
  if (travel <= 0) return travel / k;
  return travel <= k * free ? travel / k : travel + share * free;
}

/** Bounds for a seam that resizes the pane after it, as the seam's offset along
 *  the row: a drag moves it by exactly the delta, which a pane's extent under
 *  `end` does not. */
function trailingBounds(
  axis: 'x' | 'y',
  at: number,
  next: LayoutItem,
  extent: number,
  free: number,
  step: number | undefined,
): NonNullable<Affordance['bounds']> {
  const max = effectiveMaxAxis(next, axis);
  const grow = Math.max(0, Math.min(free, (max ?? Number.POSITIVE_INFINITY) - extent));
  const shrink = Math.max(0, extent - effectiveMinAxis(next, axis));
  const b = finishBounds(axis, at, at - grow, at + shrink);
  return step === undefined ? b : { ...b, step };
}

/** `writes`, plus every other pane that would move once they land, held where
 *  it renders. A new size can rescale a squeezed row, and takes a row sized by
 *  preferredSize off that path, so its untouched panes would fill the rest. */
function pinRest(
  items: LayoutItem[],
  sizes: number[],
  writes: Map<string, number>,
  cfg: StripConfig,
  axis: 'x' | 'y',
  usableMain: number,
): void {
  for (let pass = 0; pass < items.length; pass++) {
    const after = mainSizes(
      withWrites(items, writes, cfg, axis, usableMain),
      cfg,
      axis,
      usableMain,
    );
    const pinned = writes.size;
    items.forEach((it, i) => {
      const now = sizes[i] ?? 0;
      if (!writes.has(it.id) && Math.abs((after[i] ?? 0) - now) > 1e-6) writes.set(it.id, now);
    });
    if (writes.size === pinned) break;
  }
}

/** The default px of a covered pane left showing under `overflowMode: 'overlap'`. */
const DEFAULT_PEEK = 24;

/**
 * The step `overflowMode: 'overlap'` puts between panes so `sizes` fit `main`,
 * or undefined when the row already fits and nothing needs to slide.
 *
 * The floor is per pane rather than per row — a pane must keep `peek` of
 * itself showing, and the tightest pane is the one that binds.
 */
function overlapSpacing(cfg: StripConfig, sizes: number[], usableMain: number): number | undefined {
  if (cfg.overflowMode !== 'overlap' || sizes.length < 2) return undefined;
  const total = sizes.reduce((sum, v) => sum + v, 0);
  if (total <= usableMain + PACK_EPSILON) return undefined;
  // The last pane is never covered, so only the first n-1 steps can shrink.
  const fit = (cfg.gap ?? 0) + (usableMain - total) / (sizes.length - 1);
  const smallest = Math.min(...sizes.slice(0, -1));
  const asked = cfg.peek;
  const peek =
    typeof asked === 'number' && Number.isFinite(asked) && asked > 0 && asked <= smallest
      ? asked
      : DEFAULT_PEEK;
  const floor = Math.min(peek, smallest) - smallest;
  trace(
    'layout',
    `strip: overlap ${sizes.length} panes, step ${Math.max(fit, floor).toFixed(1)}, peek ${peek}${fit < floor ? ' (floored)' : ''}`,
  );
  return Math.max(fit, floor);
}

/** Depth of a sticky pane and its seam: above the panes that scroll under
 *  it, and above their seams, which a host draws at depth 1. */
const STICKY_Z = 2;

/**
 * Where each `placement.sticky` pane sticks: its inset from the visible
 * leading edge once scrolling would carry it past, stacked after the sticky
 * panes before it. Raises those panes and their seams to `STICKY_Z` in place.
 */
function stickTo(
  items: LayoutItem[],
  sizes: number[],
  axis: 'x' | 'y',
  padding: number,
  spacing: number,
  placements: Map<string, Rect>,
  affordances: Affordance[],
): Map<string, StickyInset> {
  const out = new Map<string, StickyInset>();
  const seams = new Map(affordances.map((a) => [a.childId, a]));
  let at = padding;
  items.forEach((it, i) => {
    if (placementOf(it).sticky !== true) return;
    const size = sizes[i] ?? 0;
    const rect = placements.get(it.id);
    if (rect) placements.set(it.id, { ...rect, z: STICKY_Z });
    out.set(it.id, axis === 'x' ? { x: at } : { y: at });
    const seam = seams.get(it.id);
    if (seam) {
      seam.rect = { ...seam.rect, z: STICKY_Z };
      seam.sticky = axis === 'x' ? { x: at + size - 2 } : { y: at + size - 2 };
    }
    at += size + spacing;
  });
  return out;
}

/** The extent a drag asks `sizes[index]` to take. Under a step a few pixels
 *  round to nothing, so a pointer drag resolves against the pointer rather
 *  than accumulating deltas; a keyboard step carries no pointer. */
function steppedTarget(
  cfg: StripConfig,
  sizes: number[],
  index: number,
  axis: 'x' | 'y',
  usableMain: number,
  delta: number,
  point: { x: number; y: number } | undefined,
): number {
  const base = sizes[index] ?? 0;
  if (stepOf(cfg) === undefined || !point) return base + delta;
  return (
    (axis === 'x' ? point.x : point.y) -
    (cfg.padding ?? 0) -
    paneStart(cfg, sizes, index, usableMain)
  );
}

/** Where pane `index` starts along the row, inside the padding, once panes of
 *  `sizes` are laid out. */
function paneStart(cfg: StripConfig, sizes: number[], index: number, usableMain: number): number {
  const overlapped = overlapSpacing(cfg, sizes, usableMain);
  const free = overlapped === undefined ? usableMain - sizes.reduce((s, v) => s + v, 0) : 0;
  const { lead, spacing } =
    overlapped === undefined
      ? justified(cfg, free, cfg.gap ?? 0, sizes.length)
      : { lead: 0, spacing: overlapped };
  let start = lead;
  for (let i = 0; i < index; i++) start += (sizes[i] ?? 0) + spacing;
  return start;
}

/** A child collapsed to nothing, and how many placed panes precede it. It is
 *  out of the row — no extent, no gap, no seam — and placed at the seam it
 *  would otherwise open. */
interface Shut {
  item: LayoutItem;
  before: number;
}

/** Whether a seam may be drawn after `item`. A collapsed pane's extent is the
 *  policy's, so a drag on either side of one would store a size nothing reads. */
function seamed(item: LayoutItem, next: LayoutItem | undefined): boolean {
  return next !== undefined && collapseOf(item) === undefined && collapseOf(next) === undefined;
}

/** Capacity-selected subset both `layout` and `dispatchAffordance` must agree
 *  on — the two drifting apart is the whole class of bug this closes. So the
 *  size budget under `overflowMode: 'unplaced'` is resolved here too, not at
 *  the one call site that happens to need it. */
function placedOf(
  items: LayoutItem[],
  cfg: StripConfig,
  axis: 'x' | 'y',
  main: number,
): { placed: LayoutItem[]; unplaced: string[]; shut: Shut[] } {
  const cap = readCount(cfg.maxItems) ?? items.length;
  const counted = selectByCapacity(items, Math.min(items.length, cap));
  const shut: Shut[] = [];
  const open: LayoutItem[] = [];
  for (const item of counted.placed) {
    if (collapseOf(item) === 0) shut.push({ item, before: open.length });
    else open.push(item);
  }
  const byCount = { placed: open, unplaced: counted.unplaced };
  if (cfg.overflowMode !== 'unplaced') return { ...byCount, shut };

  const gap = cfg.gap ?? 0;
  const padding = cfg.padding ?? 0;
  const placed: LayoutItem[] = [];
  const unplaced = [...byCount.unplaced];
  const hinted = sizedByHints(byCount.placed, axis);
  let used = 2 * padding;
  for (const item of byCount.placed) {
    const need = intrinsicAxis(item, axis, cfg, hinted) + (placed.length > 0 ? gap : 0);
    // The first pane is placed whatever its extent: an empty container hides
    // the overflow instead of showing it.
    if (placed.length > 0 && used + need > main) {
      unplaced.push(item.id);
      continue;
    }
    used += need;
    placed.push(item);
  }
  const retained = new Set(placed);
  const before = [0];
  for (const item of open) before.push((before.at(-1) ?? 0) + Number(retained.has(item)));
  return {
    placed,
    unplaced,
    shut: shut.map((entry) => ({ ...entry, before: before[entry.before] ?? placed.length })),
  };
}

/**
 * Stacks children along one axis, sharing the main-axis extent and filling the
 * cross axis. `{ axis: 'y' }` is what used to be called "stack". Config takes
 * `axis`, `gap` and `padding`.
 *
 * Honors `placement.size` on the main axis for fixed-px panes and
 * `placement.share` for proportional ones, and emits a gutter between each
 * pair. `store.split` builds nested strips, which is how binary splits are made.
 * @group Strategies
 */
export const stripStrategy: LayoutStrategy<void, string> = {
  name: 'strip',
  configSpec: {
    axis: ['x', 'y'],
    gap: 'number',
    padding: 'number',
    fill: 'boolean',
    defaultItemSize: 'number',
    resizable: 'boolean',
    resizeMode: ['redistribute', 'neighbor'],
    overshoot: ['destroy', 'hide', 'join'],
    joinOnOvershoot: 'boolean',
    buryThreshold: 'number',
    joinThreshold: 'number',
    maxItems: 'number',
    step: 'number',
    zoom: 'string',
    overflowMode: ['squeeze', 'scroll', 'unplaced', 'overlap'],
    oversize: ['clamp', 'overflow'],
    peek: 'number',
    justify: ['start', 'center', 'end', 'between'],
    crossAlign: ['stretch', 'center', 'start', 'end'],
  },
  canAccept(items, options): boolean {
    const cap = readCount((options as StripConfig).maxItems);
    return cap === undefined || items.length <= cap;
  },
  layout({
    items,
    container,
    options,
    preview,
    hidden,
  }: {
    items: LayoutItem[];
    container: Size;
    state: void;
    options: Record<string, unknown>;
    preview?: { insertId: string; insertIndex?: number; cursor: { x: number; y: number } };
    hidden?: HiddenItem[];
  }): LayoutResult<string> {
    const cfg = options as StripConfig;
    const axis = cfg.axis ?? 'x';
    const gap = cfg.gap ?? 0;
    const padding = cfg.padding ?? 0;
    const resizable = cfg.resizable ?? true;
    const step = stepOf(cfg);

    const placements = new Map<string, PlacedRect>();
    const affordances: Affordance[] = [];
    if (items.length === 0) {
      affordances.push(...revealHandles(cfg, axis, container, hidden, items, [], [], padding));
      const empty: LayoutResult<string> = { placements, affordances };
      if (preview) empty.isPreview = true;
      return empty;
    }

    const zoomed = zoomedOf(items, cfg.zoom);
    if (zoomed) {
      const result = zoomLayout(items, zoomed, container, padding);
      if (preview) result.isPreview = true;
      return result;
    }

    const main = axis === 'x' ? container.w : container.h;
    const { placed: placedItems, unplaced, shut } = placedOf(items, cfg, axis, main);

    const usableMain = main - 2 * padding - gap * Math.max(0, placedItems.length - 1);
    const sizes = mainSizes(placedItems, cfg, axis, usableMain);
    const starts: number[] = [];
    const overlapped = overlapSpacing(cfg, sizes, usableMain);
    const free = overlapped === undefined ? usableMain - sizes.reduce((s, v) => s + v, 0) : 0;
    const trailing = resizesTrailing(cfg, free);
    const { lead, spacing } =
      overlapped === undefined
        ? justified(cfg, free, gap, placedItems.length)
        : // An overlapping row consumes the whole extent it was given, so
          // there is no free space left for `justify` to place.
          { lead: 0, spacing: overlapped };

    if (axis === 'x') {
      const y = padding;
      const h = Math.max(0, container.h - 2 * padding);
      let x = padding + lead;
      for (let i = 0; i < placedItems.length; i++) {
        const item = placedItems[i]!;
        const w = sizes[i]!;
        starts.push(x);
        const cross = crossOf(item, cfg, 'x', w, h);
        placements.set(
          item.id,
          placedRect(item, { x, y: y + cross.offset, z: 0, w, h: cross.extent }),
        );
        if (resizable && seamed(item, placedItems[i + 1])) {
          const bury = buryFor(cfg, item, placedItems[i + 1]);
          affordances.push({
            id: `resize-x-${item.id}`,
            kind: 'resize-x',
            rect: { x: x + w - SEAM_SIZE / 2, y, z: 0, w: SEAM_SIZE, h },
            cursor: 'ew-resize',
            childId: item.id,
            affects: trailing
              ? [placedItems[i + 1]!.id]
              : cfg.resizeMode === 'neighbor' && placedItems[i + 1]
                ? [item.id, placedItems[i + 1]!.id]
                : [item.id],
            bounds: trailing
              ? trailingBounds('x', x + w - padding, placedItems[i + 1]!, sizes[i + 1]!, free, step)
              : boundsFor(
                  item,
                  w,
                  placedItems,
                  'x',
                  usableMain,
                  cfg.resizeMode === 'neighbor' && placedItems[i + 1]
                    ? { item: placedItems[i + 1]!, extent: sizes[i + 1]! }
                    : undefined,
                  step,
                ),
            ...(bury ? { bury, join: bury } : {}),
          });
        }
        x += w + spacing;
      }
    } else {
      const x = padding;
      const w = Math.max(0, container.w - 2 * padding);
      let y = padding + lead;
      for (let i = 0; i < placedItems.length; i++) {
        const item = placedItems[i]!;
        const h = sizes[i]!;
        starts.push(y);
        const cross = crossOf(item, cfg, 'y', h, w);
        placements.set(
          item.id,
          placedRect(item, { x: x + cross.offset, y, z: 0, w: cross.extent, h }),
        );
        if (resizable && seamed(item, placedItems[i + 1])) {
          const bury = buryFor(cfg, item, placedItems[i + 1]);
          affordances.push({
            id: `resize-y-${item.id}`,
            kind: 'resize-y',
            rect: { x, y: y + h - SEAM_SIZE / 2, z: 0, w, h: SEAM_SIZE },
            cursor: 'ns-resize',
            childId: item.id,
            affects: trailing
              ? [placedItems[i + 1]!.id]
              : cfg.resizeMode === 'neighbor' && placedItems[i + 1]
                ? [item.id, placedItems[i + 1]!.id]
                : [item.id],
            bounds: trailing
              ? trailingBounds('y', y + h - padding, placedItems[i + 1]!, sizes[i + 1]!, free, step)
              : boundsFor(
                  item,
                  h,
                  placedItems,
                  'y',
                  usableMain,
                  cfg.resizeMode === 'neighbor' && placedItems[i + 1]
                    ? { item: placedItems[i + 1]!, extent: sizes[i + 1]! }
                    : undefined,
                  step,
                ),
            ...(bury ? { bury, join: bury } : {}),
          });
        }
        y += h + spacing;
      }
    }
    const last = placedItems.length - 1;
    const end = last < 0 ? padding + lead : starts[last]! + sizes[last]!;
    for (const { item, before } of shut) {
      const at = starts[before] ?? end;
      const cross = Math.max(0, (axis === 'x' ? container.h : container.w) - 2 * padding);
      placements.set(
        item.id,
        placedRect(
          item,
          axis === 'x'
            ? { x: at, y: padding, z: 0, w: 0, h: cross }
            : { x: padding, y: at, z: 0, w: cross, h: 0 },
        ),
      );
    }
    const result: LayoutResult<string> = { placements, affordances };
    if (cfg.overflowMode === 'scroll') {
      const sticky = stickTo(placedItems, sizes, axis, padding, spacing, placements, affordances);
      if (sticky.size > 0) result.sticky = sticky;
    }
    affordances.push(
      ...revealHandles(cfg, axis, container, hidden, items, placedItems, starts, end),
    );
    // Children hold their constraints and the row grows past the container
    // rather than crushing them; say so instead of leaving it to be noticed.
    const consumed =
      starts.reduce((end, at, index) => Math.max(end, at + sizes[index]!), padding) + padding;
    const excess = consumed - main;
    if (excess > PACK_EPSILON)
      result.overflow = axis === 'x' ? { w: excess, h: 0 } : { w: 0, h: excess };
    if (unplaced.length > 0) result.unplaced = unplaced;
    if (preview) result.isPreview = true;
    return result;
  },
  dispatchAffordance({ event, affordance, store, items, container, options }) {
    if (event.kind !== 'drag') return;
    if (affordance.kind !== 'resize-x' && affordance.kind !== 'resize-y') return;
    const childId = affordance.childId;
    if (!childId) return;
    const axis: 'x' | 'y' = affordance.kind === 'resize-x' ? 'x' : 'y';
    const delta = axis === 'x' ? (event.payload.dx ?? 0) : (event.payload.dy ?? 0);
    if (delta === 0) return;

    const cfg = options as StripConfig;
    if (zoomedOf(items, cfg.zoom)) return;
    const gap = cfg.gap ?? 0;
    const padding = cfg.padding ?? 0;
    const main = axis === 'x' ? container.w : container.h;
    // A resize affordance is only ever emitted for a placed item (see `layout`),
    // but `items` is caller-supplied — guard rather than assume.
    const { placed: placedItems } = placedOf(items, cfg, axis, main);
    const item = placedItems.find((it) => it.id === childId);
    if (!item) return;

    const usableMain = main - 2 * padding - gap * Math.max(0, placedItems.length - 1);
    const sizes = mainSizes(placedItems, cfg, axis, usableMain);
    const index = placedItems.indexOf(item);
    const step = stepOf(cfg);
    const { point, grabOffset } = event.payload;
    const centered =
      point && grabOffset ? { x: point.x - grabOffset.x, y: point.y - grabOffset.y } : point;
    const want = steppedTarget(cfg, sizes, index, axis, usableMain, delta, centered);

    if (cfg.resizeMode === 'neighbor') {
      const next = placedItems[index + 1];
      // Affordances are only emitted on non-last children, so a missing
      // neighbor means a caller-built event; there is nothing to pair with.
      if (!next) return;

      const baseA = sizes[index] ?? 0;
      const baseB = sizes[index + 1] ?? 0;
      const { lo, hi } = neighborRange(item, baseA, next, baseB, axis);
      let d: number;
      if (step === undefined) {
        d = Math.min(hi, Math.max(lo, delta));
      } else {
        let t = Math.round(want / step) * step;
        if (t > baseA + hi) t = stepDown(baseA + hi, step);
        if (t < baseA + lo) t = stepUp(baseA + lo, step);
        // A range narrower than one step holds no whole step to land on.
        if (t > baseA + hi + EPS || t < baseA + lo - EPS) return;
        d = t - baseA;
      }
      if (d === 0) return;

      // Two new sizes can move the rest of the row: a squeezed row rescales
      // against the new stored sum, and a row sized by preferredSize leaves that
      // path for the stored-size one. Pin whatever would move where it renders.
      const writes = new Map<string, number>([
        [item.id, baseA + d],
        [next.id, baseB - d],
      ]);
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
      if (writes.size > 2)
        trace('layout', `strip: pinned ${writes.size - 2} panes beside ${childId}`);
      storeWrites(store, placedItems, writes, cfg, axis, usableMain);
      return;
    }

    const base = sizes[index] ?? 0;

    const down = (v: number) => (step === undefined ? v : stepDown(v, step));
    const up = (v: number) => (step === undefined ? v : stepUp(v, step));
    const free =
      overlapSpacing(cfg, sizes, usableMain) === undefined
        ? usableMain - sizes.reduce((s, v) => s + v, 0)
        : 0;
    const roomy = free > PACK_EPSILON;
    const travel = want - base;

    const after = placedItems[index + 1];
    if (after && resizesTrailing(cfg, free)) {
      const from = sizes[index + 1] ?? 0;
      const floor = Math.min(from, effectiveMinAxis(after, axis));
      const cap = Math.min(from + free, effectiveMaxAxis(after, axis) ?? Number.POSITIVE_INFINITY);
      let to = from - travel;
      if (step !== undefined) to = Math.round(to / step) * step;
      if (to < floor) to = up(floor);
      if (to > cap) to = Math.max(from, down(cap));
      if ((to - from) * travel >= 0) return;
      const writes = new Map<string, number>([[after.id, to]]);
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
      trace('layout', `strip: seam after ${childId} moved ${from - to} by resizing ${after.id}`);
      storeWrites(store, placedItems, writes, cfg, axis, usableMain);
      return;
    }

    const min = effectiveMinAxis(item, axis);
    const max = effectiveMaxAxis(item, axis);
    const otherMinSum = placedItems
      .filter((it) => it.id !== childId)
      .reduce((s, it) => s + effectiveMinAxis(it, axis), 0);
    // A sibling ceiling tighter than this child's own min must not win: floor
    // last, so the row overflows rather than writing a size the child forbids.
    const ceiling =
      cfg.overflowMode === 'scroll'
        ? (max ?? Math.max(base, usableMain - otherMinSum))
        : usableMain - otherMinSum;
    const sizeFor = (grow: number): number => {
      let v = step === undefined ? base + grow : Math.round((base + grow) / step) * step;
      if (v > ceiling) v = down(ceiling);
      if (v < min) v = up(min);
      if (max !== undefined && v > max) v = down(max);
      return v;
    };
    const share = leadShare(cfg, index, placedItems.length);
    // `justify` re-spreads whatever free space the pane takes or gives back, so
    // the pane must move further than the seam. A full row only opens free
    // space when the others hold rather than fill what the pane gives up.
    const opens = (size: number) =>
      freeOf(
        withWrites(placedItems, new Map([[childId as string, size]]), cfg, axis, usableMain),
        cfg,
        axis,
        usableMain,
      ) > PACK_EPSILON;
    const spreads = share > 0 && share < 1 && (roomy || (travel < 0 && opens(sizeFor(travel))));
    const grow = spreads ? seamGrowth(travel, free, share) : travel;
    if (spreads)
      trace(
        'layout',
        `strip: ${cfg.justify} seam after ${childId} (${index + 1}/${placedItems.length}) travels ${travel}, pane grows ${grow} with ${free} free`,
      );
    const next = sizeFor(grow);
    // A pane stored under its floor (a minimized group) sits outside the range
    // above; clamping into it would move the seam against the pointer.
    if ((next - base) * delta < 0) return;
    if (step !== undefined && next === base) return;

    const writes = new Map<string, number>([[childId as string, next]]);
    const landed = mainSizes(
      withWrites(placedItems, writes, cfg, axis, usableMain),
      cfg,
      axis,
      usableMain,
    );
    const seamAt = (s: number[]) => paneStart(cfg, s, index, usableMain) + (s[index] ?? 0);
    if (roomy) {
      // Growth the free space cannot cover comes out of the other panes.
      const over = next - base - free;
      if (over > 1e-6) {
        for (const [id, size] of shareOut(placedItems, sizes, index, over, axis)) {
          writes.set(id, size);
        }
      }
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
    } else if (
      Math.abs((landed[index] ?? 0) - next) > 1e-6 ||
      (!spreads && Math.abs(seamAt(landed) - seamAt(sizes) - (next - base)) > 1e-6)
    ) {
      // The seam would miss the pointer: a squeezed row rescales, a pane before
      // it sized to fill takes up the change, or `end` opens it before the row.
      // The panes after the seam take the delta instead, and the rest hold.
      const out = shareOut(placedItems, sizes, index, next - base, axis);
      placedItems.forEach((it, i) => {
        const v = out.get(it.id);
        if (v !== undefined && Math.abs(v - (sizes[i] ?? 0)) > 1e-6) writes.set(it.id, v);
      });
      pinRest(placedItems, sizes, writes, cfg, axis, usableMain);
      trace('layout', `strip: ${childId} took ${next - base} from ${writes.size - 1} panes`);
    }
    storeWrites(store, placedItems, writes, cfg, axis, usableMain);
  },
};
