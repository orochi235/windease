import { type RefObject, useCallback, useContext } from 'react';
import type { AcceptPolicy, Point } from '../../dnd/DragEngine/index.js';
import { type DropIntent, resolveDropIntent } from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import {
  axisFromRects,
  childElementsForContainer,
  childRectsForContainer,
} from '../../dnd/insertionIndex.js';
import { visibleSeamOf } from '../../dnd/seamIndex.js';
import { type NodeId, type Rect, type StickyInset, trace } from '../../index.js';
import { elementScale, layoutContentPointIn } from '../../view-dom.js';
import { useStore } from '../Provider.js';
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
  /** This container's own main axis — a split runs across it. */
  axis: 'x' | 'y';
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
  /** The empty cell under a point in the container's layout pixels, for
   *  `drop.cell`. A free cell under the cursor wins over an index. */
  cellAt?:
    | ((point: Point, sourceId: NodeId) => { col: number; row: number } | undefined)
    | undefined;
  /** The ref to the element that scrolls this container's content. A ref, not
   *  an element: `.current` is null on the first render and the effect must
   *  read it when it runs. */
  scrollRef?: RefObject<Element | null> | undefined;
  acceptPolicy?: AcceptPolicy | undefined;
  sticky?: ReadonlyMap<NodeId, StickyInset> | undefined;
  /** Ramp shape for edge scrolling. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions | undefined;
}

function measuredChild(element: Element, readDepth: boolean): Rect {
  const { left: x, top: y, width: w, height: h } = element.getBoundingClientRect();
  if (!readDepth) return { x, y, w, h, z: 0 };
  const placementBox = element.parentElement?.closest('[data-placement-box]');
  const depthElement =
    placementBox?.getAttribute('data-placement-box') === element.getAttribute('data-node')
      ? (placementBox ?? element)
      : element;
  const z = Number(element.ownerDocument.defaultView?.getComputedStyle(depthElement).zIndex);
  return { x, y, w, h, z: Number.isFinite(z) ? z : 0 };
}

/** A wrapped CSS layout inserts within the row or column under the pointer. */
function flowDropIntent(
  el: Element,
  children: readonly { id: string; rect: Rect }[],
  rects: readonly { id: string; rect: Rect }[],
  point: Point,
  axis: 'x' | 'y',
  options: { stack?: boolean; split?: boolean },
): DropIntent {
  const across = axis === 'x' ? 'y' : 'x';
  const extent = axis === 'x' ? 'h' : 'w';
  const onTrack = ({ rect }: { rect: Rect }) =>
    point[across] >= rect[across] && point[across] <= rect[across] + rect[extent];
  const row = children
    .map((child, index) => ({ child, index }))
    .filter(({ child }) => onTrack(child));
  if (row.length === 0) {
    // Between wrapped tracks the seam follows the cross axis. Use the first
    // pane on the next track in DOM order, including under wrap-reverse.
    const first = children[0]?.rect[across];
    const last = children.at(-1)?.rect[across];
    const backwards = first !== undefined && last !== undefined && first > last;
    const next = children.findIndex(({ rect }) =>
      backwards ? rect[across] + rect[extent] < point[across] : rect[across] > point[across],
    );
    return { kind: 'insert', index: next < 0 ? children.length : next };
  }
  // Keep the source in this inference: during a two-pane reorder the row to
  // resolve contains only the remaining pane, whose rect cannot tell direction.
  const track = rects.filter(onTrack);
  const start = track[0]?.rect[axis];
  const finish = track.at(-1)?.rect[axis];
  let descending = start !== undefined && finish !== undefined && start > finish;
  if (start === finish) {
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    const rtl = axis === 'x' && css?.direction === 'rtl';
    const reversed = css?.flexDirection === (axis === 'x' ? 'row-reverse' : 'column-reverse');
    descending = rtl !== reversed;
  }
  const selected = row.map(({ child }) => child);
  const mainExtent = axis === 'x' ? 'w' : 'h';
  const read = descending
    ? selected.map(({ id, rect }) => ({
        id,
        rect: { ...rect, [axis]: -rect[axis] - rect[mainExtent] },
      }))
    : selected;
  const intent = resolveDropIntent(
    read,
    descending ? { ...point, [axis]: -point[axis] } : point,
    axis,
    options,
  );
  if (intent.kind !== 'insert') return intent;
  return { kind: 'insert', index: row[intent.index]?.index ?? row[row.length - 1]!.index + 1 };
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
  const latest = useCommittedOptions(opts);
  const hasPolicy = opts.acceptPolicy !== undefined;
  const splits = splitOnDrop === true || opts.dropIntent !== undefined;
  const hasScroll = opts.scrollRef !== undefined;
  const controller = useContext(DragContext);
  const store = useStore();
  const register = useCallback(
    (el: Element) => {
      if (enabled === false) return;
      if (!controller) return;
      let original:
        | { anchor: Point; scale: Point; children: { id: string; rect: Rect }[] }
        | undefined;
      const scrollElement = () => latest.current.scrollRef?.current ?? null;
      return controller.registerDropTarget(parentId, el, {
        ...(hasScroll ? { scrollEl: scrollElement } : {}),
        ...(hasPolicy ? { acceptPolicy: (details) => latest.current.acceptPolicy?.(details) } : {}),
        get edgeScroll() {
          return latest.current.edgeScroll;
        },
        ...(splits ? { splits: true } : {}),
        // Over its shown pane, rather than its tab band, a stack lets an
        // enclosing split claim the drop. Other containers keep their seams.
        cedes: (point) =>
          latest.current.strategyId === 'stack' &&
          !latest.current.isFlow &&
          !splits &&
          childRectsForContainer(el).some(
            ({ rect: r }) =>
              point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom,
          ),
        getDropIntent: (point) => {
          const {
            axis: declaredAxis,
            strategyId,
            isFlow,
            stackOnDrop,
            dropIntent,
            cellAt,
            sticky,
            flowOrder,
          } = latest.current;
          const box = el.getBoundingClientRect();
          const scale = elementScale(el);
          const anchor = {
            x: box.left - (el.scrollLeft ?? 0) * scale.x,
            y: box.top - (el.scrollTop ?? 0) * scale.y,
          };
          const displaced =
            el.getAttribute('data-preview') === 'true' ||
            el.getAttribute('data-split-preview') === 'true';
          if (!displaced || !original) {
            original = {
              anchor,
              scale,
              children: childElementsForContainer(el).map(({ id, element }) => ({
                id,
                rect: measuredChild(element, stackOnDrop === true || splits),
              })),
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
          const measured = transformed
            ? original.children.map(({ id, rect }) => {
                const live = liveSticky?.get(id);
                const inset = sticky?.get(id as NodeId);
                return {
                  id,
                  rect: {
                    ...rect,
                    x:
                      live && inset?.x !== undefined
                        ? live.x
                        : anchor.x + (rect.x - baseline.x) * scaleX,
                    y:
                      live && inset?.y !== undefined
                        ? live.y
                        : anchor.y + (rect.y - baseline.y) * scaleY,
                    w: rect.w * scaleX,
                    h: rect.h * scaleY,
                  },
                };
              })
            : original.children;
          const rects = flowOrder
            ? [...measured].sort(
                (a, b) =>
                  (flowOrder.get(a.id as NodeId) ?? Infinity) -
                  (flowOrder.get(b.id as NodeId) ?? Infinity),
              )
            : measured;
          // Skip the source itself for same-parent previews.
          const sourceId = controller.state()?.draggingId;
          if (cellAt && sourceId && !dropIntent) {
            const cell = cellAt(layoutContentPointIn(point, el), sourceId);
            if (cell) return { kind: 'cell', cell };
          }
          const filtered = sourceId ? rects.filter((r) => r.id !== sourceId) : rects;
          // A flow container has no strategy to infer an axis from and no reason
          // to have set one, so read it off the arrangement CSS produced.
          const axis: 'x' | 'y' =
            declaredAxis ?? (isFlow ? axisFromRects(rects) : strategyId === 'strip' ? 'x' : 'y');
          const mapped = [...filtered];
          // Strip children keep their DOM order through a raise, while layout
          // places them in the new order. Midpoint scanning needs that order.
          if (strategyId === 'strip' && !dropIntent) {
            mapped.sort((a, b) => a.rect[axis] - b.rect[axis]);
          }
          const drawn = mapped.map((r) => r.id);
          const visibleIndex = (seam: number): number => {
            const index = visibleSeamOf(store, parentId, sourceId, drawn, seam);
            if (index !== seam)
              trace('dnd', `drop ${parentId}: seam ${seam} among drawn → ${index} among visible`);
            return index;
          };
          if (dropIntent && sourceId) {
            return dropIntent({ rects: mapped, point, axis, sourceId, visibleIndex });
          }
          const options = {
            ...(stackOnDrop ? { stack: true } : {}),
            ...(splitOnDrop ? { split: true } : {}),
          };
          const intent = isFlow
            ? flowDropIntent(el, mapped, rects, point, axis, options)
            : resolveDropIntent(mapped, point, axis, options);
          if (intent.kind !== 'insert') return intent;
          const index = visibleIndex(intent.index);
          return index === intent.index ? intent : { ...intent, index };
        },
      });
    },
    [controller, store, parentId, enabled, splitOnDrop, splits, hasPolicy, hasScroll, latest],
  );
  useDropRegistration(ref, register);
}
