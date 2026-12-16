import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  arrangeWorkspace,
  dispatchWorkspaceSeam,
  type NodeId,
  type Rect,
  type Size,
  type Store,
  type WorkspaceInput,
  type WorkspaceLayout,
  type WorkspaceSeam,
} from '../index.js';
import { isTraceEnabled, trace } from '../trace.js';
import {
  borderBoxSize,
  composedParent,
  contentRectMapper,
  elementScale,
  establishesPositionedBlock,
  layoutContentPointIn,
  layoutOrigin,
} from '../view-dom.js';
import { canCommitWorkspaceBury, canCommitWorkspaceReveal } from '../workspace.js';
import { buryArmed } from './affordance-hit.js';
import { AffordanceLayer, type AffordanceRenderer } from './affordances.js';
import { GeometryConcealed } from './focus/useGeometrySource.js';
import { useNode } from './hooks.js';
import { useStore } from './Provider.js';
import { ResizeGestureContext } from './resize-gesture.js';
import type { ContainerLayout } from './useContainerLayout.js';

type Register = (id: NodeId, el: HTMLElement | null) => void;
type ZoomFrame = { id: NodeId; x: number; y: number; w: number; h: number };
type Box = Omit<Rect, 'z'>;
type MeasuredRoot = Rect & { scaleX: number; scaleY: number; clip: Box };

const RegisterContext = createContext<Register | null>(null);
const LayoutContext = createContext<{
  layout: WorkspaceLayout;
  armedId: NodeId | null;
  zoomHeight: number | undefined;
  zoomFrame: ZoomFrame | undefined;
  rects: ReadonlyMap<NodeId, MeasuredRoot>;
} | null>(null);

const NO_SEAMS: readonly WorkspaceSeam[] = [];

const ZOOM_BOX_STYLES = new Set([
  'position',
  'gridArea',
  'gridColumn',
  'gridColumnStart',
  'gridColumnEnd',
  'gridRow',
  'gridRowStart',
  'gridRowEnd',
  'inset',
  'top',
  'right',
  'bottom',
  'left',
  'insetBlock',
  'insetBlockStart',
  'insetBlockEnd',
  'insetInline',
  'insetInlineStart',
  'insetInlineEnd',
  'width',
  'height',
  'minWidth',
  'minHeight',
  'maxWidth',
  'maxHeight',
  'blockSize',
  'inlineSize',
  'minBlockSize',
  'minInlineSize',
  'maxBlockSize',
  'maxInlineSize',
  'transform',
  'translate',
  'rotate',
  'scale',
]);

function withSizeContainment(contain: string | undefined): string {
  if (contain === 'strict') return contain;
  if (contain === 'content') return 'size layout style paint';
  const retained = contain
    ?.split(/\s+/)
    .filter((token) => ['layout', 'style', 'paint'].includes(token));
  return ['size', ...(retained ?? [])].join(' ');
}

function workspaceGestureIdentity(affordance: WorkspaceLayout['affordances'][number]): string {
  const seam = affordance.meta as WorkspaceSeam | undefined;
  return JSON.stringify([
    affordance.id,
    affordance.kind,
    affordance.childId,
    seam?.axis,
    seam?.before,
    seam?.after,
    seam?.sizes ?? 'before',
  ]);
}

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
function measureZoomFrame(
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
  const scale = elementScale(wrapper);
  const target = elementScale(containing);
  const origin = layoutOrigin(wrapper.getBoundingClientRect(), scale);
  const w = wrapper.clientWidth * scale.x;
  const h = wrapper.clientHeight * scale.y;
  const offset = layoutContentPointIn(
    {
      x: origin.x + wrapper.clientLeft * scale.x + (scale.x * target.x < 0 ? w : 0),
      y: origin.y + wrapper.clientTop * scale.y + (scale.y * target.y < 0 ? h : 0),
    },
    containing,
  );
  return { id, ...offset, w: Math.abs(w / target.x), h: Math.abs(h / target.y) };
}

