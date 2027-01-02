import {
  clippingBorderSize,
  clippingBoxes,
  containsPaint,
  overflowClipAxes,
  overflowOf,
  shapeClipBounds,
  visibleClips,
} from '../clip-box.js';
import { elementFrame, elementFrameWithBorder, holdingAncestors } from '../element-frame.js';
import type { NodeId, Rect, Size, Store, WorkspaceLayout } from '../index.js';
import { restoreInlineStyle } from '../inline-style.js';
import type { ExtentAxis, LimitScale } from '../layout/limits.js';
import { limitHints } from '../layout-node-adapter.js';
import type { ScreenDelta } from '../space.js';
import { isTraceEnabled, trace } from '../trace.js';
import {
  borderBoxSize,
  clientArea,
  fixedMargins,
  isOrdinaryInline,
  linearTransform,
  transformedBounds,
} from '../view-dom.js';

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
type ProjectionAxis = ExtentAxis & { cross: number; samples?: ReadonlyMap<number, number> };
type SingleDrive = { key: keyof Size; extent: number; local: number };
type DriveInput = { store: Store; roots: WorkspaceLayout['roots'] };
export type MeasuredRoot = Rect & {
  scaleX: number;
  widthAxis: ProjectionAxis;
  heightAxis: ProjectionAxis;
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
  singleDrive?: SingleDrive;
};

