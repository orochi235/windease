import { elementFrame, holdingAncestors } from '../element-frame.js';
import type { NodeId, Rect } from '../index.js';
import { onScreen, type ScreenDelta } from '../space.js';
import { isTraceEnabled, trace } from '../trace.js';
import { borderBoxSize, elementScale } from '../view-dom.js';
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
export type MeasuredRoot = Rect & { scaleX: number; scaleY: number; clip: Box };

function containsPaint(style: CSSStyleDeclaration | undefined): boolean {
  return (
    /\b(?:paint|strict|content)\b/.test(style?.contain ?? '') ||
    style?.contentVisibility === 'auto' ||
    style?.contentVisibility === 'hidden'
  );
}

function clippedOverflow(value: string | undefined): boolean {
  return Boolean(value && value !== 'visible');
}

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
        (containsPaint(style) ||
          clippedOverflow(style.overflowX || style.overflow) ||
          clippedOverflow(style.overflowY || style.overflow) ||
          (style.clipPath && style.clipPath !== 'none'))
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

/** Each root's box relative to the workspace's padding box, in its own pixels. */
export function measure(
  wrapper: HTMLElement,
  els: ReadonlyMap<NodeId, HTMLElement>,
): ReadonlyMap<NodeId, MeasuredRoot> {
  const { rectOf, scale: workspaceScale, scroll, toLayout } = elementFrame(wrapper);
  const relativeScale = (pixelsPerCssPixel: number, workspacePixelsPerCssPixel: number): number => {
    const scale = Math.abs(pixelsPerCssPixel / workspacePixelsPerCssPixel);
    // Computed CSS and client boxes have slightly different decimal precision.
    // Preserve ordinary unscaled sizes rather than feeding that noise back.
    return Math.abs(scale - 1) < 1e-4 ? 1 : scale;
  };
  const parents = new Map<
    HTMLElement,
    { content: Box; padding: Box; paint: boolean; clipX: boolean; clipY: boolean; shape?: Box }
  >();
  const contentOf = (parent: HTMLElement) => {
    const cached = parents.get(parent);
    if (cached) return cached;
    const frame = rectOf(parent);
    const style = parent.ownerDocument.defaultView?.getComputedStyle(parent);
    const left = Number.parseFloat(style?.paddingLeft ?? '') || 0;
    const right = Number.parseFloat(style?.paddingRight ?? '') || 0;
    const top = Number.parseFloat(style?.paddingTop ?? '') || 0;
    const bottom = Number.parseFloat(style?.paddingBottom ?? '') || 0;
    const sx = parent.offsetWidth > 0 ? frame.w / parent.offsetWidth : 1;
    const sy = parent.offsetHeight > 0 ? frame.h / parent.offsetHeight : 1;
    const parentScale = elementScale(parent);
    const reflectedX = parentScale.x * workspaceScale.x < 0;
    const reflectedY = parentScale.y * workspaceScale.y < 0;
    const insetX = parent.clientLeft * sx;
    const insetY = parent.clientTop * sy;
    const borderRight = Number.parseFloat(style?.borderRightWidth ?? '') || 0;
    const borderBottom = Number.parseFloat(style?.borderBottomWidth ?? '') || 0;
    const w =
      parent.clientWidth > 0
        ? parent.clientWidth * sx
        : Math.max(0, frame.w - insetX - borderRight * sx);
    const h =
      parent.clientHeight > 0
        ? parent.clientHeight * sy
        : Math.max(0, frame.h - insetY - borderBottom * sy);
    const hasBox = style?.display !== 'contents';
    const paint = hasBox && containsPaint(style);
    const padding = {
      x: frame.x + (reflectedX ? frame.w - insetX - w : insetX),
      y: frame.y + (reflectedY ? frame.h - insetY - h : insetY),
      w,
      h,
    };
    const clipPath = style?.clipPath;
    let shape: Box | undefined;
    if (hasBox && style && clipPath && clipPath !== 'none') {
      const border = borderBoxSize(parent);
      const reference = (name: string): Box => {
        const px = (value: string) => Number.parseFloat(value) || 0;
        const borderWidth = border.w || frame.w / sx;
        const borderHeight = border.h || frame.h / sy;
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
      const box = clipPathBounds(clipPath, reference);
      if (box) {
        const {
          origin,
          matrix: { a, b, c, d },
        } = elementFrame(parent);
        const points = [box.x, box.x + box.w].flatMap((x) =>
          [box.y, box.y + box.h].map((y) =>
            toLayout(onScreen({ x: origin.x + a * x + c * y, y: origin.y + b * x + d * y })),
          ),
        );
        const x = points.map((point) => point.x);
        const y = points.map((point) => point.y);
        shape = {
          x: Math.min(...x),
          y: Math.min(...y),
          w: Math.max(...x) - Math.min(...x),
          h: Math.max(...y) - Math.min(...y),
        };
      } else trace('workspace', 'Cannot resolve a workspace clip-path', { parent, clipPath });
    }
    const bounds = {
      content: {
        x: padding.x + (reflectedX ? right : left) * sx,
        y: padding.y + (reflectedY ? bottom : top) * sy,
        w: Math.max(0, w - (left + right) * sx),
        h: Math.max(0, h - (top + bottom) * sy),
      },
      padding,
      paint,
      clipX: hasBox && clippedOverflow(style?.overflowX || style?.overflow),
      clipY: hasBox && clippedOverflow(style?.overflowY || style?.overflow),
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
    const scale = elementScale(el);
    const scaleX = relativeScale(scale.x, workspaceScale.x);
    const scaleY = relativeScale(scale.y, workspaceScale.y);
    // Overflow frames constrain the handle, while the full pane extent within
    // the workspace still determines the resize budget and starting size.
    let clip = workspace.shape ? clipBox(budget, workspace.shape) : budget;
    const view = el.ownerDocument.defaultView;
    const ownClip = view?.getComputedStyle(el).clipPath;
    const ownShape = ownClip && ownClip !== 'none' ? contentOf(el).shape : undefined;
    if (ownShape) clip = clipBox(clip, ownShape);
    for (const { element: parent, holds } of holdingAncestors(el)) {
      if (parent === wrapper) break;
      if (!view || !(parent instanceof view.HTMLElement)) continue;
      const bounds = contentOf(parent);
      clip = clipBox(
        clip,
        bounds.padding,
        bounds.paint || (holds && bounds.clipX),
        bounds.paint || (holds && bounds.clipY),
      );
      if (bounds.shape) clip = clipBox(clip, bounds.shape);
    }
    out.set(id, { ...rect, z: 0, scaleX, scaleY, clip });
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
      o.scaleX !== r.scaleX ||
      o.scaleY !== r.scaleY ||
      o.clip.x !== r.clip.x ||
      o.clip.y !== r.clip.y ||
      o.clip.w !== r.clip.w ||
      o.clip.h !== r.clip.h
    )
      return false;
  }
  return true;
}
