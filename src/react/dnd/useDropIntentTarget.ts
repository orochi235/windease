import { type RefObject, useMemo } from 'react';
import { readDropConfig } from '../../container-config.js';
import type { DropTargetOptions } from '../../dnd/DragController.js';
import {
  DEFAULT_BAND,
  type DropIntent,
  type DropIntentOptions,
  intentInPane,
  resolveDropIntent,
  SPLIT_PREVIEW,
  WRAPPED_INSERT_EDGE,
} from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import { childElementsForContainer } from '../../dnd/insertionIndex.js';
import { topmostAt } from '../../dnd/paint-stack.js';
import { stickyGutterAt, stickySlot } from '../../dnd/paneLayer.js';
import { visibleSeamOf } from '../../dnd/seamIndex.js';
import { insertDropWrap } from '../../dnd/structuralDrop.js';
import type { AcceptPolicy } from '../../drag-engine/index.js';
import { dropRect, type ElementFrame, elementFrame, screenRectOf } from '../../element-frame.js';
import { arrangementOf } from '../../focus/arrangement.js';
import { strategyNamed } from '../../focus/strategy-visibility.js';
import type { ContainerLayout, NodeId, StickyInset } from '../../index.js';
import type { LayoutDropCell } from '../../layout-types.js';
import type { LayoutPoint, ScreenPoint, ScreenRect } from '../../space.js';
import { traceChanges } from '../../trace.js';
import {
  bindingElement,
  borderBoxSize,
  type ElementInput,
  renderedBranch,
} from '../../view-dom.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import {
  cssGridLine,
  type DropChild,
  flexLines,
  flowAxis,
  flowDirection,
  flowInline,
  type GridLine,
  gridFlow,
  layoutPaneRect,
  otherAxis,
  seamInLines,
  wrapsFlex,
} from './flowSeams.js';
import {
  cellProbePoint,
  childPointsIn,
  containsPoint,
  sameBox,
  unshiftedChildren,
} from './paneGeometry.js';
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
  const { box, scale, within } = elementFrame(el);
  const at = within(point);
  const { offsetWidth, offsetHeight } = el as HTMLElement;
  return (
    near(at.x, offsetWidth || box.w / Math.abs(scale.x || 1)) ||
    near(at.y, offsetHeight || box.h / Math.abs(scale.y || 1))
  );
}

/** Whether CSS draws `pane`. The host conceals the dragged one itself, which does not count. */
function isDrawn(pane: Element, container: Element, dragged: boolean): boolean {
  const view = pane.ownerDocument.defaultView;
  if (!view || (!dragged && pane.getAttribute('aria-hidden') === 'true')) return false;
  return renderedBranch(pane, container) && view.getComputedStyle(pane).visibility === 'visible';
}

/** A pane's box on screen. A `display: contents` one has the box around what it renders, if any. */
function paneBox(
  pane: Element,
  css = pane.ownerDocument.defaultView?.getComputedStyle(pane),
): ScreenRect | undefined {
  const view = pane.ownerDocument.defaultView;
  const rect = dropRect(pane, css);
  if (!rect) return undefined;
  const box = screenRectOf(rect);
  if (css?.display === 'contents') return box;
  // The frame around a fitted or zoomed pane holds its depth.
  const frame = pane.parentElement?.closest('[data-view-frame]');
  const framed = frame && frame.getAttribute('data-view-frame') === pane.getAttribute('data-node');
  return {
    ...box,
    z: Number(framed ? view?.getComputedStyle(frame).zIndex : css?.zIndex) || 0,
  };
}

function previewDisplaces(el: Element): boolean {
  return el.matches('[data-preview="true"], [data-split-preview="true"]');
}

/**
 * The pane on top at `point`. The browser knows, for panes drawn where `children` has them. For
 * others it is the deepest `z`, where a sticky pane is over those that scroll beneath it.
 * A sticky `source` is returned where it is on top, for the caller to read as its own track.
 */
const LOCAL_SPLIT = Symbol('layout coordinate split');
type SplitIntent = Extract<DropIntent, { kind: 'split' }> & { [LOCAL_SPLIT]?: true };

