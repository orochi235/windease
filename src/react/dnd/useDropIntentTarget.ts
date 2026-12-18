import { type RefObject, useContext, useMemo } from 'react';
import type { DropTargetOptions } from '../../dnd/DragController.js';
import type { AcceptPolicy, Point } from '../../dnd/DragEngine/index.js';
import { type DropIntent, resolveDropIntent } from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import {
  axisFromRects,
  childElementsForContainer,
  childRectsForContainer,
} from '../../dnd/insertionIndex.js';
import { visibleSeamOf } from '../../dnd/seamIndex.js';
import { wrappedSelectionConfig } from '../../focus/strategy-visibility.js';
import {
  type ContainerLayout,
  type NodeId,
  type Rect,
  restingPoint,
  type StickyInset,
  shownRect,
  trace,
  type VisibleRect,
} from '../../index.js';
import type { LayoutCell } from '../../layout-types.js';
import { visibleRect } from '../../view.js';
import {
  bindingElement,
  clientInsets,
  contentBoxSize,
  type ElementInput,
  elementScale,
  elementTransform,
  layoutContentPointIn,
  layoutOrigin,
  transformedBounds,
} from '../../view-dom.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { DragContext } from './DragProvider.js';
import { useCommittedOptions, useDropRegistration } from './useDropTarget.js';

/** What a `dropIntent` callback is handed. The container has already measured
 *  and inferred the axis; the callback only decides what the drop means. */
export interface DropIntentContext {
  /** Direct children with the dragged node removed, in the order used for
   *  insertion. An order-managed flow Zone uses store order. A strategy
   *  that withholds children (other pages, hidden tabs) draws fewer than are
   *  visible, while an `insert` index counts every visible child: pass a seam
   *  counted among these through `visibleIndex`. */
  rects: readonly { id: string; rect: Rect }[];
  /** Cursor, in the space the host samples in. */
  point: Point;
  /** The main axis in viewport coordinates, including quarter-turned strips.
   * Other rotation angles do not have axis-aligned insertion seams. */
  axis: 'x' | 'y';
  /** The main axis runs from the higher screen coordinate to the lower one. */
  descending: boolean;
  /** The node being dragged. */
  sourceId: NodeId;
  /** The `insert` index for a drop at `seam`, a seam counted among `rects`
   *  (0 is before the first). The identity when the drawn order matches the
   *  visible order. */
  visibleIndex: (seam: number) => number;
}

