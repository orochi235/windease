import { type RefObject, useLayoutEffect, useMemo } from 'react';
import type { DropTargetOptions } from '../../dnd/DragController.js';
import type { AcceptPolicy } from '../../dnd/DragEngine/index.js';
import type { ChildPoints } from '../../dnd/DragEngine/types.js';
import {
  DEFAULT_BAND,
  type DropIntent,
  type DropIntentOptions,
  intentInPane,
  resolveDropIntent,
  SPLIT_PREVIEW,
} from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import { axisFromRects, childElementsForContainer } from '../../dnd/insertionIndex.js';
import { topmostAt } from '../../dnd/paint-stack.js';
import { paneLayerAt, stickyGutterAt } from '../../dnd/paneLayer.js';
import { visibleSeamOf } from '../../dnd/seamIndex.js';
import {
  type ElementFrame,
  elementBorder,
  elementFrame,
  screenBox,
  scrollClip,
  scrollOffset,
  textBoxes,
} from '../../element-frame.js';
import { arrangementOf } from '../../focus/arrangement.js';
import { strategyNamed } from '../../focus/strategy-visibility.js';
import {
  type ContainerLayout,
  type NodeId,
  type Rect,
  restingPoint,
  type StickyInset,
  shownRect,
  type VisibleRect,
} from '../../index.js';
import type { LayoutDropCell } from '../../layout-types.js';
import { type LayoutPoint, onScreen, type ScreenPoint, type ScreenRect } from '../../space.js';
import { traceChanges } from '../../trace.js';
import { type AxisScale, visibleRect } from '../../view.js';
import {
  bindingElement,
  composedContains,
  contentBoxSize,
  type ElementInput,
  inverseFrame,
  renderedChildren,
} from '../../view-dom.js';
import { registerContainerControls } from '../container-controls.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import {
  type GridEdge,
  type GridLines,
  gridEdge,
  gridEdgeLine,
  gridLines,
  gridSpanLength,
  gridTrackList,
} from './gridDropLines.js';
import type { SplitPreviewMode } from './useDropPreview.js';
import { useCommittedOptions, useDropRegistration } from './useDropTarget.js';
import { useStoreDragController } from './useStoreDragController.js';

type DropBands = Pick<DropIntentOptions, 'band' | 'split' | 'stack'>;

/** What a `dropIntent` callback is handed. The container has already measured
 *  and inferred the axis; the callback only decides what the drop means. */
