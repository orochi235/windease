import { elementFrame, holdingAncestors } from './element-frame.js';
import type { Rect } from './layout-types.js';
import type { ScreenPoint } from './space.js';
import { borderBoxSize, isOrdinaryInline, pointInElementBox } from './view-dom.js';

type Box = Omit<Rect, 'z'>;

/** Whether an element clips everything in it at its padding edge, whatever its overflow. */
export function containsPaint(style: CSSStyleDeclaration | undefined): boolean {
  return (
    /\b(?:paint|strict|content)\b/.test(style?.contain ?? '') ||
    style?.contentVisibility === 'auto' ||
    style?.contentVisibility === 'hidden'
  );
}

export function overflowOf(style: CSSStyleDeclaration | undefined, axis: 'x' | 'y'): string {
  return (axis === 'x' ? style?.overflowX : style?.overflowY) || style?.overflow || 'visible';
}

/** CSS propagates body overflow to the viewport when the root leaves it visible. */
export function bodyClips(element: Element, bodyStyle: CSSStyleDeclaration, view: Window): boolean {
  const root = element.ownerDocument.documentElement;
  if (!root) return true;
  const rootStyle = view.getComputedStyle(root);
  const contained = (style: CSSStyleDeclaration) =>
    Boolean(style.contain && style.contain !== 'none');
  return (
    contained(rootStyle) ||
    contained(bodyStyle) ||
    overflowOf(rootStyle, 'x') !== 'visible' ||
    overflowOf(rootStyle, 'y') !== 'visible'
  );
}

/** The box a frame clips its overflow to, from its `overflow-clip-margin`. */
export function clipEdge(
  style: CSSStyleDeclaration | undefined,
  boxes: Readonly<Record<'border-box' | 'padding-box' | 'content-box', Box>>,
): Box {
  // A scroll container ignores the margin and clips at its padding edge.
  if (
    /hidden|auto|scroll|overlay/.test(`${style?.overflowX} ${style?.overflowY} ${style?.overflow}`)
  )
    return boxes['padding-box'];
  let edge = boxes['padding-box'];
  let margin = 0;
  for (const part of (style?.getPropertyValue?.('overflow-clip-margin') ?? '').split(/\s+/)) {
    if (part in boxes) edge = boxes[part as keyof typeof boxes];
    else margin = Number.parseFloat(part) || margin;
  }
  return {
    x: edge.x - margin,
    y: edge.y - margin,
    w: edge.w + 2 * margin,
    h: edge.h + 2 * margin,
  };
}

/** Whether `parent` cuts off what it holds at the point. */
function clipsAway(point: ScreenPoint, parent: HTMLElement, style: CSSStyleDeclaration): boolean {
  const paint = containsPaint(style);
  const clipX = paint || overflowOf(style, 'x') !== 'visible';
  const clipY = paint || overflowOf(style, 'y') !== 'visible';
  if (!clipX && !clipY) return false;
  const px = (value: string) => Number.parseFloat(value) || 0;
  const { w, h } = borderBoxSize(parent);
  const { clientLeft: x, clientTop: y, clientWidth, clientHeight } = parent;
  const padding = {
    x,
    y,
    w: clientWidth || Math.max(0, w - x - px(style.borderRightWidth)),
    h: clientHeight || Math.max(0, h - y - px(style.borderBottomWidth)),
  };
  const left = px(style.paddingLeft);
  const top = px(style.paddingTop);
  const edge = clipEdge(style, {
    'border-box': { x: 0, y: 0, w, h },
    'padding-box': padding,
    'content-box': {
      x: x + left,
      y: y + top,
      w: Math.max(0, padding.w - left - px(style.paddingRight)),
      h: Math.max(0, padding.h - top - px(style.paddingBottom)),
    },
  });
  // In the parent's own frame, so a turned one clips along its drawn edges.
  const at = elementFrame(parent).within(point);
  return (
    (clipX && (at.x < edge.x || at.x >= edge.x + edge.w)) ||
    (clipY && (at.y < edge.y || at.y >= edge.y + edge.h))
  );
}

/** A screen hit within the part of `el`'s border box its ancestors leave visible. What is drawn
 *  over it does not count. */
export function pointInVisibleBox(point: ScreenPoint, el: Element): boolean {
  if (!pointInElementBox(point, el)) return false;
  const doc = el.ownerDocument;
  const view = doc?.defaultView;
  if (!view) return true;
  for (const { element, style, holds } of holdingAncestors(el)) {
    if (!holds || !(element instanceof view.HTMLElement)) continue;
    // The page's own overflow clips at the viewport.
    if (element === doc.documentElement || element === doc.scrollingElement) continue;
    if (element === doc.body && !bodyClips(element, style, view)) continue;
    if (isOrdinaryInline(element, style)) continue;
    if (clipsAway(point, element, style)) return false;
  }
  return true;
}