export interface DropIntentTargetOptions {
  /** Skip registration. For a caller that must invoke the hook
   *  unconditionally to hold hook order stable. Defaults to true. */
  enabled?: boolean | undefined;
  /** The container's declared main axis, from `container.config.axis`. */
  axis?: 'x' | 'y' | undefined;
  /** Which strategy places the children, for inferring an axis when the
   *  container declared none. */
  strategyId?: string | undefined;
  /** No strategy places these children — CSS does — so the axis is read off
   *  the arrangement produced. */
  isFlow?: boolean | undefined;
  /** Store order when a flow Zone uses CSS order without moving DOM nodes. */
  flowOrder?: ReadonlyMap<NodeId, number> | undefined;
  stackOnDrop?: boolean | undefined;
  splitOnDrop?: boolean | undefined;
  dropIntent?: ((ctx: DropIntentContext) => DropIntent | undefined) | undefined;
  /** The cell under a point in the container's layout pixels, for `drop.cell`.
   *  A valid cell wins over an index. */
  cellAt?: ((point: Point, sourceId: NodeId) => LayoutCell | null | undefined) | undefined;
  /** Require a valid cell for arrivals, or for all moves including in-parent reorders. */
  requireCell?: boolean | 'all' | undefined;
  /** The element that scrolls this container's content, or a ref to it. */
  scrollRef?: ElementInput | undefined;
  acceptPolicy?: AcceptPolicy | undefined;
  sticky?: ReadonlyMap<NodeId, StickyInset> | undefined;
  /** The placement the host would draw without a drag preview. */
  readBaseLayout?: (() => ContainerLayout | undefined) | undefined;
  /** Ramp shape for edge scrolling. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions | undefined;
}

function unshiftedChildren(
  el: Element,
  box: DOMRect,
  layout: ContainerLayout,
  order: readonly string[],
  scroller: Element,
): { id: string; rect: Rect }[] {
  const transform = elementTransform(el, box);
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  const inset = clientInsets(el);
  const offsetX = inset.x - (el.scrollLeft ?? 0);
  const offsetY = inset.y - (el.scrollTop ?? 0);
  return order.flatMap((id) => {
    const r = shownRect(live, id);
    if (!r) return [];
    const bounds = transformedBounds(transform, { ...r, x: r.x + offsetX, y: r.y + offsetY });
    return [
      { id, rect: { ...bounds, x: transform.x + bounds.x, y: transform.y + bounds.y, z: r.z } },
    ];
  });
}

/** What is in view now. The layout's own answer waits for the scroll event. */
function liveVisible(layout: ContainerLayout, scroller: Element): VisibleRect {
  const scroll = { x: scroller.scrollLeft ?? 0, y: scroller.scrollTop ?? 0 };
  return visibleRect(scroll, layout.view, layout.viewport);
}

function containsPoint(rect: Rect, point: Point): boolean {
  return (
    rect.w > 0 &&
    rect.h > 0 &&
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}

function cellProbePoint(
  point: Point,
  layout: ContainerLayout,
  order: readonly NodeId[],
  scroller: Element,
  source: NodeId,
): Point {
  if (!layout.sticky?.size) return point;
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  let target = point;
  let depth = -Infinity;
  for (const id of order) {
    if (id === source) continue;
    const shown = sticky?.has(id) ? shownRect(live, id) : undefined;
    if (!shown || shown.z < depth || !containsPoint(shown, point)) continue;
    depth = shown.z;
    target = restingPoint(live, id, point);
  }
  return target;
}

function measuredChild(element: Element, readDepth: boolean): Rect {
  const { left: x, top: y, width: w, height: h } = element.getBoundingClientRect();
  if (!readDepth) return { x, y, w, h, z: 0 };
  const placementBox = element.parentElement?.closest('[data-placement-box]');
  const frame = element.parentElement?.closest('[data-view-frame]');
  const id = element.getAttribute('data-node');
  const depthElement =
    placementBox?.getAttribute('data-placement-box') === id
      ? (placementBox ?? element)
      : frame?.getAttribute('data-view-frame') === id
        ? (frame ?? element)
        : element;
  const z = Number(element.ownerDocument.defaultView?.getComputedStyle(depthElement).zIndex);
  return { x, y, w, h, z: Number.isFinite(z) ? z : 0 };
}

function flowAxis(
  rects: readonly { rect: Rect }[],
  css: CSSStyleDeclaration | undefined,
): 'x' | 'y' {
  const vertical = isVerticalWriting(css);
  if (isFlex(css)) {
    const rows = !css.flexDirection.startsWith('column');
    return vertical === rows ? 'y' : 'x';
  }
  const block = vertical ? 'x' : 'y';
  if (!isGrid(css)) return rects.length > 1 ? axisFromRects(rects) : block;
  const columns = css.gridAutoFlow.includes('column');
  const template = columns ? css.gridTemplateRows : css.gridTemplateColumns;
  const tracks = trackSizes(template);
  const preferred = columns ? block : block === 'x' ? 'y' : 'x';
  if (tracks.length > 1) return preferred;
  if (tracks.length === 1) return preferred === 'x' ? 'y' : 'x';
  // When computed track sizes are unavailable, a full-width heading need
  // not look like the first card on the next row. Check each adjacent pair.
  const across = preferred === 'x' ? 'y' : 'x';
  const mainExtent = preferred === 'x' ? 'w' : 'h';
  const extent = preferred === 'x' ? 'h' : 'w';
  const followsPreferred = rects.some(({ rect: b }, i) => {
    const a = rects[i - 1]?.rect;
    return (
      a &&
      a[across] < b[across] + b[extent] &&
      b[across] < a[across] + a[extent] &&
      (a[preferred] + a[mainExtent] <= b[preferred] || b[preferred] + b[mainExtent] <= a[preferred])
    );
  });
  return followsPreferred || rects.length < 2 ? preferred : axisFromRects(rects);
}

function isGrid(css: CSSStyleDeclaration | undefined): css is CSSStyleDeclaration {
  return (
    css !== undefined && ['grid', 'inline-grid', 'inline grid', 'block grid'].includes(css.display)
  );
}

function trackSizes(template: string): string[] {
  return (template ?? '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/repeat\(\s*(\d+)\s*,\s*([^()]+)\)/g, (_, count: string, tracks: string) =>
      Array.from({ length: Math.min(Number(count), 1000) }, () => tracks).join(' '),
    )
    .trim()
    .split(/\s+/)
    .filter((track) => track && track !== 'none');
}

function isFlex(
  css: CSSStyleDeclaration | undefined,
): css is CSSStyleDeclaration & { display: 'flex' | 'inline-flex' | 'inline flex' | 'block flex' } {
  return !!css && ['flex', 'inline-flex', 'inline flex', 'block flex'].includes(css.display);
}

function isVerticalWriting(css: CSSStyleDeclaration | undefined): boolean {
  return /^(vertical|sideways)-/.test(css?.writingMode ?? '');
}

function descendingFlow(
  css: CSSStyleDeclaration | undefined,
  axis: 'x' | 'y',
  main = true,
): boolean {
  const inline = axis === (isVerticalWriting(css) ? 'y' : 'x');
  const naturalReverse = inline
    ? (css?.direction === 'rtl') !== (css?.writingMode === 'sideways-lr' && axis === 'y')
    : axis === 'x' && /^(vertical|sideways)-rl$/.test(css?.writingMode ?? '');
  return naturalReverse !== (main && isFlex(css) && css.flexDirection.endsWith('-reverse'));
}

function resolveDirectedIntent(
  children: readonly { id: string; rect: Rect }[],
  point: Point,
  axis: 'x' | 'y',
  options: { stack?: boolean; split?: boolean },
  descending: boolean,
): DropIntent {
  return resolveDropIntent(children, point, axis, { ...options, descending });
}

type DropChild = { id: string; rect: Rect; margin?: Point };

function gapPixels(value: string, extent: number): number | undefined {
  const gap = Number.parseFloat(value);
  if (value.trim().endsWith('%')) return Number.isFinite(gap) ? (gap * extent) / 100 : undefined;
  if (value === '' || value === 'normal' || value === '0') return 0;
  return value.endsWith('px') && Number.isFinite(gap) ? gap : undefined;
}

function childMargins(element: Element): Point {
  const css = element.ownerDocument.defaultView?.getComputedStyle(element);
  const px = (value: string | undefined) => Number.parseFloat(value ?? '') || 0;
  return {
    x: px(css?.marginLeft) + px(css?.marginRight),
    y: px(css?.marginTop) + px(css?.marginBottom),
  };
}
type DropTrackEntry = { child: DropChild; index: number };
type DropTrack = { start: number; end: number; entries: DropTrackEntry[]; room?: number };

function contentExtent(el: Element, box: DOMRect, scale: Point, axis: 'x' | 'y'): number {
  const extent = axis === 'x' ? 'w' : 'h';
  return (
    contentBoxSize(el)[extent] || (axis === 'x' ? box.width : box.height) / Math.abs(scale[axis])
  );
}

/** Computed grid tracks include their empty area, which an aligned item may
 * occupy only partly. A spanning child contributes a seam on every track it covers. */
function cssGridTracks(
  css: CSSStyleDeclaration,
  el: Element,
  box: DOMRect,
  scale: Point,
  axis: 'x' | 'y',
  entries: DropTrackEntry[],
): DropTrack[] | undefined {
  const extent = axis === 'x' ? 'w' : 'h';
  const blockAxis = isVerticalWriting(css) ? 'x' : 'y';
  const rows = axis === blockAxis;
  const tracks = trackSizes(rows ? css.gridTemplateRows : css.gridTemplateColumns);
  if (!tracks.length || tracks.some((track) => !/^(?:\d+(?:\.\d+)?|\.\d+)px$|^0$/.test(track))) {
    return undefined;
  }
  const pixels = tracks.map(Number.parseFloat);
  const total = contentExtent(el, box, scale, axis);
  const gap = gapPixels(rows ? css.rowGap : css.columnGap, total);
  if (gap === undefined) return undefined;
  const remaining = total - pixels.reduce((sum, size) => sum + size, 0) - gap * (pixels.length - 1);
  const alignment = (rows ? css.alignContent : css.justifyContent).trim();
  const [safety, position = safety] = alignment.split(/\s+/);
  const distributable = Math.max(0, remaining);
  const offset = safety === 'safe' ? distributable : remaining;
  const reverse = descendingFlow(css, axis);
  let leading = 0;
  let extra = 0;
  if (
    position === 'end' ||
    position === 'flex-end' ||
    (axis === 'x' && position === (reverse ? 'left' : 'right'))
  )
    leading = offset;
  else if (position === 'center') leading = offset / 2;
  else if (position === 'space-between' && pixels.length > 1)
    extra = distributable / (pixels.length - 1);
  else if (position === 'space-around') {
    extra = distributable / pixels.length;
    leading = extra / 2;
  } else if (position === 'space-evenly') {
    leading = distributable / (pixels.length + 1);
    extra = leading;
  }
  const padding = Number.parseFloat(axis === 'x' ? css.paddingLeft : css.paddingTop) || 0;
  const scroll = axis === 'x' ? el.scrollLeft : el.scrollTop;
  const low = clientInsets(el)[axis] + padding - scroll;
  const origin = layoutOrigin(box, scale)[axis] + (low + (reverse ? total : 0)) * scale[axis];
  const direction = reverse ? -scale[axis] : scale[axis];
  let at = leading;
  const measured: DropTrack[] = pixels.map((size) => {
    const a = origin + at * direction;
    const b = a + size * direction;
    at += size + gap + extra;
    return { start: Math.min(a, b), end: Math.max(a, b), entries: [] };
  });
  for (const entry of entries) {
    const start = entry.child.rect[axis];
    const end = start + entry.child.rect[extent];
    const occupied = measured.filter(
      (track) => start < track.end - 0.01 && end > track.start + 0.01,
    );
    if (occupied.length === 0) return undefined;
    for (const track of occupied) track.entries.push(entry);
  }
  return measured;
}

/** A stretched flex line can contain empty space beside its aligned children. */
function stretchedFlexTracks(
  tracks: DropTrack[],
  el: Element,
  box: DOMRect,
  scale: Point,
  css: CSSStyleDeclaration,
  cross: 'x' | 'y',
  backwards: boolean,
): void {
  const align = css.alignContent;
  if (align !== 'stretch' && align !== 'normal' && align !== '') return;
  const total = contentExtent(el, box, scale, cross);
  const gap = gapPixels(css.flexDirection.startsWith('column') ? css.columnGap : css.rowGap, total);
  if (gap === undefined) return;
  const extent = cross === 'x' ? 'w' : 'h';
  const gain = Math.abs(scale[cross]);
  const sizes = tracks.map(({ entries }) =>
    Math.max(
      ...entries.map(({ child }) => child.rect[extent] + (child.margin?.[cross] ?? 0) * gain),
    ),
  );
  const extra =
    (total * gain - gap * gain * (sizes.length - 1) - sizes.reduce((a, b) => a + b, 0)) /
    sizes.length;
  if (!(extra > 0)) return;
  const padding = Number.parseFloat(cross === 'x' ? css.paddingLeft : css.paddingTop) || 0;
  const scroll = cross === 'x' ? el.scrollLeft : el.scrollTop;
  const origin =
    layoutOrigin(box, scale)[cross] + (clientInsets(el)[cross] + padding - scroll) * scale[cross];
  const low = origin + Math.min(0, total * scale[cross]);
  let offset = backwards ? low + total * gain : low;
  const projected = sizes.map((size) => {
    const next = offset + (backwards ? -1 : 1) * (size + extra);
    const bounds = { start: Math.min(offset, next), end: Math.max(offset, next) };
    offset = next + (backwards ? -1 : 1) * gap * gain;
    return bounds;
  });
  // Translations can move whole lines out of their CSS track. Use the boxes
  // in that case, since the computed distribution cannot explain them.
  if (
    tracks.some(
      (track, i) =>
        track.start < projected[i]!.start - 0.01 || track.end > projected[i]!.end + 0.01,
    )
  )
    return;
  for (const [i, bounds] of projected.entries()) Object.assign(tracks[i]!, bounds);
}

/** A wrapped CSS layout inserts within the row or column under the pointer. */
function flowDropIntent(
  el: Element,
  box: DOMRect,
  scale: Point,
  css: CSSStyleDeclaration | undefined,
  children: readonly { id: string; rect: Rect }[],
  rects: readonly DropChild[],
  point: Point,
  axis: 'x' | 'y',
  options: { stack?: boolean; split?: boolean },
  reflected: boolean,
): { intent: DropIntent; descending: boolean } {
  const across = axis === 'x' ? 'y' : 'x';
  const extent = axis === 'x' ? 'h' : 'w';
  const mainExtent = axis === 'x' ? 'w' : 'h';
  const flex = isFlex(css);
  const singleTrack = flex && css.flexWrap !== 'wrap' && css.flexWrap !== 'wrap-reverse';
  const directedBackwards = descendingFlow(css, axis) !== reflected;
  const ordered = rects.map((child, index) => ({ child, index }));
  const fromGrid = isGrid(css) ? cssGridTracks(css, el, box, scale, across, ordered) : undefined;
  const tracks: DropTrack[] = fromGrid ?? [];
  if (!fromGrid) {
    if (!flex) ordered.sort((a, b) => a.child.rect[across] - b.child.rect[across]);
    const scaleAlong = Math.abs(scale[axis]);
    const mainSize = flex ? contentExtent(el, box, scale, axis) : 0;
    const lineRoom = mainSize * scaleAlong;
    const gap = flex
      ? (gapPixels(css.flexDirection.startsWith('column') ? css.rowGap : css.columnGap, mainSize) ??
          0) * scaleAlong
      : 0;
    for (const entry of ordered) {
      const current = entry.child.rect;
      const start = current[across];
      const end = start + current[extent];
      const track = tracks.at(-1);
      const prev = track?.entries.at(-1)?.child.rect;
      const followsMainAxis =
        prev &&
        (directedBackwards
          ? current[axis] + current[mainExtent] <= prev[axis]
          : current[axis] >= prev[axis] + prev[mainExtent]);
      const overlaps = track && start < track.end && end > track.start;
      const resetsMainAxis =
        prev &&
        (directedBackwards
          ? current[axis] >= prev[axis] + prev[mainExtent]
          : current[axis] + current[mainExtent] <= prev[axis]);
      const occupied = current[mainExtent] + (entry.child.margin?.[axis] ?? 0) * scaleAlong;
      const room = (track?.room ?? 0) + gap + occupied;
      if (
        track &&
        (singleTrack ||
          (overlaps && (!flex || !resetsMainAxis)) ||
          (flex && followsMainAxis && room <= lineRoom + 0.01))
      ) {
        track.entries.push(entry);
        track.room = room;
        // In a grid a spanning cell can overlap two tracks. Intersect occupied
        // bounds so the span cannot join unrelated following rows.
        track.start = isGrid(css) ? Math.max(track.start, start) : Math.min(track.start, start);
        track.end = isGrid(css) ? Math.min(track.end, end) : Math.max(track.end, end);
      } else {
        tracks.push({ start, end, entries: [entry], room: occupied });
      }
    }
    for (const track of tracks) track.entries.sort((a, b) => a.index - b.index);
    tracks.sort((a, b) => a.entries[0]!.index - b.entries[0]!.index);
  }
  const indices = new Map(children.map((child, index) => [child.id, index]));
  const first = tracks[0]?.start;
  const last = tracks.at(-1)?.start;
  const crossReverse = descendingFlow(css, across, false) !== scale[across] < 0;
  const backwards =
    first !== last && first !== undefined && last !== undefined
      ? first > last
      : crossReverse !== (flex && css.flexWrap === 'wrap-reverse');
  if (flex && !singleTrack && tracks.length)
    stretchedFlexTracks(tracks, el, box, scale, css, across, backwards);
  const active = singleTrack
    ? 0
    : tracks.findIndex((track) => point[across] >= track.start && point[across] <= track.end);
  const row = (tracks[active]?.entries ?? []).flatMap(({ child }) => {
    const index = indices.get(child.id);
    return index === undefined ? [] : [{ child, index }];
  });
  // Keep the dragged child in the track to infer direction during a reorder.
  const track = tracks[active]?.entries;
  const start = track?.[0]?.child.rect[axis];
  const finish = track?.at(-1)?.child.rect[axis];
  const descending =
    start === finish
      ? directedBackwards
      : start !== undefined && finish !== undefined && start > finish;
  if (fromGrid && (options.stack || options.split)) {
    const hit = resolveDirectedIntent(children, point, axis, options, descending);
    if (hit.kind === 'stack' || hit.kind === 'split') return { intent: hit, descending };
  }
  if (row.length === 0) {
    const next =
      active >= 0
        ? active
        : tracks.findIndex((track) =>
            backwards ? track.end < point[across] : track.start > point[across],
          );
    for (const track of next < 0 ? [] : tracks.slice(next)) {
      for (const { child } of track.entries) {
        const index = indices.get(child.id);
        if (index !== undefined) return { intent: { kind: 'insert', index }, descending };
      }
    }
    return { intent: { kind: 'insert', index: children.length }, descending };
  }
  const intent = resolveDirectedIntent(
    row.map(({ child }) => child),
    point,
    axis,
    options,
    descending,
  );
  if (intent.kind !== 'insert') return { intent, descending };
  return {
    intent: { kind: 'insert', index: row[intent.index]?.index ?? row[row.length - 1]!.index + 1 },
    descending,
  };
}

/**
 * Register `parentId`'s element as a drop target that resolves a cursor into a
 * `DropIntent`, rather than one that always appends.
 *
 * The hit-test both `<Container>` and the declarative presets run: harvest the
 * direct chrome children, drop the dragged node from the list, infer the axis,
 * and resolve.
 */
export function useDropIntentTarget(
  parentId: NodeId,
  ref: RefObject<Element | null>,
  opts: DropIntentTargetOptions = {},
): void {
  const { enabled, splitOnDrop } = opts;
  const registry = useOptionalStrategyRegistry();
  const strategy = opts.strategyId === undefined ? undefined : registry?.get(opts.strategyId);
  const latest = useCommittedOptions({ ...opts, strategy });
  const resolverInputs = [
    opts.axis,
    opts.isFlow,
    opts.flowOrder,
    strategy ?? opts.strategyId,
    opts.stackOnDrop,
    opts.requireCell,
  ];
  const liveRef = useCommittedOptions(ref);
  const hasPolicy = opts.acceptPolicy !== undefined;
  const splits = splitOnDrop === true || opts.dropIntent !== undefined;
  const hasScroll = opts.scrollRef !== undefined;
  const controller = useContext(DragContext);
  const store = useStore();
  const target = useMemo<DropTargetOptions>(() => {
    let lastElement: Element | null = null;
    let original:
      | {
          anchor: Point;
          scale: Point;
          children: DropChild[];
        }
      | undefined;
    const scrollElement = () => bindingElement(latest.current.scrollRef);
    const selection = () => {
      const { strategyId, strategy } = latest.current;
      if (strategyId === undefined) return undefined;
      const node = store.truth.getNode(parentId);
      return node && (strategy || strategyId === node.container?.strategyId)
        ? wrappedSelectionConfig(store.truth, node, node.container?.config, strategy)
        : undefined;
    };
    return {
      ...(hasScroll ? { scrollEl: scrollElement } : {}),
      ...(hasPolicy ? { acceptPolicy: (details) => latest.current.acceptPolicy?.(details) } : {}),
      get edgeScroll() {
        return latest.current.edgeScroll;
      },
      ...(splits ? { splits: true } : {}),
      // Over its shown pane, rather than its tab band, a stack lets an
      // enclosing split claim the drop. Other containers keep their seams.
      cedesWithResolver: true,
      cedes: (point) => {
        const el = liveRef.current.current;
        const { strategyId, strategy, isFlow, readBaseLayout } = latest.current;
        const stack = selection();
        if (!el || isFlow || !(stack?.stack ?? (strategy?.name ?? strategyId) === 'stack'))
          return false;
        const visible = store.published
          .getChildren(parentId)
          .filter((child) => child.lifecycle.state === 'visible');
        const members = stack?.members(visible) ?? new Set<string>(visible.map(({ id }) => id));
        const displaced =
          el.getAttribute('data-preview') === 'true' ||
          el.getAttribute('data-split-preview') === 'true';
        const base = displaced ? readBaseLayout?.() : undefined;
        if (base) {
          return unshiftedChildren(
            el,
            el.getBoundingClientRect(),
            base,
            [...members],
            scrollElement() ?? el,
          ).some(({ rect }) => containsPoint(rect, point));
        }
        return childRectsForContainer(el).some(
          ({ id, rect }) =>
            members.has(id) &&
            containsPoint(
              { x: rect.left, y: rect.top, w: rect.width, h: rect.height, z: 0 },
              point,
            ),
        );
      },
      getDropIntent: (point) => {
        const el = liveRef.current.current;
        if (el !== lastElement) {
          lastElement = el;
          original = undefined;
        }
        if (!el || !controller) return;
        const {
          axis: declaredAxis,
          strategyId,
          strategy,
          isFlow,
          stackOnDrop,
          dropIntent,
          cellAt,
          requireCell,
          sticky,
          flowOrder,
          readBaseLayout,
        } = latest.current;
        const sourceId = controller.state()?.draggingId;
        const css = isFlow ? el.ownerDocument.defaultView?.getComputedStyle(el) : undefined;
        const box = el.getBoundingClientRect();
        const scale = elementScale(el);
        const origin = layoutOrigin(box, scale);
        const scroller = scrollElement() ?? el;
        const anchor = {
          x: origin.x - (el.scrollLeft ?? 0) * scale.x,
          y: origin.y - (el.scrollTop ?? 0) * scale.y,
        };
        const members = store.published
          .getChildren(parentId)
          .filter((child) => child.lifecycle.state === 'visible')
          .map(({ id }) => id);
        const liveIds = new Set<string>(members);
        const displaced =
          el.getAttribute('data-preview') === 'true' ||
          el.getAttribute('data-split-preview') === 'true';
        const freshBase =
          !isFlow && (displaced || (cellAt && sticky?.size)) ? readBaseLayout?.() : undefined;
        if (cellAt && sourceId && !dropIntent) {
          const local = layoutContentPointIn(point, el);
          const probe = freshBase
            ? cellProbePoint(local, freshBase, members, scroller, sourceId)
            : local;
          const cell = cellAt(probe, sourceId);
          if (cell) return { kind: 'cell', cell };
          if (
            cell === undefined &&
            (requireCell === 'all' ||
              (requireCell === true &&
                store.truth.getNode(sourceId)?.membership?.parentId !== parentId))
          ) {
            return { kind: 'reject' };
          }
        }
        // Sample current base placements while the DOM shows the preview.
        if (!displaced || !original || freshBase) {
          const elements = childElementsForContainer(el).filter(
            ({ id, element }) =>
              liveIds.has(id) &&
              (id === sourceId || element.getAttribute('aria-hidden') !== 'true'),
          );
          original = {
            anchor,
            scale,
            children:
              displaced && freshBase
                ? unshiftedChildren(el, box, freshBase, members, scroller)
                : elements.flatMap(({ id, element }) => {
                    const rect = measuredChild(
                      element,
                      stackOnDrop === true || splits || !!sticky?.size,
                    );
                    if (!rect.w && !rect.h && element.getClientRects().length === 0) return [];
                    return [
                      { id, rect, ...(isFlex(css) ? { margin: childMargins(element) } : {}) },
                    ];
                  }),
          };
        }
        const scaleX = scale.x / original.scale.x;
        const scaleY = scale.y / original.scale.y;
        const transformed =
          anchor.x !== original.anchor.x ||
          anchor.y !== original.anchor.y ||
          scaleX !== 1 ||
          scaleY !== 1;
        const baseline = original.anchor;
        const liveSticky =
          transformed && sticky?.size
            ? new Map(
                childElementsForContainer(el)
                  .filter(({ id }) => sticky.has(id as NodeId))
                  .map(({ id, element }) => [id, measuredChild(element, false)]),
              )
            : undefined;
        const baselineChildren = original.children.filter(({ id }) => liveIds.has(id));
        const measured = transformed
          ? baselineChildren.map((child) => {
              const { id, rect } = child;
              const live = liveSticky?.get(id);
              const inset = sticky?.get(id as NodeId);
              const x = (rect.x - baseline.x) * scaleX;
              const y = (rect.y - baseline.y) * scaleY;
              return {
                ...child,
                rect: {
                  ...rect,
                  x:
                    live && inset?.x !== undefined
                      ? live.x
                      : anchor.x + x + Math.min(0, rect.w * scaleX),
                  y:
                    live && inset?.y !== undefined
                      ? live.y
                      : anchor.y + y + Math.min(0, rect.h * scaleY),
                  w: rect.w * Math.abs(scaleX),
                  h: rect.h * Math.abs(scaleY),
                },
              };
            })
          : baselineChildren;
        const placedOrder = !isFlow ? new Map(members.map((id, index) => [id, index])) : undefined;
        const order = flowOrder ?? placedOrder;
        const rects = order
          ? [...measured].sort(
              (a, b) =>
                (order.get(a.id as NodeId) ?? Infinity) - (order.get(b.id as NodeId) ?? Infinity),
            )
          : measured;
        const filtered = sourceId ? rects.filter((r) => r.id !== sourceId) : rects;
        const wrapped = isFlow ? undefined : selection();
        const isStrip = wrapped ? !wrapped.stack : (strategy?.name ?? strategyId) === 'strip';
        const wrappedAxis = isStrip ? wrapped?.options.axis : undefined;
        // Flex's main axis stays fixed even when its panes wrap.
        const layoutAxis: 'x' | 'y' =
          declaredAxis ??
          (isFlow ? flowAxis(rects, css) : isStrip ? (wrappedAxis === 'y' ? 'y' : 'x') : 'y');
        const matrix = isStrip && !isFlow ? elementTransform(el, box) : undefined;
        const quarter =
          matrix &&
          Math.abs(matrix.a) < 1e-7 &&
          Math.abs(matrix.d) < 1e-7 &&
          Math.abs(matrix.b) >= 1e-7 &&
          Math.abs(matrix.c) >= 1e-7;
        const axis = quarter ? (layoutAxis === 'x' ? 'y' : 'x') : layoutAxis;
        const sign = (screenAxis: 'x' | 'y') =>
          quarter && matrix ? (screenAxis === 'x' ? matrix.c : matrix.b) : scale[screenAxis];
        const reflected = sign(axis) < 0;
        const mapped = [...filtered];
        // Strip children keep their DOM order through a raise, while layout
        // places them in the new order. Midpoint scanning needs that order.
        if (
          isStrip &&
          !isFlow &&
          !mapped.some(({ id }) => sticky?.get(id as NodeId)?.[layoutAxis] !== undefined)
        ) {
          mapped.sort((a, b) => (a.rect[axis] - b.rect[axis]) * (reflected ? -1 : 1));
        }
        const drawn = mapped.map((r) => r.id);
        const visibleIndex = (seam: number): number => {
          const index = visibleSeamOf(store, parentId, sourceId, drawn, seam);
          if (index !== seam)
            trace('dnd', `drop ${parentId}: seam ${seam} among drawn → ${index} among visible`);
          return index;
        };
        const options = {
          ...(stackOnDrop ? { stack: true } : {}),
          ...(splitOnDrop ? { split: true } : {}),
        };
        const custom = dropIntent !== undefined && sourceId !== undefined;
        let stickyAt = -1;
        if (!custom && !isFlow && sticky?.size) {
          let depth = -Infinity;
          for (const [index, { id, rect }] of mapped.entries()) {
            const inset = sticky.get(id as NodeId);
            if (inset && containsPoint(rect, point) && rect.z >= depth) {
              stickyAt = index;
              depth = rect.z;
            }
          }
        }
        const targetRects = stickyAt === -1 ? mapped : [mapped[stickyAt]!];
        const flow = isFlow
          ? flowDropIntent(el, box, scale, css, mapped, rects, point, axis, options, reflected)
          : undefined;
        const intent = custom
          ? dropIntent({
              rects: mapped,
              point,
              axis,
              descending: flow?.descending ?? reflected,
              sourceId,
              visibleIndex,
            })
          : (flow?.intent ?? resolveDirectedIntent(targetRects, point, axis, options, reflected));
        if (intent?.kind === 'split' && (quarter || sign(intent.axis) < 0)) {
          return {
            ...intent,
            axis: quarter ? (intent.axis === 'x' ? 'y' : 'x') : intent.axis,
            edge: sign(intent.axis) < 0 ? (intent.edge === 'start' ? 'end' : 'start') : intent.edge,
          };
        }
        if (intent?.kind !== 'insert' || custom) return intent;
        const index = visibleIndex(intent.index + Math.max(0, stickyAt));
        return index === intent.index ? intent : { ...intent, index };
      },
    };
  }, [controller, store, parentId, splitOnDrop, splits, hasPolicy, hasScroll, latest, liveRef]);
  useDropRegistration(
    controller,
    parentId,
    enabled !== false,
    ref,
    target,
    opts.acceptPolicy,
    opts.dropIntent,
    opts.cellAt,
    resolverInputs,
  );
}
