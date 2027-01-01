import { components, cssLength, transformArguments } from './css-length.js';
import type { PlacedRect } from './layout-types.js';
import type { ScreenPoint } from './space.js';
import { trace } from './trace.js';
import { type AxisScale, type FitMode, fitView, type View } from './view.js';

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

/** Adoption changes the document while retaining the original DOM prototypes. */
export function isElement(target: EventTarget | null | undefined): target is Element {
  return !!target && 'nodeType' in target && target.nodeType === 1;
}

export function isHTMLElement(target: EventTarget | null | undefined): target is HTMLElement {
  return isElement(target) && target.namespaceURI === 'http://www.w3.org/1999/xhtml';
}

/** The next element in the composed tree, including slots and shadow hosts. */
export function composedParent(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.getRootNode?.();
  return root && 'host' in root ? (root as ShadowRoot).host : null;
}

/** Collect roots along an origin's composed path, including slots in open roots. */
export function collectShadowRoots(
  roots: Set<ShadowRoot>,
  origin: EventTarget | null | undefined,
  connectedOnly = false,
): void {
  if (!origin || !('getRootNode' in origin)) return;
  for (let node: Node | null = origin as Node; node; ) {
    const root: Node | undefined = node.getRootNode?.();
    const shadow: ShadowRoot | undefined =
      root && 'host' in root ? (root as ShadowRoot) : undefined;
    if (shadow && (!connectedOnly || shadow.host.isConnected !== false)) roots.add(shadow);
    node = isElement(node)
      ? composedParent(node)
      : ((node as Text).assignedSlot ?? node.parentElement ?? shadow?.host ?? null);
  }
}

/** Whether this is a dialog in the browser's top layer, which escapes the `inert` of its ancestors. */
export function isNativeModal(el: Element): boolean {
  if (el.localName !== 'dialog' || !el.isConnected) return false;
  try {
    return el.matches('dialog:modal');
  } catch {
    // Older DOM implementations do not support the native modal selector.
    return false;
  }
}

export function isFullscreen(element: Element): boolean {
  try {
    return element.matches(':fullscreen');
  } catch {
    return false;
  }
}

function isOpenPopover(element: Element): boolean {
  if (!element.hasAttribute?.('popover')) return false;
  try {
    return element.matches(':popover-open');
  } catch {
    return false;
  }
}

/** Whether the browser draws this element in its top layer. */
export function isTopLayer(
  element: Element,
  fullscreen = element.ownerDocument?.fullscreenElement,
): boolean {
  return (
    isNativeModal(element) ||
    isOpenPopover(element) ||
    (!!fullscreen &&
      (element === fullscreen || isFullscreen(element)) &&
      !element.shadowRoot?.fullscreenElement)
  );
}

/** The native modal the browser hit at a viewport point, including its backdrop. */
export function nativeModalAt(
  root: Document | ShadowRoot,
  x: number,
  y: number,
  knownRoot?: (host: Element) => ShadowRoot | undefined,
): Element | undefined {
  let hit = root.elementFromPoint?.(x, y) ?? null;
  for (;;) {
    const shadow: ShadowRoot | undefined | null = hit && (hit.shadowRoot ?? knownRoot?.(hit));
    const inside: Element | null | undefined = shadow?.elementFromPoint?.(x, y);
    if (!inside || inside === hit) break;
    hit = inside;
  }
  for (; hit; hit = composedParent(hit)) if (isNativeModal(hit)) return hit;
  return undefined;
}

/** Composed ancestry includes light-DOM content assigned into slots. */
export function composedContains(parent: Element, child: Element): boolean {
  for (let item: Element | null = child; item; item = composedParent(item)) {
    if (item === parent) return true;
  }
  return false;
}

/**
 * Whether `child` is drawn inside `parent`. Composed ancestry also counts light
 * children no slot takes and the fallback of a filled slot; neither is drawn, so
 * neither has a place among the elements that are.
 */
export function flatTreeContains(parent: Element, child: Element): boolean {
  for (let item: Element | null = child; item; item = composedParent(item)) {
    if (item === parent) return true;
    if (item.assignedSlot) continue;
    const outer = item.parentElement;
    if (outer?.shadowRoot) return false;
    if (outer?.localName === 'slot' && (outer as HTMLSlotElement).assignedNodes().length > 0)
      return false;
  }
  return false;
}

/** A drop target must be connected and within the interactive side of a modal. */
export function interactiveDropElement(target: Element | null, modal?: Element): Element | null {
  if (!target || target.isConnected === false) return null;
  for (let node: Element | null = target; node; node = composedParent(node)) {
    if (node.hasAttribute?.('inert')) return null;
    if (modal ? node === modal : isNativeModal(node)) return target;
  }
  return modal ? null : target;
}

/** Whether the target's own box can receive drops. */
function hasDropBox(el: Element): boolean {
  const style = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
  return (
    style?.visibility !== 'hidden' &&
    style?.visibility !== 'collapse' &&
    style?.display !== 'none' &&
    style?.contentVisibility !== 'hidden'
  );
}

/** The connected, interactive and rendered element supplying a drop layer. */
export function availableDropElement(target: Element | null, modal?: Element): Element | null {
  const element = interactiveDropElement(target, modal);
  return element && hasDropBox(element) && renderedBranch(element, undefined, true)
    ? element
    : null;
}

/** Check that a composed branch is rendered up to, but excluding, its drawing container. */
export function renderedBranch(
  wrapper: Element,
  stop?: Element,
  descendants = false,
  interactive = false,
): boolean {
  const view = wrapper.ownerDocument?.defaultView;
  let child: Element | null = null;
  let escapesInert = false;
  for (let node: Element | null = wrapper; node && node !== stop; node = composedParent(node)) {
    const css = view?.getComputedStyle?.(node);
    const parent = node.parentElement;
    if (
      (interactive && !escapesInert && node.hasAttribute('inert')) ||
      css?.display === 'none' ||
      ((child || descendants) && css?.contentVisibility === 'hidden') ||
      (parent?.shadowRoot && !node.assignedSlot) ||
      (parent?.localName === 'slot' &&
        'assignedNodes' in parent &&
        (parent as HTMLSlotElement).assignedNodes().length > 0) ||
      (child &&
        node.localName === 'details' &&
        !node.hasAttribute('open') &&
        node.querySelector(':scope > summary') !== child)
    ) {
      return false;
    }
    if (interactive && isNativeModal(node)) escapesInert = true;
    child = node;
  }
  return true;
}

/** What an element renders inside it: its shadow tree, or what a slot is assigned, over its own children. */
export function renderedChildren(parent: Element): Iterable<Node> {
  if (parent.localName === 'slot' && 'assignedNodes' in parent) {
    const slot = parent as HTMLSlotElement;
    const assigned = slot.assignedNodes();
    if (assigned.length > 0) return assigned;
  }
  return (parent.shadowRoot ?? parent).childNodes;
}

