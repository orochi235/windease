import type { PlacedRect } from './layout-types.js';
import type { ScreenPoint } from './space.js';
import { type AxisScale, type FitMode, fitView, toLocalPoint, type View } from './view.js';

/** A measured element or a ref to it. A state-backed callback ref can report
 * attachments that occur in a descendant's own render. */
export type ElementInput = { readonly current: Element | null } | Element | null;

export function bindingElement(input: ElementInput | undefined): Element | null {
  if (!input) return null;
  return 'current' in input ? input.current : input;
}

function pixels(value: string): number {
  return value.endsWith('px') ? Number.parseFloat(value) : Number.NaN;
}

/** The next element in the composed tree, including slots and shadow hosts. */
export function composedParent(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode?.();
  return root && 'host' in root ? (root as ShadowRoot).host : null;
}

/** Composed ancestry includes light-DOM content assigned into slots. */
export function composedContains(parent: Element, child: Element): boolean {
  for (let item: Element | null = child; item; item = composedParent(item)) {
    if (item === parent) return true;
  }
  return false;
}

/** Whether an ancestor establishes the containing block for fixed descendants. */
const POSITIONED_CONTAINING_PROPERTIES = [
  'transform',
  'perspective',
  'rotate',
  'scale',
  'translate',
] as const;

export function establishesPositionedBlock(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.display === 'contents') return false;
  const changed = style.willChange?.split(',').map((value) => value.trim()) ?? [];
  const applies = (property: string) => {
    const value = style.getPropertyValue?.(property);
    return Boolean((value && value !== 'none') || changed.includes(property));
  };
  return (
    (!isOrdinaryInline(el, style) &&
      (POSITIONED_CONTAINING_PROPERTIES.some(applies) ||
        style.transformStyle === 'preserve-3d' ||
        changed.includes('transform-style'))) ||
    applies('filter') ||
    applies('backdrop-filter') ||
    /\b(?:layout|paint|strict|content)\b/.test(style.contain ?? '') ||
    changed.includes('contain') ||
    style.contentVisibility === 'auto' ||
    style.contentVisibility === 'hidden' ||
    changed.includes('content-visibility')
  );
}

/** Inline HTML boxes normally ignore transforms and declared width/height. */
export function isOrdinaryInline(el: Element, style: CSSStyleDeclaration): boolean {
  return (
    style.display === 'inline' &&
    el.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
    !el.matches('img, input, select, textarea, button, canvas, audio, video, iframe, embed, object')
  );
}

export const SVG_NS = 'http://www.w3.org/2000/svg';

export function svgBounds(el: Element): DOMRect | undefined {
  if (el.namespaceURI !== SVG_NS) return undefined;
  try {
    return (el as SVGGraphicsElement).getBBox?.();
  } catch {
    // Some engines cannot measure SVG graphics outside the rendered tree.
    return undefined;
  }
}

/** The untransformed border box at CSS precision where the DOM exposes it. */
export function borderBoxSize(box: Element): { w: number; h: number } {
  const html = box as HTMLElement;
  let w = html.offsetWidth || 0;
  let h = html.offsetHeight || 0;
  const style = box.ownerDocument?.defaultView?.getComputedStyle(box);
  if (!style || isOrdinaryInline(box, style)) return { w, h };
  if (
    box.namespaceURI === SVG_NS &&
    (!Number.isFinite(pixels(style.width)) || !Number.isFinite(pixels(style.height)))
  ) {
    // Groups and paths may report auto CSS dimensions and have no HTML offsets.
    const bounds = svgBounds(box);
    if (bounds) ({ width: w, height: h } = bounds);
  }
  const length = (measure: string, fallback: number, sides: string[]): number => {
    const cssSize = pixels(measure);
    if (!Number.isFinite(cssSize)) return fallback;
    const decoration = sides.reduce((sum, side) => sum + (pixels(side) || 0), 0);
    return style.boxSizing === 'border-box' ? cssSize : cssSize + decoration;
  };
  return {
    w: length(style.width, w, [
      style.paddingLeft,
      style.paddingRight,
      style.borderLeftWidth,
      style.borderRightWidth,
    ]),
    h: length(style.height, h, [
      style.paddingTop,
      style.paddingBottom,
      style.borderTopWidth,
      style.borderBottomWidth,
    ]),
  };
}

