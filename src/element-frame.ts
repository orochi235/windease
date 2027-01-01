import type { PlacedRect, Rect, Size } from './layout-types.js';
import {
  type LayoutDelta,
  type LayoutPoint,
  onScreen,
  onScreenDelta,
  type ScreenDelta,
  type ScreenPoint,
  type ScreenRect,
  type ScrollOffset,
} from './space.js';
import { type AxisScale, toLayoutDelta, toLocalPoint } from './view.js';
import {
  clientArea,
  composedParent,
  cssBoxTransform,
  type ElementTransform,
  elementFragments,
  establishesPositionedBlock,
  fragmentBoxSizes,
  inverseFrame,
  isTopLayer,
  type LinearTransform,
  linearTransform,
  measuredScale,
  ownBox,
  svgTransform,
  transformedBounds,
  transformedPlacementBounds,
  viewportParent,
} from './view-dom.js';

/**
 * One measurement of an element, and every conversion between the screen and
 * the layout space of its scrolled content. It is a snapshot: measure again
 * after the element moves, resizes, or scrolls.
 */
export interface ElementFrame {
  /** The border box. */
  readonly box: ScreenRect;
  /** The box inside the border and any scrollbars. */
  readonly client: ScreenRect;
  /** Screen pixels per layout pixel, negative on a reflected axis. Meaningless
   *  for a rotated element; use the conversions. */
  readonly scale: AxisScale;
  /** Where the border box's own top left corner falls, which a mirrored or turned element moves. */
  readonly origin: ScreenPoint;
  /** The actual scroll offset. The page scroller's offset is already reflected in its box. */
  readonly scroll: ScrollOffset;
  /** How layout axes turn and stretch on screen: (1, 0) goes to (a, b), and (0, 1) to (c, d). */
  readonly matrix: LinearTransform;
  toLayout(point: ScreenPoint): LayoutPoint;
  /** The point measured from the corner of the border box, whatever is scrolled inside it. */
  within(point: ScreenPoint): LayoutPoint;
  toLayoutDelta(delta: ScreenDelta): LayoutDelta;
  /** A descendant's own box before its transform flattens it to screen bounds. */
  rectOf(child: Element): Rect;
  /** The screen bounds of the box a placement is drawn at, its turn included. */
  toScreen(rect: PlacedRect, own?: ElementTransform): ScreenRect;
}

/** Map a screen arrow into the layout axis it most directly moves along. */
export function layoutArrow(
  key: string,
  frame: () => Pick<ElementFrame, 'toLayoutDelta'>,
): { axis: 'x' | 'y'; sign: number } | undefined {
  const x = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
  const y = key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0;
  if (!x && !y) return undefined;
  const { dx, dy } = frame().toLayoutDelta(onScreenDelta(x, y));
  const horizontal = x ? Math.abs(dx) >= Math.abs(dy) : Math.abs(dx) > Math.abs(dy);
  return horizontal ? { axis: 'x', sign: Math.sign(dx) } : { axis: 'y', sign: Math.sign(dy) };
}

/** How far an element's content is scrolled. */
export function scrollOffset(el: Element): ScrollOffset {
  return { x: el.scrollLeft ?? 0, y: el.scrollTop ?? 0 } as ScrollOffset;
}

/** The size of the frame an element's content scrolls in, or null where it has none to
 *  report: hidden, or not laid out at all. */
export function scrollClip(el: Element): Size | null {
  const { clientWidth: w, clientHeight: h } = el;
  if (w > 0 && h > 0) return { w, h };
  if (!w && !h) return null;
  const style = el.ownerDocument?.defaultView?.getComputedStyle(el);
  const overflow = (w === 0 ? style?.overflowX : style?.overflowY) || style?.overflow;
  return overflow && overflow !== 'visible' ? { w, h } : null;
}

/** An element's border box on screen. */
export function screenBox(el: Element): ScreenRect {
  return screenRectOf(el.getBoundingClientRect());
}

/** Border geometry in the coordinates that lay out the element. */
export function elementBorder(el: Element) {
  const rect = completeRect(el.getBoundingClientRect());
  return { box: screenRectOf(rect), ...ownBox(el, rect) };
}