/** Props for {@link Workspace}. */
export interface WorkspaceProps {
  /** The seams between roots. Each names two `<WorkspaceRoot>`s below. */
  seams?: readonly WorkspaceSeam[];
  /** A root sized to the workspace while the others stay mounted, out of view.
   *  An ancestor between it and the workspace can still clip it. For example,
   *  use `.frame:has(> [data-workspace-state="zoomed"]) { overflow: visible }`
   *  to open an overflow frame while its root is zoomed. Leave the prop out
   *  to use the root's `hints.zoom` from the store; `null` zooms none. */
  zoom?: NodeId | null;
  /** `false` draws no seams; a function replaces the built-in handle, as on
   *  `<Container>`. Default `true`. */
  affordances?: boolean | AffordanceRenderer;
  /** Pixels the pointer-hit area reaches past a seam's drawn rect. Default 4. */
  affordanceHitPad?: number;
  /** Pixels one arrow-key press moves a focused seam. Default 8. */
  affordanceKeyStep?: number;
  /** Main-axis thickness of a seam. Default 4. */
  seamSize?: number;
  /** Pixels past a floor before a seam with `overshoot: 'hide'` arms. Default 24. */
  buryThreshold?: number;
  /** @deprecated Renamed `buryThreshold`; removed in 3.0. */
  joinThreshold?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

function clipBox<T extends Box>(box: T, bounds: Box, clipX = true, clipY = true): T {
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
function measure(
  wrapper: HTMLElement,
  els: ReadonlyMap<NodeId, HTMLElement>,
): ReadonlyMap<NodeId, MeasuredRoot> {
  const { mapElement } = contentRectMapper(wrapper);
  const workspaceScale = elementScale(wrapper);
  const relativeScale = (pixelsPerCssPixel: number, workspacePixelsPerCssPixel: number): number => {
    const scale = Math.abs(pixelsPerCssPixel / workspacePixelsPerCssPixel);
    // Computed CSS and client boxes have slightly different decimal precision.
    // Preserve ordinary unscaled sizes rather than feeding that noise back.
    return Math.abs(scale - 1) < 1e-4 ? 1 : scale;
  };
  const parents = new Map<
    HTMLElement,
    { content: Box; padding: Box; paint: boolean; clipX: boolean; clipY: boolean }
  >();
  const contentOf = (parent: HTMLElement) => {
    const cached = parents.get(parent);
    if (cached) return cached;
    const frame = mapElement(parent);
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
    (wrapper.scrollLeft !== 0 || wrapper.scrollWidth > wrapper.clientWidth);
  const scrollsY =
    scrollable(wrapperStyle?.overflowY || wrapperStyle?.overflow) &&
    (wrapper.scrollTop !== 0 || wrapper.scrollHeight > wrapper.clientHeight);
  const out = new Map<NodeId, MeasuredRoot>();
  for (const [id, el] of els) {
    const bounds = mapElement(el);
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
    let clip = budget;
    const view = el.ownerDocument.defaultView;
    const position = view?.getComputedStyle(el).position;
    let containing = position === 'absolute' ? el.offsetParent : null;
    let seekingFixedBlock = position === 'fixed';
    for (
      let parent = composedParent(el);
      parent && parent !== wrapper;
      parent = composedParent(parent)
    ) {
      if (!view || !(parent instanceof view.HTMLElement)) continue;
      if (parent === containing) containing = null;
      if (seekingFixedBlock && view) {
        const style = view.getComputedStyle(parent);
        if (style.display !== 'contents' && establishesPositionedBlock(style))
          seekingFixedBlock = false;
      }
      const bounds = contentOf(parent);
      // A positioned root can escape overflow below its containing block.
      const clipsRoot = !containing && !seekingFixedBlock;
      clip = clipBox(
        clip,
        bounds.padding,
        bounds.paint || (clipsRoot && bounds.clipX),
        bounds.paint || (clipsRoot && bounds.clipY),
      );
    }
    out.set(id, { ...rect, z: 0, scaleX, scaleY, clip });
  }
  return out;
}

function sameRects(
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

function affordanceClip(
  affordance: WorkspaceLayout['affordances'][number],
  rects: ReadonlyMap<NodeId, MeasuredRoot>,
): Box | undefined {
  if (affordance.reveal) {
    const seam = affordance.meta as WorkspaceSeam | undefined;
    if (!seam) return undefined;
    const anchor = affordance.reveal.id === seam.before ? seam.after : seam.before;
    return rects.get(anchor)?.clip;
  }
  const [first, second] = (affordance.affects ?? []).map((id) => rects.get(id as NodeId)?.clip);
  if (!first || !second) return first ?? second;
  const clip = clipBox(first, second);
  // Separate clips can meet at the seam or leave a CSS gap around it.
  // Retain the band on the travel axis and intersect its cross-axis extent.
  const horizontal = affordance.kind === 'resize-x';
  const start = horizontal ? 'x' : 'y';
  const length = horizontal ? 'w' : 'h';
  const firstEnd = first[start] + first[length];
  const secondEnd = second[start] + second[length];
  if (first[length] === 0 || second[length] === 0 || clip[length] > 0) return clip;
  const gapStart = Math.min(firstEnd, secondEnd);
  const gapEnd = Math.max(first[start], second[start]);
  const center = affordance.rect[start] + affordance.rect[length] / 2;
  if (center < gapStart - 0.5 || center > gapEnd + 0.5) return clip;
  const min = Math.min(first[start], second[start]);
  return { ...clip, [start]: min, [length]: Math.max(firstEnd, secondEnd) - min };
}

/** Everything `arrangeWorkspace` reads off the store for `ids`, as a string a
 *  `useSyncExternalStore` snapshot can compare. */
function arrangementKey(store: Store, ids: readonly NodeId[]): string {
  let key = '';
  for (const id of ids) {
    const node = store.getNode(id);
    const h = node?.hints;
    key += JSON.stringify([
      id,
      node?.lifecycle.state,
      node?.membership?.parentId,
      node?.lock?.hide,
      node?.lock?.resize,
      h?.size,
      h?.minSize,
      h?.maxSize,
      h?.zoom,
    ]);
  }
  return key;
}

let nextWorkspaceBinding = 0;

/**
 * Seams, hiding and zoom for root zones the host lays out itself.
 *
 * It renders one element — class `windease-workspace`, plus `className` — and
 * arranges nothing: where its `<WorkspaceRoot>`s sit is the host's CSS. It
 * measures them, draws the declared `seams` between them, and hands each root
 * the size its seam was dragged to. The arithmetic is `arrangeWorkspace`.
 * Re-render the workspace when CSS moves its roots without resizing them.
 *
 * @group Components
 */
export function Workspace({
  seams = NO_SEAMS,
  zoom,
  affordances = true,
  affordanceHitPad = 4,
  affordanceKeyStep = 8,
  seamSize,
  buryThreshold: buryThresholdProp,
  joinThreshold,
  className,
  style,
  children,
}: WorkspaceProps) {
  const store = useStore();
  const owner = useMemo(() => ({ store, key: nextWorkspaceBinding++ }), [store]);
  const parentResizing = useContext(ResizeGestureContext);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [els, setEls] = useState<ReadonlyMap<NodeId, HTMLElement>>(() => new Map());
  const [rects, setRects] = useState<ReadonlyMap<NodeId, MeasuredRoot>>(() => new Map());
  const [dragging, setDragging] = useState(false);
  const [zoomHeight, setZoomHeight] = useState<number>();
  const [zoomFrame, setZoomFrame] = useState<ZoomFrame>();
  const [armedId, setArmedId] = useState<NodeId | null>(null);
  const unzoomedSize = useRef<(Size & { contain: string | undefined }) | null>(null);

  const register = useCallback<Register>((id, el) => {
    setEls((prev) => {
      if (prev.get(id) === (el ?? undefined)) return prev;
      const next = new Map(prev);
      if (el) next.set(id, el);
      else next.delete(id);
      return next;
    });
  }, []);

  const roots = useMemo(() => [...els.keys()], [els]);
  const watched = useMemo(
    () => [...new Set([...roots, ...seams.flatMap((s) => [s.before, s.after])])],
    [roots, seams],
  );
  const getArrangementKey = () => arrangementKey(store, watched);
  const key = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    getArrangementKey,
    getArrangementKey,
  );

  const clips = useMemo(() => new Map([...rects].map(([id, { clip }]) => [id, clip])), [rects]);
  const buryThreshold = buryThresholdProp ?? joinThreshold;
  const input: WorkspaceInput = {
    store,
    roots,
    seams,
    rects,
    clips,
    ...(zoom !== undefined ? { zoom } : {}),
    ...(seamSize !== undefined ? { seamSize } : {}),
    ...(buryThreshold !== undefined ? { buryThreshold } : {}),
  };
  // Events use the last committed options while a transition renders.
  const latest = useRef(input);
  useLayoutEffect(() => {
    latest.current = input;
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `input`'s fields are listed individually; `key` tracks the store fields the arrangement reads.
  const layout = useMemo(
    () => arrangeWorkspace(input),
    [store, roots, seams, rects, clips, zoom, seamSize, buryThreshold, key],
  );
  const visibleAffordances = useMemo(
    () =>
      layout.affordances.flatMap((affordance) => {
        const clip = affordanceClip(affordance, rects);
        const rect = clip ? clipBox(affordance.rect, clip) : affordance.rect;
        return rect.w > 0 && rect.h > 0 ? [{ ...affordance, rect }] : [];
      }),
    [layout.affordances, rects],
  );
  const clipHitArea = (affordance: WorkspaceLayout['affordances'][number], hit: Rect): Rect => {
    const clip = affordanceClip(affordance, rects);
    return clip ? clipBox(hit, clip) : hit;
  };
  const zoomId = [...layout.roots].find(([, root]) => root.state === 'zoomed')?.[0];
  const zoomed = zoomId !== undefined;
  const remeasure = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    if (!zoomed) {
      const sizing = wrapper.ownerDocument.defaultView?.getComputedStyle(wrapper);
      const { w, h } = borderBoxSize(wrapper);
      const pixels = (value: string | undefined) => Number.parseFloat(value ?? '') || 0;
      unzoomedSize.current = {
        contain: sizing?.contain,
        w: Math.max(
          0,
          w -
            [
              sizing?.paddingLeft,
              sizing?.paddingRight,
              sizing?.borderLeftWidth,
              sizing?.borderRightWidth,
            ]
              .map(pixels)
              .reduce((sum, value) => sum + value, 0),
        ),
        h: Math.max(
          0,
          h -
            [
              sizing?.paddingTop,
              sizing?.paddingBottom,
              sizing?.borderTopWidth,
              sizing?.borderBottomWidth,
            ]
              .map(pixels)
              .reduce((sum, value) => sum + value, 0),
        ),
      };
    }
    // Match the live padding box. A size-contained auto-height workspace can
    // resolve its intrinsic height after sizing an absolutely positioned root.
    setZoomHeight(zoomed ? wrapper.clientHeight : undefined);
    const root = zoomId === undefined ? undefined : els.get(zoomId);
    const frame =
      root && zoomId !== undefined ? measureZoomFrame(wrapper, root, zoomId) : undefined;
    setZoomFrame((prev) =>
      frame?.id === prev?.id &&
      frame?.x === prev?.x &&
      frame?.y === prev?.y &&
      frame?.w === prev?.w &&
      frame?.h === prev?.h
        ? prev
        : frame,
    );
    setRects((prev) => {
      const next = measure(wrapper, els);
      return sameRects(prev, next) ? prev : next;
    });
  }, [els, zoomId, zoomed]);

  // Every commit: a root moved by a sibling's new size reports no resize of
  // its own. The equality check is what stops this from looping.
  useLayoutEffect(remeasure);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    wrapper?.addEventListener('scroll', remeasure, true);
    return () => wrapper?.removeEventListener('scroll', remeasure, true);
  }, [remeasure]);

  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(remeasure);
    const wrapper = wrapperRef.current;
    const frames = new Set<HTMLElement>(wrapper ? [wrapper] : []);
    for (const el of els.values()) {
      ro.observe(el, { box: 'border-box' });
      for (let frame = el.parentElement; frame && frame !== wrapper; frame = frame.parentElement) {
        frames.add(frame);
      }
    }
    for (const frame of frames) ro.observe(frame);
    const containing = zoomId === undefined ? undefined : els.get(zoomId)?.offsetParent;
    if (containing && containing !== wrapperRef.current) ro.observe(containing);
    return () => ro.disconnect();
  }, [els, remeasure, zoomId]);

  const dispatch = useCallback<ContainerLayout['dispatchAffordance']>(
    (event, written, _held, permits) => {
      if (latest.current.store === owner.store) {
        dispatchWorkspaceSeam(latest.current, event, written, permits);
      }
    },
    [owner],
  );
  const onActiveChange = useCallback((id: string | null) => setDragging(id !== null), []);
  const permitsBury = useCallback(
    (affordance: WorkspaceLayout['affordances'][number], victim: NodeId) =>
      canCommitWorkspaceBury(latest.current, affordance.id, victim),
    [],
  );
  const permitsReveal = useCallback((affordance: WorkspaceLayout['affordances'][number]) => {
    const held = affordance.meta as WorkspaceSeam | undefined;
    const id = affordance.reveal?.id as NodeId | undefined;
    return (
      held !== undefined && id !== undefined && canCommitWorkspaceReveal(latest.current, held, id)
    );
  }, []);
  const shared = useMemo(
    () => ({ layout, armedId, zoomHeight, zoomFrame, rects }),
    [layout, armedId, zoomHeight, zoomFrame, rects],
  );
  const held = zoomed ? unzoomedSize.current : null;
  // The absolute zoomed root has no intrinsic footprint. Keep the last one
  // as an intrinsic size so explicit or responsive CSS can still size the box.
  const workspaceStyle: CSSProperties | undefined = held
    ? {
        ...style,
        contain: withSizeContainment(style?.contain ?? held.contain),
        containIntrinsicSize: `${held.w}px ${held.h}px`,
      }
    : style;

  return (
    <RegisterContext.Provider value={register}>
      <LayoutContext.Provider value={shared}>
        <ResizeGestureContext.Provider value={parentResizing || dragging}>
          <div
            ref={wrapperRef}
            className={className ? `windease-workspace ${className}` : 'windease-workspace'}
            style={workspaceStyle}
            data-workspace-dragging={dragging ? 'true' : undefined}
          >
            {children}
            <AffordanceLayer
              key={owner.key}
              render={affordances}
              affordances={visibleAffordances}
              clipHitArea={clipHitArea}
              dispatch={dispatch}
              store={store}
              hitPad={affordanceHitPad}
              keyStep={affordanceKeyStep}
              tabStop
              onActiveChange={onActiveChange}
              onBuryArmChange={setArmedId}
              permitsBury={permitsBury}
              permitsReveal={permitsReveal}
              gestureIdentity={workspaceGestureIdentity}
            />
          </div>
        </ResizeGestureContext.Provider>
      </LayoutContext.Provider>
    </RegisterContext.Provider>
  );
}