/** Measure each axis against its untransformed layout box. */
export function measuredScale(
  el: Element,
  matrix?: LinearTransform,
  rect?: DOMRectReadOnly,
): AxisScale {
  const view = el.ownerDocument?.defaultView;
  let target = el;
  while (view && !(target instanceof view.HTMLElement)) {
    const parent = composedParent(target);
    if (!parent) return { x: 1, y: 1 };
    target = parent;
  }
  // A headless binding may supply box metrics without a document view.
  const box = target as HTMLElement;
  const { w: ow, h: oh } = borderBoxSize(box);
  const transform = matrix ?? linearTransform(box);
  const aligned = transform.b === 0 && transform.c === 0;
  if (
    (!(ow > 0) && !(oh > 0)) ||
    (!(box.offsetWidth > 0) &&
      !(box.offsetHeight > 0) &&
      (Math.round(ow) !== 0 || Math.round(oh) !== 0))
  ) {
    // A collapsed box still inherits any available transform gain.
    return aligned ? { x: transform.a || 1, y: transform.d || 1 } : { x: 1, y: 1 };
  }
  const r = rect && box === el ? rect : box.getBoundingClientRect();
  const scale = (layout: number, screen: number, gain: number) =>
    layout > 0 && screen > 0
      ? ((aligned && gain < 0 ? -1 : 1) * screen) / layout
      : aligned
        ? gain || 1
        : 1;
  const x = scale(ow, r.width, transform.a);
  const y = scale(oh, r.height, transform.d);
  return { x, y };
}

/**
 * Screen pixels per CSS pixel, with a negative value on a reflected axis.
 * Rotated or skewed elements are outside this mapping. SVG elements use the
 * nearest HTMLElement ancestor. An unmeasured axis uses its available transform gain.
 */
export function elementScale(el: Element): AxisScale {
  return measuredScale(el);
}

export interface LinearTransform {
  a: number;
  b: number;
  c: number;
  d: number;
}

const IDENTITY_MATRIX: LinearTransform = { a: 1, b: 0, c: 0, d: 1 };

/** Project a layout rectangle through a linear transform into screen bounds. */
export function transformedBounds(
  matrix: LinearTransform,
  rect: { x: number; y: number; w: number; h: number },
): { x: number; y: number; w: number; h: number } {
  const { a, b, c, d } = matrix;
  const { x, y, w, h } = rect;
  return {
    x: a * x + c * y + Math.min(0, a * w) + Math.min(0, c * h),
    y: b * x + d * y + Math.min(0, b * w) + Math.min(0, d * h),
    w: Math.abs(a * w) + Math.abs(c * h),
    h: Math.abs(b * w) + Math.abs(d * h),
  };
}

