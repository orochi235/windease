import { clipPathBounds } from './clip-path.js';
import {
  elementBorder,
  elementFrame,
  elementFrameWithBorder,
  holdingAncestors,
} from './element-frame.js';
import type { Rect } from './layout-types.js';
import { onScreen, type ScreenPoint, type ScreenRect } from './space.js';
import { trace } from './trace.js';
import {
  borderBoxSize,
  isOrdinaryInline,
  type LinearTransform,
  pointInElementBox,
  SVG_NS,
  svgBounds,
  svgLayoutExtent,
  svgStrokeBounds,
  viewBoxScale,
} from './view-dom.js';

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

/** A scrolling overflow value clips at the scrollport and ignores the clip margin. */
export function scrollsOverflow(style: CSSStyleDeclaration | undefined): boolean {
  return (
    /hidden|auto|scroll|overlay/.test(overflowOf(style, 'x')) ||
    /hidden|auto|scroll|overlay/.test(overflowOf(style, 'y'))
  );
}

/** The box a frame clips its overflow to, from its `overflow-clip-margin`. */
export function clipEdge(
  style: CSSStyleDeclaration | undefined,
  boxes: Readonly<Record<'border-box' | 'padding-box' | 'content-box', Box>>,
): Box {
  // A scroll container ignores the margin and clips at its padding edge.
  if (scrollsOverflow(style)) return boxes['padding-box'];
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
  const { clientLeft: x = 0, clientTop: y = 0, clientWidth, clientHeight } = element;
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
function shapeReference(name: string, style: CSSStyleDeclaration, w: number, h: number): Box {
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

/** Shape bounds in the border frame (or that frame projected to another coordinate system). */
export function shapeClipBounds(
  element: Element,
  style: CSSStyleDeclaration,
  project?: LinearTransform,
  fallback?: { w: number; h: number },
): Box | undefined {
  const viewport = element.namespaceURI === SVG_NS ? (element as SVGElement).ownerSVGElement : null;
  const graphic = viewport && svgBounds(element);
  if (viewport && graphic) {
    const nested = element.localName === 'svg';
    const reference = (name: string): Box => {
      if (name === 'view-box') {
        const viewBox = viewport.viewBox?.baseVal;
        const size = viewBox?.width && viewBox.height ? undefined : svgLayoutExtent(viewport);
        return {
          x: (size ? 0 : (viewBox?.x ?? 0)) - (nested ? 0 : graphic.x),
          y: (size ? 0 : (viewBox?.y ?? 0)) - (nested ? 0 : graphic.y),
          w: size?.w ?? viewBox?.width ?? 0,
          h: size?.h ?? viewBox?.height ?? 0,
        };
      }
      if (name === 'stroke-box' || name === 'border-box' || name === 'margin-box') {
        const stroke = svgStrokeBounds(element, style, graphic);
        return nested ? stroke : { ...stroke, x: stroke.x - graphic.x, y: stroke.y - graphic.y };
      }
      return {
        x: nested ? graphic.x : 0,
        y: nested ? graphic.y : 0,
        w: graphic.width,
        h: graphic.height,
      };
    };
    if (nested) {
      const svg = element as SVGSVGElement;
      const viewportSize = elementBorder(svg).size();
      const scale = viewBoxScale(svg, viewportSize);
      const view = svg.viewBox?.baseVal;
      const align = /x(Min|Mid|Max)Y(Min|Mid|Max)/.exec(
        svg.getAttribute('preserveAspectRatio') ?? '',
      );
      const fraction = (axis: string | undefined) =>
        axis === 'Min' ? 0 : axis === 'Max' ? 1 : 0.5;
      const x = view?.width
        ? (viewportSize.w - view.width * scale.x) * fraction(align?.[1]) - view.x * scale.x
        : 0;
      const y = view?.height
        ? (viewportSize.h - view.height * scale.y) * fraction(align?.[2]) - view.y * scale.y
        : 0;
      const { a, b, c, d } = project ?? { a: 1, b: 0, c: 0, d: 1 };
      const box = clipPathBounds(style.clipPath, reference, {
        a: a * scale.x,
        b: b * scale.x,
        c: c * scale.y,
        d: d * scale.y,
      });
      if (!box) return;
      return { ...box, x: box.x + a * x + c * y, y: box.y + b * x + d * y };
    } else return clipPathBounds(style.clipPath, reference, project);
  }
  const { w, h } = borderBoxSize(element);
  return clipPathBounds(
    style.clipPath,
    (name) => shapeReference(name, style, w || fallback?.w || 0, h || fallback?.h || 0),
    project,
  );
}

/** A clip-path applies to every descendant of the box, including escaped positioning. */
function clipsByShape(point: ScreenPoint, parent: Element, style: CSSStyleDeclaration): boolean {
  const box = shapeClipBounds(parent, style);
  if (box) {
    const frame = elementFrameWithBorder(parent);
    if (outside(frame.within(point), box)) return true;
    const { a, b, c, d } = frame.borderMatrix;
    if (b === 0 && c === 0) return false;
    const screen = shapeClipBounds(parent, style, { a, b, c, d });
    return (
      !!screen && outside({ x: point.x - frame.origin.x, y: point.y - frame.origin.y }, screen)
    );
  }
  trace('workspace', 'Cannot resolve a pointer clip-path', { parent, clipPath: style.clipPath });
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
): { padding: Box; edge: Box } {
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
    padding,
    edge: clipEdge(style, {
      'border-box': { x: 0, y: 0, w, h },
      'padding-box': padding,
      'content-box': content,
    }),
  };
}

/** Whether this physical axis scrolls from zero toward a negative offset. */
export function scrollAxisReversed(
  style: CSSStyleDeclaration | undefined,
  axis: 'x' | 'y',
): boolean {
  const writing = style?.writingMode ?? '';
  const vertical = /^(vertical|sideways)-/.test(writing);
  const inline = axis === (vertical ? 'y' : 'x');
  const writingReversed = inline
    ? (style?.direction === 'rtl') !== (writing === 'sideways-lr')
    : axis === 'x' && writing.endsWith('-rl');
  const flex = style?.display === 'flex' || style?.display === 'inline-flex' ? style : undefined;
  if (!flex) return writingReversed;
  const mainAxis =
    inline === (flex.flexDirection !== 'column' && flex.flexDirection !== 'column-reverse');
  const flexReversed = mainAxis
    ? flex.flexDirection === 'row-reverse' || flex.flexDirection === 'column-reverse'
    : flex.flexWrap === 'wrap-reverse';
  return writingReversed !== flexReversed;
}

/** Axes constrained by overflow or paint containment on an eligible ancestor. */
export function overflowClipAxes(style: CSSStyleDeclaration | undefined) {
  const paint = containsPaint(style);
  return {
    x: paint || overflowOf(style, 'x') !== 'visible',
    y: paint || overflowOf(style, 'y') !== 'visible',
  };
}

/** Whether `parent` cuts off what it holds at the point. */
function clipsAway(point: ScreenPoint, parent: Element, style: CSSStyleDeclaration): boolean {
  const { x: clipX, y: clipY } = overflowClipAxes(style);
  if (!clipX && !clipY) return false;
  const { edge } = clippingBoxes(parent, style, clippingBorderSize(parent));
  return outside(elementFrame(parent).within(point), edge, clipX, clipY);
}

/** Whether overflow on this holding ancestor can affect the drawn element. */
export function ancestorClipsOverflow(
  element: Element,
  style: CSSStyleDeclaration,
  doc: Document,
  view: Window,
): boolean {
  return (
    style.display !== 'contents' &&
    element !== doc.documentElement &&
    (element !== doc.body || bodyClips(element, style, view)) &&
    !isOrdinaryInline(element, style)
  );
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
    const overflow = !aboveTopLayer && holds && ancestorClipsOverflow(element, style, doc, view);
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
