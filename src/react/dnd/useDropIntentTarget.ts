import { type RefObject, useMemo } from 'react';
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
  screenRectOf,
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
  type ElementInput,
  inverseFrame,
  renderedChildren,
} from '../../view-dom.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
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
  gap: number,
): LayoutPoint {
  if (!layout.sticky?.size) return point;
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  const panes = order.flatMap((id) => {
    const rect = shownRect(live, id);
    return rect ? [{ id, rect }] : [];
  });
  const layer = paneLayerAt(panes, layout.sticky, point, gap, source);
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
    if (rects.length > 1) return axisFromRects(rects, inline, true);
    return loneInline ? inline : block;
  }
  const columns = css.gridAutoFlow.includes('column');
  const template = columns ? css.gridTemplateRows : css.gridTemplateColumns;
  // The used sizes. An auto-fit track that collapsed is 0px, and holds nothing.
  const tracks = template.split(/\s+/).filter((size) => Number.parseFloat(size) > 0);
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
  /** In-flow boxes when they differ from the pane's painted union. */
  lineBoxes?: readonly ScreenRect[];
  /** Index of the member that owns a measured line box. */
  memberIndex?: number;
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

function inLayoutFlow(style: CSSStyleDeclaration | undefined): boolean {
  return style?.position !== 'absolute' && style?.position !== 'fixed';
}

function inlineLayout(
  pane: Element,
  nodes: readonly Node[],
  paint: CSSStyleDeclaration | undefined,
): boolean {
  const view = pane.ownerDocument.defaultView;
  let inline = false;
  for (const node of nodes) {
    if (node.nodeType === 3) {
      inline = true;
      continue;
    }
    const style = node === pane ? paint : view?.getComputedStyle(node as Element);
    if (!inLayoutFlow(style)) continue;
    if (!style?.display.startsWith('inline')) return false;
    inline = true;
  }
  return inline;
}

