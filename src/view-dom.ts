import { type AxisScale, type FitMode, fitView, toLocalPoint, type View } from './view.js';

function pixels(value: string): number {
  return value.endsWith('px') ? Number.parseFloat(value) : Number.NaN;
}

/**
 * How many screen pixels one of `el`'s own CSS pixels covers, per axis, after
 * the axis-aligned scales and translations between the element and page.
 * Rotated or skewed elements are outside this mapping. SVG elements use the
 * nearest HTMLElement ancestor. An axis without a layout box returns 1.
 *
 * Divide a pointer delta taken against `el` by this to get `el`'s own pixels.
 */
export function elementScale(el: Element): AxisScale {
  const view = el.ownerDocument?.defaultView;
  let target = el;
  while (view && !(target instanceof view.HTMLElement)) {
    if (!target.parentElement) return { x: 1, y: 1 };
    target = target.parentElement;
  }
  // A headless binding may supply box metrics without a document view.
  const box = target as HTMLElement;
  const { offsetWidth, offsetHeight } = box;
  if (!(offsetWidth > 0) && !(offsetHeight > 0)) return { x: 1, y: 1 };
  const style = view?.getComputedStyle(box);
  const length = (measure: string, fallback: number, sides: string[]): number => {
    const cssSize = pixels(measure);
    if (!Number.isFinite(cssSize)) return fallback;
    const decoration = sides.reduce((sum, side) => sum + (pixels(side) || 0), 0);
    return style?.boxSizing === 'border-box' ? cssSize : cssSize + decoration;
  };
  const ow = style
    ? length(style.width, offsetWidth, [
        style.paddingLeft,
        style.paddingRight,
        style.borderLeftWidth,
        style.borderRightWidth,
      ])
    : offsetWidth;
  const oh = style
    ? length(style.height, offsetHeight, [
        style.paddingTop,
        style.paddingBottom,
        style.borderTopWidth,
        style.borderBottomWidth,
      ])
    : offsetHeight;
  if (!(ow > 0) && !(oh > 0)) return { x: 1, y: 1 };
  const r = box.getBoundingClientRect();
  const x = ow > 0 && r.width > 0 ? r.width / ow : 1;
  const y = oh > 0 && r.height > 0 ? r.height / oh : 1;
  return { x, y };
}

interface LinearTransform {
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

/** A box's CSS transforms composed into viewport space. The rect supplies
 * its translation, including transform origins, scroll, and margins. */
export function elementTransform(
  el: Element,
  rect = el.getBoundingClientRect(),
): LinearTransform & { x: number; y: number } {
  const win = el.ownerDocument.defaultView;
  let matrix = IDENTITY_MATRIX;
  if (win?.DOMMatrixReadOnly) {
    for (let node: Element | null = el; node !== null; node = node.parentElement) {
      const css = win.getComputedStyle(node).transform;
      if (!css || css === 'none') continue;
      const outer = new win.DOMMatrixReadOnly(css);
      const { a, b, c, d } = matrix;
      matrix = {
        a: outer.a * a + outer.c * b,
        b: outer.b * a + outer.d * b,
        c: outer.a * c + outer.c * d,
        d: outer.b * c + outer.d * d,
      };
    }
  }
  if (matrix.b === 0 && matrix.c === 0 && matrix.a >= 0 && matrix.d >= 0) {
    // The axis-aligned path also accounts for CSS zoom and headless DOMs
    // whose computed style does not expose transform matrices.
    const scale = elementScale(el);
    return { a: scale.x, b: 0, c: 0, d: scale.y, x: rect.x, y: rect.y };
  }
  const box = el as HTMLElement;
  const w = box.offsetWidth || 0;
  const h = box.offsetHeight || 0;
  const bounds = transformedBounds(matrix, { x: 0, y: 0, w, h });
  return { ...matrix, x: rect.x - bounds.x, y: rect.y - bounds.y };
}

/**
 * A screen point in `el`'s own layout pixels, measured from the inside of its
 * border. Uses the axis-aligned mapping of `elementScale`, as expected by
 * strategy `cursor` and `cellAt` inputs.
 */
export function layoutPointIn(
  point: { x: number; y: number },
  el: Element,
): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  const local = toLocalPoint(point, { x: r.left, y: r.top }, elementScale(el));
  return { x: local.x - (el.clientLeft ?? 0), y: local.y - (el.clientTop ?? 0) };
}

/** Convert a screen point to layout pixels within the box’s scrolled content. */
export function layoutContentPointIn(
  point: { x: number; y: number },
  el: Element,
): { x: number; y: number } {
  const local = layoutPointIn(point, el);
  return { x: local.x + (el.scrollLeft ?? 0), y: local.y + (el.scrollTop ?? 0) };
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
  const style = frame.ownerDocument.defaultView?.getComputedStyle(frame);
  const content = (client: number, start = '', end = '') =>
    Math.max(0, client - (pixels(start) || 0) - (pixels(end) || 0));
  report(
    content(frame.clientWidth, style?.paddingLeft, style?.paddingRight),
    content(frame.clientHeight, style?.paddingTop, style?.paddingBottom),
  );
  if (typeof ResizeObserver === 'undefined') return () => {};
  const ro = new ResizeObserver((entries) => {
    const r = entries[0]?.contentRect;
    if (r) report(r.width, r.height);
  });
  ro.observe(frame);
  return () => ro.disconnect();
}