/** Props for {@link WorkspaceRoot}. */
export interface WorkspaceRootProps {
  /** The root node this box holds. */
  id: NodeId;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/**
 * The box one root of a `<Workspace>` is rendered in, and the element the
 * workspace measures for it. The host's CSS places it; the workspace writes
 * the `width` or `height` a seam was dragged to, and takes it out of view
 * while the root is hidden or another is zoomed. Render the root's own
 * `<Container>` or `<Zone>` inside.
 *
 * `data-workspace-state` is `placed`, `hidden`, `zoomed` or `withheld`.
 * `data-workspace-fill` holds `w` or `h` while the root on the other side of
 * this one's seam is hidden: the dragged size is withheld on that axis, and the
 * host's CSS should let the root take the room.
 *
 * @group Components
 */
export function WorkspaceRoot({ id, className, style, children }: WorkspaceRootProps) {
  const register = useContext(RegisterContext);
  const shared = useContext(LayoutContext);
  const ancestorConcealed = useContext(GeometryConcealed);
  if (!register || !shared) throw new Error('<WorkspaceRoot> must be used inside <Workspace>');
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    register(id, ref.current);
    return () => register(id, null);
  }, [register, id]);

  // Before the workspace has heard of this root, only its own lifecycle is
  // known; that is enough to keep a hidden one from painting.
  const hidden = useNode(id)?.lifecycle.state === 'hidden';
  const arranged = shared.layout.roots.get(id);
  const state = arranged?.state ?? (hidden ? 'hidden' : 'placed');
  const size = state === 'placed' ? arranged?.size : undefined;
  const frame = shared.zoomFrame?.id === id ? shared.zoomFrame : undefined;
  const sized: CSSProperties =
    state === 'zoomed'
      ? {
          ...Object.fromEntries(
            Object.entries(style ?? {}).filter(
              ([key]) => !ZOOM_BOX_STYLES.has(key) && !key.startsWith('margin'),
            ),
          ),
          position: 'absolute',
          gridArea: 'auto',
          margin: 0,
          transform: 'none',
          translate: 'none',
          rotate: 'none',
          scale: 'none',
          minInlineSize: 0,
          minBlockSize: 0,
          maxInlineSize: 'none',
          maxBlockSize: 'none',
          height: shared.zoomHeight,
          ...(frame
            ? {
                left: frame.x,
                top: frame.y,
                right: 'auto',
                bottom: 'auto',
                width: frame.w,
                height: frame.h,
              }
            : {}),
          boxSizing: 'border-box',
        }
      : { ...style };
  const measured = shared.rects.get(id);
  if (size?.w !== undefined) sized.width = size.w / (measured?.scaleX ?? 1);
  if (size?.h !== undefined) sized.height = size.h / (measured?.scaleY ?? 1);
  if (size?.w !== undefined || size?.h !== undefined) sized.boxSizing = 'border-box';
  const concealed = state === 'hidden' || state === 'withheld';
  if (concealed) sized.display = 'none';
  const fill = state === 'placed' ? arranged?.fill : undefined;
  const fills = [fill?.w && 'w', fill?.h && 'h'].filter(Boolean).join(' ');

  return (
    <div
      ref={ref}
      className={className ? `windease-workspace-root ${className}` : 'windease-workspace-root'}
      style={sized}
      data-workspace-root={id}
      data-workspace-state={state}
      data-workspace-fill={fills || undefined}
      {...buryArmed(shared.armedId === id)}
    >
      <GeometryConcealed.Provider value={concealed || ancestorConcealed}>
        {children}
      </GeometryConcealed.Provider>
    </div>
  );
}