/** Sample the bounds and the individual fragments of the boxes that draw this pane. */
function drawnChild(
  id: string,
  pane: Element,
  nodes: readonly Node[],
  readDepth: boolean,
  lineLayout = false,
): DropChild | undefined {
  let bounds: ScreenRect | undefined;
  let pieces: ScreenRect[] | undefined =
    readDepth && (nodes.length > 1 || nodes[0]?.nodeType === 3) ? [] : undefined;
  const view = pane.ownerDocument.defaultView;
  const paneStyle = readDepth ? view?.getComputedStyle(arrangedElement(pane)) : undefined;
  const depth = Number(paneStyle?.zIndex);
  const lineBoxes: ScreenRect[] | undefined =
    lineLayout && (nodes.length !== 1 || nodes[0] !== pane || !inLayoutFlow(paneStyle))
      ? []
      : undefined;
  for (const node of nodes) {
    if (node.nodeType === 3) {
      let textItem: ScreenRect | undefined;
      for (const box of textBoxes(node)) {
        if (!box.w && !box.h) continue;
        pieces?.push(box);
        bounds = bounds ? unionBoxes(bounds, box) : box;
        if (lineBoxes) textItem = textItem ? unionBoxes(textItem, box) : box;
      }
      if (textItem) lineBoxes?.push(textItem);
      continue;
    }
    const element = node as Element;
    const fragments = readDepth ? element.getClientRects() : undefined;
    let box: ScreenRect;
    if (fragments?.length) {
      box = screenRectOf(fragments[0]!);
      if (fragments.length > 1) {
        pieces ??= [];
        let union: ScreenRect | undefined;
        for (let i = 0; i < fragments.length; i++) {
          const piece = i === 0 ? box : screenRectOf(fragments[i]!);
          if (!piece.w && !piece.h) continue;
          union = union ? unionBoxes(union, piece) : piece;
          pieces.push(piece);
        }
        box = union ?? box;
      } else pieces?.push(box);
    } else {
      box = screenBox(element);
      if (!box.w && !box.h && (node !== pane || !element.getClientRects().length)) continue;
      pieces?.push(box);
    }
    if (node === pane && Number.isFinite(depth)) box = { ...box, z: depth };
    if (lineBoxes && node !== pane && inLayoutFlow(view?.getComputedStyle(element)))
      lineBoxes.push(box);
    bounds = bounds ? unionBoxes(bounds, box) : box;
  }
  return bounds
    ? { id, rect: bounds, ...(pieces ? { pieces } : {}), ...(lineBoxes ? { lineBoxes } : {}) }
    : undefined;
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
        const live = nodes ? drawnChild(id, element, nodes, false)?.rect : undefined;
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
 * The seam a point asks for among panes that CSS or a grid laid out in lines: the near side of the
 * pane under it, or else of the nearest pane on its line. In the gutter between two lines it is the
 * seam before the next one, and past the last line the end. Lines further apart than the gutter have
 * margins or stretched space between them, which goes to the nearer line.
 */
function seamInLines(
  panes: readonly DropChild[],
  front: DropChild | undefined,
  point: ScreenPoint,
  axis: 'x' | 'y',
  { oneLine, gutter, descending, backwards }: FlowDirection,
  endIndex = panes.length,
): number {
  const across = otherAxis(axis);
  const end = (rect: ScreenRect, on: 'x' | 'y') => rect[on] + (on === 'x' ? rect.w : rect.h);
  const away = ({ rect }: DropChild, on: 'x' | 'y') =>
    Math.max(rect[on] - point[on], point[on] - end(rect, on), 0);
  const overlaps = ({ rect: a }: DropChild, { rect: b }: DropChild) =>
    a[across] < end(b, across) && end(a, across) > b[across];
  let near =
    front && (front.memberIndex === undefined ? panes.find(({ id }) => id === front.id) : front);
  if (!near) {
    let under = oneLine ? panes : panes.filter((pane) => away(pane, across) === 0);
    if (!under.length) {
      const byDistance = [...panes].sort((a, b) => away(a, across) - away(b, across));
      const isAhead = ({ rect }: DropChild) => rect[across] > point[across] !== backwards;
      const next = byDistance.find(isAhead);
      const last = byDistance.find((pane) => !isAhead(pane));
      if (!next) return endIndex;
      if (!last || away(next, across) + away(last, across) <= gutter + 0.5) {
        const first = byDistance
          .filter((pane) => isAhead(pane) && overlaps(pane, next))
          .sort((a, b) => (a.rect[axis] - b.rect[axis]) * (descending ? -1 : 1))[0]!;
        return first.memberIndex ?? panes.indexOf(first);
      }
      under = [byDistance[0]!];
    }
    for (const pane of panes) {
      // A pane spanning two lines shares each with the panes beside it, but does not join them.
      if (!under.includes(pane) && !under.every((other) => overlaps(pane, other))) continue;
      const closer = near
        ? away(near, axis) - away(pane, axis) || away(near, across) - away(pane, across)
        : 0;
      if (closer >= 0) near = pane;
    }
  }
  if (!near) return endIndex;
  const past = point[axis] - (near.rect[axis] + end(near.rect, axis)) / 2;
  return (near.memberIndex ?? panes.indexOf(near)) + Number(descending ? past <= 0 : past >= 0);
}

type FlowDirection = {
  /** Every pane is on one line, however far across it one sits. */
  oneLine: boolean;
  /** The widest space between two lines that is a gutter, on screen. */
  gutter: number;
  /** Along a line, and from one line to the next, panes run from high to low on screen. */
  descending: boolean;
  backwards: boolean;
};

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
              const child = drawnChild(id, element, nodes, true);
              return child ? [child] : [];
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
        const hasSticky = !isFlow && (sticky?.size || freshBase?.sticky?.size);
        const stickyArrangement = hasSticky ? arrangement() : undefined;
        const gap = stickyArrangement?.options.gap;
        const stickyGap = typeof gap === 'number' ? Math.max(0, gap) : 0;
        let cell: LayoutDropCell | null | undefined = null;
        if (cellAt && sourceId) {
          const local = frame.toLayout(point);
          const probe = freshBase
            ? cellProbePoint(local, freshBase, members, scroller, sourceId, stickyGap)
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
        const lineLayout = isFlow && (isGrid(css) || isFlex(css));
        const ordinaryFlow = isFlow && !lineLayout;
        let loneInline = false;
        for (const { id, element } of elements) {
          const paint = paintStyle(element, id === sourceId);
          const nodes = drawnNodes(element, el, paint);
          if (ordinaryFlow && nodes.length && !painted.size)
            loneInline = inlineLayout(element, nodes, paint);
          if (nodes.length === 0) continue;
          painted.set(id, element);
          drawnBy.set(id, nodes);
        }
        const hidden = new Set(elements.filter(({ id }) => !painted.has(id)).map(({ id }) => id));
        // Sample current base placements while the DOM shows the preview.
        if (!displaced || !original || freshBase) {
          const children = freshBase
            ? unshiftedChildren(
                frame,
                freshBase,
                // A preview can leave out a pane that shows again without it.
                displaced ? members : members.filter((id) => painted.has(id)),
                scroller,
              )
            : elements.flatMap<DropChild>(({ id, element }) => {
                const nodes = drawnBy.get(id);
                if (!nodes) return [];
                const child = drawnChild(id, element, nodes, true, lineLayout);
                return child ? [child] : [];
              });
          original = { anchor, scale, children };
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
                  .map(({ id, element }) => [id, screenBox(element)]),
              )
            : undefined;
        const baselineChildren = original.children.filter(
          ({ id }) => liveIds.has(id) && !hidden.has(id),
        );
        const atCurrentScreen = transformed
          ? (child: DropChild) => {
              const { rect } = child;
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
              return child.lineBoxes
                ? { ...child, rect: placed, lineBoxes: child.lineBoxes.map(project) }
                : { ...child, rect: placed };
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
        const arranged = isFlow ? undefined : hasSticky ? stickyArrangement : arrangement();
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
        const gutter =
          !front &&
          heldPanes &&
          stickyGutterAt(
            rects,
            heldPanes,
            point,
            quarter,
            stickyGap * Math.abs(sign('x')),
            stickyGap * Math.abs(sign('y')),
          );
        const tiled = isRow || isPlacedGrid ? arranged.members(visible) : undefined;
        const atSeam = ({ id, rect }: DropChild) =>
          (!tiled || tiled.has(id)) &&
          (onSticky
            ? id === front?.id
            : !front || !heldPanes?.has(id as NodeId) || !containsPoint(rect, point));
        const scoped = tiled || (heldPanes && front);
        const targetRects = scoped ? mapped.filter(atSeam) : mapped;
        const across = otherAxis(axis);
        const heldAcross = otherAxis(layoutAxis);
        const flow =
          isFlow || isPlacedGrid
            ? {
                oneLine: isFlex(css)
                  ? !css.flexWrap.startsWith('wrap')
                  : !isPlacedGrid &&
                    !isGrid(css) &&
                    layoutAxis === (isVerticalWriting(css) ? 'x' : 'y'),
                gutter:
                  isGrid(css) || isFlex(css)
                    ? (Number.parseFloat(
                        (layoutAxis === 'x') !== isVerticalWriting(css)
                          ? css.rowGap
                          : css.columnGap,
                      ) || 0) * Math.abs(sign(across))
                    : Infinity,
                descending: descendingFlow(css, layoutAxis) !== reflected,
                backwards:
                  (descendingFlow(css, heldAcross, false) !== sign(across) < 0) !==
                  (isFlex(css) && css.flexWrap === 'wrap-reverse'),
              }
            : undefined;
        const lineItems =
          lineLayout && targetRects.some(({ lineBoxes }) => lineBoxes)
            ? targetRects.flatMap(({ id, rect, lineBoxes }, memberIndex) =>
                lineBoxes
                  ? lineBoxes.map((box) => ({ id, rect: box, memberIndex }))
                  : [{ id, rect, memberIndex }],
              )
            : undefined;
        const seamInFlow = (direction: FlowDirection): DropIntent => {
          if (lineItems) {
            const frontItem =
              front &&
              lineItems.find((item) => item.id === front.id && containsPoint(item.rect, point));
            return {
              kind: 'insert',
              index: seamInLines(lineItems, frontItem, point, axis, direction, targetRects.length),
            };
          }
          // A frozen row is drawn over whichever row has scrolled under it, so each is read alone.
          const inFrozen = !!gutter && gutter.held === heldAcross;
          const read =
            front || !isPlacedGrid || !sticky?.size
              ? targetRects
              : targetRects.filter(
                  ({ id }) => (sticky.get(id as NodeId)?.[heldAcross] !== undefined) === inFrozen,
                );
          // A pane drawn as several boxes can sit on several lines, so the box under the point decides.
          const piece = direction.oneLine
            ? undefined
            : front?.pieces?.find((box) => containsPoint(box, originalPoint));
          const seam = piece
            ? read.findIndex(({ id }) => id === front?.id) +
              seamInLines([{ id: '', rect: piece }], undefined, originalPoint, axis, direction)
            : seamInLines(read, front, point, axis, direction);
          const next = read[seam];
          const last = read[seam - 1];
          return {
            kind: 'insert',
            index: next
              ? targetRects.indexOf(next)
              : last
                ? targetRects.indexOf(last) + 1
                : targetRects.length,
          };
        };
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
            (flow && !onSticky ? seamInFlow(flow) : undefined) ??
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
  useDropRegistration(
    store,
    controller,
    parentId,
    enabled !== false,
    ref,
    target,
    opts.acceptPolicy,
  );
}