/** Project the drawn pane, composing its turn before flattening to bounds. */
export function transformedPlacementBounds(matrix: LinearTransform, rect: PlacedRect) {
  const turn = rect.turn;
  if (!turn) return transformedBounds(matrix, rect);
  const angle = (turn.deg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const { a, b, c, d } = matrix;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2;
  const pane = transformedBounds(
    { a: a * cos + c * sin, b: b * cos + d * sin, c: c * cos - a * sin, d: d * cos - b * sin },
    { x: -turn.w / 2, y: -turn.h / 2, w: turn.w, h: turn.h },
  );
  return { ...pane, x: pane.x + a * x + c * y, y: pane.y + b * x + d * y };
}

const ANGLE_UNITS: Readonly<Record<string, number>> = {
  deg: Math.PI / 180,
  grad: Math.PI / 200,
  rad: 1,
  turn: 2 * Math.PI,
};

function individualRotation(value: string | undefined): LinearTransform {
  const parts = value?.trim().split(/\s+/) ?? [];
  const angle = parts
    .pop()
    ?.match(/^(-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)$/i);
  if (!angle) return IDENTITY_MATRIX;
  const radians = Number(angle[1]) * (ANGLE_UNITS[angle[2] ?? ''] ?? 0);
  const axis =
    parts.length === 3
      ? parts.map(Number)
      : parts[0] === 'x'
        ? [1, 0, 0]
        : parts[0] === 'y'
          ? [0, 1, 0]
          : [0, 0, 1];
  const length = Math.hypot(...axis);
  if (!length) return IDENTITY_MATRIX;
  const [x = 0, y = 0, z = 0] = axis.map((component) => component / length);
  const clean = (value: number) => (Math.abs(value) < Number.EPSILON ? 0 : value);
  const cos = clean(Math.cos(radians));
  const sin = clean(Math.sin(radians));
  const xy = x * y * (1 - cos);
  return {
    a: cos + x * x * (1 - cos),
    b: xy + z * sin,
    c: xy - z * sin,
    d: cos + y * y * (1 - cos),
  };
}

/** Compose the linear part of the element's own and ancestor transforms. */
export function linearTransform(el: Element): LinearTransform {
  const win = el.ownerDocument?.defaultView;
  let matrix = IDENTITY_MATRIX;
  if (win) {
    const fraction = (value: string | undefined): number => {
      const parsed = Number.parseFloat(value ?? '');
      return Number.isFinite(parsed) ? parsed / (value?.endsWith('%') ? 100 : 1) : 1;
    };
    for (let node: Element | null = el; node !== null; node = composedParent(node)) {
      const css = win.getComputedStyle(node);
      if (css.display === 'contents' || isOrdinaryInline(node, css)) continue;
      const transform = css.transform;
      const outer =
        transform && transform !== 'none' && win.DOMMatrixReadOnly
          ? new win.DOMMatrixReadOnly(transform)
          : IDENTITY_MATRIX;
      const [x, y = x] = css.scale?.trim().split(/\s+/) ?? [];
      const sx = fraction(x);
      const sy = fraction(y);
      const { a, b, c, d } = matrix;
      const leftX = sx * (outer.a * a + outer.c * b);
      const leftY = sy * (outer.b * a + outer.d * b);
      const rightX = sx * (outer.a * c + outer.c * d);
      const rightY = sy * (outer.b * c + outer.d * d);
      const rotate = individualRotation(css.rotate);
      matrix = {
        a: rotate.a * leftX + rotate.c * leftY,
        b: rotate.b * leftX + rotate.d * leftY,
        c: rotate.a * rightX + rotate.c * rightY,
        d: rotate.b * rightX + rotate.d * rightY,
      };
    }
  }
  return matrix;
}

export type ElementTransform = LinearTransform & { x: number; y: number };

export function svgTransform(el: Element): ElementTransform | undefined {
  if (el.namespaceURI !== SVG_NS) return undefined;
  const native = (el as SVGGraphicsElement).getScreenCTM?.();
  if (!native) return undefined;
  const { a, b, c, d, e, f } = native;
  // A viewport uses its viewBox coordinates. A graphics target uses the
  // origin of its own bounds in those coordinates.
  const bounds = el.localName === 'svg' ? undefined : svgBounds(el);
  const x = bounds?.x ?? 0;
  const y = bounds?.y ?? 0;
  return { a, b, c, d, x: e + a * x + c * y, y: f + b * x + d * y };
}

/** A box's transform from its layout coordinates into viewport space. */
export function elementTransform(el: Element, rect = el.getBoundingClientRect()): ElementTransform {
  return svgTransform(el) ?? cssBoxTransform(el, rect);
}

export function cssBoxTransform(
  el: Element,
  rect: DOMRectReadOnly,
  matrix = linearTransform(el),
): ElementTransform {
  if (matrix.b === 0 && matrix.c === 0 && matrix.a >= 0 && matrix.d >= 0) {
    // The axis-aligned path also accounts for CSS zoom and headless DOMs
    // whose computed style does not expose transform matrices.
    const size = el.namespaceURI === SVG_NS ? borderBoxSize(el) : undefined;
    const scale = size
      ? {
          x: size.w > 0 && rect.width > 0 ? rect.width / size.w : matrix.a,
          y: size.h > 0 && rect.height > 0 ? rect.height / size.h : matrix.d,
        }
      : measuredScale(el, matrix, rect);
    return {
      a: matrix.a === 0 ? 0 : scale.x,
      b: 0,
      c: 0,
      d: matrix.d === 0 ? 0 : scale.y,
      x: rect.x,
      y: rect.y,
    };
  }
  const { w, h } = borderBoxSize(el);
  const bounds = transformedBounds(matrix, { x: 0, y: 0, w, h });
  // The computed transform omits CSS zoom. The box's actual projected
  // dimensions recover that scale even when its layout axes have turned.
  const zoomX = bounds.w > 0 && rect.width > 0 ? rect.width / bounds.w : 1;
  const zoomY = bounds.h > 0 && rect.height > 0 ? rect.height / bounds.h : 1;
  return {
    a: matrix.a * zoomX,
    b: matrix.b * zoomY,
    c: matrix.c * zoomX,
    d: matrix.d * zoomY,
    x: rect.x - bounds.x * zoomX,
    y: rect.y - bounds.y * zoomY,
  };
}

/** The screen corner that maps to the top-left of the layout box. */
export function layoutOrigin(
  rect: Pick<DOMRectReadOnly, 'left' | 'right' | 'top' | 'bottom'>,
  scale: AxisScale,
): { x: number; y: number } {
  return { x: scale.x < 0 ? rect.right : rect.left, y: scale.y < 0 ? rect.bottom : rect.top };
}

/** Replace only the rounded border contribution in the DOM client inset. */
export function clientInsets(el: Element): { x: number; y: number } {
  const css = el.ownerDocument?.defaultView?.getComputedStyle(el);
  const inset = (client: number, width: string) => {
    const border = pixels(width);
    // clientLeft can include a scrollbar on the left in right-to-left layouts.
    return Number.isFinite(border) ? border + Math.max(0, client - Math.round(border)) : client;
  };
  return {
    x: inset(el.clientLeft ?? 0, css?.borderLeftWidth ?? ''),
    y: inset(el.clientTop ?? 0, css?.borderTopWidth ?? ''),
  };
}

export function inverseFrame({ a, b, c, d, x, y }: ElementTransform) {
  const determinant = a * d - b * c;
  if (
    determinant === 0 ||
    !Number.isFinite(determinant) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y)
  ) {
    return undefined;
  }
  return { a: d / determinant, b: -b / determinant, c: -c / determinant, d: a / determinant };
}