/** Resolve the workspace's padding box in the zoomed root's containing block. */
export function measureZoomFrame(
  wrapper: HTMLElement,
  root: HTMLElement,
  id: NodeId,
  area = clientArea(wrapper),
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
  if (root.getClientRects().length === 0) return undefined;
  let containing: Element | undefined;
  for (const ancestor of holdingAncestors(root)) {
    if (!ancestor.holds) continue;
    containing = ancestor.element;
    break;
  }
  if (!containing) return undefined;
  const { w, h } = area;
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

const DRIVE_EPSILON = 1 / 64;

function ratioOf(style: CSSStyleDeclaration, dimension: keyof Size): number | undefined {
  const [wide, tall = 1] =
    style.aspectRatio
      ?.replace(/^auto\s+/, '')
      .split('/')
      .map(Number) ?? [];
  if (!(wide && wide > 0 && tall > 0)) return;
  return dimension === 'w' ? tall / wide : wide / tall;
}

/**
 * Probe the local extent in one layout phase. The cross extent may depend on
 * the driven one, either continuously through aspect ratio or in steps as
 * content wraps. Restore the exact authored inline style before returning.
 */
function solveSingleDrive(
  el: HTMLElement,
  style: CSSStyleDeclaration,
  outset: Size,
  key: keyof Size,
  extent: number,
  axis: ProjectionAxis,
  captureLimits: (sample: (local: number) => number) => void,
): SingleDrive {
  const dimension = axis.dimension;
  const across = dimension === 'w' ? 'h' : 'w';
  const property = dimension === 'w' ? 'width' : 'height';
  const ratio = ratioOf(style, dimension);
  const authored = el.getAttribute('style');
  const measureAt = (local: number) => {
    el.style.setProperty(property, `${Math.max(0, local - outset[dimension])}px`);
    const size = borderBoxSize(el);
    return {
      projected: axis.factor * size[dimension] + axis.cross * size[across],
      across: size[across],
    };
  };
  try {
    el.style.setProperty('transition', 'none', 'important');
    const vertical = /^(vertical|sideways)-/.test(style.writingMode);
    el.style.removeProperty((dimension === 'w') === vertical ? 'block-size' : 'inline-size');
    captureLimits((local) => measureAt(local).projected);
    let local = extent / axis.factor;
    let measured = measureAt(local);
    let best = local;
    let smallest = measured.projected;
    if (ratio !== undefined && measured.projected > extent + DRIVE_EPSILON) {
      const padding = outset[across] - ratio * outset[dimension];
      const aspect = (extent - axis.cross * padding) / (axis.factor + axis.cross * ratio);
      // An explicit cross size or CSS maximum can make a wider size fit.
      const fixed = (extent - axis.cross * measured.across) / axis.factor;
      local = Math.max(0, Math.min(local, Math.max(aspect, fixed)));
      measured = measureAt(local);
    }
    while (measured.projected > extent + DRIVE_EPSILON) {
      if (measured.projected < smallest) {
        smallest = measured.projected;
        best = local;
      }
      // Wrapping can only increase the cross extent as the driven size falls.
      const next = Math.max(0, (extent - axis.cross * measured.across) / axis.factor);
      if (next >= local - DRIVE_EPSILON) return { key, extent, local: best };
      local = next;
      measured = measureAt(local);
    }
    return { key, extent, local };
  } finally {
    restoreInlineStyle(el, authored);
  }
}

function singleDriveOf(size: { w?: number; h?: number } | undefined) {
  if (size?.w !== undefined && size.h === undefined) return { key: 'w' as const, extent: size.w };
  if (size?.h !== undefined && size.w === undefined) return { key: 'h' as const, extent: size.h };
  return undefined;
}

/** Each root's box relative to the workspace's padding box, in its own pixels. */
export function measure(
  wrapper: HTMLElement,
  els: ReadonlyMap<NodeId, HTMLElement>,
  drives?: DriveInput,
): ReadonlyMap<NodeId, MeasuredRoot> {
  const { rectOf, scroll, toLayout, toLayoutDelta } = elementFrame(wrapper);
  const relativeScale = (scale: number): number => {
    // Computed CSS and client boxes have slightly different decimal precision.
    // Preserve ordinary unscaled sizes rather than feeding that noise back.
    return Math.abs(scale - 1) < 1e-4 ? 1 : scale;
  };
  const parents = new Map<
    Element,
    { padding: Box; edge: Box; clipX: boolean; clipY: boolean; shape?: Box }
  >();
  const contentOf = (parent: Element) => {
    const cached = parents.get(parent);
    if (cached) return cached;
    const {
      box: screen,
      borderMatrix: frame,
      origin: screenOrigin,
    } = elementFrameWithBorder(parent);
    const style = parent.ownerDocument.defaultView?.getComputedStyle(parent);
    const across = toLayoutDelta({ dx: frame.a, dy: frame.b } as ScreenDelta);
    const down = toLayoutDelta({ dx: frame.c, dy: frame.d } as ScreenDelta);
    const flat = (...values: number[]) => values.every((value) => Math.abs(value) < 1e-4);
    const turned = !flat(across.dy, down.dx);
    const own = clippingBorderSize(parent);
    const html = 'offsetWidth' in parent ? (parent as HTMLElement) : undefined;
    const upright = frame.b === 0 && frame.c === 0;
    const outerW = html
      ? html.offsetWidth || (upright && frame.a ? screen.w / Math.abs(frame.a) : own.w)
      : own.w;
    const outerH = html
      ? html.offsetHeight || (upright && frame.d ? screen.h / Math.abs(frame.d) : own.h)
      : own.h;
    const origin = toLayout(screenOrigin);
    const relative = { a: across.dx, b: across.dy, c: down.dx, d: down.dy };
    /** The workspace bounds of a box in the frame's own pixels, from its border corner. */
    const project = (box: Box): Box => {
      const bounds = transformedBounds(relative, box);
      return { ...bounds, x: bounds.x + origin.x, y: bounds.y + origin.y };
    };
    const { padding, edge } = clippingBoxes(parent, style, { w: outerW, h: outerH });
    const hasBox = style?.display !== 'contents';
    const clipsOverflow = hasBox && !(style && isOrdinaryInline(parent, style));
    const clipPath = style?.clipPath;
    let shape: Box | undefined;
    if (hasBox && style && clipPath && clipPath !== 'none') {
      const box = shapeClipBounds(parent, style, relative, { w: outerW, h: outerH });
      if (box) shape = { ...box, x: box.x + origin.x, y: box.y + origin.y };
      else trace('workspace', 'Cannot resolve a workspace clip-path', { parent, clipPath });
    }
    const clips = clipsOverflow ? overflowClipAxes(style) : { x: false, y: false };
    // A quarter turn swaps the axes. At any other angle a single clipped axis
    // leaves a slanted band, whose bounds have no edge.
    const swapped = turned && flat(across.dx, down.dy);
    const both = clips.x && clips.y;
    const bounds = {
      padding: project(padding),
      edge: project(edge),
      clipX: swapped ? clips.y : turned ? both : clips.x,
      clipY: swapped ? clips.x : turned ? both : clips.y,
      ...(shape ? { shape } : {}),
    };
    parents.set(parent, bounds);
    return bounds;
  };
  const workspace = contentOf(wrapper);
  const area = workspace.padding;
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
    const requested = singleDriveOf(drives?.roots.get(id)?.size);
    // A root driven to zero still needs a projection so it can recover. A
    // concealed root has no box at all and cannot participate.
    const empty = bounds.w === 0 && bounds.h === 0;
    if (empty && !requested) continue;
    const hasBox = !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    if (empty && !hasBox) continue;
    const rect = clipBox(bounds, area, !scrollsX, !scrollsY);
    // Compare the uncut border boxes at CSS precision. Rounded offsets make
    // the same unscaled pane report different scales during a subpixel drag.
    // Bounds-only adapters may report a screen box without running layout.
    // Their declared width does not necessarily describe that measured box.
    const own = hasBox ? borderBoxSize(el) : undefined;
    const matrix = linearTransform(el);
    const across = toLayoutDelta({ dx: matrix.a, dy: matrix.b } as ScreenDelta);
    const down = toLayoutDelta({ dx: matrix.c, dy: matrix.d } as ScreenDelta);
    const upright = Math.abs(across.dy) < 1e-4 && Math.abs(down.dx) < 1e-4;
    const ww = Math.abs(across.dx);
    const wh = Math.abs(down.dx);
    const hw = Math.abs(across.dy);
    const hh = Math.abs(down.dy);
    // The two workspace extents must drive different local dimensions.
    const swapped = !upright && wh * hw > ww * hh;
    const axis = (dimension: keyof Size, factor: number, cross: number): ProjectionAxis => ({
      dimension,
      factor: relativeScale(factor || 1),
      cross,
      fixed: cross * ((dimension === 'w' ? own?.h : own?.w) ?? 0),
    });
    const widthAxis = swapped
      ? axis('h', wh, ww)
      : axis('w', upright && own?.w ? bounds.w / own.w : ww, upright ? 0 : wh);
    const heightAxis = swapped
      ? axis('w', hw, hh)
      : axis('h', upright && own?.h ? bounds.h / own.h : hh, upright ? 0 : hw);
    // Overflow frames constrain the handle, while the full pane extent within
    // the workspace still determines the resize budget and starting size.
    let clip = area;
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    if (style) {
      let reachedWorkspace = false;
      for (const { element, hidden, shape, overflow } of visibleClips(el, style)) {
        if (hidden) {
          clip = { ...area, w: 0, h: 0 };
          break;
        }
        if (reachedWorkspace) continue;
        if (shape) {
          const bounds = contentOf(element).shape;
          if (bounds) clip = clipBox(clip, bounds);
        }
        if (element === wrapper) reachedWorkspace = true;
        else if (overflow) {
          const bounds = contentOf(element);
          clip = clipBox(clip, bounds.edge, bounds.clipX, bounds.clipY);
        }
      }
    }
    const outset = sizeOutset(style);
    const vertical = /^(vertical|sideways)-/.test(style?.writingMode ?? '');
    const [left = 0, right = 0, top = 0, bottom = 0] = fixedMargins(el, style);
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
    const drivenAxis = requested?.key === 'h' ? heightAxis : widthAxis;
    let singleDrive: SingleDrive | undefined;
    if (drives && requested && style && hasBox && drivenAxis.cross > 1e-4) {
      singleDrive = solveSingleDrive(
        el,
        style,
        outset,
        requested.key,
        requested.extent,
        drivenAxis,
        (sample) => {
          const node = drives.store.published.getNode(id);
          if (!node) return;
          const samples = new Map<number, number>();
          const sampledAxis = {
            ...drivenAxis,
            samples: {
              get(local: number) {
                if (!Number.isFinite(local) || local === Number.MAX_VALUE) return undefined;
                let projected = samples.get(local);
                if (projected === undefined) {
                  projected = sample(local);
                  samples.set(local, projected);
                }
                return projected;
              },
            },
          };
          const scale: LimitScale = {
            scaleX: widthAxis.factor,
            scaleY: heightAxis.factor,
            widthAxis: requested.key === 'w' ? sampledAxis : widthAxis,
            heightAxis: requested.key === 'h' ? sampledAxis : heightAxis,
          };
          limitHints(drives.store.published, node, undefined, scale);
          if (samples.size) drivenAxis.samples = samples;
        },
      );
    }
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
      ...(singleDrive ? { singleDrive } : {}),
    });
  }
  return out;
}

function sameSamples(a: ProjectionAxis['samples'], b: ProjectionAxis['samples']): boolean {
  if (a === b) return true;
  if (!a || !b || a.size !== b.size) return false;
  for (const [local, projected] of a) if (b.get(local) !== projected) return false;
  return true;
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
      o.widthAxis.cross !== r.widthAxis.cross ||
      o.heightAxis.dimension !== r.heightAxis.dimension ||
      o.heightAxis.fixed !== r.heightAxis.fixed ||
      o.heightAxis.cross !== r.heightAxis.cross ||
      !sameSamples(o.widthAxis.samples, r.widthAxis.samples) ||
      !sameSamples(o.heightAxis.samples, r.heightAxis.samples) ||
      o.singleDrive?.key !== r.singleDrive?.key ||
      o.singleDrive?.extent !== r.singleDrive?.extent ||
      o.singleDrive?.local !== r.singleDrive?.local ||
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