function frontPane(
  children: readonly DropChild[],
  elements: ReadonlyMap<string, Element>,
  point: ScreenPoint,
  previewed: boolean,
  sticky?: ReadonlyMap<string, StickyInset>,
  source?: NodeId,
  localPoint?: LayoutPoint,
): DropChild | undefined {
  const hits = children.filter(
    ({ id, rect, layoutRect }) =>
      (id !== source || sticky?.has(id)) &&
      (localPoint && layoutRect
        ? containsPoint(layoutRect, localPoint)
        : containsPoint(rect, point)),
  );
  const atRest = ({ id, rect }: DropChild) => {
    const element = elements.get(id);
    const box = element && paneBox(element);
    return box !== undefined && sameBox(box, rect);
  };
  const front = hits.reduce<DropChild | undefined>(
    (front, hit) =>
      !front ||
      hit.rect.z > front.rect.z ||
      (hit.rect.z === front.rect.z && (sticky?.has(hit.id) || !sticky?.has(front.id)))
        ? hit
        : front,
    undefined,
  );
  if (!previewed && hits.length > 1 && hits.every(atRest)) {
    const sourceElement =
      front?.id === source && source !== undefined ? elements.get(source) : undefined;
    // Browser hit testing omits a pointer-transparent dragged pane.
    if (
      sourceElement?.ownerDocument.defaultView?.getComputedStyle(sourceElement).pointerEvents ===
      'none'
    )
      return front;
    const ids = hits.map(({ id }) => id as NodeId);
    const top = topmostAt(ids, point.x, point.y, (id) => elements.get(id) ?? null);
    if (top !== undefined) return hits.find(({ id }) => id === top);
  }
  return front;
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
  const wrapInsert =
    readDropConfig(store.published.getNode(parentId)?.container?.config).wrapInsert === true;
  const latest = useCommittedOptions({ ...opts, strategy, wrapInsert });
  const liveRef = useCommittedOptions(ref);
  const hasPolicy = opts.acceptPolicy !== undefined;
  const splits = splitOnDrop === true || opts.dropIntent !== undefined || wrapInsert;
  const hasScroll = opts.scrollRef !== undefined;
  const controller = useStoreDragController();
  const target = useMemo<DropTargetOptions>(() => {
    const traceKept = traceChanges('dnd');
    const traceSeam = traceChanges('dnd');
    const scrollElement = () => bindingElement(latest.current.scrollRef);
    const arrangement = () => {
      const { strategyId, strategy } = latest.current;
      const node = store.published.getNode(parentId);
      if (strategyId === undefined || !node) return undefined;
      // The config of a container now under another strategy is not this one's to read.
      const config = strategyId === node.container?.strategyId ? node.container?.config : {};
      return arrangementOf(
        store.published,
        node,
        config,
        strategy ?? strategyNamed(store, strategyId, undefined),
      );
    };
    /** The visible children, and the box each has when no preview displaces it. */
    const samplePanes = (el: Element, sourceId: NodeId | null | undefined, flex = false) => {
      const { isFlow, flowOrder, readBaseLayout } = latest.current;
      const visible = store.published
        .getChildren(parentId)
        .filter((child) => child.lifecycle.state === 'visible');
      const members = visible.map(({ id }) => id);
      const order = flowOrder ?? (isFlow ? undefined : new Map(members.map((id, i) => [id, i])));
      const rank = (id: string) => order?.get(id as NodeId) ?? Infinity;
      const frame = elementFrame(el);
      const { a, b, c, d } = frame.matrix;
      const turned = Math.abs(b) >= 1e-7 || Math.abs(c) >= 1e-7;
      const quarter =
        Math.abs(a) < 1e-7 && Math.abs(d) < 1e-7 && Math.abs(b) >= 1e-7 && Math.abs(c) >= 1e-7;
      const oblique = turned && !quarter;
      const scroller = scrollElement() ?? el;
      const previewed = previewDisplaces(el);
      const mounted = new Map<string, Element>();
      for (const { id, element } of childElementsForContainer(el)) mounted.set(id, element);
      const elements = new Map(
        members.flatMap((id) => {
          const element = mounted.get(id);
          return element && isDrawn(element, el, id === sourceId) ? [[id as string, element]] : [];
        }),
      );
      // The layout without the preview, even once the preview is gone: its
      // panes are still sliding back, and a sample taken from where they are
      // drawn would bring it straight up again.
      const base = isFlow ? undefined : readBaseLayout?.();
      let children: DropChild[];
      const flexPanes = flex ? new Map<string, DropChild>() : undefined;
      const flexStyles = flex ? new Map<string, CSSStyleDeclaration>() : undefined;
      if (base) {
        // A preview can leave out a pane that shows again without it.
        const ids = members.filter((id) => elements.has(id) || (previewed && !mounted.has(id)));
        children = unshiftedChildren(frame, base, ids, scroller, oblique);
      } else {
        children = [...mounted.keys()].flatMap((id) => {
          const drawn = elements.get(id);
          const element = drawn ?? (flex ? mounted.get(id) : undefined);
          if (!element || (!drawn && !renderedBranch(element, el))) return [];
          const css = element.ownerDocument.defaultView?.getComputedStyle(element);
          const rect = paneBox(element, css);
          if (!rect) return [];
          const inline = isFlow ? flowInline(element, css) : undefined;
          const pane: DropChild = { id, rect };
          if (inline !== undefined) pane.flowInline = inline;
          if (oblique) {
            const center = frame.toLayout({
              ...rect,
              x: rect.x + rect.w / 2,
              y: rect.y + rect.h / 2,
            });
            const { w, h } = borderBoxSize(element);
            pane.layoutRect = { x: center.x - w / 2, y: center.y - h / 2, w, h, z: rect.z };
          }
          flexPanes?.set(id, pane);
          if (css) flexStyles?.set(id, css);
          return drawn ? [pane] : [];
        });
      }
      if (order) children.sort((a, b) => rank(a.id) - rank(b.id));
      const sticky = base ? base.sticky : latest.current.sticky;
      return {
        visible,
        members,
        frame,
        scroller,
        previewed,
        elements,
        base,
        children,
        sticky,
        flexPanes,
        flexStyles,
        quarter,
        oblique,
      };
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
        const stack = arrangement();
        if (!el || latest.current.isFlow || stack?.arranges !== 'stack') return false;
        const source = controller?.state()?.draggingId;
        const { visible, elements, previewed, children, frame, oblique, base } = samplePanes(
          el,
          source,
        );
        const members = stack.members(visible);
        const shown = children.filter(({ id }) => id !== source);
        const localPoint = base && oblique ? frame.toLayout(point) : undefined;
        const front = frontPane(
          shown,
          elements,
          point,
          previewed,
          undefined,
          undefined,
          localPoint,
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
        if (!el || !controller) return;
        const {
          axis: declaredAxis,
          isFlow,
          stackOnDrop,
          splitPreview,
          dropIntent,
          cellAt,
          requireCell,
        } = latest.current;
        const sourceId = controller.state()?.draggingId;
        const css = isFlow ? el.ownerDocument.defaultView?.getComputedStyle(el) : undefined;
        const {
          visible,
          members,
          frame,
          scroller,
          previewed,
          elements,
          base,
          children,
          sticky,
          flexPanes,
          flexStyles,
          quarter,
          oblique,
        } = samplePanes(el, sourceId, wrapsFlex(css));
        const hasSticky = !isFlow && sticky?.size;
        const stickyArrangement = hasSticky ? arrangement() : undefined;
        const gap = stickyArrangement?.options.gap;
        const stickyGap = typeof gap === 'number' ? Math.max(0, gap) : 0;
        const gapX = base?.gridFlow?.gapX ?? stickyGap;
        const gapY = base?.gridFlow?.gapY ?? stickyGap;
        let cell: LayoutDropCell | null | undefined = null;
        if (cellAt && sourceId !== undefined) {
          const local = frame.toLayout(point);
          const probe = base
            ? cellProbePoint(local, base, members, scroller, sourceId, gapX, gapY)
            : local;
          cell = cellAt(probe, sourceId);
        }
        // A custom hit-test decides what a cell, or the lack of one, means.
        if (cellAt && sourceId !== undefined && !dropIntent) {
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
        const filtered = children.filter(({ id }) => id !== sourceId);
        const arranged = isFlow ? undefined : hasSticky ? stickyArrangement : arrangement();
        const isRow = arranged?.arranges === 'row';
        const isPlacedGrid = arranged?.arranges === 'grid';
        const flowChildren =
          isFlow && !declaredAxis
            ? children.filter((pane) => pane.flowInline !== undefined)
            : children;
        const localRects =
          oblique && isFlow
            ? flowChildren.map((pane) => ({ rect: pane.layoutRect ?? pane.rect }))
            : quarter && isFlow
              ? flowChildren.map(({ rect }) => ({
                  rect: { ...rect, x: rect.y, y: rect.x, w: rect.h, h: rect.w },
                }))
              : flowChildren;
        const placedFlow = isPlacedGrid ? base?.gridFlow : undefined;
        const grid = placedFlow ?? gridFlow(css);
        const placedGap = isPlacedGrid
          ? (placedFlow?.gap ?? Number(arranged.options.gap ?? 0))
          : undefined;
        const loneInline = flowChildren.length === 1 && flowChildren[0]?.flowInline === true;
        const layoutAxis: 'x' | 'y' =
          declaredAxis ??
          (isFlow
            ? flowAxis(localRects, css, loneInline, grid)
            : isRow
              ? arranged.options.axis === 'y'
                ? 'y'
                : 'x'
              : placedFlow
                ? flowAxis(localRects, undefined, false, placedFlow)
                : isPlacedGrid && arranged.options.flow !== 'column'
                  ? 'x'
                  : 'y');
        const axis = quarter ? otherAxis(layoutAxis) : layoutAxis;
        const sign = (screenAxis: 'x' | 'y') => frameAxis(frame, screenAxis, quarter);
        const reflected = sign(axis) < 0;
        const mapped = [...filtered];
        const localPoint = base && oblique ? frame.toLayout(point) : undefined;
        // Strip children keep their DOM order through a raise, while layout
        // places them in the new order. Midpoint scanning needs that order.
        if (
          isRow &&
          !isFlow &&
          !mapped.some(({ id }) => sticky?.get(id as NodeId)?.[layoutAxis] !== undefined)
        ) {
          if (localPoint)
            mapped.sort((a, b) => a.layoutRect![layoutAxis] - b.layoutRect![layoutAxis]);
          else mapped.sort((a, b) => (a.rect[axis] - b.rect[axis]) * (reflected ? -1 : 1));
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
        const source =
          sourceId !== undefined && latest.current.wrapInsert
            ? store.truth.getNode(sourceId)
            : undefined;
        const wrapInsert = Boolean(
          source &&
            source.membership?.parentId !== parentId &&
            insertDropWrap(
              store.truth.getNode(parentId)?.container?.config,
              source.container?.strategyId,
            ),
        );
        const options = {
          ...(stackOnDrop ? { stack: true } : {}),
          ...(splitOnDrop ? { split: true } : {}),
          ...(wrapInsert ? { wrapInsert: true } : {}),
        };
        const custom = dropIntent !== undefined && sourceId !== undefined;
        const heldPanes = !isFlow && sticky?.size ? sticky : undefined;
        const hit = frontPane(
          children,
          elements,
          point,
          previewed,
          heldPanes,
          sourceId,
          localPoint,
        );
        const front = hit?.id === sourceId ? undefined : hit;
        const onSticky = front !== undefined && heldPanes?.has(front.id as NodeId) === true;
        const gutter =
          !front &&
          heldPanes &&
          (hit
            ? stickySlot(heldPanes, hit.id)
            : stickyGutterAt(
                children,
                heldPanes,
                point,
                quarter,
                (quarter ? gapY : gapX) * Math.abs(sign('x')),
                (quarter ? gapX : gapY) * Math.abs(sign('y')),
              ));
        const tiled = isRow || isPlacedGrid ? arranged.members(visible) : undefined;
        const atSeam = ({ id, rect, layoutRect, flowInline }: DropChild) =>
          (!isFlow || flowInline !== undefined) &&
          (!tiled || tiled.has(id)) &&
          (onSticky
            ? id === front?.id
            : !front ||
              !heldPanes?.has(id as NodeId) ||
              !(localPoint && layoutRect
                ? containsPoint(layoutRect, localPoint)
                : containsPoint(rect, point)));
        const scoped = isFlow || tiled || (heldPanes && front);
        const targetRects = scoped ? mapped.filter(atSeam) : mapped;
        const heldAcross = otherAxis(layoutAxis);
        const flow =
          isFlow || isPlacedGrid
            ? flowDirection(el, css, placedGap, layoutAxis, axis, sign, grid)
            : undefined;
        const layer =
          front || gutter || !isPlacedGrid || !sticky?.size
            ? targetRects
            : targetRects.filter(({ id }) => sticky.get(id as NodeId)?.[heldAcross] === undefined);
        /** The seam in `mapped` beside the same pane as `seam` in `panes`. */
        const seamAmongMapped = (panes: readonly DropChild[], seam: number): number => {
          const next = panes[seam];
          return next ? mapped.indexOf(next) : mapped.indexOf(panes[seam - 1]!) + 1;
        };
        const localFlow =
          flow && oblique
            ? flowDirection(el, css, placedGap, layoutAxis, layoutAxis, () => 1, grid)
            : undefined;
        const localFlowPoint = localFlow ? (localPoint ?? frame.toLayout(point)) : undefined;
        const lines =
          flow && css && flexPanes && flexStyles
            ? flexLines(
                [...flexPanes.values()],
                el,
                css,
                localFlow ? layoutAxis : axis,
                layoutAxis,
                localFlow ? 1 : sign(axis),
                (localFlow ?? flow).descending,
                flexStyles,
                localFlow ? layoutPaneRect : undefined,
              )
            : undefined;
        let gridLine: GridLine | undefined;
        if (placedFlow) {
          const track = layoutAxis === 'x' ? 'row' : 'col';
          gridLine = (reference) => {
            const start = placedFlow.cells.get(reference.id)?.[track];
            return start === undefined
              ? undefined
              : (pane) => placedFlow.cells.get(pane.id)?.[track] === start;
          };
        } else if (grid && css) {
          gridLine = cssGridLine(el, css, layoutAxis, (pane) => {
            if (pane.layoutRect) return pane.layoutRect;
            const { rect } = pane;
            const first = frame.toLayout(rect);
            const last = frame.toLayout({ ...rect, x: rect.x + rect.w, y: rect.y + rect.h });
            return {
              x: Math.min(first.x, last.x),
              y: Math.min(first.y, last.y),
              w: Math.abs(last.x - first.x),
              h: Math.abs(last.y - first.y),
              z: rect.z,
            };
          });
        }
        const resolve = (bands?: DropBands): DropIntent => {
          const tuning = { ...options, ...bands };
          const band =
            front && (tuning.stack || tuning.split || tuning.wrapInsert)
              ? intentInPane(
                  localPoint && front.layoutRect ? { id: front.id, rect: front.layoutRect } : front,
                  localPoint ?? point,
                  localPoint ? layoutAxis : axis,
                  {
                    ...tuning,
                    descending: localPoint
                      ? (localFlow?.descending ?? false)
                      : (flow?.descending ?? reflected),
                  },
                  0,
                )
              : undefined;
          if (band?.kind === 'split' || band?.kind === 'stack') {
            if (localPoint && band.kind === 'split') (band as SplitIntent)[LOCAL_SPLIT] = true;
            return band;
          }
          // The frozen track owns its gutter even when scrolling cells are
          // underneath it. A source that occupies the anchor keeps its seam.
          if (isPlacedGrid && gutter) {
            const anchor = members.indexOf(gutter.before as NodeId);
            if (anchor >= 0) {
              const sourceIndex = members.indexOf(sourceId as NodeId);
              const direction = localFlow ?? flow;
              const reversed =
                gutter.held === layoutAxis ? direction?.backwards : direction?.descending;
              const index =
                anchor +
                (anchor === sourceIndex || reversed ? 0 : 1) -
                (sourceIndex >= 0 && sourceIndex < anchor ? 1 : 0);
              return { kind: 'insert', index };
            }
          }
          let seam: number;
          if (flow && !onSticky) {
            const under = front && layer.includes(front) ? front : undefined;
            seam =
              layer.length > 0
                ? seamAmongMapped(
                    layer,
                    localFlow && localFlowPoint
                      ? seamInLines(
                          layer,
                          under,
                          localFlowPoint,
                          layoutAxis,
                          localFlow,
                          layoutPaneRect,
                          lines,
                          gridLine,
                        )
                      : seamInLines(layer, under, point, axis, flow, undefined, lines, gridLine),
                  )
                : seamAmongMapped(targetRects, targetRects.length);
          } else if (localPoint) {
            const slot = targetRects.findIndex(({ layoutRect }) => {
              const rect = layoutRect!;
              return (
                localPoint[layoutAxis] <
                rect[layoutAxis] + (layoutAxis === 'x' ? rect.w : rect.h) / 2
              );
            });
            seam = seamAmongMapped(targetRects, slot < 0 ? targetRects.length : slot);
          } else if (front && band?.kind === 'insert' && targetRects.includes(front)) {
            seam = seamAmongMapped(targetRects, targetRects.indexOf(front) + band.index);
          } else {
            const intent = resolveDropIntent(targetRects, point, axis, { descending: reflected });
            if (intent.kind !== 'insert') return intent;
            seam = seamAmongMapped(targetRects, intent.index);
          }
          const index = visibleIndex(seam);
          return {
            kind: 'insert',
            index,
            ...(band?.kind === 'insert' && band[WRAPPED_INSERT_EDGE]
              ? { [WRAPPED_INSERT_EDGE]: true }
              : {}),
          };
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
        const {
          [SPLIT_PREVIEW]: _mode,
          [LOCAL_SPLIT]: localSplit,
          ...split
        } = intent as SplitIntent;
        return {
          ...split,
          axis: !localSplit && quarter ? otherAxis(intent.axis) : intent.axis,
          edge: !localSplit && sign(intent.axis) < 0 ? opposite(intent.edge) : intent.edge,
          [SPLIT_PREVIEW]: splitPreview ?? 'layout',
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