/**
 * A screen point in `el`'s own layout pixels, measured from the inside of
 * its border after undoing the element's composed transform.
 */
export function layoutPointIn(
  point: { x: number; y: number },
  el: Element,
): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  const svg = svgTransform(el);
  const frame = svg ?? cssBoxTransform(el, r);
  const inverse = inverseFrame(frame);
  let local: { x: number; y: number };
  if (inverse) {
    const dx = point.x - frame.x;
    const dy = point.y - frame.y;
    local = { x: inverse.a * dx + inverse.c * dy, y: inverse.b * dx + inverse.d * dy };
  } else {
    const scale = elementScale(el);
    local = toLocalPoint(point, layoutOrigin(r, scale), scale);
  }
  if (svg) return local;
  const inset = clientInsets(el);
  return { x: local.x - inset.x, y: local.y - inset.y };
}

/** Convert a screen point to layout pixels within the box’s scrolled content. */
export function layoutContentPointIn(
  point: { x: number; y: number },
  el: Element,
): { x: number; y: number } {
  const local = layoutPointIn(point, el);
  return { x: local.x + (el.scrollLeft ?? 0), y: local.y + (el.scrollTop ?? 0) };
}

/** A screen hit within the visible border box, including a rotated or skewed box. */
export function pointInElementBox(point: ScreenPoint, el: Element): boolean {
  const rect = el.getBoundingClientRect();
  if (
    point.x < rect.left ||
    point.x >= rect.left + rect.width ||
    point.y < rect.top ||
    point.y >= rect.top + rect.height
  )
    return false;
  const isSvgGraphics = el.namespaceURI === SVG_NS && el.localName !== 'svg';
  const svg = isSvgGraphics ? svgTransform(el) : undefined;
  const frame = svg ?? cssBoxTransform(el, rect);
  if (frame.b === 0 && frame.c === 0) return true;
  const inverse = inverseFrame(frame);
  if (!inverse) return false;
  const graphic = svg && svgBounds(el);
  const { w, h } = graphic ? { w: graphic.width, h: graphic.height } : borderBoxSize(el);
  const dx = point.x - frame.x;
  const dy = point.y - frame.y;
  const x = inverse.a * dx + inverse.c * dy;
  const y = inverse.b * dx + inverse.d * dy;
  return (w <= 0 || (x >= 0 && x <= w)) && (h <= 0 || (y >= 0 && y <= h));
}

