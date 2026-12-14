import { type RefObject, useCallback, useContext } from 'react';
import type { AcceptPolicy, Point } from '../../dnd/DragEngine/index.js';
import { type DropIntent, resolveDropIntent } from '../../dnd/dropIntent.js';
import type { EdgeScrollOptions } from '../../dnd/edgeScroll.js';
import { axisFromRects, childRectsForContainer } from '../../dnd/insertionIndex.js';
import { visibleSeamOf } from '../../dnd/seamIndex.js';
import { type NodeId, type Rect, trace } from '../../index.js';
import { elementScale, layoutPointIn } from '../../view-dom.js';
import { useStore } from '../Provider.js';
import { DragContext } from './DragProvider.js';
import { useDropRegistration } from './useDropTarget.js';

/** What a `dropIntent` callback is handed. The container has already measured
 *  and inferred the axis; the callback only decides what the drop means. */
export interface DropIntentContext {
  /** Direct children in DOM order, with the dragged node removed. A strategy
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
   *  (0 is before the first). The identity unless the strategy drew fewer
   *  children than are visible. */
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
  /** Ramp shape for edge scrolling. Inert without `scrollRef`. */
  edgeScroll?: EdgeScrollOptions | undefined;
}

/** `childRectsForContainer` reports DOMRects; the resolver takes plain bounds. */
function domRectToRect(r: DOMRect): Rect {
  return { x: r.left, y: r.top, z: 0, w: r.width, h: r.height };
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
  const {
    enabled,
    axis: declaredAxis,
    strategyId,
    isFlow,
    stackOnDrop,
    splitOnDrop,
    dropIntent,
    cellAt,
    scrollRef,
    acceptPolicy,
    edgeScroll,
  } = opts;
  const controller = useContext(DragContext);
  const store = useStore();
  const register = useCallback(
    (el: Element) => {
      if (enabled === false) return;
      if (!controller) return;
      const scroll = scrollRef?.current ?? null;
      let original: { anchor: Point; children: { id: string; rect: Rect }[] } | undefined;
      return controller.registerDropTarget(parentId, el, {
        scrollEl: scroll,
        ...(acceptPolicy ? { acceptPolicy } : {}),
        ...(edgeScroll ? { edgeScroll } : {}),
        ...(splitOnDrop ? { splits: true } : {}),
        // Over its shown pane, rather than its tab band, a stack lets an
        // enclosing split claim the drop. Other containers keep their seams.
        cedes: (point) =>
          strategyId === 'stack' &&
          !splitOnDrop &&
          childRectsForContainer(el).some(
            ({ rect: r }) =>
              point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom,
          ),
        getDropIntent: (point) => {
          const box = el.getBoundingClientRect();
          const localScroll = scroll === null || scroll === el;
          const scale = localScroll ? elementScale(el) : { x: 1, y: 1 };
          const anchor = {
            x: box.left - (localScroll ? (el.scrollLeft ?? 0) * scale.x : 0),
            y: box.top - (localScroll ? (el.scrollTop ?? 0) * scale.y : 0),
          };
          const displaced =
            el.getAttribute('data-preview') === 'true' ||
            el.getAttribute('data-split-preview') === 'true';
          if (!displaced || !original) {
            original = {
              anchor,
              children: childRectsForContainer(el).map((child) => ({
                id: child.id,
                rect: domRectToRect(child.rect),
              })),
            };
          }
          const dx = anchor.x - original.anchor.x;
          const dy = anchor.y - original.anchor.y;
          const rects =
            dx === 0 && dy === 0
              ? original.children
              : original.children.map(({ id, rect }) => ({
                  id,
                  rect: { ...rect, x: rect.x + dx, y: rect.y + dy },
                }));
          // Skip the source itself for same-parent previews.
          const sourceId = controller.state()?.draggingId;
          if (cellAt && sourceId && !dropIntent) {
            const cell = cellAt(layoutPointIn(point, el), sourceId);
            if (cell) return { kind: 'cell', cell };
          }
          const filtered = sourceId ? rects.filter((r) => r.id !== sourceId) : rects;
          // A flow container has no strategy to infer an axis from and no reason
          // to have set one, so read it off the arrangement CSS produced.
          const axis: 'x' | 'y' =
            declaredAxis ?? (isFlow ? axisFromRects(filtered) : strategyId === 'strip' ? 'x' : 'y');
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
          const intent = resolveDropIntent(mapped, point, axis, {
            ...(stackOnDrop ? { stack: true } : {}),
            ...(splitOnDrop ? { split: true } : {}),
          });
          if (intent.kind !== 'insert') return intent;
          const index = visibleIndex(intent.index);
          return index === intent.index ? intent : { ...intent, index };
        },
      });
    },
    [
      controller,
      store,
      parentId,
      enabled,
      declaredAxis,
      strategyId,
      isFlow,
      stackOnDrop,
      splitOnDrop,
      dropIntent,
      cellAt,
      scrollRef,
      acceptPolicy,
      edgeScroll,
    ],
  );
  useDropRegistration(ref, register);
}