/** Whether an ancestor establishes the containing block for fixed descendants. */
const POSITIONED_CONTAINING_PROPERTIES = [
  'transform',
  'perspective',
  'rotate',
  'scale',
  'translate',
  'offset-path',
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

/** HTML elements laid out as one box even at `display: inline`. */
const INLINE_BOXES =
  'img, input, select, textarea, button, canvas, audio, video, iframe, embed, object, progress, meter, fieldset';

/** Inline HTML boxes normally ignore transforms and declared width/height. */
export function isOrdinaryInline(el: Element, style: CSSStyleDeclaration): boolean {
  return (
    style.display === 'inline' &&
    el.namespaceURI === 'http://www.w3.org/1999/xhtml' &&
    !el.matches(INLINE_BOXES)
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

/** Bounds in SVG user units, including the stroke and conservative join extents. */
export function svgStrokeBounds(el: Element, css: CSSStyleDeclaration, fill: DOMRect) {
  const viewport = (el as SVGElement).ownerSVGElement;
  const width = css.getPropertyValue('stroke-width') || '1px';
  const size = viewport && width.includes('%') ? svgLayoutExtent(viewport) : undefined;
  const stroke = cssLength(width, size ? Math.hypot(size.w, size.h) / Math.SQRT2 : 0);
  let padX = css.stroke && css.stroke !== 'none' && Number.isFinite(stroke) ? stroke / 2 : 0;
  const simple = /^(?:rect|circle|ellipse)$/.test(el.localName);
  if (padX && !simple) {
    const join = css.getPropertyValue('stroke-linejoin') || 'miter';
    const miter = Number(css.getPropertyValue('stroke-miterlimit')) || 4;
    const cap = css.getPropertyValue('stroke-linecap');
    padX *= Math.max(join.startsWith('miter') ? miter : 1, cap === 'square' ? Math.SQRT2 : 1);
  }
  let padY = padX;
  const screen = (el as SVGGraphicsElement).getScreenCTM?.();
  const inverse =
    screen &&
    inverseFrame({ a: screen.a, b: screen.b, c: screen.c, d: screen.d, x: screen.e, y: screen.f });
  if (inverse && css.getPropertyValue('vector-effect') === 'non-scaling-stroke') {
    padY *= Math.hypot(inverse.b, inverse.d);
    padX *= Math.hypot(inverse.a, inverse.c);
  }
  let x = fill.x - padX,
    y = fill.y - padY;
  let right = fill.x + fill.width + padX,
    bottom = fill.y + fill.height + padY;
  const win = el.ownerDocument.defaultView;
  if (inverse && screen && win && el.children.length && /^(?:a|g|svg|switch)$/.test(el.localName)) {
    for (const child of el.children) {
      const bounds = svgBounds(child);
      const matrix = (child as SVGGraphicsElement).getScreenCTM?.();
      if (!bounds || !matrix) continue;
      const relative = composed(inverse, matrix);
      const dx = matrix.e - screen.e,
        dy = matrix.f - screen.f;
      const box = transformedBounds(
        relative,
        svgStrokeBounds(child, win.getComputedStyle(child), bounds),
      );
      const left = box.x + inverse.a * dx + inverse.c * dy;
      const top = box.y + inverse.b * dx + inverse.d * dy;
      x = Math.min(x, left);
      y = Math.min(y, top);
      right = Math.max(right, left + box.w);
      bottom = Math.max(bottom, top + box.h);
    }
  }
  return { x, y, w: right - x, h: bottom - y };
}

/** The untransformed border box at CSS precision where the DOM exposes it. */
export function borderBoxSize(
  box: Element,
  style = box.ownerDocument?.defaultView?.getComputedStyle(box),
): { w: number; h: number } {
  const html = box as HTMLElement;
  let w = html.offsetWidth || 0;
  let h = html.offsetHeight || 0;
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
  while (view && !isHTMLElement(target)) {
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

/** `matrix` applied after a clockwise turn of `deg`. */
export function turnedMatrix({ a, b, c, d }: LinearTransform, deg: number): LinearTransform {
  const angle = (deg * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { a: a * cos + c * sin, b: b * cos + d * sin, c: c * cos - a * sin, d: d * cos - b * sin };
}

/** Project the drawn pane, composing its turn before flattening to bounds. */
export function transformedPlacementBounds(
  matrix: LinearTransform,
  rect: PlacedRect,
  own?: ElementTransform,
) {
  if (own) {
    const w = rect.turn?.w ?? rect.w;
    const h = rect.turn?.h ?? rect.h;
    const x = rect.x + (rect.w - w) / 2 + own.x;
    const y = rect.y + (rect.h - h) / 2 + own.y;
    const bounds = transformedBounds(composed(matrix, own), { x: 0, y: 0, w, h });
    bounds.x += matrix.a * x + matrix.c * y;
    bounds.y += matrix.b * x + matrix.d * y;
    return bounds;
  }
  const turn = rect.turn;
  if (!turn) return transformedBounds(matrix, rect);
  const { a, b, c, d } = matrix;
  const x = rect.x + rect.w / 2;
  const y = rect.y + rect.h / 2;
  const pane = transformedBounds(turnedMatrix(matrix, turn.deg), {
    x: -turn.w / 2,
    y: -turn.h / 2,
    w: turn.w,
    h: turn.h,
  });
  return { ...pane, x: pane.x + a * x + c * y, y: pane.y + b * x + d * y };
}

const ANGLE_UNITS: Readonly<Record<string, number>> = {
  deg: Math.PI / 180,
  grad: Math.PI / 200,
  rad: 1,
  turn: 2 * Math.PI,
};

/** A CSS `<angle>` in radians. */
function angleOf(value: string | undefined): number | undefined {
  const angle = value?.match(/^(-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)(deg|grad|rad|turn)$/i);
  return angle ? Number(angle[1]) * (ANGLE_UNITS[angle[2]!.toLowerCase()] ?? 0) : undefined;
}

function individualRotation(value: string | undefined): LinearTransform {
  const parts = value?.trim().split(/\s+/) ?? [];
  const radians = angleOf(parts.pop());
  if (radians === undefined) return IDENTITY_MATRIX;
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

const OFFSET_PROPERTIES = [
  'offset-position',
  'offset-distance',
  'offset-rotate',
  'offset-anchor',
] as const;
const BOX_DECORATION = [
  'padding-left',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'border-left-width',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-radius',
] as const;

/** The containing box used by CSS motion paths. */
function motionContainer(el: Element, css: CSSStyleDeclaration): Element | null {
  const view = el.ownerDocument.defaultView;
  if (!view) return null;
  const absolute = css.position === 'absolute';
  const fixed = css.position === 'fixed';
  for (let parent = composedParent(el); parent; parent = composedParent(parent)) {
    const style = view.getComputedStyle(parent);
    if (style.display === 'contents') continue;
    if (fixed || absolute) {
      if (establishesPositionedBlock(parent, style) || (absolute && style.position !== 'static'))
        return parent;
    } else if (style.display !== 'inline') return parent;
  }
  return null;
}

function copyProperties(
  target: CSSStyleDeclaration,
  source: CSSStyleDeclaration,
  properties: readonly string[],
) {
  for (const name of properties) target.setProperty(name, source.getPropertyValue(name));
}

/** Resolve a same-tree SVG motion path before moving it into the sample's shadow tree. */
function motionPath(el: Element, value: string | undefined): string | undefined {
  if (!value || !/url\(/i.test(value)) return value;
  const match = /^url\(\s*(?:"([^"]+)"|'([^']+)'|([^\s)]+))\s*\)(.*)$/i.exec(value);
  const scope = el.getRootNode() as Document | ShadowRoot;
  if (!match || !scope.getElementById) return value;
  let shape: Element | null;
  try {
    const document = new URL(el.ownerDocument.URL);
    const href = match[1] ?? match[2] ?? match[3]!;
    const url = new URL(href, href.startsWith('#') ? document : el.ownerDocument.baseURI);
    const id = decodeURIComponent(url.hash.slice(1));
    url.hash = document.hash = '';
    if (!id || url.href !== document.href) return value;
    shape = scope.getElementById(id);
  } catch {
    return value;
  }
  if (shape?.namespaceURI !== SVG_NS) return value;
  const data = motionShapeData(shape);
  return data ? `path("${data}")${match[4]}` : value;
}

function motionShapeData(shape: Element): string | undefined {
  if (shape.localName === 'path') {
    const data = shape.ownerDocument.defaultView?.getComputedStyle(shape).getPropertyValue('d');
    if (data === 'none') return undefined;
    return /^path\("([^"]+)"\)$/.exec(data ?? '')?.[1] ?? shape.getAttribute('d') ?? undefined;
  }
  if (shape.localName === 'polyline' || shape.localName === 'polygon') {
    const { animatedPoints: points } = shape as SVGPolygonElement;
    if (!points?.numberOfItems) return;
    let data = 'M';
    for (let i = 0; i < points.numberOfItems; i++) {
      const { x, y } = points.getItem(i);
      data += `${i ? ' L' : ''}${x} ${y}`;
    }
    return data + (shape.localName === 'polygon' ? ' Z' : '');
  }
  const css = shape.ownerDocument.defaultView!.getComputedStyle(shape);
  const length = (key: string) => {
    const cssValue = pixels(css.getPropertyValue(key));
    if (Number.isFinite(cssValue)) return cssValue;
    return (
      (shape as unknown as Record<string, SVGAnimatedLength | undefined>)[key]?.animVal.value ?? 0
    );
  };
  switch (shape.localName) {
    case 'line':
      return `M${length('x1')} ${length('y1')} L${length('x2')} ${length('y2')}`;
    case 'rect': {
      const x = length('x');
      const y = length('y');
      const w = length('width');
      const h = length('height');
      const rx = Math.min(
        w / 2,
        css.getPropertyValue('rx') === 'auto' ? length('ry') : length('rx'),
      );
      const ry = Math.min(
        h / 2,
        css.getPropertyValue('ry') === 'auto' ? length('rx') : length('ry'),
      );
      if (!(w > 0 && h > 0)) return;
      if (!(rx > 0 && ry > 0)) return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
      const arc = `A${rx} ${ry} 0 0 1`;
      return `M${x + rx} ${y} H${x + w - rx} ${arc} ${x + w} ${y + ry} V${y + h - ry} ${arc} ${x + w - rx} ${y + h} H${x + rx} ${arc} ${x} ${y + h - ry} V${y + ry} ${arc} ${x + rx} ${y} Z`;
    }
    case 'circle':
    case 'ellipse': {
      const x = length('cx');
      const y = length('cy');
      const rx = length(shape.localName === 'circle' ? 'r' : 'rx');
      const ry = shape.localName === 'circle' ? rx : length('ry');
      if (!(rx > 0 && ry > 0)) return;
      const arc = `A${rx} ${ry} 0 0 1`;
      return `M${x + rx} ${y} ${arc} ${x - rx} ${y} ${arc} ${x + rx} ${y} Z`;
    }
  }
}

function supportedMotionPath(el: Element, path: string): boolean {
  // A path from an external resource cannot be measured in the isolated reference box.
  return (
    !/url\(/i.test(path) &&
    Boolean(el.ownerDocument.defaultView?.CSS?.supports('offset-path', path))
  );
}

function createMotionProbe(doc: Document) {
  const host = doc.createElement('div');
  host.style.cssText =
    'all:initial;position:fixed;visibility:hidden;pointer-events:none;width:0;height:0';
  const root = host.attachShadow({ mode: 'closed' });
  const wrapper = root.appendChild(doc.createElement('div'));
  const probe = doc.createElement('div');
  wrapper.style.cssText =
    'all:initial;display:block;position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;box-sizing:border-box;border-style:solid;border-color:transparent;border-width:0';
  probe.style.cssText =
    'all:initial;display:block;position:absolute;box-sizing:border-box;border-style:solid;border-color:transparent;border-width:0';
  const marker = (parent: Element) => {
    const point = doc.createElement('span');
    point.style.cssText = 'all:initial;display:block;position:absolute;width:0;height:0';
    return parent.appendChild(point);
  };
  wrapper.append(probe);
  const base = marker(wrapper);
  const baseX = marker(wrapper);
  const baseY = marker(wrapper);
  base.style.left = base.style.top = baseX.style.top = baseY.style.left = '0';
  baseX.style.left = baseY.style.top = '64px';
  return {
    host,
    root,
    referencePath: undefined as SVGPathElement | undefined,
    wrapper,
    probe,
    base,
    baseX,
    baseY,
    origin: marker(probe),
    xAxis: marker(probe),
    yAxis: marker(probe),
  };
}

const motionProbes = new WeakMap<Document, ReturnType<typeof createMotionProbe>>();

/** Sample the browser's affine transform with three zero-size points. The probe has the same
 * containing box, slot box and motion CSS, so path length, tangents, wrapping, coord-boxes and
 * anchors agree with the browser, including corners and CSS shapes. */
function motionFrame(
  el: Element,
  css: CSSStyleDeclaration,
  path: string,
  container: Element | null,
  rect: { x: number; y: number; w: number; h: number },
  placement?: { transform: string; origin: string },
): ElementTransform {
  const doc = el.ownerDocument;
  let sample = motionProbes.get(doc);
  if (!sample) {
    sample = createMotionProbe(doc);
    motionProbes.set(doc, sample);
  }
  const { host, wrapper, probe, base, baseX, baseY, origin, xAxis, yAxis } = sample;
  const oldWidth = wrapper.style.width;
  const oldHeight = wrapper.style.height;
  if (container) {
    const style = doc.defaultView!.getComputedStyle(container);
    copyProperties(wrapper.style, style, BOX_DECORATION);
    const { w, h } = clientArea(container, style);
    wrapper.style.width = `${w + sumPixels([style.borderLeftWidth, style.borderRightWidth])}px`;
    wrapper.style.height = `${h + sumPixels([style.borderTopWidth, style.borderBottomWidth])}px`;
  } else {
    for (const name of BOX_DECORATION) wrapper.style.setProperty(name, '0px');
    wrapper.style.width = `${doc.documentElement.clientWidth}px`;
    wrapper.style.height = `${doc.documentElement.clientHeight}px`;
  }
  probe.style.left = `${rect.x}px`;
  probe.style.top = `${rect.y}px`;
  probe.style.width = `${rect.w}px`;
  probe.style.height = `${rect.h}px`;
  copyProperties(probe.style, css, BOX_DECORATION);
  copyProperties(probe.style, css, OFFSET_PROPERTIES);
  let samplePath = path;
  const reference = /url\(/i.test(css.getPropertyValue('offset-path'))
    ? /^path\("([^"]+)"\)(.*)$/.exec(path)
    : null;
  if (reference) {
    let track = sample.referencePath;
    if (!track) {
      const svg = doc.createElementNS(SVG_NS, 'svg');
      svg.style.cssText = 'width:0;height:0;position:absolute;left:0;top:0';
      track = svg.appendChild(doc.createElementNS(SVG_NS, 'path'));
      track.id = 'motion-reference';
      sample.root.append(svg);
      sample.referencePath = track;
    }
    if (track.getAttribute('d') !== reference[1]) {
      track.setAttribute('d', reference[1]!);
      // WebKit needs the SVG resource laid out before the first CSS reference.
      if (host.parentNode !== doc.documentElement) doc.documentElement.append(host);
      track.getBoundingClientRect();
    }
    // A URL and an equivalent path string can have different positioning origins.
    samplePath = `url("#motion-reference")${reference[2]}`;
  }
  const resized = oldWidth !== wrapper.style.width || oldHeight !== wrapper.style.height;
  const rebuild = resized && probe.style.getPropertyValue('offset-path') === samplePath;
  if (rebuild) probe.style.display = 'none';
  else probe.style.setProperty('offset-path', samplePath);
  if (placement) {
    copyProperties(probe.style, css, ['translate', 'rotate', 'scale', 'transform-box']);
  } else {
    probe.style.translate = '';
    probe.style.rotate = '';
    probe.style.scale = '';
    probe.style.transformBox = '';
  }
  probe.style.transform = placement?.transform ?? '';
  probe.style.transformOrigin = placement?.origin ?? '';
  const left = pixels(css.borderLeftWidth) || 0;
  const top = pixels(css.borderTopWidth) || 0;
  origin.style.left = yAxis.style.left = `${-left}px`;
  origin.style.top = xAxis.style.top = `${-top}px`;
  xAxis.style.left = `${64 - left}px`;
  yAxis.style.top = `${64 - top}px`;
  if (host.parentNode !== doc.documentElement) doc.documentElement.append(host);
  const frame = (start: Element, x: Element, y: Element): ElementTransform => {
    const from = start.getBoundingClientRect();
    const right = x.getBoundingClientRect();
    const down = y.getBoundingClientRect();
    return {
      a: (right.x - from.x) / 64,
      b: (right.y - from.y) / 64,
      c: (down.x - from.x) / 64,
      d: (down.y - from.y) / 64,
      x: from.x,
      y: from.y,
    };
  };
  const baseFrame = frame(base, baseX, baseY);
  // A changed reference box must rebuild the browser's cached shape geometry.
  if (rebuild) probe.style.display = 'block';
  const inverse = inverseFrame(baseFrame);
  if (!inverse) return { ...IDENTITY_MATRIX, x: 0, y: 0 };
  const moved = frame(origin, xAxis, yAxis);
  const x = moved.x - baseFrame.x;
  const y = moved.y - baseFrame.y;
  return {
    ...composed(inverse, moved),
    x: inverse.a * x + inverse.c * y - rect.x,
    y: inverse.b * x + inverse.d * y - rect.y,
  };
}

interface MotionTurn {
  path: string;
  distance: string;
  rotate: string;
  position: string;
  box: Element | null;
  width: number;
  height: number;
  decoration: string;
  x: number;
  y: number;
  matrix: LinearTransform;
}

const motionTurns = new WeakMap<Element, MotionTurn>();

/** The turn a motion path gives an element. Reuse a sample while its governing CSS and box
 * are stable. A ray's direction is independent of its length and reference box. */
function motionRotation(el: Element, css: CSSStyleDeclaration, path: string): LinearTransform {
  const rotate = css.getPropertyValue('offset-rotate') || 'auto';
  const prior = motionTurns.get(el);
  const simplePath = path.startsWith('path(') && path.endsWith(')');
  if (
    simplePath &&
    prior?.path === path &&
    prior.rotate === rotate &&
    prior.position !== 'auto' &&
    prior.distance === css.getPropertyValue('offset-distance') &&
    prior.position === css.getPropertyValue('offset-position')
  )
    return prior.matrix;
  const parts = rotate.trim().split(/\s+/);
  let radians = 0;
  for (const part of parts) radians += angleOf(part) ?? 0;
  const reversed = parts.includes('reverse');
  if (reversed) radians += Math.PI;
  if (reversed || parts.includes('auto')) {
    const ray = /^ray\(\s*([^\s)]+)/.exec(path);
    const angle = angleOf(ray?.[1]);
    if (angle !== undefined) {
      radians += angle - Math.PI / 2;
    } else if (supportedMotionPath(el, path) && el.isConnected) {
      const html = el as HTMLElement;
      const position = css.getPropertyValue('offset-position');
      const distance = css.getPropertyValue('offset-distance');
      // Only paths defined in terms of a coord-box need its dimensions.
      const boxSizeMatters = !simplePath;
      const box = boxSizeMatters ? motionContainer(el, css) : null;
      const viewport = boxSizeMatters ? (box ?? el.ownerDocument.documentElement) : undefined;
      const reference = box ? el.ownerDocument.defaultView!.getComputedStyle(box) : undefined;
      const { w: width, h: height } = box
        ? clientArea(box, reference)
        : { w: viewport?.clientWidth ?? 0, h: viewport?.clientHeight ?? 0 };
      const decoration = reference
        ? reference.padding + reference.borderWidth + reference.borderRadius
        : '';
      const x = position === 'auto' ? html.offsetLeft || 0 : 0;
      const y = position === 'auto' ? html.offsetTop || 0 : 0;
      if (
        prior &&
        prior.path === path &&
        prior.rotate === rotate &&
        prior.distance === distance &&
        prior.position === position &&
        prior.box === box &&
        prior.width === width &&
        prior.height === height &&
        prior.decoration === decoration &&
        prior.x === x &&
        prior.y === y
      )
        return prior.matrix;
      const { a, b, c, d } = motionFrame(el, css, path, box, { x, y, w: 0, h: 0 });
      const matrix = { a, b, c, d };
      motionTurns.set(el, {
        path,
        rotate,
        distance,
        position,
        box,
        width,
        height,
        decoration,
        x,
        y,
        matrix,
      });
      return matrix;
    } else {
      trace('container', `offset-path: direction of ${path} unread`);
    }
  }
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { a: cos, b: sin, c: -sin, d: cos };
}

/** The transform that applies `inner`, then `outer`. */
function composed(outer: LinearTransform, inner: LinearTransform): LinearTransform {
  return {
    a: outer.a * inner.a + outer.c * inner.b,
    b: outer.b * inner.a + outer.d * inner.b,
    c: outer.a * inner.c + outer.c * inner.d,
    d: outer.b * inner.c + outer.d * inner.d,
  };
}

/** How an SVG viewport stretches its viewBox over its own layout box. */
export function viewBoxScale(svg: SVGSVGElement, { w, h } = contentBoxSize(svg)): AxisScale {
  const box = svg.viewBox?.baseVal;
  if (!box || !(box.width > 0 && box.height > 0 && w > 0 && h > 0)) return { x: 1, y: 1 };
  const x = w / box.width;
  const y = h / box.height;
  const fit = svg.getAttribute('preserveAspectRatio') ?? '';
  if (/\bnone\b/.test(fit)) return { x, y };
  const scale = /\bslice\b/.test(fit) ? Math.max(x, y) : Math.min(x, y);
  return { x: scale, y: scale };
}

/** The extent in the same user units as the SVG element’s content point. */
export function svgLayoutExtent(el: Element): { w: number; h: number } | null {
  if (el.localName !== 'svg') {
    const bounds = svgBounds(el);
    return bounds ? { w: bounds.width, h: bounds.height } : null;
  }
  const svg = el as SVGSVGElement;
  const box = svg.ownerSVGElement
    ? ownBox(svg, svg.getBoundingClientRect()).size()
    : contentBoxSize(svg);
  const scale = viewBoxScale(svg, box);
  return { w: box.w / scale.x, h: box.h / scale.y };
}

/**
 * The outermost `<svg>` around an SVG element, and the element's user space in
 * that svg's own CSS pixels: every viewBox and transform between the two.
 */
function svgSpan(el: Element): { svg: SVGSVGElement; matrix: LinearTransform } | undefined {
  let svg = (el as SVGElement).ownerSVGElement;
  while (svg?.ownerSVGElement) svg = svg.ownerSVGElement;
  // Both reach the screen through the same ancestors, which cancel.
  const inner = (el as SVGGraphicsElement).getScreenCTM?.();
  const outer = svg?.getScreenCTM?.();
  const inverse =
    outer && inverseFrame({ a: outer.a, b: outer.b, c: outer.c, d: outer.d, x: 0, y: 0 });
  if (!svg || !inner || !inverse) return undefined;
  const scale = viewBoxScale(svg);
  const { a, b, c, d } = composed(inverse, inner);
  return {
    svg,
    matrix: { a: a * scale.x, b: b * scale.y, c: c * scale.x, d: d * scale.y },
  };
}

function fraction(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? '');
  return Number.isFinite(parsed) ? parsed / (value?.endsWith('%') ? 100 : 1) : 1;
}

/** `matrix` inside one element's own `transform`, motion path, `scale` and `rotate`. */
function withOwnTransform(
  win: Window & Partial<Pick<typeof globalThis, 'DOMMatrixReadOnly'>>,
  el: Element,
  css: CSSStyleDeclaration,
  { a, b, c, d }: LinearTransform,
): LinearTransform {
  const transform = css.transform;
  let outer: LinearTransform =
    transform && transform !== 'none' && win.DOMMatrixReadOnly
      ? new win.DOMMatrixReadOnly(transform)
      : IDENTITY_MATRIX;
  // The path's turn falls between the element's transform and its scale.
  const path = motionPath(el, css.getPropertyValue?.('offset-path'));
  if (path && path !== 'none') outer = composed(motionRotation(el, css, path), outer);
  const [x, y = x] = css.scale?.trim().split(/\s+/) ?? [];
  const sx = fraction(x);
  const sy = fraction(y);
  const leftX = sx * (outer.a * a + outer.c * b);
  const leftY = sy * (outer.b * a + outer.d * b);
  const rightX = sx * (outer.a * c + outer.c * d);
  const rightY = sy * (outer.b * c + outer.d * d);
  const rotate = individualRotation(css.rotate);
  return {
    a: rotate.a * leftX + rotate.c * leftY,
    b: rotate.b * leftX + rotate.d * leftY,
    c: rotate.a * rightX + rotate.c * rightY,
    d: rotate.b * rightX + rotate.d * rightY,
  };
}

function transformLength(value: string | undefined, span: number): number {
  if (!value) return 0;
  const length = cssLength(value, span);
  if (Number.isFinite(length)) return length;
  trace('layout', 'Cannot resolve a CSS transform length', value);
  return 0;
}

function originAlong(value: string | undefined, size: number): number {
  if (value === 'left' || value === 'top') return 0;
  if (value === 'right' || value === 'bottom') return size;
  if (!value || value === 'center') return size / 2;
  return transformLength(value, size);
}

type StyleMap = { get(name: string): { toString(): string } | undefined };

function styleMapOf(el: Element): StyleMap | undefined {
  return (el as Element & { computedStyleMap?(): StyleMap }).computedStyleMap?.();
}

const marginProbes = new WeakSet<Node>();

export function isMarginProbe(node: Node): boolean {
  return marginProbes.has(node);
}

/** The physical margins that occupy fixed space in the surrounding layout. */
export function fixedMargins(el: HTMLElement, css: CSSStyleDeclaration | undefined) {
  const names = ['margin-left', 'margin-right', 'margin-top', 'margin-bottom'] as const;
  const values = names.map((name) => Number.parseFloat(css?.getPropertyValue(name) ?? '') || 0);
  if (!values.some(Boolean)) return values;
  const map = styleMapOf(el);
  const clearAuto = (read: (name: string) => string | undefined) => {
    names.forEach((name, index) => {
      if (values[index] && read(name) === 'auto') values[index] = 0;
    });
  };
  if (map) clearAuto((name) => map.get(name)?.toString());
  else {
    const view = el.ownerDocument.defaultView;
    const parent = el.parentNode;
    if (view && parent) {
      const copy = el.cloneNode(false) as HTMLElement;
      marginProbes.add(copy);
      copy.style.setProperty('display', 'none', 'important');
      copy.style.setProperty('transition', 'none', 'important');
      parent.insertBefore(copy, el.nextSibling);
      try {
        const computed = view.getComputedStyle(copy);
        clearAuto((name) => computed.getPropertyValue(name));
      } finally {
        copy.remove();
      }
    }
  }
  return values;
}

/** CSSOM resolves these properties against the current size. On engines without
 * Typed OM, sample at the destination size without changing the pane’s selectors. */
function resizedStyle(
  el: Element,
  css: CSSStyleDeclaration,
  w: number,
  h: number,
): { transform: string; origin: string } {
  const html = el as HTMLElement;
  const current = { transform: css.transform, origin: css.transformOrigin };
  // Some Typed OM implementations cannot represent stepped math in a transform.
  const stepped = /\b(?:round|mod|rem)\(/i;
  if (
    !stepped.test(html.style?.transform ?? '') &&
    !stepped.test(html.style?.transformOrigin ?? '')
  ) {
    const map = styleMapOf(el);
    const transform = map?.get('transform')?.toString();
    if (map && (transform || current.transform === 'none' || !current.transform))
      return {
        transform: transform || current.transform,
        origin: map.get('transform-origin')?.toString() || current.origin,
      };
  }
  const view = el.ownerDocument.defaultView;
  if (!view || !html.animate || !el.isConnected) return current;
  const drawn = borderBoxSize(el, css);
  if (drawn.w === w && drawn.h === h) return current;

  const borderBox = css.boxSizing === 'border-box';
  const width = `${Math.max(0, w - (borderBox ? 0 : sumPixels([css.paddingLeft, css.paddingRight, css.borderLeftWidth, css.borderRightWidth])))}px`;
  const height = `${Math.max(0, h - (borderBox ? 0 : sumPixels([css.paddingTop, css.paddingBottom, css.borderTopWidth, css.borderBottomWidth])))}px`;
  const animation = html.animate(
    {
      width,
      height,
      minWidth: width,
      maxWidth: width,
      minHeight: height,
      maxHeight: height,
    },
    { duration: 1, fill: 'both' },
  );
  try {
    animation.pause();
    animation.currentTime = 1;
    const destination = view.getComputedStyle(el);
    return { transform: destination.transform, origin: destination.transformOrigin };
  } finally {
    animation.cancel();
  }
}

function resolveTransform(transform: string, w: number, h: number): string {
  if (!/%|translate(?:3d|[xyz])?\([^)]*\(/i.test(transform)) return transform;
  return components(transform)
    .map((functionText) => {
      const call = /^(translate(?:3d|[xyz])?)\((.*)\)$/i.exec(functionText);
      if (!call) return functionText;
      const name = call[1]!;
      const args = transformArguments(call[2]!);
      const sizes = name.toLowerCase() === 'translatey' ? [h] : [w, h, 0];
      const values = args.map((value, index) => `${transformLength(value, sizes[index] ?? 0)}px`);
      return `${name}(${values.join(', ')})`;
    })
    .join(' ');
}

/** The slot's CSS transform about the destination box's origin. */
export function placementTransform(
  slot: Element,
  css: CSSStyleDeclaration | undefined,
  rect: PlacedRect,
  atCurrentSize = false,
): ElementTransform | undefined {
  if (!css) return undefined;
  const { transform, translate, scale, rotate } = css;
  const path = motionPath(slot, css.getPropertyValue?.('offset-path'));
  const active = (value: string | undefined) => value && value !== 'none';
  if (!(active(transform) || active(translate) || active(scale) || active(rotate) || active(path)))
    return;
  const w = rect.turn?.w ?? rect.w;
  const h = rect.turn?.h ?? rect.h;
  const style =
    !atCurrentSize && (active(transform) || active(scale) || active(rotate) || active(path))
      ? resizedStyle(slot, css, w, h)
      : { transform, origin: css.transformOrigin };
  const turned = rect.turn ? `rotate(${rect.turn.deg}deg)` : 'none';
  const destinationTransform = active(style.transform) ? style.transform : turned;
  if (active(path) && supportedMotionPath(slot, path!)) {
    return motionFrame(
      slot,
      css,
      path!,
      motionContainer(slot, css),
      {
        x: rect.x + (rect.w - w) / 2,
        y: rect.y + (rect.h - h) / 2,
        w,
        h,
      },
      { transform: destinationTransform, origin: style.origin },
    );
  }

  const inset = css.transformBox === 'content-box' || css.transformBox === 'fill-box';
  const left = inset ? (pixels(css.borderLeftWidth) || 0) + (pixels(css.paddingLeft) || 0) : 0;
  const top = inset ? (pixels(css.borderTopWidth) || 0) + (pixels(css.paddingTop) || 0) : 0;
  const rw = inset
    ? Math.max(0, w - left - (pixels(css.borderRightWidth) || 0) - (pixels(css.paddingRight) || 0))
    : w;
  const rh = inset
    ? Math.max(0, h - top - (pixels(css.borderBottomWidth) || 0) - (pixels(css.paddingBottom) || 0))
    : h;
  const Matrix = slot.ownerDocument.defaultView?.DOMMatrixReadOnly;
  let own: LinearTransform = rect.turn
    ? turnedMatrix(IDENTITY_MATRIX, rect.turn.deg)
    : IDENTITY_MATRIX;
  let x = 0;
  let y = 0;
  if (active(style.transform)) {
    if (Matrix) {
      const native = new Matrix(resolveTransform(style.transform, rw, rh));
      own = native;
      x = native.e;
      y = native.f;
    } else if (style.transform.startsWith('matrix(')) {
      const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = style.transform
        .slice(7, -1)
        .split(',')
        .map(Number);
      own = { a, b, c, d };
      x = e;
      y = f;
    }
  }
  if (active(path)) {
    const motion = motionRotation(slot, css, path!);
    own = composed(motion, own);
    [x, y] = [motion.a * x + motion.c * y, motion.b * x + motion.d * y];
  }

  const [sx, sy = sx] = scale?.split(/\s+/) ?? [];
  const scaleX = fraction(sx);
  const scaleY = fraction(sy);
  const rotation = individualRotation(rotate);
  const matrix = composed(rotation, {
    a: own.a * scaleX,
    b: own.b * scaleY,
    c: own.c * scaleX,
    d: own.d * scaleY,
  });
  const [first, second] = components(style.origin ?? '');
  const swapped = first === 'top' || first === 'bottom' || second === 'left' || second === 'right';
  const ox = left + originAlong(swapped ? second : first, rw);
  const oy = top + originAlong(swapped ? first : second, rh);
  const [tx, ty] = components(translate ?? '');
  return {
    ...matrix,
    x:
      ox -
      matrix.a * ox -
      matrix.c * oy +
      rotation.a * scaleX * x +
      rotation.c * scaleY * y +
      transformLength(tx, rw),
    y:
      oy -
      matrix.b * ox -
      matrix.d * oy +
      rotation.b * scaleX * x +
      rotation.d * scaleY * y +
      transformLength(ty, rh),
  };
}

/** The drawn border box's own transform, in its unzoomed CSS coordinates. */
export function drawnBoxTransform(el: HTMLElement): ElementTransform | undefined {
  const win = el.ownerDocument.defaultView;
  if (!win?.DOMMatrixReadOnly) return undefined;
  const css = win.getComputedStyle(el);
  return (
    placementTransform(el, css, { x: 0, y: 0, z: 0, ...borderBoxSize(el, css) }) ?? {
      ...IDENTITY_MATRIX,
      x: 0,
      y: 0,
    }
  );
}

/** The CSS `zoom` an element is drawn at, its ancestors' included. */
export function cumulativeZoom(el: Element): number {
  const measured = (el as Element & { currentCSSZoom?: number }).currentCSSZoom;
  if (measured !== undefined) return measured || 1;
  const win = el.ownerDocument.defaultView;
  let zoom = 1;
  // Not every engine reports `currentCSSZoom`: WebKit's Linux build doesn't.
  for (let node: Element | null = win ? el : null; node; node = composedParent(node))
    zoom *= fraction(win!.getComputedStyle(node).zoom);
  return zoom || 1;
}

/** Compose the linear part of the element's own and ancestor transforms. */
export function linearTransform(el: Element): LinearTransform {
  const win = el.ownerDocument?.defaultView;
  let matrix = IDENTITY_MATRIX;
  if (win) {
    const measuredZoom = (el as Element & { currentCSSZoom?: number }).currentCSSZoom;
    let zoom = measuredZoom ?? 1;
    let inTopLayer = false;
    for (let node: Element | null = el; node !== null; node = composedParent(node)) {
      if (!inTopLayer && node !== el && node.localName === 'foreignObject') {
        // The native matrix holds the CSS transforms inside the svg as well.
        const span = svgSpan(node);
        if (span) {
          matrix = composed(span.matrix, matrix);
          node = span.svg;
        }
      }
      const css = win.getComputedStyle(node);
      if (measuredZoom === undefined) zoom *= fraction(css.zoom);
      if (inTopLayer) continue;
      if (css.display !== 'contents' && !isOrdinaryInline(node, css))
        matrix = withOwnTransform(win, node, css, matrix);
      if (isTopLayer(node)) {
        if (measuredZoom !== undefined) break;
        inTopLayer = true;
      }
    }
    if (zoom > 0 && zoom !== 1) {
      const { a, b, c, d } = matrix;
      matrix = { a: a * zoom, b: b * zoom, c: c * zoom, d: d * zoom };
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

/** The SVG element whose coordinates lay out `el`, when `el` is a viewport nested in another SVG. */
export function viewportParent(el: Element): SVGGraphicsElement | undefined {
  const parent = el.localName === 'svg' ? el.parentElement : null;
  return parent?.namespaceURI === SVG_NS && parent.localName !== 'foreignObject'
    ? (parent as Element as SVGGraphicsElement)
    : undefined;
}

/** SVG geometry percentages use the nearest viewport's own user coordinates. */
function nestedViewportGeometry(
  svg: SVGSVGElement,
  css: CSSStyleDeclaration,
): { x: number; y: number; w: number; h: number } {
  let reference: { w: number; h: number } | undefined;
  const length = (key: 'x' | 'y' | 'width' | 'height', axis: 'w' | 'h') => {
    const attr = svg.getAttribute(key);
    const declared =
      css.getPropertyValue(key) ||
      (attr && Number.isFinite(Number(attr)) ? `${attr}px` : (attr ?? ''));
    const absolute = cssLength(declared, 0);
    if (Number.isFinite(absolute)) {
      if (!declared.includes('%')) return absolute;
      if (!reference) {
        const enclosing = svg.ownerSVGElement;
        const box = enclosing?.viewBox?.baseVal;
        if (box && box.width > 0 && box.height > 0) {
          reference = { w: box.width, h: box.height };
        } else if (enclosing) {
          reference = enclosing.ownerSVGElement
            ? nestedViewportGeometry(
                enclosing,
                enclosing.ownerDocument.defaultView!.getComputedStyle(enclosing),
              )
            : (svgLayoutExtent(enclosing) ?? undefined);
        }
      }
      if (reference) {
        const resolved = cssLength(declared, reference[axis]);
        if (Number.isFinite(resolved)) return resolved;
      }
    }
    return svg[key]?.animVal.value ?? 0;
  };
  return {
    x: length('x', 'w'),
    y: length('y', 'h'),
    w: length('width', 'w'),
    h: length('height', 'h'),
  };
}

/**
 * An element's own size and its transform into viewport space, from what lays it out: SVG user
 * units for a graphic, those of the SVG around it for a nested viewport, and CSS for the rest.
 * A viewport's own viewBox scales what it holds, not its box.
 */
export function ownBox(
  el: Element,
  rect: DOMRectReadOnly,
  cssMatrix?: LinearTransform,
): { frame: ElementTransform; size: () => { w: number; h: number } } {
  const parent = viewportParent(el);
  const outer = parent?.getScreenCTM?.();
  const win = el.ownerDocument?.defaultView;
  if (outer && win) {
    const css = win.getComputedStyle(el);
    const { x: left, y: top, w, h } = nestedViewportGeometry(el as SVGSVGElement, css);
    const own = placementTransform(el, css, { x: left, y: top, z: 0, w, h }, true) ?? {
      ...IDENTITY_MATRIX,
      x: 0,
      y: 0,
    };
    const matrix = composed(outer, own);
    const tx = own.a * left + own.c * top + own.x;
    const ty = own.b * left + own.d * top + own.y;
    const x = outer.e + outer.a * tx + outer.c * ty;
    const y = outer.f + outer.b * tx + outer.d * ty;
    return { frame: { ...matrix, x, y }, size: () => ({ w, h }) };
  }
  const native = el.localName === 'svg' ? undefined : svgTransform(el);
  const bounds = native && svgBounds(el);
  if (native && bounds)
    return { frame: native, size: () => ({ w: bounds.width, h: bounds.height }) };
  return { frame: native ?? cssBoxTransform(el, rect, cssMatrix), size: () => borderBoxSize(el) };
}

/** A box's transform from its layout coordinates into viewport space. */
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
  // The actual dimensions recover any gain missing from the computed
  // transforms, including in adapters that only supply box measurements.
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

/**
 * The box inside the border and scrollbars, from the border box's own corner. The DOM rounds its
 * client metrics to whole pixels, so CSS lengths replace all of them but the scrollbars.
 */
export function clientArea(
  el: Element,
  css = el.ownerDocument?.defaultView?.getComputedStyle(el),
): { x: number; y: number; w: number; h: number } {
  const { clientLeft = 0, clientTop = 0, clientWidth = 0, clientHeight = 0 } = el;
  const inset = (client: number, width: string) => {
    const border = pixels(width);
    // clientLeft can include a scrollbar on the left in right-to-left layouts.
    return Number.isFinite(border) ? border + Math.max(0, client - Math.round(border)) : client;
  };
  const sized = css && !isOrdinaryInline(el, css) ? css : undefined;
  return {
    x: inset(clientLeft, css?.borderLeftWidth ?? ''),
    y: inset(clientTop, css?.borderTopWidth ?? ''),
    w: paddingExtent(
      clientWidth,
      sized,
      sized?.width,
      [sized?.paddingLeft, sized?.paddingRight],
      [sized?.borderLeftWidth, sized?.borderRightWidth],
    ),
    h: paddingExtent(
      clientHeight,
      sized,
      sized?.height,
      [sized?.paddingTop, sized?.paddingBottom],
      [sized?.borderTopWidth, sized?.borderBottomWidth],
    ),
  };
}

type Sides = readonly (string | undefined)[];

function sumPixels(sides: Sides): number {
  return sides.reduce((sum, side) => sum + (pixels(side ?? '') || 0), 0);
}

/** One extent of the padding box less its scrollbar, at CSS precision where `declared` gives it. */
function paddingExtent(
  client: number,
  style: CSSStyleDeclaration | undefined,
  declared: string | undefined,
  padding: Sides,
  border: Sides,
): number {
  const size = pixels(declared ?? '');
  if (!Number.isFinite(size)) return client;
  const paddingBox =
    style?.boxSizing === 'border-box' ? size - sumPixels(border) : size + sumPixels(padding);
  // Whatever a whole pixel or more narrows the client box is a scrollbar, not rounding.
  const omitted = paddingBox - client;
  return paddingBox - (omitted >= 1 ? Math.round(omitted) : 0);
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

/** Whether the topmost element painted at the point is drawn inside `el`, wherever `el`'s own box ends. */
export function pointOnDescendant(point: ScreenPoint, el: Element): boolean {
  const roots: ShadowRoot[] = [];
  let scope = el.getRootNode?.();
  while (scope && 'host' in scope) {
    roots.unshift(scope as ShadowRoot);
    scope = (scope as ShadowRoot).host.getRootNode();
  }
  let hit = el.ownerDocument?.elementFromPoint?.(point.x, point.y) ?? null;
  // A document names the shadow host, so ask each root down to the element's own.
  for (const root of roots) {
    if (hit !== root.host) break;
    hit = root.elementFromPoint(point.x, point.y);
  }
  // A pane in the element's own shadow root is reported as the element too.
  if (hit === el && el.shadowRoot) hit = el.shadowRoot.elementFromPoint(point.x, point.y);
  return hit !== null && hit !== el && composedContains(el, hit);
}

/** A screen hit within the border box, including a rotated or skewed box. */
export function pointInElementBox(point: ScreenPoint, el: Element): boolean {
  const rect = el.getBoundingClientRect();
  const inside = (box: DOMRectReadOnly) =>
    point.x >= box.left &&
    point.x < box.left + box.width &&
    point.y >= box.top &&
    point.y < box.top + box.height;
  const nested = viewportParent(el);
  if (!nested && !inside(rect)) return false;
  const fragments = elementFragments(el);
  if (fragments) {
    const matrix = linearTransform(el);
    if (matrix.b === 0 && matrix.c === 0) return fragments.some(inside);
    const inverse = inverseFrame({ ...matrix, x: 0, y: 0 });
    if (!inverse) return false;
    if (!fragments.some(inside)) return false;
    const sizes = fragmentBoxSizes(el, matrix, fragments);
    return fragments.some((fragment, i) => {
      if (!inside(fragment)) return false;
      const size = sizes[i];
      if (!size) return true;
      const dx = point.x - (fragment.x + fragment.width / 2);
      const dy = point.y - (fragment.y + fragment.height / 2);
      return (
        Math.abs(inverse.a * dx + inverse.c * dy) <= size.w / 2 &&
        Math.abs(inverse.b * dx + inverse.d * dy) <= size.h / 2
      );
    });
  }
  const { frame, size } = ownBox(el, rect);
  if (!nested && frame.b === 0 && frame.c === 0) return true;
  const inverse = inverseFrame(frame);
  if (!inverse) return false;
  const { w, h } = size();
  const dx = point.x - frame.x;
  const dy = point.y - frame.y;
  const x = inverse.a * dx + inverse.c * dy;
  const y = inverse.b * dx + inverse.d * dy;
  if (nested) return x >= 0 && x < w && y >= 0 && y < h;
  return (w <= 0 || (x >= 0 && x <= w)) && (h <= 0 || (y >= 0 && y <= h));
}

/** The separate boxes of a fragmented element, when the DOM reports more than one. */
export function elementFragments(el: Element): DOMRect[] | undefined {
  const rects = el.getClientRects?.();
  return rects && rects.length > 1 ? Array.from(rects) : undefined;
}

/**
 * Recover the own size of each fragment of `el` from its axis-aligned screen
 * bounds. Near a 45-degree turn those bounds give only the sum of the two
 * extents, so the extent every fragment shares comes from the element's own
 * layout: an inline's line height, or the column width of a block split across
 * columns. A size is undefined when that is missing too.
 */
export function fragmentBoxSizes(
  el: Element,
  matrix: LinearTransform,
  fragments: readonly DOMRectReadOnly[],
): ({ w: number; h: number } | undefined)[] {
  const a = Math.abs(matrix.a);
  const b = Math.abs(matrix.b);
  const c = Math.abs(matrix.c);
  const d = Math.abs(matrix.d);
  const determinant = a * d - b * c;
  const conditioning = Math.abs(determinant) / Math.max(a * d, b * c);
  // Dividing by a small determinant magnifies the rounding of the bounds past
  // the half pixel an offset size is rounded by.
  const shared = conditioning < 0.05 ? sharedExtent(el, matrix, fragments) : undefined;
  return fragments.map(({ width, height }) => {
    if (shared) {
      const { extent, axis } = shared;
      const [across, along] = axis === 'w' ? [a + b, c + d] : [c + d, a + b];
      const length = Math.max(0, (width + height - across * extent) / along);
      return axis === 'w' ? { w: extent, h: length } : { w: length, h: extent };
    }
    if (!(conditioning > 1e-9)) return undefined;
    return {
      w: Math.max(0, (width * d - height * c) / determinant),
      h: Math.max(0, (height * a - width * b) / determinant),
    };
  });
}

/** The one extent every fragment of `el` has: across the line for a wrapped inline, along it for
 *  a block split across columns. */
function sharedExtent(
  el: Element,
  matrix: LinearTransform,
  fragments: readonly DOMRectReadOnly[],
): { extent: number; axis: 'w' | 'h' } | undefined {
  const style = el.ownerDocument?.defaultView?.getComputedStyle(el);
  if (!style) return undefined;
  const vertical = /^(?:vertical|sideways)/.test(style.writingMode ?? '');
  if (!isOrdinaryInline(el, style)) {
    // A block split across columns keeps its inline size in each. Its offset box cannot say:
    // that is the unsplit height, or spans the columns.
    const axis = vertical ? 'h' : 'w';
    if (!Number.isFinite(pixels(vertical ? style.height : style.width))) return undefined;
    const extent = borderBoxSize(el)[axis];
    return extent > 0 ? { extent, axis } : undefined;
  }
  // An inline's offset box spans its lines.
  const inverse = inverseFrame({ ...matrix, x: 0, y: 0 });
  if (!inverse) return undefined;
  let first = Number.POSITIVE_INFINITY;
  let last = Number.NEGATIVE_INFINITY;
  for (const { x, y, width, height } of fragments) {
    const cx = x + width / 2;
    const cy = y + height / 2;
    const at = vertical ? inverse.a * cx + inverse.c * cy : inverse.b * cx + inverse.d * cy;
    first = Math.min(first, at);
    last = Math.max(last, at);
  }
  const { offsetWidth = 0, offsetHeight = 0 } = el as HTMLElement;
  const extent = (vertical ? offsetWidth : offsetHeight) - (last - first);
  return extent > 0 ? { extent, axis: vertical ? 'w' : 'h' } : undefined;
}

/** The untransformed content extent, excluding padding, borders and scrollbars. */
export function contentBoxSize(el: Element): { w: number; h: number } {
  const style = el.ownerDocument?.defaultView?.getComputedStyle(el);
  if (style?.display === 'none' || (style && isOrdinaryInline(el, style))) return { w: 0, h: 0 };
  // A hidden graphic can still report its geometry, so ask first whether the
  // element is rendered at all.
  if (!el.clientWidth && !el.clientHeight && !el.getClientRects().length) return { w: 0, h: 0 };
  if (el.localName !== 'svg') {
    const bounds = svgBounds(el);
    if (bounds) return { w: bounds.width, h: bounds.height };
  }
  const content = (client: number, declared: string | undefined, padding: Sides, border: Sides) =>
    Math.max(0, paddingExtent(client, style, declared, padding, border) - sumPixels(padding));
  return {
    w: content(
      el.clientWidth,
      style?.width,
      [style?.paddingLeft, style?.paddingRight],
      [style?.borderLeftWidth, style?.borderRightWidth],
    ),
    h: content(
      el.clientHeight,
      style?.height,
      [style?.paddingTop, style?.paddingBottom],
      [style?.borderTopWidth, style?.borderBottomWidth],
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
  const Observer = frame.ownerDocument?.defaultView?.ResizeObserver ?? globalThis.ResizeObserver;
  if (!Observer) return () => {};
  const ro = new Observer((entries) => {
    const r = entries[0]?.contentRect;
    if (r) report(r.width, r.height);
  });
  ro.observe(frame);
  return () => ro.disconnect();
}