/** The untransformed content extent, excluding padding, borders and scrollbars. */
export function contentBoxSize(el: Element): { w: number; h: number } {
  const style = el.ownerDocument?.defaultView?.getComputedStyle(el);
  if (style?.display === 'none' || (style && isOrdinaryInline(el, style))) return { w: 0, h: 0 };
  if (el.localName !== 'svg') {
    const bounds = svgBounds(el);
    if (bounds) return { w: bounds.width, h: bounds.height };
  }
  if (!el.clientWidth && !el.clientHeight && !el.getClientRects().length) return { w: 0, h: 0 };
  const content = (client: number, declared: string, padding: string[], border: string[]) => {
    const pad = padding.reduce((sum, side) => sum + (pixels(side) || 0), 0);
    const size = pixels(declared);
    if (!Number.isFinite(size)) return Math.max(0, client - pad);
    const paddingBox =
      style?.boxSizing === 'border-box'
        ? size - border.reduce((sum, side) => sum + (pixels(side) || 0), 0)
        : size + pad;
    // Preserve fractional layout dimensions while accounting for a scrollbar
    // that made the client box narrower than the CSS padding box.
    const omitted = paddingBox - client;
    const scrollbar = omitted >= 1 ? Math.round(omitted) : 0;
    return Math.max(0, paddingBox - pad - scrollbar);
  };
  return {
    w: content(
      el.clientWidth,
      style?.width ?? '',
      [style?.paddingLeft ?? '', style?.paddingRight ?? ''],
      [style?.borderLeftWidth ?? '', style?.borderRightWidth ?? ''],
    ),
    h: content(
      el.clientHeight,
      style?.height ?? '',
      [style?.paddingTop ?? '', style?.paddingBottom ?? ''],
      [style?.borderTopWidth ?? '', style?.borderBottomWidth ?? ''],
    ),
  };
}

/**
 * Measure `frame` and report the view that fits `viewport` into it, now and on
 * every resize. Returns a teardown. The DOM convenience over `fitView`.
 *
 * `frame` is the element the view is shown in, not the scaled box: the box is
 * sized to `viewport` whatever the frame does, so measuring it would report the
 * size just asked for.
 */
export function observeFit(
  frame: Element,
  viewport: { w: number; h: number },
  mode: FitMode,
  onView: (view: View) => void,
): () => void {
  const report = (w: number, h: number) => onView(fitView(viewport, { w, h }, mode));
  const { w, h } = contentBoxSize(frame);
  report(w, h);
  if (typeof ResizeObserver === 'undefined') return () => {};
  const ro = new ResizeObserver((entries) => {
    const r = entries[0]?.contentRect;
    if (r) report(r.width, r.height);
  });
  ro.observe(frame);
  return () => ro.disconnect();
}

/** Reuse one layout-element measurement to map screen rectangles to its content. */
export function contentRectMapper(el: Element) {
  const outer = el.getBoundingClientRect();
  const svg = svgTransform(el);
  const frame = svg ?? cssBoxTransform(el, outer);
  const inverse = inverseFrame(frame);
  const inset = svg ? { x: 0, y: 0 } : clientInsets(el);
  const offset = { x: (el.scrollLeft ?? 0) - inset.x, y: (el.scrollTop ?? 0) - inset.y };
  const mapRect = inverse
    ? (rect: DOMRectReadOnly) => {
        const local = transformedBounds(inverse, {
          x: rect.x - frame.x,
          y: rect.y - frame.y,
          w: rect.width,
          h: rect.height,
        });
        return { ...local, x: local.x + offset.x, y: local.y + offset.y };
      }
    : (() => {
        const scale = elementScale(el);
        const origin = layoutOrigin(outer, scale);
        return (rect: DOMRectReadOnly) => {
          const local = toLocalPoint(layoutOrigin(rect, scale), origin, scale);
          return {
            x: local.x + offset.x,
            y: local.y + offset.y,
            w: rect.width / Math.abs(scale.x),
            h: rect.height / Math.abs(scale.y),
          };
        };
      })();
  return Object.assign(mapRect, {
    mapElement(child: Element) {
      const rect = child.getBoundingClientRect();
      if (
        !inverse ||
        (inverse.b === 0 && inverse.c === 0) ||
        (rect.width === 0 && rect.height === 0)
      )
        return mapRect(rect);

      // The outer bounds retain the center of the affine-transformed box.
      const dx = rect.x + rect.width / 2 - frame.x;
      const dy = rect.y + rect.height / 2 - frame.y;
      const viewport = child.namespaceURI === SVG_NS && child.localName === 'svg';
      const native = viewport ? undefined : svgTransform(child);
      const bounds = native ? svgBounds(child) : undefined;
      const size = bounds ? { w: bounds.width, h: bounds.height } : borderBoxSize(child);
      const node = bounds && native ? native : cssBoxTransform(child, rect);
      const { w, h } = transformedBounds(
        {
          a: inverse.a * node.a + inverse.c * node.b,
          b: inverse.b * node.a + inverse.d * node.b,
          c: inverse.a * node.c + inverse.c * node.d,
          d: inverse.b * node.c + inverse.d * node.d,
        },
        { x: 0, y: 0, ...size },
      );
      return {
        x: inverse.a * dx + inverse.c * dy + offset.x - w / 2,
        y: inverse.b * dx + inverse.d * dy + offset.y - h / 2,
        w,
        h,
      };
    },
  });
}