export interface DropIntentContext {
  /** Direct children with the dragged node removed, in the order used for
   *  insertion. An order-managed flow Zone uses store order. A strategy
   *  that withholds children (other pages, hidden tabs) draws fewer than are
   *  visible, while an `insert` index counts every visible child: pass a seam
   *  counted among these through `visibleIndex`. */
  rects: readonly { id: string; rect: ScreenRect }[];
  /** Cursor, in the space the host samples in. */
  point: ScreenPoint;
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
  /** Resolve with the built-in hit-test, including wrapping, direction, and
   *  visible insertion indices. Options override this target's usual bands. */
  resolve: (options?: DropBands) => DropIntent;
  /** What `drop.cell` finds under the point: a cell the dragged node fits,
   *  `undefined` where it fits none (an occupied cell, or one it would clip),
   *  and `null` where it drops by ordinary insertion, which is always the
   *  answer in a container without `drop.cell`. Return `{ kind: 'cell', cell }`
   *  to keep a cell drop; `fit: 'refuse'` is the callback's to apply. */
  cell: LayoutDropCell | null | undefined;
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
  splitPreview?: SplitPreviewMode | undefined;
  dropIntent?: ((ctx: DropIntentContext) => DropIntent | undefined) | undefined;
  /** The cell under a point in the container's layout pixels, for `drop.cell`.
   *  A valid cell wins over an index. */
  cellAt?:
    | ((point: LayoutPoint, sourceId: NodeId) => LayoutDropCell | null | undefined)
    | undefined;
  /** Require a valid cell for arrivals, or for all moves including in-parent reorders. */
  requireCell?: boolean | 'all' | undefined;
  /** The element that scrolls this container's content, or a ref to it. */
  scrollRef?: ElementInput | undefined;
  acceptPolicy?: AcceptPolicy | undefined;
  sticky?: ReadonlyMap<NodeId, StickyInset> | undefined;
  /** The placement the host would draw without a drag preview. */
  readTearLayout?: (() => ContainerLayout | undefined) | undefined;
  readBaseLayout?: (() => ContainerLayout | undefined) | undefined;
  /** Ramp shape for edge scrolling. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions | undefined;
}

function unshiftedChildren(
  frame: ElementFrame,
  layout: ContainerLayout,
  order: readonly string[],
  scroller: Element,
): { id: string; rect: ScreenRect }[] {
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  return order.flatMap((id) => {
    const shown = shownRect(live, id);
    if (!shown) return [];
    // A drop aims at the box reserved for a turned pane, not the one drawn in it.
    const { x, y, z, w, h } = shown;
    return [{ id, rect: frame.toScreen({ x, y, z, w, h }) }];
  });
}

/** What is in view now. The layout's own answer waits for the scroll event. */
function liveVisible(layout: ContainerLayout, scroller: Element): VisibleRect {
  return visibleRect(scrollOffset(scroller), layout.view, layout.viewport, scrollClip(scroller));
}

/** The element windease positions for direct child `id`, whatever is drawn inside it. */
function placementElement(container: Element, id: NodeId): HTMLElement | undefined {
  const key = CSS.escape(id);
  const marked = container.querySelectorAll<HTMLElement>(
    `[data-placement-box="${key}"], [data-node="${key}"]`,
  );
  for (const element of Array.from(marked)) {
    if (element.parentElement?.closest('[data-node-container-root]') === container) return element;
  }
  return undefined;
}

/** The slot an element positioned by {@link placedPaneStyle} is in at this moment
 *  of its settle animation. CSS transforms, which are not layout, don't count. */
function drawnSlot(element: HTMLElement, turned: boolean): Rect | undefined {
  const css = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (css?.position !== 'absolute') return undefined;
  const [left, top, w, h] = [css.left, css.top, css.width, css.height].map(Number.parseFloat) as [
    number,
    number,
    number,
    number,
  ];
  if (!(w > 0 && h > 0) || !Number.isFinite(left) || !Number.isFinite(top)) return undefined;
  return turned
    ? { x: left + (w - h) / 2, y: top + (h - w) / 2, z: 0, w: h, h: w }
    : { x: left, y: top, z: 0, w, h };
}

/** Carry points from where a container's children belong to where a preview, or
 *  the slide back from one, draws them. */
function childPointsIn(el: Element, base: ContainerLayout, scroller: Element): ChildPoints {
  const { placements, sticky } = base;
  let frame: ElementFrame | undefined;
  return (id, point) => {
    const element = placementElement(el, id);
    if (!element) return point;
    const placed = shownRect({ placements, sticky, visible: liveVisible(base, scroller) }, id);
    if (!placed) {
      // Drawn by the preview alone. An empty map says the panes were not matched to placements.
      return placements.size > 0 && el.getAttribute('data-preview') === 'true' ? undefined : point;
    }
    const { turn } = placed;
    const quarter = turn !== undefined && Math.abs(turn.deg % 180) === 90;
    const slot = drawnSlot(element, quarter);
    if (!slot) return point;
    // A pane at another angle is drawn at its own size, centered in its slot.
    const own = turn && !quarter ? turn : placed;
    const rest = {
      x: placed.x + (placed.w - own.w) / 2,
      y: placed.y + (placed.h - own.h) / 2,
      w: own.w,
      h: own.h,
    };
    const near = (a: number, b: number) => Math.abs(a - b) < 0.5;
    if (
      (near(slot.x, rest.x) &&
        near(slot.y, rest.y) &&
        near(slot.w, rest.w) &&
        near(slot.h, rest.h)) ||
      !(rest.w > 0 && rest.h > 0)
    )
      return point;
    frame ??= elementFrame(el);
    const at = frame.toLayout(point);
    const { x, y } = frame.toScreen({
      x: slot.x + ((at.x - rest.x) * slot.w) / rest.w,
      y: slot.y + ((at.y - rest.y) * slot.h) / rest.h,
      z: 0,
      w: 0,
      h: 0,
    });
    return onScreen({ x, y });
  };
}

function containsPoint(rect: ScreenRect, point: ScreenPoint): boolean;
function containsPoint(rect: Rect, point: LayoutPoint): boolean;
function containsPoint(rect: Rect | ScreenRect, point: LayoutPoint | ScreenPoint): boolean {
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
  point: LayoutPoint,
  layout: ContainerLayout,
  order: readonly NodeId[],
  scroller: Element,
  source: NodeId,
): LayoutPoint {
  if (!layout.sticky?.size) return point;
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  const panes = order.flatMap((id) => {
    const rect = shownRect(live, id);
    return rect ? [{ id, rect }] : [];
  });
  const layer = paneLayerAt(panes, layout.sticky, point, source);
  // The strategy counts a gutter as part of the cell before it, so the point moves with that pane.
  const held = layer && ('pane' in layer ? layer.pane : layer.before);
  return held === undefined ? point : restingPoint(live, held, point);
}

/** The box windease arranges for a pane: the one it draws around it, or the pane's own. */
function arrangedElement(element: Element): Element {
  const placementBox = element.parentElement?.closest('[data-placement-box]');
  const frame = element.parentElement?.closest('[data-view-frame]');
  const id = element.getAttribute('data-node');
  if (placementBox?.getAttribute('data-placement-box') === id) return placementBox ?? element;
  return frame?.getAttribute('data-view-frame') === id ? (frame ?? element) : element;
}

function measuredChild(
  element: Element,
  readDepth: boolean,
  style?: CSSStyleDeclaration,
): ScreenRect {
  const box = screenBox(element);
  if (!readDepth) return box;
  const view = element.ownerDocument.defaultView;
  const z = Number((style ?? view?.getComputedStyle(arrangedElement(element)))?.zIndex);
  return { ...box, z: Number.isFinite(z) ? z : 0 };
}

function flowAxis(
  rects: readonly { rect: ScreenRect }[],
  css: CSSStyleDeclaration | undefined,
  loneInline: boolean,
): 'x' | 'y' {
  const vertical = isVerticalWriting(css);
  if (isFlex(css)) {
    const rows = !css.flexDirection.startsWith('column');
    return vertical === rows ? 'y' : 'x';
  }
  const block = vertical ? 'x' : 'y';
  if (!isGrid(css)) {
    const inline = otherAxis(block);
    if (rects.length > 1) return axisFromRects(rects, inline);
    return loneInline ? inline : block;
  }
  const columns = css.gridAutoFlow.includes('column');
  const template = columns ? css.gridTemplateRows : css.gridTemplateColumns;
  const tracks = gridTrackList(template).tracks.filter((track) => !isCollapsedTrack(track));
  const preferred = columns ? block : block === 'x' ? 'y' : 'x';
  if (tracks.length > 1) return preferred;
  if (tracks.length === 1) return preferred === 'x' ? 'y' : 'x';
  return rects.length < 2 ? preferred : axisFromRects(rects, preferred);
}

function isGrid(css: CSSStyleDeclaration | undefined): css is CSSStyleDeclaration {
  return (
    css !== undefined && ['grid', 'inline-grid', 'inline grid', 'block grid'].includes(css.display)
  );
}

function isCollapsedTrack(track: string): boolean {
  return /^0(?:\.0+)?(?:px)?$/.test(track);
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
  children: readonly { id: string; rect: ScreenRect }[],
  point: ScreenPoint,
  axis: 'x' | 'y',
  options: DropBands,
  descending: boolean,
): DropIntent {
  return resolveDropIntent(children, point, axis, { ...options, descending });
}

type DropChild = {
  id: string;
  rect: ScreenRect;
  /** Separate painted boxes in the original measurement frame. */
  pieces?: readonly ScreenRect[];
  /** Both margins on each axis, and the one at its low end. */
  margin?: { x: number; y: number; low: { x: number; y: number } };
  alignSelf?: string | undefined;
  flexItems?: DropChild[];
  layoutRect?: ScreenRect;
  undrawn?: true;
  gridStyle?: CSSStyleDeclaration;
  /** Its CSS `order`, and its place among its siblings in the document. */
  order?: { css: number; document: number };
};

function gapPixels(value: string, extent: number): number | undefined {
  const gap = Number.parseFloat(value);
  if (value.trim().endsWith('%')) return Number.isFinite(gap) ? (gap * extent) / 100 : undefined;
  if (value === '' || value === 'normal' || value === '0') return 0;
  return value.endsWith('px') && Number.isFinite(gap) ? gap : undefined;
}

/** A boxless pane contributes its rendered content as layout items. */
function layoutItemStyle(
  element: Element,
  nodes: readonly Node[],
): CSSStyleDeclaration | undefined {
  const item =
    nodes[0] === element
      ? arrangedElement(element)
      : (nodes.find((node) => node.nodeType === 1) as Element | undefined);
  return item && element.ownerDocument.defaultView?.getComputedStyle(item);
}

function flexItemStyle(
  css: CSSStyleDeclaration | undefined,
  document: number,
): Pick<DropChild, 'margin' | 'alignSelf' | 'order'> {
  const order = { css: Number.parseInt(css?.order ?? '', 10) || 0, document };
  const px = (value: string | undefined) => Number.parseFloat(value ?? '') || 0;
  return {
    margin: {
      x: px(css?.marginLeft) + px(css?.marginRight),
      y: px(css?.marginTop) + px(css?.marginBottom),
      low: { x: px(css?.marginLeft), y: px(css?.marginTop) },
    },
    alignSelf: css?.alignSelf,
    order,
  };
}

function inFlexFlow(css: CSSStyleDeclaration): boolean {
  return css.display !== 'none' && css.position !== 'absolute' && css.position !== 'fixed';
}

/** Actual flex items from a pane that contributes several boxes, or has a separate layout box. */
function flexItemsOf(
  id: string,
  element: Element,
  css: CSSStyleDeclaration,
  view: Window,
  document: number,
  painted: readonly Node[] | undefined,
): DropChild[] {
  const items: DropChild[] = [];
  const collect = (item: Element, style: CSSStyleDeclaration) => {
    if (style.display === 'contents') {
      for (const child of renderedChildren(item)) {
        if (child.nodeType === 1) {
          collect(child as Element, view.getComputedStyle(child as Element));
        } else if (child.nodeType === 3 && child.textContent?.trim()) {
          const rect = drawnBox(item, [child], false);
          if (rect)
            items.push({
              id,
              rect,
              order: { css: 0, document },
              ...(!painted?.includes(child) ? { undrawn: true } : {}),
            });
        }
      }
      return;
    }
    if (!inFlexFlow(style)) return;
    const visible = painted?.some(
      (node) =>
        node === item ||
        item.contains(node) ||
        (node.nodeType === 1 && composedContains(item, node as Element)),
    );
    items.push({
      id,
      rect: screenBox(item),
      ...flexItemStyle(style, document),
      ...(!visible ? { undrawn: true } : {}),
    });
  };
  collect(element, css);
  return items;
}

type DropTrackEntry = { child: DropChild; index: number };
type DropTrack = {
  start: number;
  end: number;
  entries: DropTrackEntry[];
  room?: number;
  /** Held in view while the other tracks scroll under it. */
  frozen?: boolean;
};

function otherAxis(axis: 'x' | 'y'): 'x' | 'y' {
  return axis === 'x' ? 'y' : 'x';
}

function opposite(edge: 'start' | 'end'): 'start' | 'end' {
  return edge === 'start' ? 'end' : 'start';
}

function frameAxis(frame: ElementFrame, axis: 'x' | 'y', turned: boolean): number {
  return turned ? (axis === 'x' ? frame.matrix.c : frame.matrix.b) : frame.scale[axis];
}

function contentExtent(el: Element, frame: ElementFrame, axis: 'x' | 'y', turned: boolean): number {
  const localAxis = turned ? otherAxis(axis) : axis;
  const extent = axis === 'x' ? 'w' : 'h';
  const localExtent = localAxis === 'x' ? 'w' : 'h';
  return (
    contentBoxSize(el)[localExtent] || frame.box[extent] / Math.abs(frameAxis(frame, axis, turned))
  );
}

/** Where a line across `axis` at `at` in the element's content falls on screen. */
function screenLine(frame: ElementFrame, axis: 'x' | 'y', local: 'x' | 'y', at: number): number {
  const along = local === 'x' ? { x: at, y: 0 } : { x: 0, y: at };
  return frame.toScreen({ ...along, z: 0, w: 0, h: 0 })[axis];
}

/**
 * Whether `point` is in the outer band of `el`'s own box on either axis. A
 * stack's edge is where a drop splits it, or what it borders; its middle is
 * where a drop joins it, however near an ancestor's edge band reaches.
 */
function nearOwnEdge(el: Element, point: ScreenPoint): boolean {
  const near = (offset: number, extent: number) =>
    extent > 0 && (offset < extent * DEFAULT_BAND || offset > extent * (1 - DEFAULT_BAND));
  if (el.localName === 'svg') {
    const { box, frame, size } = elementBorder(el);
    const inverse = inverseFrame(frame);
    if (!inverse) return false;
    const dx = point.x - frame.x;
    const dy = point.y - frame.y;
    const { w, h } = size();
    return (
      near(inverse.a * dx + inverse.c * dy, w || box.w / Math.hypot(frame.a, frame.b)) ||
      near(inverse.b * dx + inverse.d * dy, h || box.h / Math.hypot(frame.c, frame.d))
    );
  }
  const frame = elementFrame(el);
  const at = frame.within(point);
  const { offsetWidth, offsetHeight } = el as Partial<HTMLElement>;
  const w = offsetWidth || frame.box.w / Math.abs(frame.scale.x || 1);
  const h = offsetHeight || frame.box.h / Math.abs(frame.scale.y || 1);
  return near(at.x, w) || near(at.y, h);
}

/**
 * The nodes that draw a pane a drop can aim at: its own element, or what a `display: contents`
 * one renders. None when CSS hides it, or a box windease drew around it. The host conceals the
 * dragged one itself.
 */
function paintStyle(pane: Element, dragged = false): CSSStyleDeclaration | undefined {
  if (!dragged && pane.getAttribute('aria-hidden') === 'true') return undefined;
  return pane.ownerDocument.defaultView?.getComputedStyle(pane);
}

function drawnNodes(
  pane: Element,
  container: Element,
  css: CSSStyleDeclaration | undefined,
): readonly Node[] {
  const view = pane.ownerDocument.defaultView;
  if (!css || !view || css.display === 'none') return [];
  for (let box = pane.parentElement; box && box !== container; box = box.parentElement) {
    if (view.getComputedStyle(box).display === 'none') return [];
  }
  return css.display !== 'contents' && isVisible(css) ? [pane] : contentsNodes(pane, view, css);
}

function isVisible({ visibility }: CSSStyleDeclaration): boolean {
  return visibility !== 'hidden' && visibility !== 'collapse';
}

function contentsNodes(boxless: Element, view: Window, style: CSSStyleDeclaration): Node[] {
  const nodes: Node[] = [];
  for (const node of renderedChildren(boxless)) {
    if (node.nodeType === 3 && isVisible(style) && node.textContent?.trim()) nodes.push(node);
    if (node.nodeType !== 1) continue;
    const css = view.getComputedStyle(node as Element);
    if (css.display === 'none') continue;
    if (css.display !== 'contents' && isVisible(css)) nodes.push(node);
    else nodes.push(...contentsNodes(node as Element, view, css));
  }
  return nodes;
}

/** The box around what draws a pane, or undefined where nothing has one. */
function drawnBox(
  pane: Element,
  nodes: readonly Node[],
  readDepth: boolean,
  pieces?: ScreenRect[],
  itemStyle?: CSSStyleDeclaration,
): ScreenRect | undefined {
  let bounds: ScreenRect | undefined;
  for (const node of nodes) {
    if (node.nodeType === 3) {
      for (const box of textBoxes(node)) {
        if (!box.w && !box.h) continue;
        pieces?.push(box);
        bounds = bounds ? unionBoxes(bounds, box) : box;
      }
      continue;
    }
    const box =
      node === pane ? measuredChild(pane, readDepth, itemStyle) : screenBox(node as Element);
    if (!box.w && !box.h && (node !== pane || pane.getClientRects().length === 0)) continue;
    pieces?.push(box);
    bounds = bounds ? unionBoxes(bounds, box) : box;
  }
  return bounds;
}

function unionBoxes(a: ScreenRect, b: ScreenRect): ScreenRect {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return onScreen({
    x,
    y,
    z: 0,
    w: Math.max(a.x + a.w, b.x + b.w) - x,
    h: Math.max(a.y + a.h, b.y + b.h) - y,
  });
}

function previewDisplaces(element: Element): boolean {
  return (
    element.getAttribute('data-preview') === 'true' ||
    element.getAttribute('data-split-preview') === 'true'
  );
}

function frontmostChild(
  children: readonly DropChild[],
  point: ScreenPoint,
  elements?:
    | ReadonlyMap<string, Element>
    | { id: string; element: Element; nodes: readonly Node[] }[],
  originalPoint = point,
  sticky?: ReadonlyMap<string, StickyInset>,
  useBase = false,
  drawnBy?: ReadonlyMap<string, readonly Node[]>,
): DropChild | undefined {
  const hits = children.filter(
    ({ rect, pieces }) =>
      containsPoint(rect, point) &&
      (!pieces || pieces.some((box) => containsPoint(box, originalPoint))),
  );
  if (elements && hits.length > 1) {
    const lookup = (id: string) =>
      Array.isArray(elements)
        ? elements.find((entry) => entry.id === id)?.element
        : elements.get(id);
    const matchesBase =
      !useBase ||
      hits.every(({ id, rect }) => {
        const element = lookup(id);
        if (!element) return false;
        const nodes =
          drawnBy?.get(id) ??
          (Array.isArray(elements) ? elements.find((entry) => entry.id === id)?.nodes : undefined);
        const live = nodes ? drawnBox(element, nodes, false) : undefined;
        return (
          !!live &&
          Math.abs(live.x - rect.x) < 0.5 &&
          Math.abs(live.y - rect.y) < 0.5 &&
          Math.abs(live.w - rect.w) < 0.5 &&
          Math.abs(live.h - rect.h) < 0.5
        );
      });
    if (matchesBase) {
      const top = topmostAt(
        hits.map(({ id }) => id as NodeId),
        point.x,
        point.y,
        (id) => lookup(id) ?? null,
      );
      if (top !== undefined) return hits.find(({ id }) => id === top);
    }
  }
  return hits.reduce<DropChild | undefined>(
    (front, hit) =>
      !front ||
      hit.rect.z > front.rect.z ||
      (hit.rect.z === front.rect.z && (sticky?.has(hit.id) || !sticky?.has(front.id)))
        ? hit
        : front,
    undefined,
  );
}

/**
 * A grid's tracks along `axis`, low to high, from the cells drawn in it. Cells on
 * one track start together, and a spanning cell is an entry of each it covers. With
 * `gutter`, the cells fill their tracks, so one that ends short of a cell spanning on
 * shows where the next track starts though no cell starts there.
 */
function drawnGridTracks(
  entries: readonly DropTrackEntry[],
  axis: 'x' | 'y',
  gutter?: number,
): DropTrack[] {
  const extent = axis === 'x' ? 'w' : 'h';
  const tracks: DropTrack[] = [];
  const cells = [...entries].sort((a, b) => a.child.rect[axis] - b.child.rect[axis]);
  const starts = cells.map(({ child }) => child.rect[axis]);
  if (gutter !== undefined && gutter >= 0) {
    const ends = cells.map(({ child: { rect } }) => rect[axis] + rect[extent]);
    ends.sort((a, b) => a - b);
    let after = 0;
    for (const end of ends) {
      while (after < cells.length && starts[after]! <= end - 0.5) after++;
      // Room for a track, and a gutter on each side of it.
      const next = after < cells.length ? starts[after]! : ends.at(-1)! + gutter;
      if (next - end > 2 * gutter + 0.5) starts.push(end + gutter);
    }
    starts.sort((a, b) => a - b);
  }
  for (const start of starts) {
    if (start - (tracks.at(-1)?.start ?? -Infinity) > 0.5)
      tracks.push({ start, end: start, entries: [] });
  }
  let first = 0;
  for (const entry of cells) {
    const start = entry.child.rect[axis];
    const end = start + entry.child.rect[extent];
    while (tracks[first + 1] && tracks[first + 1]!.start <= start) first++;
    let last = first;
    tracks[first]!.entries.push(entry);
    for (
      let next = tracks[last + 1];
      next && end > next.start - Math.min(gutter ?? 0, 0) + 0.5;
      next = tracks[last + 1]
    ) {
      next.entries.push(entry);
      last++;
    }
    // Only the track a cell ends on learns from it where its gutter begins.
    tracks[last]!.end = Math.max(tracks[last]!.end, end);
  }
  for (const [i, track] of tracks.entries()) {
    if (track.end === track.start) track.end = tracks[i + 1]?.start ?? track.end;
    track.entries.sort((a, b) => a.index - b.index);
  }
  return tracks;
}

/**
 * The order index of the seam at the pointer, between the panes whose midpoints are
 * on either side of it. Panes that do not follow each other in child order do not share
 * a seam, so there it belongs to the nearer one.
 */
function trackSeam(
  row: readonly DropTrackEntry[],
  point: ScreenPoint,
  axis: 'x' | 'y',
  descending: boolean,
): number | undefined {
  const main = axis === 'x' ? 'w' : 'h';
  const ahead = ({ child: { rect } }: DropTrackEntry) =>
    (rect[axis] + rect[main] / 2 - point[axis]) * (descending ? -1 : 1);
  let before: DropTrackEntry | undefined;
  let after: DropTrackEntry | undefined;
  let beforeAt = -Infinity;
  let afterAt = Infinity;
  for (const entry of row) {
    const at = ahead(entry);
    if (at > 0 && at < afterAt) {
      after = entry;
      afterAt = at;
    } else if (at <= 0 && at >= beforeAt) {
      before = entry;
      beforeAt = at;
    }
  }
  if (!before || !after) return after?.index ?? (before && before.index + 1);
  if (before.index + 1 === after.index) return after.index;
  const past = -beforeAt - before.child.rect[main] / 2;
  const short = afterAt - after.child.rect[main] / 2;
  return past <= short ? before.index + 1 : after.index;
}

/** The tracks a pane's extent crosses. */
function tracksCrossed(tracks: DropTrack[], rect: ScreenRect, axis: 'x' | 'y'): DropTrack[] {
  const start = rect[axis];
  const end = start + rect[axis === 'x' ? 'w' : 'h'];
  return tracks.filter((track) => start < track.end - 0.01 && end > track.start + 0.01);
}

type GridArea = { from?: number; length: number; fraction: number; stretch?: true };
type GridPlacement = {
  start: GridEdge;
  end: GridEdge;
  fraction: number;
  stretch?: true;
};

function gridPlacement(
  style: CSSStyleDeclaration | undefined,
  rows: boolean,
  containerAlign: string,
  physicalX: boolean,
  reverse: boolean,
): GridPlacement | undefined {
  if (!style) return undefined;
  const start = gridEdge((rows ? style.gridRowStart : style.gridColumnStart) ?? '');
  const end = gridEdge((rows ? style.gridRowEnd : style.gridColumnEnd) ?? '');
  if (
    !start.span &&
    !start.name &&
    start.ordinal === undefined &&
    !end.span &&
    !end.name &&
    end.ordinal === undefined
  )
    return undefined;
  const self = rows ? style.alignSelf : style.justifySelf;
  const alignment = self && self !== 'auto' ? self : containerAlign || '';
  const position = alignment.trim().replace(/^(?:safe|unsafe)\s+/, '');
  const fraction =
    physicalX && (position === 'left' || position === 'right')
      ? Number((position === 'left') === reverse)
      : (lineFraction(alignment, false) ?? 0);
  return {
    start,
    end,
    fraction,
    ...(!position || position === 'normal' || position === 'stretch' ? { stretch: true } : {}),
  };
}

/** Resolve the authored area before consulting the painted rectangle. */
function gridArea(
  placement: GridPlacement | undefined,
  lines: GridLines,
  explicit: number,
  offset: number,
): GridArea | undefined {
  if (!placement) return undefined;
  const { start, end, fraction, stretch } = placement;
  const a = gridEdgeLine(start, true, lines, explicit, offset);
  const b = gridEdgeLine(end, false, lines, explicit, offset);
  const alignment = stretch ? { fraction, stretch } : { fraction };
  if (a !== undefined && b !== undefined)
    return { from: Math.min(a, b), length: Math.max(1, Math.abs(a - b)), ...alignment };
  if (a !== undefined)
    return { from: a, length: gridSpanLength(end, a, 1, lines, explicit, offset), ...alignment };
  if (b !== undefined) {
    const length = gridSpanLength(start, b, -1, lines, explicit, offset);
    return { from: b - length, length, ...alignment };
  }
  const span = start.span ? start : end;
  return span.span ? { length: span.name ? 1 : (span.ordinal ?? 1), ...alignment } : undefined;
}

function gridAreaFit(
  first: DropTrack,
  last: DropTrack,
  rect: ScreenRect,
  axis: 'x' | 'y',
  fraction?: number,
): number {
  const before = rect[axis] - Math.min(first.start, last.start);
  const after = Math.max(first.end, last.end) - (rect[axis] + rect[axis === 'x' ? 'w' : 'h']);
  return fraction === undefined
    ? Math.min(Math.abs(before), Math.abs(after), Math.abs(before - after) / 2)
    : Math.abs(before * (1 - fraction) - after * fraction);
}

function gridAreasOnTracks(
  tracks: DropTrack[],
  entries: DropTrackEntry[],
  placements: readonly (GridPlacement | undefined)[],
  axis: 'x' | 'y',
  backwards: boolean,
  lines: GridLines,
): { occupied: DropTrack[][]; misfit: number } {
  const areaError = (first: number, area: GridArea, rect: ScreenRect, fitCount = false) => {
    const a = tracks[first];
    const b = tracks[first + area.length - 1];
    if (!a || !b) return Infinity;
    const fraction = backwards ? 1 - area.fraction : area.fraction;
    const error = gridAreaFit(a, b, rect, axis, fraction);
    if (!fitCount || !area.stretch) return error;
    // A stretched item supplies evidence for the opposite edge as well as the start.
    const crossSize = rect[axis === 'x' ? 'w' : 'h'];
    return error + Math.abs(Math.max(a.end, b.end) - Math.min(a.start, b.start) - crossSize);
  };
  const anchored = placements.some(
    (placement) =>
      placement &&
      ((!placement.start.span && (placement.start.ordinal !== undefined || placement.start.name)) ||
        (!placement.end.span && (placement.end.ordinal !== undefined || placement.end.name))),
  );
  const countSensitive =
    lines.explicit === undefined &&
    placements.some(
      (placement) =>
        placement &&
        [placement.start, placement.end].some(({ name, ordinal }) => name || (ordinal ?? 0) < 0),
    );
  // The used template can begin or end with implicit tracks. Fit one explicit
  // grid to all the positioned items before inferring any auto-placed span.
  let implicitBefore = 0;
  let explicit = lines.explicit ?? tracks.length;
  let best = Infinity;
  const smallest = Math.min(tracks.length, lines.explicit ?? lines.minimum);
  if (anchored) {
    const largest = lines.explicit ?? (countSensitive ? tracks.length : smallest);
    fit: for (let count = largest; count >= smallest; count--) {
      for (let offset = 0; offset <= tracks.length - count; offset++) {
        let error = 0;
        for (const [i, placement] of placements.entries()) {
          const area = gridArea(placement, lines, count, offset);
          if (area?.from === undefined) continue;
          error += areaError(area.from + offset, area, entries[i]!.child.rect, countSensitive);
        }
        if (error >= best) continue;
        implicitBefore = offset;
        explicit = count;
        best = error;
        if (best === 0) break fit;
      }
    }
  }
  let misfit = 0;
  const occupied = entries.map(({ child: { rect } }, i) => {
    const area = gridArea(placements[i], lines, explicit, implicitBefore);
    if (area) {
      let from = area.from === undefined ? -1 : area.from + implicitBefore;
      let error = area.from === undefined ? Infinity : areaError(from, area, rect);
      if (area.from === undefined) {
        for (let at = 0; at + area.length <= tracks.length; at++) {
          const next = areaError(at, area, rect);
          if (next >= error) continue;
          error = next;
          from = at;
        }
      }
      if (Number.isFinite(error)) {
        misfit += error;
        return tracks.slice(from, from + area.length);
      }
    }
    const crossed = tracksCrossed(tracks, rect, axis);
    misfit += crossed.length ? gridAreaFit(crossed[0]!, crossed.at(-1)!, rect, axis) : Infinity;
    return crossed;
  });
  return { occupied, misfit };
}

/** Computed grid tracks include their empty area, which an aligned item may
 * occupy only partly. A spanning child contributes a seam on every track it covers. */
function cssGridTracks(
  css: CSSStyleDeclaration,
  el: Element,
  frame: ElementFrame,
  axis: 'x' | 'y',
  entries: DropTrackEntry[],
  turned: boolean,
): DropTrack[] | undefined {
  const blockAxis = isVerticalWriting(css) ? 'x' : 'y';
  const local = turned ? otherAxis(axis) : axis;
  const rows = local === blockAxis;
  const used = gridTrackList(rows ? css.gridTemplateRows : css.gridTemplateColumns);
  const sizes = used.tracks;
  const open = sizes.filter((track) => !isCollapsedTrack(track));
  if (!open.length || open.some((track) => !/^(?:\d+(?:\.\d+)?|\.\d+)px$/.test(track))) {
    return undefined;
  }
  const total = contentExtent(el, frame, axis, turned);
  const gap = gapPixels(rows ? css.rowGap : css.columnGap, total);
  if (gap === undefined) return undefined;
  const alignment = (rows ? css.alignContent : css.justifyContent).trim();
  const [safety, position = safety] = alignment.split(/\s+/);
  const reverse = descendingFlow(css, local, false);
  const padding = Number.parseFloat(local === 'x' ? css.paddingLeft : css.paddingTop) || 0;
  const origin = screenLine(frame, axis, local, padding + (reverse ? total : 0));
  const direction = (reverse ? -1 : 1) * frameAxis(frame, axis, turned);
  const property = rows ? 'grid-template-rows' : 'grid-template-columns';
  const authoredTemplate =
    el.computedStyleMap?.().get(property)?.toString() ||
    (el as HTMLElement).style?.getPropertyValue(property);
  const lines = gridLines(used, authoredTemplate || undefined, css.gridTemplateAreas, rows);
  const itemAlignment = rows ? css.alignItems : css.justifyItems;
  const placements = entries.map(({ child }) =>
    gridPlacement(child.gridStyle, rows, itemAlignment, local === 'x', reverse),
  );
  const project = (collapse: boolean): DropTrack[] => {
    const pixels = (collapse ? open : sizes).map(Number.parseFloat);
    const remaining =
      total - pixels.reduce((sum, size) => sum + size, 0) - gap * (pixels.length - 1);
    const distributable = Math.max(0, remaining);
    const offset = safety === 'safe' ? distributable : remaining;
    let leading = 0;
    let extra = 0;
    if (
      position === 'end' ||
      position === 'flex-end' ||
      (local === 'x' && position === (reverse ? 'left' : 'right'))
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
    let at = leading;
    return sizes.map((track) => {
      const collapsed = collapse && isCollapsedTrack(track);
      const size = collapsed ? 0 : Number.parseFloat(track);
      const a = origin + at * direction;
      const b = a + size * direction;
      if (!collapsed) at += size + gap + extra;
      return { start: Math.min(a, b), end: Math.max(a, b), entries: [] };
    });
  };
  const hasZero = open.length < sizes.length;
  let measured = project(hasZero);
  let chosen = gridAreasOnTracks(measured, entries, placements, axis, direction < 0, lines);
  let collapsed = hasZero;
  if (hasZero) {
    // Both auto-fit collapse and an authored zero compute to `0px`. Compare
    // the panes against the same authored areas in the two possible grids.
    const authored = project(false);
    if (authored.some(({ start }, i) => Math.abs(start - measured[i]!.start) > 0.01)) {
      const withGutters = gridAreasOnTracks(
        authored,
        entries,
        placements,
        axis,
        direction < 0,
        lines,
      );
      if (withGutters.misfit < chosen.misfit - 0.01) {
        chosen = withGutters;
        measured = authored;
        collapsed = false;
      }
    }
  }
  for (const [i, entry] of entries.entries()) {
    const occupied = chosen.occupied[i]!;
    if (occupied.length === 0) return undefined;
    for (const track of occupied) track.entries.push(entry);
  }
  return collapsed ? measured.filter((_, i) => !isCollapsedTrack(sizes[i]!)) : measured;
}

/**
 * Give each wrapped flex line the empty space `align-content: stretch` adds to it.
 *
 * Every line grows by the same amount. An auto-sized item that asks to stretch
 * already measures its grown line, and one with a definite size still measures the
 * line before it grew. Its styles do not say which it is, so each count of filled
 * lines gives an amount, and the one that puts the items where they were drawn wins.
 */
function stretchedFlexTracks(
  tracks: DropTrack[],
  el: Element,
  frame: ElementFrame,
  css: CSSStyleDeclaration,
  cross: 'x' | 'y',
  backwards: boolean,
  turned: boolean,
): void {
  const align = css.alignContent;
  if (align !== 'stretch' && align !== 'normal' && align !== '') return;
  const local = turned ? otherAxis(cross) : cross;
  const total = contentExtent(el, frame, cross, turned);
  const localGap = gapPixels(
    css.flexDirection.startsWith('column') ? css.columnGap : css.rowGap,
    total,
  );
  if (localGap === undefined) return;
  const extent = cross === 'x' ? 'w' : 'h';
  const scale = frameAxis(frame, cross, turned);
  const gain = Math.abs(scale);
  const span = total * gain;
  const gap = localGap * gain;
  const padding = Number.parseFloat(local === 'x' ? css.paddingLeft : css.paddingTop) || 0;
  const low = screenLine(frame, cross, local, padding) + Math.min(0, total * scale);
  const localBackwards = backwards !== scale < 0;
  const lines = tracks.map(({ entries }) => {
    const items = entries.map(({ child: { rect, margin, alignSelf } }) => {
      const both = (margin?.[local] ?? 0) * gain;
      const lowSide = (margin?.low[local] ?? 0) * gain;
      const at = backwards ? -rect[cross] - rect[extent] : rect[cross];
      return {
        size: rect[extent] + both,
        start: at - (localBackwards ? both - lowSide : lowSide),
        align: alignSelf && alignSelf !== 'auto' ? alignSelf : css.alignItems,
      };
    });
    const size = Math.max(...items.map((item) => item.size));
    const stretches = ({ align }: { align: string }) =>
      align === 'stretch' || align === 'normal' || align === '';
    // Where along its line an item is held: 0 at the start, 1 at the end.
    const heldAt = (item: { align: string }) =>
      stretches(item) ? 0 : lineFraction(item.align, css.flexWrap === 'wrap-reverse');
    const held = items.find((item) => heldAt(item) === 0) ?? items.find((item) => heldAt(item));
    const fraction = held && heldAt(held);
    return {
      size,
      mayFill: items.some((item) => stretches(item) && item.size === size),
      anchor: held && fraction !== undefined && { fraction, at: held.start + held.size * fraction },
    };
  });
  const free = span - gap * (lines.length - 1) - lines.reduce((sum, { size }) => sum + size, 0);
  if (!(free > 0)) return;
  const origin = backwards ? -low - span : low;
  let best: { error: number; lengths: number[] } | undefined;
  const mayFill = lines.filter((line) => line.mayFill).length;
  for (let filled = Math.min(mayFill, lines.length - 1); filled >= 0; filled--) {
    const extra = free / (lines.length - filled);
    // How far the next line's item, or the last line's end, is from a line starting `at`.
    const miss = (next: number, at: number): number => {
      const line = lines[next];
      if (!line) return Math.abs(at - gap - span);
      if (!line.anchor) return 0;
      const { fraction, at: drawn } = line.anchor;
      return Math.abs(drawn - origin - at - fraction * (line.size + extra));
    };
    let at = 0;
    let error = miss(0, 0);
    const lengths = lines.map((line, i) => {
      let length = line.size + extra;
      let off = miss(i + 1, at + length + gap);
      if (line.mayFill) {
        const asDrawn = miss(i + 1, at + line.size + gap);
        if (asDrawn <= off) {
          length = line.size;
          off = asDrawn;
        }
      }
      error += off;
      at += length + gap;
      return length;
    });
    if (!best || error < best.error - 0.01) best = { error, lengths };
    if (error < 0.5) break;
  }
  if (!best) return;
  let offset = backwards ? low + span : low;
  const projected = best.lengths.map((length) => {
    const next = offset + (backwards ? -length : length);
    const bounds = { start: Math.min(offset, next), end: Math.max(offset, next) };
    offset = next + (backwards ? -gap : gap);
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

function lineFraction(align: string, wrapReverse: boolean): number | undefined {
  switch (align.trim().split(/\s+/).at(-1)) {
    case 'flex-start':
      return 0;
    case 'flex-end':
      return 1;
    case 'center':
      return 0.5;
    case 'start':
    case 'self-start':
      return wrapReverse ? 1 : 0;
    case 'end':
    case 'self-end':
      return wrapReverse ? 0 : 1;
    default:
      return undefined;
  }
}

/** Where a child's margins end on a screen axis. A flex line is sized by these. */
function marginBox(
  { rect, margin }: DropChild,
  axis: 'x' | 'y',
  frame: ElementFrame,
  turned: boolean,
): { start: number; end: number } {
  const start = rect[axis];
  const end = start + rect[axis === 'x' ? 'w' : 'h'];
  if (!margin) return { start, end };
  const local = turned ? otherAxis(axis) : axis;
  const scale = frameAxis(frame, axis, turned);
  const low = margin.low[local] * scale;
  const high = (margin[local] - margin.low[local]) * scale;
  const from = start - (scale < 0 ? -high : low);
  return { start: from, end: Math.max(from, end + (scale < 0 ? -low : high)) };
}

/** A wrapped CSS layout inserts within the row or column under the pointer. */
function flowDropResolver(
  el: Element,
  frame: ElementFrame,
  css: CSSStyleDeclaration | undefined,
  children: readonly { id: string; rect: ScreenRect }[],
  rects: readonly DropChild[],
  point: ScreenPoint,
  axis: 'x' | 'y',
  reflected: boolean,
  turned: boolean,
  /** The gap of a grid windease places, whose cells fill their tracks. */
  placedGap: number | undefined,
  /** The panes of a frozen row, and whether the pointer is in a gutter of one. */
  frozen: ((id: string) => boolean) | undefined,
  inFrozenGutter: boolean,
  front: DropChild | undefined,
  separateFlexItems: boolean,
): { resolve: () => DropIntent; descending: boolean } {
  const across = axis === 'x' ? 'y' : 'x';
  const extent = axis === 'x' ? 'h' : 'w';
  const mainExtent = axis === 'x' ? 'w' : 'h';
  const flex = isFlex(css);
  const local = turned ? otherAxis(axis) : axis;
  const localAcross = otherAxis(local);
  const grid: boolean = placedGap !== undefined || isGrid(css);
  const gutter = placedGap && placedGap * Math.abs(frameAxis(frame, across, turned));
  const singleTrack = flex
    ? css.flexWrap !== 'wrap' && css.flexWrap !== 'wrap-reverse'
    : !grid && local === (isVerticalWriting(css) ? 'x' : 'y');
  const directedBackwards = descendingFlow(css, local) !== reflected;
  const ordered = rects.map((child, index) => ({ child, index }));
  const crossReverse =
    descendingFlow(css, localAcross, false) !== frameAxis(frame, across, turned) < 0;
  let tracks: DropTrack[] = [];
  if (grid) {
    const computed = isGrid(css)
      ? cssGridTracks(css, el, frame, across, ordered, turned)
      : undefined;
    if (computed || !frozen) tracks = computed ?? drawnGridTracks(ordered, across, gutter);
    else {
      // A frozen row is drawn over whichever row has scrolled under it, so each is read alone.
      const held = drawnGridTracks(
        ordered.filter(({ child }) => frozen(child.id)),
        across,
        gutter,
      );
      for (const track of held) track.frozen = true;
      const scrolling = drawnGridTracks(
        ordered.filter(({ child }) => !frozen(child.id)),
        across,
        gutter,
      );
      tracks = [...held, ...scrolling].sort((a, b) => a.start - b.start);
    }
    if (!computed && crossReverse) tracks.reverse();
  } else {
    if (flex) {
      // CSS fills lines in `order`, then document order, whatever the child order.
      ordered.sort(({ child: a }, { child: b }) =>
        a.order && b.order ? a.order.css - b.order.css || a.order.document - b.order.document : 0,
      );
    } else if (!singleTrack) ordered.sort((a, b) => a.child.rect[across] - b.child.rect[across]);
    const scaleAlong = Math.abs(frameAxis(frame, axis, turned));
    const mainSize = flex ? contentExtent(el, frame, axis, turned) : 0;
    const lineRoom = mainSize * scaleAlong;
    const gap = flex
      ? (gapPixels(css.flexDirection.startsWith('column') ? css.rowGap : css.columnGap, mainSize) ??
          0) * scaleAlong
      : 0;
    let prev: { start: number; end: number } | undefined;
    for (const entry of ordered) {
      const main = marginBox(entry.child, axis, frame, turned);
      const { start, end } = marginBox(entry.child, across, frame, turned);
      const track = tracks.at(-1);
      const followsMainAxis =
        prev && (directedBackwards ? main.end <= prev.start + 0.01 : main.start >= prev.end - 0.01);
      const overlaps = track && start < track.end && end > track.start;
      const resetsMainAxis =
        prev && (directedBackwards ? main.start >= prev.end - 0.01 : main.end <= prev.start + 0.01);
      prev = main;
      const occupied =
        entry.child.rect[mainExtent] + (entry.child.margin?.[local] ?? 0) * scaleAlong;
      const room = (track?.room ?? 0) + gap + occupied;
      if (
        track &&
        (singleTrack ||
          (overlaps && (!flex || !resetsMainAxis)) ||
          (flex && followsMainAxis && room <= lineRoom + 0.01))
      ) {
        track.entries.push(entry);
        track.room = room;
        track.start = Math.min(track.start, start);
        track.end = Math.max(track.end, end);
      } else {
        tracks.push({ start, end, entries: [entry], room: occupied });
      }
    }
    // Flex lines are already in the order CSS stacks them, and so are the items on each.
    if (!flex) {
      for (const track of tracks) track.entries.sort((a, b) => a.index - b.index);
      tracks.sort((a, b) => a.entries[0]!.index - b.entries[0]!.index);
    }
  }
  const indices = new Map(children.map((child, index) => [child.id, index]));
  const first = tracks[0]?.start;
  const last = tracks.at(-1)?.start;
  const backwards =
    !grid && first !== last && first !== undefined && last !== undefined
      ? first > last
      : crossReverse !== (flex && css.flexWrap === 'wrap-reverse');
  if (flex && !singleTrack && tracks.length)
    stretchedFlexTracks(tracks, el, frame, css, across, backwards, turned);
  if (separateFlexItems) {
    for (const track of tracks) {
      const panes = new Map<string, DropTrackEntry>();
      for (const entry of track.entries) {
        const { child } = entry;
        if (child.undrawn) continue;
        const pane = panes.get(child.id);
        if (pane)
          panes.set(child.id, {
            ...pane,
            child: { ...pane.child, rect: unionBoxes(pane.child.rect, child.rect) },
          });
        else panes.set(child.id, entry);
      }
      track.entries = [...panes.values()];
    }
  }
  let active = singleTrack ? 0 : -1;
  let firstHit = -1;
  let frontTrack = -1;
  if (!singleTrack) {
    for (const [i, track] of tracks.entries()) {
      if (!front && frozen && (track.frozen ?? false) !== inFrozenGutter) continue;
      const under = point[across] >= track.start && point[across] <= track.end;
      if (under && firstHit < 0) firstHit = i;
      if (front && track.entries.some(({ child }) => child.id === front.id)) {
        if (under) {
          active = i;
          break;
        }
        if (frontTrack < 0) frontTrack = i;
      }
    }
    if (active < 0) active = firstHit;
    // A pane can span a gutter or hang out of its track.
    if ((grid || flex) && active < 0) active = frontTrack;
  }
  const row = (tracks[active]?.entries ?? []).flatMap(({ child }) => {
    const index = indices.get(child.id);
    return index === undefined ? [] : [{ child, index }];
  });
  // Keep the dragged child in the track to infer direction during a reorder.
  const track = tracks[active]?.entries;
  const start = track?.[0]?.child.rect[axis];
  const finish = track?.at(-1)?.child.rect[axis];
  // Grid and flex fill a track in the CSS direction, whatever order their children are in.
  const descending =
    grid || flex || start === finish
      ? directedBackwards
      : start !== undefined && finish !== undefined && start > finish;
  const resolve = (): DropIntent => {
    const index = trackSeam(row, point, axis, descending);
    if (index === undefined) {
      const next =
        active >= 0
          ? active
          : tracks.findIndex((track) =>
              backwards ? track.end < point[across] : track.start > point[across],
            );
      for (const track of next < 0 ? [] : tracks.slice(next)) {
        for (const { child } of track.entries) {
          // The seam is before a pane that starts past the pointer, not one spanning to here.
          const edge = child.rect[across] + (backwards ? child.rect[extent] : 0);
          if (active < 0 && (backwards ? edge > point[across] : edge < point[across])) continue;
          const index = indices.get(child.id);
          if (index !== undefined) return { kind: 'insert', index };
        }
      }
      return { kind: 'insert', index: children.length };
    }
    return { kind: 'insert', index };
  };
  return { resolve, descending };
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
  const store = useStore();
  // The id this container declares, which the store may not hold yet.
  const strategy =
    opts.strategyId === undefined || !registry
      ? undefined
      : strategyNamed(store, opts.strategyId, undefined, { drawnBy: registry });
  const latest = useCommittedOptions({ ...opts, strategy });
  const liveRef = useCommittedOptions(ref);
  const hasPolicy = opts.acceptPolicy !== undefined;
  const splits = splitOnDrop === true || opts.dropIntent !== undefined;
  const hasScroll = opts.scrollRef !== undefined;
  const controller = useStoreDragController();
  const target = useMemo<DropTargetOptions>(() => {
    const traceKept = traceChanges('dnd');
    const traceSeam = traceChanges('dnd');
    let lastElement: WeakRef<Element> | undefined;
    let original:
      | {
          anchor: ScreenPoint;
          scale: AxisScale;
          children: DropChild[];
          separateFlexItems: boolean;
          hasLayoutRects: boolean;
        }
      | undefined;
    const scrollElement = () => bindingElement(latest.current.scrollRef);
    const arrangement = () => {
      const { strategyId, strategy } = latest.current;
      const node = store.truth.getNode(parentId);
      if (strategyId === undefined || !node) return undefined;
      // The config of a container now under another strategy is not this one's to read.
      const config = strategyId === node.container?.strategyId ? node.container?.config : {};
      return arrangementOf(
        store.truth,
        node,
        config,
        strategy ?? strategyNamed(store, strategyId, undefined),
      );
    };
    return {
      ...(hasScroll ? { scrollEl: scrollElement } : {}),
      ...(hasPolicy ? { acceptPolicy: (details) => latest.current.acceptPolicy?.(details) } : {}),
      get edgeScroll() {
        return latest.current.edgeScroll;
      },
      ...(splits ? { splits: true } : {}),
      // Over its shown pane's edge, rather than its tab band or its middle, a
      // stack lets an enclosing split claim the drop. Other containers keep
      // their seams.
      cedesWithResolver: true,
      drawnPlacements: () => {
        const { readTearLayout, readBaseLayout } = latest.current;
        const layout = (readTearLayout ?? readBaseLayout)?.();
        return layout?.mode === 'placed' && layout.placements.size > 0
          ? layout.placements
          : undefined;
      },
      childPoints: () => {
        const el = liveRef.current.current;
        const { isFlow, readBaseLayout } = latest.current;
        const base = el && !isFlow ? readBaseLayout?.() : undefined;
        return el && base?.mode === 'placed'
          ? childPointsIn(el, base, scrollElement() ?? el)
          : (_, point) => point;
      },
      cedes: (point) => {
        const el = liveRef.current.current;
        const { isFlow, readBaseLayout } = latest.current;
        const stack = arrangement();
        if (!el || isFlow || stack?.arranges !== 'stack') return false;
        const visible = store.published
          .getChildren(parentId)
          .filter((child) => child.lifecycle.state === 'visible');
        const members = stack.members(visible);
        const base = readBaseLayout?.();
        const source = controller?.state()?.draggingId;
        const drawn = childElementsForContainer(el).filter(({ id }) => id !== source);
        const elements = drawn.flatMap(({ id, element }) => {
          const nodes = drawnNodes(element, el, paintStyle(element));
          return nodes.length ? [{ id, element, nodes }] : [];
        });
        const concealed = new Set(drawn.map(({ id }) => id));
        for (const { id } of elements) concealed.delete(id);
        const children = base
          ? unshiftedChildren(
              elementFrame(el),
              base,
              visible.map(({ id }) => id).filter((id) => id !== source && !concealed.has(id)),
              scrollElement() ?? el,
            )
          : elements.flatMap(({ id, element, nodes }) => {
              const pieces = nodes.length > 1 || nodes[0]?.nodeType === 3 ? [] : undefined;
              const rect = drawnBox(element, nodes, true, pieces);
              return rect ? [{ id, rect, ...(pieces ? { pieces } : {}) }] : [];
            });
        const front = frontmostChild(
          children,
          point,
          previewDisplaces(el) ? undefined : elements,
          point,
          undefined,
          !!base,
        );
        if (front === undefined || !members.has(front.id)) return false;
        const edge = nearOwnEdge(el, point);
        traceKept(
          edge ? undefined : `drop ${parentId}: keeps a point in the middle of its shown pane`,
        );
        return edge;
      },
      getDropIntent: (point) => {
        const el = liveRef.current.current;
        if (el !== (lastElement?.deref() ?? null)) {
          lastElement = el ? new WeakRef(el) : undefined;
          original = undefined;
        }
        if (!el || !controller) return;
        const {
          axis: declaredAxis,
          isFlow,
          stackOnDrop,
          splitPreview,
          dropIntent,
          cellAt,
          requireCell,
          sticky,
          flowOrder,
          readBaseLayout,
        } = latest.current;
        const sourceId = controller.state()?.draggingId;
        const css = isFlow ? el.ownerDocument.defaultView?.getComputedStyle(el) : undefined;
        const frame = elementFrame(el);
        const { scale } = frame;
        const scroller = scrollElement() ?? el;
        const anchor = frame.toScreen({ x: 0, y: 0, z: 0, w: 0, h: 0 });
        const visible = store.published
          .getChildren(parentId)
          .filter((child) => child.lifecycle.state === 'visible');
        const members = visible.map(({ id }) => id);
        const liveIds = new Set<string>(members);
        const displaced = previewDisplaces(el);
        // The layout without the preview, even once the preview is gone: its
        // panes are still sliding back, and a sample taken from where they are
        // drawn would bring it straight up again.
        const freshBase = isFlow ? undefined : readBaseLayout?.();
        let cell: LayoutDropCell | null | undefined = null;
        if (cellAt && sourceId) {
          const local = frame.toLayout(point);
          const probe = freshBase
            ? cellProbePoint(local, freshBase, members, scroller, sourceId)
            : local;
          cell = cellAt(probe, sourceId);
        }
        // A custom hit-test decides what a cell, or the lack of one, means.
        if (cellAt && sourceId && !dropIntent) {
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
        const elements = childElementsForContainer(el).filter(({ id }) => liveIds.has(id));
        const painted = new Map<string, Element>();
        const drawnBy = new Map<string, readonly Node[]>();
        const ordinaryFlow = isFlow && !isGrid(css) && !isFlex(css);
        let loneInline = false;
        let hiddenShells: Map<string, CSSStyleDeclaration> | undefined;
        for (const { id, element } of elements) {
          const paint = paintStyle(element, id === sourceId);
          const nodes = drawnNodes(element, el, paint);
          if (ordinaryFlow && nodes.length && !painted.size)
            loneInline = paint?.display.startsWith('inline') ?? false;
          if (nodes.length === 0) continue;
          if (
            isFlow &&
            nodes[0] !== element &&
            paint &&
            paint.display !== 'contents' &&
            !isVisible(paint) &&
            !isFlex(css)
          ) {
            hiddenShells ??= new Map();
            hiddenShells.set(id, paint);
          }
          painted.set(id, element);
          drawnBy.set(id, nodes);
        }
        const hidden = new Set(elements.filter(({ id }) => !painted.has(id)).map(({ id }) => id));
        // Sample current base placements while the DOM shows the preview.
        if (!displaced || !original || freshBase) {
          const flexView = isFlex(css) ? el.ownerDocument.defaultView : null;
          let separateFlexItems = false;
          let hasLayoutRects = false;
          const children = freshBase
            ? unshiftedChildren(
                frame,
                freshBase,
                // A preview can leave out a pane that shows again without it.
                displaced ? members : members.filter((id) => painted.has(id)),
                scroller,
              )
            : elements.flatMap<DropChild>(({ id, element }, at) => {
                const nodes = drawnBy.get(id);
                const pieces =
                  nodes && (nodes.length > 1 || nodes[0]?.nodeType === 3) ? [] : undefined;
                const hiddenShell = hiddenShells?.get(id);
                const gridStyle = isGrid(css)
                  ? (hiddenShell ??
                    (nodes?.length === 1 ? layoutItemStyle(element, nodes) : undefined))
                  : undefined;
                const layoutRect = hiddenShell && screenBox(arrangedElement(element));
                hasLayoutRects ||= layoutRect !== undefined;
                const arranged = flexView && arrangedElement(element);
                const flexStyle = arranged ? flexView?.getComputedStyle(arranged) : undefined;
                const rect =
                  nodes && drawnBox(element, nodes, true, pieces, gridStyle ?? flexStyle);
                if (
                  arranged &&
                  flexStyle &&
                  flexView &&
                  (arranged !== element ||
                    !rect ||
                    nodes?.[0] !== element ||
                    flexStyle.display === 'contents' ||
                    !inFlexFlow(flexStyle))
                ) {
                  const flexItems = flexItemsOf(id, arranged, flexStyle, flexView, at, nodes);
                  if (flexItems.length || rect) {
                    separateFlexItems = true;
                    const box = rect ?? flexItems[0]!.rect;
                    return [
                      {
                        id,
                        rect: box,
                        flexItems,
                        ...(!rect ? { undrawn: true } : {}),
                        ...(pieces ? { pieces } : {}),
                      },
                    ];
                  }
                }
                if (!rect) return [];
                return [
                  {
                    id,
                    rect,
                    ...(pieces ? { pieces } : {}),
                    ...(gridStyle ? { gridStyle } : {}),
                    ...(layoutRect ? { layoutRect } : {}),
                    ...(flexStyle ? flexItemStyle(flexStyle, at) : {}),
                  },
                ];
              });
          original = { anchor, scale, children, separateFlexItems, hasLayoutRects };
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
        const baselineChildren = original.children.filter(
          ({ id, undrawn }) => !undrawn && liveIds.has(id) && !hidden.has(id),
        );
        const atCurrentScreen = transformed
          ? (child: DropChild) => {
              const { rect, layoutRect } = child;
              const live = liveSticky?.get(child.id);
              const inset = sticky?.get(child.id as NodeId);
              const project = (box: ScreenRect) => ({
                ...box,
                x: anchor.x + (box.x - baseline.x) * scaleX + Math.min(0, box.w * scaleX),
                y: anchor.y + (box.y - baseline.y) * scaleY + Math.min(0, box.h * scaleY),
                w: box.w * Math.abs(scaleX),
                h: box.h * Math.abs(scaleY),
              });
              const placed = project(rect);
              if (live && inset?.x !== undefined) placed.x = live.x;
              if (live && inset?.y !== undefined) placed.y = live.y;
              return {
                ...child,
                rect: placed,
                ...(layoutRect ? { layoutRect: project(layoutRect) } : {}),
              };
            }
          : undefined;
        const measured = atCurrentScreen ? baselineChildren.map(atCurrentScreen) : baselineChildren;
        const placedOrder = !isFlow ? new Map(members.map((id, index) => [id, index])) : undefined;
        const order = flowOrder ?? placedOrder;
        const rects = order
          ? [...measured].sort(
              (a, b) =>
                (order.get(a.id as NodeId) ?? Infinity) - (order.get(b.id as NodeId) ?? Infinity),
            )
          : measured;
        const filtered = sourceId ? rects.filter((r) => r.id !== sourceId) : rects;
        const arranged = isFlow ? undefined : arrangement();
        const isRow = arranged?.arranges === 'row';
        const isPlacedGrid = arranged?.arranges === 'grid';
        const { matrix } = frame;
        const quarter =
          Math.abs(matrix.a) < 1e-7 &&
          Math.abs(matrix.d) < 1e-7 &&
          Math.abs(matrix.b) >= 1e-7 &&
          Math.abs(matrix.c) >= 1e-7;
        const localRects =
          quarter && isFlow
            ? rects.map(({ rect }) => ({
                rect: { ...rect, x: rect.y, y: rect.x, w: rect.h, h: rect.w },
              }))
            : rects;
        const layoutAxis: 'x' | 'y' =
          declaredAxis ??
          (isFlow
            ? flowAxis(localRects, css, loneInline && painted.size === 1)
            : isRow
              ? arranged.options.axis === 'y'
                ? 'y'
                : 'x'
              : isPlacedGrid && arranged.options.flow !== 'column'
                ? 'x'
                : 'y');
        const axis = quarter ? otherAxis(layoutAxis) : layoutAxis;
        const sign = (screenAxis: 'x' | 'y') => frameAxis(frame, screenAxis, quarter);
        const reflected = sign(axis) < 0;
        const mapped = [...filtered];
        // Strip children keep their DOM order through a raise, while layout
        // places them in the new order. Midpoint scanning needs that order.
        if (
          isRow &&
          !isFlow &&
          !mapped.some(({ id }) => sticky?.get(id as NodeId)?.[layoutAxis] !== undefined)
        ) {
          mapped.sort((a, b) => (a.rect[axis] - b.rect[axis]) * (reflected ? -1 : 1));
        }
        const drawn = mapped.map((r) => r.id);
        const visibleIndex = (seam: number): number => {
          const index = visibleSeamOf(store, parentId, sourceId, drawn, seam);
          traceSeam(
            index === seam
              ? undefined
              : `drop ${parentId}: seam ${seam} among drawn → ${index} among visible`,
          );
          return index;
        };
        const options = {
          ...(stackOnDrop ? { stack: true } : {}),
          ...(splitOnDrop ? { split: true } : {}),
        };
        const custom = dropIntent !== undefined && sourceId !== undefined;
        const heldPanes = !isFlow && sticky?.size ? sticky : undefined;
        const originalPoint = transformed
          ? onScreen({
              x: baseline.x + (point.x - anchor.x) / scaleX,
              y: baseline.y + (point.y - anchor.y) / scaleY,
            })
          : point;
        const front = frontmostChild(
          filtered,
          point,
          displaced ? undefined : painted,
          originalPoint,
          heldPanes,
          !!freshBase,
          drawnBy,
        );
        const onSticky = front !== undefined && heldPanes?.has(front.id as NodeId) === true;
        const gutter = !front && heldPanes && stickyGutterAt(rects, heldPanes, point, quarter);
        const tiled = isRow || isPlacedGrid ? arranged.members(visible) : undefined;
        const atSeam = ({ id, rect }: DropChild) =>
          (!tiled || tiled.has(id)) &&
          (onSticky
            ? id === front?.id
            : !front || !heldPanes?.has(id as NodeId) || !containsPoint(rect, point));
        const scoped = tiled || (heldPanes && front);
        const targetRects = scoped ? mapped.filter(atSeam) : mapped;
        const trackRects = scoped
          ? rects === filtered
            ? targetRects
            : rects.filter(atSeam)
          : rects;
        const separateFlexItems = isFlex(css) && original.separateFlexItems;
        const layoutRects = separateFlexItems
          ? original.children.flatMap((child) => {
              if (!liveIds.has(child.id)) return [];
              const items = child.flexItems ?? [child];
              return atCurrentScreen ? items.map(atCurrentScreen) : items;
            })
          : original.hasLayoutRects
            ? trackRects.map((child) =>
                child.layoutRect ? { ...child, rect: child.layoutRect } : child,
              )
            : trackRects;
        const heldAcross = otherAxis(layoutAxis);
        const flow =
          isFlow || isPlacedGrid
            ? flowDropResolver(
                el,
                frame,
                css,
                targetRects,
                layoutRects,
                point,
                axis,
                reflected,
                quarter,
                isPlacedGrid ? Number(arranged.options.gap) || 0 : undefined,
                isPlacedGrid && sticky?.size
                  ? (id) => sticky.get(id as NodeId)?.[heldAcross] !== undefined
                  : undefined,
                !!gutter && gutter.held === heldAcross,
                front,
                separateFlexItems,
              )
            : undefined;
        const resolve = (bands?: DropBands): DropIntent => {
          const tuning = { ...options, ...bands };
          const band =
            front && (tuning.stack || tuning.split)
              ? intentInPane(
                  front,
                  point,
                  axis,
                  { ...tuning, descending: flow?.descending ?? reflected },
                  0,
                )
              : undefined;
          if (band?.kind === 'split' || band?.kind === 'stack') return band;
          const frontIndex =
            front && band?.kind === 'insert' && !flow && !onSticky
              ? targetRects.indexOf(front)
              : -1;
          const intent =
            (frontIndex >= 0 && band?.kind === 'insert'
              ? { kind: 'insert' as const, index: frontIndex + band.index }
              : undefined) ??
            (!onSticky ? flow?.resolve() : undefined) ??
            resolveDirectedIntent(targetRects, point, axis, {}, reflected);
          if (intent.kind !== 'insert') return intent;
          let seam = intent.index;
          if (targetRects !== mapped) {
            const next = targetRects[seam];
            seam = next ? mapped.indexOf(next) : mapped.indexOf(targetRects[seam - 1]!) + 1;
          }
          const index = visibleIndex(seam);
          return index === intent.index ? intent : { ...intent, index };
        };
        const intent = custom
          ? dropIntent({
              rects: mapped,
              point,
              axis,
              descending: flow?.descending ?? reflected,
              sourceId,
              visibleIndex,
              resolve,
              cell,
            })
          : resolve();
        if (intent?.kind !== 'split') return intent;
        const { [SPLIT_PREVIEW]: _mode, ...split } = intent;
        return {
          ...split,
          axis: quarter ? otherAxis(intent.axis) : intent.axis,
          edge: sign(intent.axis) < 0 ? opposite(intent.edge) : intent.edge,
          ...(splitPreview ? { [SPLIT_PREVIEW]: splitPreview } : {}),
        };
      },
    };
  }, [controller, store, parentId, splitOnDrop, splits, hasPolicy, hasScroll, latest, liveRef]);
  useDropRegistration(controller, parentId, enabled !== false, ref, target, opts.acceptPolicy);
  // A keyboard move asks the same policy, with or without a drag controller.
  useLayoutEffect(() => {
    if (enabled === false) return;
    return registerContainerControls(store, parentId, {
      acceptPolicy: () => latest.current.acceptPolicy,
    });
  }, [store, parentId, enabled, latest]);
}
