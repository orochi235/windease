import { clipEdge, containsPaint, overflowOf } from '../clip-box.js';
import { elementFrame, holdingAncestors } from '../element-frame.js';
import type { NodeId, Rect, Size } from '../index.js';
import type { ExtentAxis } from '../layout/limits.js';
import type { ScreenDelta } from '../space.js';
import { isTraceEnabled, trace } from '../trace.js';
import {
  borderBoxSize,
  isOrdinaryInline,
  linearTransform,
  transformedBounds,
} from '../view-dom.js';
import { clipPathBounds } from './workspace-clip-path.js';

export type ZoomFrame = {
  id: NodeId;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Set when no upright box in the containing block covers the workspace. */
  transform?: string;
};
type Box = Omit<Rect, 'z'>;
export type MeasuredRoot = Rect & {
  scaleX: number;
  widthAxis: ExtentAxis;
  heightAxis: ExtentAxis;
  left: number;
  right: number;
  top: number;
  bottom: number;
  scaleY: number;
  clip: Box;
  /** What its padding and border add to a CSS `width` or `height`: nothing when they are inside it. */
  outset: Size;
  /** Its writing mode runs lines down the page, so its inline size is its height. */
  vertical: boolean;
};

/** Resolve the workspace's padding box in the zoomed root's containing block. */
export function measureZoomFrame(
  wrapper: HTMLElement,
  root: HTMLElement,
  id: NodeId,
): ZoomFrame | undefined {
  if (isTraceEnabled('workspace')) {
    const view = root.ownerDocument.defaultView;
    for (
      let frame = root.parentElement;
      view && frame && frame !== wrapper;
      frame = frame.parentElement
    ) {
      const style = view.getComputedStyle(frame);
      if (
        style.display !== 'contents' &&
        ((style.clipPath && style.clipPath !== 'none') ||
          (!isOrdinaryInline(frame, style) &&
            (containsPaint(style) ||
              overflowOf(style, 'x') !== 'visible' ||
              overflowOf(style, 'y') !== 'visible')))
      ) {
        trace('workspace', 'Ancestor can clip the zoomed root', { id, frame });
        break;
      }
    }
  }
  const containing = root.offsetParent;
  if (!containing) return undefined;
  const w = wrapper.clientWidth;
  const h = wrapper.clientHeight;
  const from = elementFrame(wrapper);
  const { x: left, y: top } = from.scroll;
  if (containing === wrapper) return { id, x: left, y: top, w, h };
  const to = elementFrame(containing);
  const across = to.toLayoutDelta({ dx: from.matrix.a, dy: from.matrix.b } as ScreenDelta);
  const down = to.toLayoutDelta({ dx: from.matrix.c, dy: from.matrix.d } as ScreenDelta);
  const flat = (...values: number[]) => values.every((value) => Math.abs(value) < 1e-4);
  if (!flat(across.dy, down.dx) && !flat(across.dx, down.dy)) {
    const origin = to.toLayout(from.toScreen({ x: left, y: top, z: 0, w: 0, h: 0 }));
    const matrix = [across.dx, across.dy, down.dx, down.dy].map((value) => value.toFixed(6));
    return { id, ...origin, w, h, transform: `matrix(${matrix.join(', ')}, 0, 0)` };
  }
  const corners = [
    [left, top],
    [left + w, top],
    [left, top + h],
    [left + w, top + h],
  ].map(([x = 0, y = 0]) => to.toLayout(from.toScreen({ x, y, z: 0, w: 0, h: 0 })));
  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { id, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function sameZoomFrame(a: ZoomFrame | undefined, b: ZoomFrame | undefined): boolean {
  return (
    a?.id === b?.id &&
    a?.x === b?.x &&
    a?.y === b?.y &&
    a?.w === b?.w &&
    a?.h === b?.h &&
    a?.transform === b?.transform
  );
}

export function clipBox<T extends Box>(box: T, bounds: Box, clipX = true, clipY = true): T {
  const x = clipX ? Math.max(bounds.x, box.x) : box.x;
  const y = clipY ? Math.max(bounds.y, box.y) : box.y;
  return {
    ...box,
    x,
    y,
    w: clipX ? Math.max(0, Math.min(box.x + box.w, bounds.x + bounds.w) - x) : box.w,
    h: clipY ? Math.max(0, Math.min(box.y + box.h, bounds.y + bounds.h) - y) : box.h,
  };
}

/** The padding and border a CSS size leaves out, as `box-sizing` has it. */
function sizeOutset(style: CSSStyleDeclaration | undefined): Size {
  if (!style || style.boxSizing === 'border-box') return { w: 0, h: 0 };
  const px = (value: string) => Number.parseFloat(value) || 0;
  return {
    w:
      px(style.paddingLeft) +
      px(style.paddingRight) +
      px(style.borderLeftWidth) +
      px(style.borderRightWidth),
    h:
      px(style.paddingTop) +
      px(style.paddingBottom) +
      px(style.borderTopWidth) +
      px(style.borderBottomWidth),
  };
}

/** Each root's box relative to the workspace's padding box, in its own pixels. */
export function measure(
  wrapper: HTMLElement,
  els: ReadonlyMap<NodeId, HTMLElement>,
): ReadonlyMap<NodeId, MeasuredRoot> {
  const { rectOf, scroll, toLayout, toLayoutDelta } = elementFrame(wrapper);
  const relativeScale = (scale: number): number => {
    // Computed CSS and client boxes have slightly different decimal precision.
    // Preserve ordinary unscaled sizes rather than feeding that noise back.
    return Math.abs(scale - 1) < 1e-4 ? 1 : scale;
  };
  const parents = new Map<
    HTMLElement,
    { content: Box; edge: Box; paint: boolean; clipX: boolean; clipY: boolean; shape?: Box }
  >();
  const contentOf = (parent: HTMLElement) => {
    const cached = parents.get(parent);
    if (cached) return cached;
    const { box: screen, matrix: frame, origin: screenOrigin } = elementFrame(parent);
    const style = parent.ownerDocument.defaultView?.getComputedStyle(parent);
    const left = Number.parseFloat(style?.paddingLeft ?? '') || 0;
    const right = Number.parseFloat(style?.paddingRight ?? '') || 0;
    const top = Number.parseFloat(style?.paddingTop ?? '') || 0;
    const bottom = Number.parseFloat(style?.paddingBottom ?? '') || 0;
    const across = toLayoutDelta({ dx: frame.a, dy: frame.b } as ScreenDelta);
    const down = toLayoutDelta({ dx: frame.c, dy: frame.d } as ScreenDelta);
    const flat = (...values: number[]) => values.every((value) => Math.abs(value) < 1e-4);
    const turned = !flat(across.dy, down.dx);
    const own = borderBoxSize(parent);
    const upright = frame.b === 0 && frame.c === 0;
    const outerW =
      parent.offsetWidth || (upright && frame.a ? screen.w / Math.abs(frame.a) : own.w);
    const outerH =
      parent.offsetHeight || (upright && frame.d ? screen.h / Math.abs(frame.d) : own.h);
    const origin = toLayout(screenOrigin);
    const relative = { a: across.dx, b: across.dy, c: down.dx, d: down.dy };
    /** The workspace bounds of a box in the frame's own pixels, from its border corner. */
    const project = (box: Box): Box => {
      const bounds = transformedBounds(relative, box);
      return { ...bounds, x: bounds.x + origin.x, y: bounds.y + origin.y };
    };
    const borderRight = Number.parseFloat(style?.borderRightWidth ?? '') || 0;
    const borderBottom = Number.parseFloat(style?.borderBottomWidth ?? '') || 0;
    const { clientLeft, clientTop, clientWidth, clientHeight } = parent;
    // A laid-out scrollport can be zero. Only infer dimensions when the host
    // supplies a border box without any native box or scroll metrics.
    const hasClientMetrics =
      (clientWidth === 0 || clientHeight === 0) &&
      (parent.scrollWidth > 0 || parent.scrollHeight > 0 || parent.getClientRects().length > 0);
    const padding = {
      x: clientLeft,
      y: clientTop,
      w: hasClientMetrics
        ? clientWidth
        : clientWidth || Math.max(0, outerW - clientLeft - borderRight),
      h: hasClientMetrics
        ? clientHeight
        : clientHeight || Math.max(0, outerH - clientTop - borderBottom),
    };
    const content = {
      x: padding.x + left,
      y: padding.y + top,
      w: Math.max(0, padding.w - left - right),
      h: Math.max(0, padding.h - top - bottom),
    };
    const hasBox = style?.display !== 'contents';
    const clipsOverflow = hasBox && !(style && isOrdinaryInline(parent, style));
    const paint = clipsOverflow && containsPaint(style);
    const clipPath = style?.clipPath;
    let shape: Box | undefined;
    if (hasBox && style && clipPath && clipPath !== 'none') {
      const border = borderBoxSize(parent);
      const reference = (name: string): Box => {
        const px = (value: string) => Number.parseFloat(value) || 0;
        const borderWidth = border.w || outerW;
        const borderHeight = border.h || outerH;
        if (name === 'margin-box') {
          const x = -px(style.marginLeft);
          const y = -px(style.marginTop);
          return {
            x,
            y,
            w: Math.max(0, borderWidth - x + px(style.marginRight)),
            h: Math.max(0, borderHeight - y + px(style.marginBottom)),
          };
        }
        const content = name === 'content-box' || name === 'fill-box';
        if (!content && name !== 'padding-box') {
          return { x: 0, y: 0, w: borderWidth, h: borderHeight };
        }
        const x = px(style.borderLeftWidth) + (content ? left : 0);
        const y = px(style.borderTopWidth) + (content ? top : 0);
        return {
          x,
          y,
          w: Math.max(0, borderWidth - x - borderRight - (content ? right : 0)),
          h: Math.max(0, borderHeight - y - borderBottom - (content ? bottom : 0)),
        };
      };
      const box = clipPathBounds(clipPath, reference, relative);
      if (box) shape = { ...box, x: box.x + origin.x, y: box.y + origin.y };
      else trace('workspace', 'Cannot resolve a workspace clip-path', { parent, clipPath });
    }
    const clips = {
      x: clipsOverflow && overflowOf(style, 'x') !== 'visible',
      y: clipsOverflow && overflowOf(style, 'y') !== 'visible',
    };
    // A quarter turn swaps the axes. At any other angle a single clipped axis
    // leaves a slanted band, whose bounds have no edge.
    const swapped = turned && flat(across.dx, down.dy);
    const both = clips.x && clips.y;
    const bounds = {
      content: project(content),
      edge: project(
        clipEdge(style, {
          'border-box': { x: 0, y: 0, w: outerW, h: outerH },
          'padding-box': padding,
          'content-box': content,
        }),
      ),
      paint,
      clipX: swapped ? clips.y : turned ? both : clips.x,
      clipY: swapped ? clips.x : turned ? both : clips.y,
      ...(shape ? { shape } : {}),
    };
    parents.set(parent, bounds);
    return bounds;
  };
  const workspace = contentOf(wrapper);
  const budget = workspace.content;
  const wrapperStyle = wrapper.ownerDocument.defaultView?.getComputedStyle(wrapper);
  const scrollable = (overflow: string | undefined) =>
    overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden' || overflow === 'overlay';
  const scrollsX =
    scrollable(wrapperStyle?.overflowX || wrapperStyle?.overflow) &&
    (scroll.x !== 0 || wrapper.scrollWidth > wrapper.clientWidth);
  const scrollsY =
    scrollable(wrapperStyle?.overflowY || wrapperStyle?.overflow) &&
    (scroll.y !== 0 || wrapper.scrollHeight > wrapper.clientHeight);
  const out = new Map<NodeId, MeasuredRoot>();
  for (const [id, el] of els) {
    const bounds = rectOf(el);
    // A root out of view has no box; a seam must not be drawn against one.
    if (bounds.w === 0 && bounds.h === 0) continue;
    const rect = clipBox(bounds, budget, !scrollsX, !scrollsY);
    // Compare the uncut border boxes at CSS precision. Rounded offsets make
    // the same unscaled pane report different scales during a subpixel drag.
    // Bounds-only adapters may report a screen box without running layout.
    // Their declared width does not necessarily describe that measured box.
    const own =
      el.offsetWidth || el.offsetHeight || el.getClientRects().length
        ? borderBoxSize(el)
        : undefined;
    const matrix = linearTransform(el);
    const across = toLayoutDelta({ dx: matrix.a, dy: matrix.b } as ScreenDelta);
    const down = toLayoutDelta({ dx: matrix.c, dy: matrix.d } as ScreenDelta);
    const upright = Math.abs(across.dy) < 1e-4 && Math.abs(down.dx) < 1e-4;
    const axis = (w: number, h: number, preferred: keyof Size): ExtentAxis => {
      const horizontal = Math.abs(w);
      const vertical = Math.abs(h);
      const dimension = horizontal === vertical ? preferred : horizontal > vertical ? 'w' : 'h';
      return dimension === 'w'
        ? { dimension, factor: relativeScale(horizontal || 1), fixed: vertical * (own?.h ?? 0) }
        : { dimension, factor: relativeScale(vertical || 1), fixed: horizontal * (own?.w ?? 0) };
    };
    const widthAxis =
      upright && own?.w ? axis(bounds.w / own.w, 0, 'w') : axis(across.dx, down.dx, 'w');
    const heightAxis =
      upright && own?.h ? axis(0, bounds.h / own.h, 'h') : axis(across.dy, down.dy, 'h');
    // Overflow frames constrain the handle, while the full pane extent within
    // the workspace still determines the resize budget and starting size.
    let clip = budget;
    let escapesWorkspace = false;
    const view = el.ownerDocument.defaultView;
    const style = view?.getComputedStyle(el);
    const ownClip = style?.clipPath;
    const ownShape = ownClip && ownClip !== 'none' ? contentOf(el).shape : undefined;
    if (ownShape) clip = clipBox(clip, ownShape);
    for (const { element: parent, holds, aboveTopLayer } of holdingAncestors(el)) {
      if (aboveTopLayer) {
        escapesWorkspace = true;
        break;
      }
      if (parent === wrapper) break;
      if (!view || !(parent instanceof view.HTMLElement)) continue;
      const bounds = contentOf(parent);
      clip = clipBox(
        clip,
        bounds.edge,
        bounds.paint || (holds && bounds.clipX),
        bounds.paint || (holds && bounds.clipY),
      );
      if (bounds.shape) clip = clipBox(clip, bounds.shape);
    }
    if (workspace.shape && !escapesWorkspace) clip = clipBox(clip, workspace.shape);
    const outset = sizeOutset(style);
    const vertical = /^(vertical|sideways)-/.test(style?.writingMode ?? '');
    let left = Number.parseFloat(style?.marginLeft ?? '') || 0;
    let right = Number.parseFloat(style?.marginRight ?? '') || 0;
    let top = Number.parseFloat(style?.marginTop ?? '') || 0;
    let bottom = Number.parseFloat(style?.marginBottom ?? '') || 0;
    // Typed OM preserves auto when the resolved style reports its used pixels.
    if ((left || right || top || bottom) && el.computedStyleMap) {
      const computed = el.computedStyleMap();
      if (left && computed.get('margin-left')?.toString() === 'auto') left = 0;
      if (right && computed.get('margin-right')?.toString() === 'auto') right = 0;
      if (top && computed.get('margin-top')?.toString() === 'auto') top = 0;
      if (bottom && computed.get('margin-bottom')?.toString() === 'auto') bottom = 0;
    }
    const margins = (a: number, b: number): [number, number] => [
      Math.abs(a) * (a < 0 ? right : left) + Math.abs(b) * (b < 0 ? bottom : top),
      Math.abs(a) * (a < 0 ? left : right) + Math.abs(b) * (b < 0 ? top : bottom),
    ];
    const [nearX, farX] = margins(
      upright ? Math.sign(across.dx) * widthAxis.factor : across.dx,
      upright ? 0 : down.dx,
    );
    const [nearY, farY] = margins(
      upright ? 0 : across.dy,
      upright ? Math.sign(down.dy) * heightAxis.factor : down.dy,
    );
    out.set(id, {
      ...rect,
      z: 0,
      scaleX: widthAxis.factor,
      scaleY: heightAxis.factor,
      widthAxis,
      heightAxis,
      left: nearX,
      right: farX,
      top: nearY,
      bottom: farY,
      clip,
      outset,
      vertical,
    });
  }
  return out;
}

export function sameRects(
  a: ReadonlyMap<NodeId, MeasuredRoot>,
  b: ReadonlyMap<NodeId, MeasuredRoot>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [id, r] of a) {
    const o = b.get(id);
    if (
      !o ||
      o.x !== r.x ||
      o.y !== r.y ||
      o.w !== r.w ||
      o.h !== r.h ||
      o.left !== r.left ||
      o.right !== r.right ||
      o.top !== r.top ||
      o.bottom !== r.bottom ||
      o.scaleX !== r.scaleX ||
      o.scaleY !== r.scaleY ||
      o.widthAxis.dimension !== r.widthAxis.dimension ||
      o.widthAxis.fixed !== r.widthAxis.fixed ||
      o.heightAxis.dimension !== r.heightAxis.dimension ||
      o.heightAxis.fixed !== r.heightAxis.fixed ||
      o.outset.w !== r.outset.w ||
      o.outset.h !== r.outset.h ||
      o.vertical !== r.vertical ||
      o.clip.x !== r.clip.x ||
      o.clip.y !== r.clip.y ||
      o.clip.w !== r.clip.w ||
      o.clip.h !== r.clip.h
    )
      return false;
  }
  return true;
}