/** The target's own box, or the bounds of its rendered contents when CSS removes that box. */
export function dropRect(el: Element, css?: CSSStyleDeclaration): DOMRect | undefined {
  if (css?.display !== 'contents') {
    const rect = el.getBoundingClientRect();
    if (
      css ||
      rect.width ||
      rect.height ||
      el.ownerDocument?.defaultView?.getComputedStyle?.(el)?.display !== 'contents'
    )
      return rect;
  }
  const range = el.ownerDocument.createRange();
  // jsdom has ranges but does not measure them.
  if (!range.getBoundingClientRect) return;
  if (el.localName === 'slot' && 'assignedNodes' in el) {
    const assigned = (el as HTMLSlotElement).assignedNodes({ flatten: true });
    const Rect = el.ownerDocument.defaultView?.DOMRect;
    if (Rect && assigned.length) {
      let left = Infinity;
      let top = Infinity;
      let right = -Infinity;
      let bottom = -Infinity;
      for (const node of assigned) {
        range.selectNode(node);
        const rect = range.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      return left === Infinity ? undefined : new Rect(left, top, right - left, bottom - top);
    }
  }
  range.selectNodeContents(el);
  const rect = range.getBoundingClientRect();
  return rect.width || rect.height ? rect : undefined;
}

export function screenRectOf({
  left: x,
  top: y,
  right,
  bottom,
  width,
  height,
}: DOMRect): ScreenRect {
  // A headless host's element may report only its edges.
  return onScreen({ x, y, z: 0, w: width ?? right - x, h: height ?? bottom - y });
}

/** Complete the edge-only rectangle a headless host may supply. */
function completeRect(rect: DOMRect): DOMRect {
  const { x, y, width, height, left, top, right, bottom } = rect;
  if (x !== undefined && y !== undefined && width !== undefined && height !== undefined)
    return rect;
  return {
    left,
    top,
    right,
    bottom,
    x: x ?? left,
    y: y ?? top,
    width: width ?? right - left,
    height: height ?? bottom - top,
    toJSON: () => rect,
  };
}

/** The screen corner that maps to the top-left of the layout box. */
function layoutOrigin(
  rect: Pick<DOMRectReadOnly, 'left' | 'right' | 'top' | 'bottom'>,
  scale: AxisScale,
): { x: number; y: number } {
  return { x: scale.x < 0 ? rect.right : rect.left, y: scale.y < 0 ? rect.bottom : rect.top };
}

/** Screen bounds of `area`, a box in the border box's own CSS pixels, which `frame` maps. */
function clientBox(area: ReturnType<typeof clientArea>, frame: ElementTransform): ScreenRect {
  const { x, y, w, h } = transformedBounds(frame, area);
  return onScreen({ x: frame.x + x, y: frame.y + y, z: 0, w, h });
}

/** The scale an SVG's own transform draws at, by the length its turned axes come out at. */
function svgScale({ a, b, c, d }: ElementTransform): AxisScale {
  return b === 0 && c === 0
    ? { x: a || 1, y: d || 1 }
    : { x: Math.hypot(a, b) || 1, y: Math.hypot(c, d) || 1 };
}

export function elementFrame(el: Element, measured = el.getBoundingClientRect()): ElementFrame {
  return elementFrameWithBorder(el, measured);
}

export function elementFrameWithBorder(
  el: Element,
  measured = el.getBoundingClientRect(),
): ElementFrame & { borderMatrix: LinearTransform } {
  const outer = completeRect(measured);
  const matrix = linearTransform(el);
  const svg = svgTransform(el);
  const frame = svg ?? cssBoxTransform(el, outer, matrix);
  const border = svg && el.localName === 'svg' ? ownBox(el, outer, matrix).frame : frame;
  const inverse = inverseFrame(frame);
  const borderInverse = border === frame ? inverse : inverseFrame(border);
  const scale = svg ? svgScale(svg) : measuredScale(el, matrix, outer);
  const area = clientArea(el);
  const inset = svg ? { x: 0, y: 0 } : area;
  const scroll = scrollOffset(el);
  // From the border box's own origin to the origin of its scrolled content.
  const page = el.ownerDocument?.scrollingElement === el;
  const offset = {
    x: (page ? 0 : scroll.x) - inset.x,
    y: (page ? 0 : scroll.y) - inset.y,
  };
  const origin = layoutOrigin(outer, scale);
  const box = screenRectOf(outer);

  const contentPoint = (point: ScreenPoint): LayoutPoint => {
    if (!inverse) return toLocalPoint(point, origin, scale);
    const dx = point.x - frame.x;
    const dy = point.y - frame.y;
    return { x: inverse.a * dx + inverse.c * dy, y: inverse.b * dx + inverse.d * dy };
  };
  const toLayout = (point: ScreenPoint): LayoutPoint => {
    const { x, y } = contentPoint(point);
    return { x: x + offset.x, y: y + offset.y };
  };

  return {
    box,
    client: clientBox(area, border === frame && svg ? cssBoxTransform(el, outer, matrix) : border),
    scale,
    origin: onScreen({ x: border.x, y: border.y }),
    scroll,
    matrix: { a: frame.a, b: frame.b, c: frame.c, d: frame.d },
    borderMatrix: border === frame ? frame : border,
    toLayout,
    within:
      border === frame
        ? contentPoint
        : (point) => {
            const dx = point.x - border.x;
            const dy = point.y - border.y;
            if (!borderInverse) return { x: dx / (border.a || 1), y: dy / (border.d || 1) };
            return {
              x: borderInverse.a * dx + borderInverse.c * dy,
              y: borderInverse.b * dx + borderInverse.d * dy,
            };
          },
    toLayoutDelta({ dx, dy }) {
      if (!inverse) return toLayoutDelta(dx, dy, scale);
      return { dx: inverse.a * dx + inverse.c * dy, dy: inverse.b * dx + inverse.d * dy };
    },
    rectOf(child) {
      const rect = completeRect(child.getBoundingClientRect());
      if (!inverse) {
        const at = toLayout(onScreen(layoutOrigin(rect, scale)));
        return {
          x: at.x,
          y: at.y,
          z: 0,
          w: rect.width / Math.abs(scale.x),
          h: rect.height / Math.abs(scale.y),
        };
      }
      if (viewportParent(child)) {
        const { frame: node, size } = ownBox(child, rect);
        const origin = toLayout(onScreen(node));
        const bounds = transformedBounds(
          {
            a: inverse.a * node.a + inverse.c * node.b,
            b: inverse.b * node.a + inverse.d * node.b,
            c: inverse.a * node.c + inverse.c * node.d,
            d: inverse.b * node.c + inverse.d * node.d,
          },
          { x: 0, y: 0, ...size() },
        );
        return { ...bounds, x: origin.x + bounds.x, y: origin.y + bounds.y, z: 0 };
      }
      if ((inverse.b === 0 && inverse.c === 0) || (rect.width === 0 && rect.height === 0)) {
        const local = transformedBounds(inverse, {
          x: rect.x - frame.x,
          y: rect.y - frame.y,
          w: rect.width,
          h: rect.height,
        });
        return { ...local, x: local.x + offset.x, y: local.y + offset.y, z: 0 };
      }
      const fragments = elementFragments(child);
      if (fragments) {
        const node = linearTransform(child);
        const localMatrix = {
          a: inverse.a * node.a + inverse.c * node.b,
          b: inverse.b * node.a + inverse.d * node.b,
          c: inverse.a * node.c + inverse.c * node.d,
          d: inverse.b * node.c + inverse.d * node.d,
        };
        let x = Infinity;
        let y = Infinity;
        let right = -Infinity;
        let bottom = -Infinity;
        const sizes = fragmentBoxSizes(child, node, fragments);
        for (const [i, fragment] of fragments.entries()) {
          const center = toLayout(
            onScreen({
              x: fragment.x + fragment.width / 2,
              y: fragment.y + fragment.height / 2,
            }),
          );
          const size = sizes[i];
          const { w, h } = size
            ? transformedBounds(localMatrix, { x: 0, y: 0, ...size })
            : transformedBounds(inverse, { x: 0, y: 0, w: fragment.width, h: fragment.height });
          x = Math.min(x, center.x - w / 2);
          y = Math.min(y, center.y - h / 2);
          right = Math.max(right, center.x + w / 2);
          bottom = Math.max(bottom, center.y + h / 2);
        }
        return { x, y, z: 0, w: right - x, h: bottom - y };
      }
      // The screen bounds keep the center of a box under an affine transform,
      // so the child's own size is laid around that.
      const center = toLayout(
        onScreen({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }),
      );
      const { frame: node, size } = ownBox(child, rect);
      const { w, h } = transformedBounds(
        {
          a: inverse.a * node.a + inverse.c * node.b,
          b: inverse.b * node.a + inverse.d * node.b,
          c: inverse.a * node.c + inverse.c * node.d,
          d: inverse.b * node.c + inverse.d * node.d,
        },
        { x: 0, y: 0, ...size() },
      );
      return { x: center.x - w / 2, y: center.y - h / 2, z: 0, w, h };
    },
    toScreen(rect, own) {
      const { x, y, w, h } = transformedPlacementBounds(
        frame,
        {
          ...rect,
          x: rect.x - offset.x,
          y: rect.y - offset.y,
        },
        own,
      );
      return onScreen({ x: frame.x + x, y: frame.y + y, z: rect.z, w, h });
    },
  };
}

/** An ancestor in the composed tree, and whether its scrolling and clipping reach the element. */
export interface HoldingAncestor {
  readonly element: Element;
  readonly style: CSSStyleDeclaration;
  /** False for an ancestor below the containing block of a `fixed` or
   *  `absolute` box on the way up, which that box escapes, and for one that
   *  makes no box of its own. */
  readonly holds: boolean;
  /** A descendant in the top layer escapes even explicit clips from this ancestor. */
  readonly aboveTopLayer: boolean;
}

/** Every ancestor of `el`, nearest first. Empty without a document view. */
export function* holdingAncestors(
  el: Element,
  ownStyle?: CSSStyleDeclaration,
): Generator<HoldingAncestor> {
  const view = el.ownerDocument?.defaultView;
  if (!view) return;
  const own = ownStyle ?? view.getComputedStyle(el);
  let position = own.display === 'contents' ? '' : own.position;
  const fullscreen = el.ownerDocument.fullscreenElement ?? null;
  let aboveTopLayer = isTopLayer(el, fullscreen);
  for (let element = composedParent(el); element; element = composedParent(element)) {
    const style = view.getComputedStyle(element);
    const escapes =
      (position === 'fixed' || position === 'absolute') &&
      !establishesPositionedBlock(element, style) &&
      !(position === 'absolute' && style.position && style.position !== 'static');
    const holds = !aboveTopLayer && style.display !== 'contents' && !escapes;
    if (holds) position = style.position;
    yield { element, style, holds, aboveTopLayer };
    aboveTopLayer ||= isTopLayer(element, fullscreen);
  }
}
