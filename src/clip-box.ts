import { clipPathBounds } from './clip-path.js';
import { elementBorder, elementFrame, holdingAncestors } from './element-frame.js';
import type { Rect } from './layout-types.js';
import { onScreen, type ScreenPoint, type ScreenRect } from './space.js';
import { trace } from './trace.js';
import { borderBoxSize, isOrdinaryInline, pointInElementBox, SVG_NS } from './view-dom.js';

type Box = Pick<Rect, 'x' | 'y' | 'w' | 'h'>;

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
    containsPaint(style) || Boolean(style.contain && style.contain !== 'none');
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

/** @internal The document's visible area without its classic scrollbars, ignoring pinch zoom. */
export function documentViewport(document: Document | undefined): ScreenRect | undefined {
  const view = document?.defaultView;
  const root = document?.compatMode === 'BackCompat' ? document.body : document?.documentElement;
  const w = root?.clientWidth || view?.innerWidth;
  const h = root?.clientHeight || view?.innerHeight;
  return w && h ? onScreen({ x: 0, y: 0, z: 0, w, h }) : undefined;
}

const px = (value: string | undefined) => Number.parseFloat(value ?? '') || 0;

export function paddingClipBox(
  element: Element,
  style: CSSStyleDeclaration | undefined,
  w: number,
  h: number,
): Box {
  const { clientLeft: x, clientTop: y, clientWidth, clientHeight } = element;
  // A laid-out scrollport can be zero on either axis.
  const measured =
    (clientWidth === 0 || clientHeight === 0) &&
    (element.scrollWidth > 0 || element.scrollHeight > 0 || element.getClientRects().length > 0);
  return {
    x,
    y,
    w: measured ? clientWidth : clientWidth || Math.max(0, w - x - px(style?.borderRightWidth)),
    h: measured ? clientHeight : clientHeight || Math.max(0, h - y - px(style?.borderBottomWidth)),
  };
}

function outside(at: { x: number; y: number }, box: Box, x = true, y = true): boolean {
  return (
    (x && (at.x < box.x || at.x >= box.x + box.w)) || (y && (at.y < box.y || at.y >= box.y + box.h))
  );
}

/** A basic shape's CSS reference box in its own border frame. */
export function shapeReference(
  name: string,
  style: CSSStyleDeclaration,
  w: number,
  h: number,
): Box {
  if (name === 'margin-box') {
    const x = -px(style.marginLeft);
    const y = -px(style.marginTop);
    return {
      x,
      y,
      w: Math.max(0, w - x + px(style.marginRight)),
      h: Math.max(0, h - y + px(style.marginBottom)),
    };
  }
  const content = name === 'content-box' || name === 'fill-box';
  if (!content && name !== 'padding-box') return { x: 0, y: 0, w, h };
  const x = px(style.borderLeftWidth) + (content ? px(style.paddingLeft) : 0);
  const y = px(style.borderTopWidth) + (content ? px(style.paddingTop) : 0);
  return {
    x,
    y,
    w: Math.max(0, w - x - px(style.borderRightWidth) - (content ? px(style.paddingRight) : 0)),
    h: Math.max(0, h - y - px(style.borderBottomWidth) - (content ? px(style.paddingBottom) : 0)),
  };
}

/** A clip-path applies to every descendant of the box, including escaped positioning. */
function clipsByShape(point: ScreenPoint, parent: Element, style: CSSStyleDeclaration): boolean {
  const { clipPath } = style;
  if (!clipPath || clipPath === 'none') return false;
  const { w, h } = borderBoxSize(parent);
  const box = clipPathBounds(clipPath, (name) => shapeReference(name, style, w, h));
  if (box) return outside(elementFrame(parent).within(point), box);
  trace('workspace', 'Cannot resolve a pointer clip-path', { parent, clipPath });
  return false;
}

/** Border dimensions at the scale of the viewport itself, before its viewBox. */
export function clippingBorderSize(parent: Element): { w: number; h: number } {
  return parent.namespaceURI === SVG_NS && parent.localName === 'svg'
    ? elementBorder(parent).size()
    : borderBoxSize(parent);
}

export function clippingBoxes(
  parent: Element,
  style: CSSStyleDeclaration | undefined,
  { w, h }: { w: number; h: number },
): { content: Box; edge: Box } {
  const nested =
    parent.namespaceURI === SVG_NS &&
    parent.localName === 'svg' &&
    parent.parentElement?.namespaceURI === SVG_NS &&
    parent.parentElement.localName !== 'foreignObject';
  const padding = nested ? { x: 0, y: 0, w, h } : paddingClipBox(parent, style, w, h);
  const left = px(style?.paddingLeft);
  const top = px(style?.paddingTop);
  const content = {
    x: padding.x + left,
    y: padding.y + top,
    w: Math.max(0, padding.w - left - px(style?.paddingRight)),
    h: Math.max(0, padding.h - top - px(style?.paddingBottom)),
  };
  return {
    content,
    edge: clipEdge(style, {
      'border-box': { x: 0, y: 0, w, h },
      'padding-box': padding,
      'content-box': content,
    }),
  };
}

/** Whether `parent` cuts off what it holds at the point. */
function clipsAway(point: ScreenPoint, parent: Element, style: CSSStyleDeclaration): boolean {
  const paint = containsPaint(style);
  const clipX = paint || overflowOf(style, 'x') !== 'visible';
  const clipY = paint || overflowOf(style, 'y') !== 'visible';
  if (!clipX && !clipY) return false;
  const { edge } = clippingBoxes(parent, style, clippingBorderSize(parent));
  return outside(elementFrame(parent).within(point), edge, clipX, clipY);
}

/** Which boxes can clip this element, from its own shape up through its ancestors. */
export function* visibleClips(el: Element, ownStyle: CSSStyleDeclaration) {
  const doc = el.ownerDocument;
  const view = doc.defaultView;
  if (!view) return;
  yield {
    element: el,
    style: ownStyle,
    hidden:
      ownStyle.display === 'none' ||
      ownStyle.visibility === 'hidden' ||
      ownStyle.visibility === 'collapse',
    shape:
      ownStyle.display !== 'contents' && Boolean(ownStyle.clipPath && ownStyle.clipPath !== 'none'),
    overflow: false,
  };
  for (const { element, style, holds, aboveTopLayer } of holdingAncestors(el, ownStyle)) {
    const hidden = style.display === 'none' || style.contentVisibility === 'hidden';
    const shape = !aboveTopLayer && style.display !== 'contents';
    const overflow =
      shape &&
      holds &&
      element !== doc.documentElement &&
      (element !== doc.body || bodyClips(element, style, view)) &&
      !isOrdinaryInline(element, style);
    yield {
      element,
      style,
      hidden,
      shape: shape && Boolean(style.clipPath && style.clipPath !== 'none'),
      overflow,
    };
  }
}

/** A screen hit within the part of `el` that CSS leaves visible. */
export function pointInVisibleBox(point: ScreenPoint, el: Element): boolean {
  if (!pointInElementBox(point, el)) return false;
  const doc = el.ownerDocument;
  const view = doc?.defaultView;
  if (!view) return true;
  const viewport = documentViewport(doc);
  if (viewport && outside(point, viewport)) return false;
  for (const { element, style, hidden, shape, overflow } of visibleClips(
    el,
    view.getComputedStyle(el),
  )) {
    if (hidden || (shape && clipsByShape(point, element, style))) return false;
    if (overflow && clipsAway(point, element, style)) return false;
  }
  return true;
}
