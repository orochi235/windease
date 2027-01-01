import { directChildMatcher } from '../../dnd/insertionIndex.js';
import { paneLayerAt } from '../../dnd/paneLayer.js';
import type { ChildPoints } from '../../drag-engine/types.js';
import { type ElementFrame, elementFrame, scrollClip, scrollOffset } from '../../element-frame.js';
import {
  type ContainerLayout,
  type NodeId,
  type Rect,
  restingPoint,
  shownRect,
  type VisibleRect,
} from '../../index.js';
import { type LayoutPoint, onScreen, type ScreenPoint, type ScreenRect } from '../../space.js';
import { visibleRect } from '../../view.js';
import type { DropChild } from './flowSeams.js';

export function unshiftedChildren(
  frame: ElementFrame,
  layout: ContainerLayout,
  order: readonly string[],
  scroller: Element,
  keepLocal = false,
): DropChild[] {
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  return order.flatMap((id) => {
    const shown = shownRect(live, id);
    if (!shown) return [];
    // A drop aims at the box reserved for a turned pane, not the one drawn in it.
    const { x, y, z, w, h } = shown;
    const rect = frame.toScreen({ x, y, z, w, h });
    return [keepLocal ? { id, rect, layoutRect: shown } : { id, rect }];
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
  const isDirectChild = directChildMatcher(container);
  for (const element of Array.from(marked)) {
    if (
      isDirectChild(element) ||
      element.parentElement?.closest('[data-node-container-root]') === container
    )
      return element;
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
export function childPointsIn(el: Element, base: ContainerLayout, scroller: Element): ChildPoints {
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
    if (sameBox(slot, rest) || !(rest.w > 0 && rest.h > 0)) return point;
    frame ??= elementFrame(el);
    const at = frame.toLayout(point);
    const sx = slot.w / rest.w;
    const sy = slot.h / rest.h;
    const dx = at.x - (rest.x + rest.w / 2);
    const dy = at.y - (rest.y + rest.h / 2);
    let offsetX = dx * sx;
    let offsetY = dy * sy;
    if (turn && !quarter && turn.deg % 180 !== 0 && sx !== sy) {
      const angle = (turn.deg * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const localX = (cos * dx + sin * dy) * sx;
      const localY = (cos * dy - sin * dx) * sy;
      offsetX = cos * localX - sin * localY;
      offsetY = sin * localX + cos * localY;
    }
    const { x, y } = frame.toScreen({
      x: slot.x + slot.w / 2 + offsetX,
      y: slot.y + slot.h / 2 + offsetY,
      z: 0,
      w: 0,
      h: 0,
    });
    return onScreen({ x, y });
  };
}

type Box = { x: number; y: number; w: number; h: number };

export function sameBox(a: Box, b: Box): boolean {
  return (['x', 'y', 'w', 'h'] as const).every((side) => Math.abs(a[side] - b[side]) < 0.5);
}

export function containsPoint(rect: ScreenRect, point: ScreenPoint): boolean;
export function containsPoint(rect: Rect, point: LayoutPoint): boolean;
export function containsPoint(rect: Rect | ScreenRect, point: LayoutPoint | ScreenPoint): boolean {
  return (
    rect.w > 0 &&
    rect.h > 0 &&
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}

export function cellProbePoint(
  point: LayoutPoint,
  layout: ContainerLayout,
  order: readonly NodeId[],
  scroller: Element,
  source: NodeId,
  gapX: number,
  gapY: number,
): LayoutPoint {
  if (!layout.sticky?.size) return point;
  const { placements, sticky } = layout;
  const live = { placements, sticky, visible: liveVisible(layout, scroller) };
  const panes = order.flatMap((id) => {
    const rect = shownRect(live, id);
    return rect ? [{ id, rect }] : [];
  });
  const layer = paneLayerAt(panes, layout.sticky, point, gapX, source, false, gapY);
  // The strategy counts a gutter as part of the cell before it, so the point moves with that pane.
  const held = layer && ('pane' in layer ? layer.pane : layer.before);
  return held === undefined ? point : restingPoint(live, held, point);
}
