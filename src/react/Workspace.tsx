import {
  type CSSProperties,
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';
import { watchHosts } from '../focus/strategy-visibility.js';
import { machineIdentity } from '../fsm.js';
import {
  arrangeWorkspace,
  dispatchWorkspaceSeam,
  type Node,
  type NodeId,
  type Rect,
  type Size,
  type Store,
  type WorkspaceInput,
  type WorkspaceLayout,
  type WorkspaceSeam,
} from '../index.js';
import { projectExtent } from '../layout/limits.js';
import { limitHints } from '../layout-node-adapter.js';
import { trace } from '../trace.js';
import { borderBoxSize, clientArea, composedParent, isMarginProbe } from '../view-dom.js';
import {
  canCommitWorkspaceBury,
  canCommitWorkspaceReveal,
  workspaceAffordanceClip,
} from '../workspace.js';
import { buryArmed } from './affordance-hit.js';
import { AffordanceLayer, type AffordanceRenderer } from './affordances.js';
import { markRenderer } from './focus/domFocusAdapter.js';
import { ignoreMoves, listenForMoves } from './focus/geometry-moves.js';
import { GeometryConcealed } from './focus/useGeometrySource.js';
import { useNode } from './hooks.js';
import { useStore } from './Provider.js';
import { ResizeGestureContext } from './resize-gesture.js';
import { computedStyleEvents, watchStyleInputs } from './stylesheet-watch.js';
import type { ContainerLayout } from './useContainerLayout.js';
import { type FinalResize, recordFinalResize, useResizePaintPending } from './useSettle.js';
import {
  clipBox,
  type MeasuredRoot,
  measure,
  measureZoomFrame,
  sameRects,
  sameZoomFrame,
  type ZoomFrame,
} from './workspace-measure.js';

type Register = (id: NodeId, el: HTMLElement | null) => void;

const RegisterContext = createContext<Register | null>(null);
const LayoutContext = createContext<{
  store: ReturnType<typeof useStore>;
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
  'zoom',
]);

function withSizeContainment(contain: string | undefined): string {
  if (contain === 'strict') return contain;
  if (contain === 'content') return 'size layout style paint';
  const retained = contain
    ?.split(/\s+/)
    .filter((token) => ['layout', 'style', 'paint'].includes(token));
  return ['size', ...(retained ?? [])].join(' ');
}

const rootIdentities = new WeakMap<object, number>();
let nextRootIdentity = 0;

function rootIdentity(lifecycle: Node['lifecycle'] | undefined): number | undefined {
  if (!lifecycle) return;
  const machine = machineIdentity(lifecycle);
  const id = rootIdentities.get(machine) ?? ++nextRootIdentity;
  rootIdentities.set(machine, id);
  return id;
}

function workspaceGestureIdentity(
  affordance: WorkspaceLayout['affordances'][number],
  endpoint: (id: NodeId) => number | undefined,
): string {
  const seam = affordance.meta as WorkspaceSeam | undefined;
  return JSON.stringify([
    affordance.id,
    affordance.kind,
    affordance.childId,
    seam?.axis,
    seam?.before,
    seam?.after,
    seam?.sizes ?? 'before',
    seam && endpoint(seam.before),
    seam && endpoint(seam.after),
  ]);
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
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Everything `arrangeWorkspace` reads off the store for `ids`, as a string a
 *  `useSyncExternalStore` snapshot can compare. */
function arrangementKey(
  store: Store,
  ids: readonly NodeId[],
  scales: ReadonlyMap<NodeId, MeasuredRoot>,
): string {
  let key = '';
  for (const id of ids) {
    const node = store.published.getNode(id);
    const h = node?.hints;
    const limits = node && limitHints(store.published, node, undefined, scales.get(id));
    key += JSON.stringify([
      id,
      rootIdentity(node?.lifecycle),
      node?.lifecycle.state,
      node?.membership?.parentId,
      node?.lock?.hide,
      node?.lock?.resize,
      h?.size,
      limits?.minSize,
      limits?.maxSize,
      h?.zoom,
    ]);
  }
  return key;
}

/** The workspace's size with its roots in the flow, and what it was measured from. */
interface Footprint extends Size {
  contain: string | undefined;
  autoMinWidth: boolean;
  autoMinHeight: boolean;
  /** The roots that were in the flow, and so shaped this size. */
  placed: ReadonlyMap<NodeId, FootprintRoot>;
}

interface FootprintRoot {
  el: HTMLElement | undefined;
  /** Its node's {@link rootIdentity}, which no node of another store shares. */
  identity: number | undefined;
}

/** Whether `root` was in the flow, as the same element and node, when `footprint` was measured. */
function shapedBy(footprint: Footprint | null, root: FootprintRoot & { id: NodeId }): boolean {
  const held = footprint?.placed.get(root.id);
  return held !== undefined && held.el === root.el && held.identity === root.identity;
}

/** A declared size is independent of whether the wrapper generates a box. */
function workspaceBox(el: HTMLElement): 'box' | 'contents' | 'hidden' {
  if (!el.isConnected) return 'hidden';
  const view = el.ownerDocument.defaultView;
  for (let at: Element | null = el; at; at = composedParent(at)) {
    const display = view?.getComputedStyle(at).display;
    if (display === 'none') return 'hidden';
    if (at === el && display === 'contents') return 'contents';
  }
  return 'box';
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
  className,
  style,
  children,
}: WorkspaceProps) {
  const store = useStore();
  const owner = useMemo(() => ({ store, key: nextWorkspaceBinding++ }), [store]);
  const parentResizing = useContext(ResizeGestureContext);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const registerWrapper = useCallback(
    (element: HTMLDivElement | null) => {
      wrapperRef.current = element;
      if (element) markRenderer(element, store);
    },
    [store],
  );
  const [els, setEls] = useState<ReadonlyMap<NodeId, HTMLElement>>(() => new Map());
  const [rects, setRects] = useState<ReadonlyMap<NodeId, MeasuredRoot>>(() => new Map());
  const [draggingOwner, setDraggingOwner] = useState<number | null>(null);
  const dragging = draggingOwner === owner.key;
  const [finalResize, setFinalResize] = useState<FinalResize>({ store, revision: 0, affected: [] });
  const resizePaintPending = useResizePaintPending(null, finalResize);
  const [boxState, setBoxState] = useState<ReturnType<typeof workspaceBox>>();
  const [zoomHeight, setZoomHeight] = useState<number>();
  const [zoomFrame, setZoomFrame] = useState<ZoomFrame>();
  const [arm, setArm] = useState<{ owner: number; id: NodeId } | null>(null);
  const armedId = arm?.owner === owner.key ? arm.id : null;
  const unzoomedSize = useRef<Footprint | null>(null);
  const [, settleMeasuring] = useReducer((passes: number) => passes + 1, 0);

  const register = useCallback<Register>((id, el) => {
    setEls((prev) => {
      if (prev.get(id) === (el ?? undefined)) return prev;
      const next = new Map(prev);
      if (el) next.set(id, el);
      else next.delete(id);
      return next;
    });
  }, []);

  const mounted = useMemo(() => [...els.keys()], [els]);
  const watched = useMemo(
    () => [...new Set([...mounted, ...seams.flatMap((s) => [s.before, s.after])])],
    [mounted, seams],
  );
  const getArrangementKey = () => arrangementKey(store, watched, rects);
  // The size limits come from the strategies of the attached hosts, which
  // attach without a store publication.
  const subscribe = useCallback(
    (listener: () => void) => {
      const releases = [store.subscribe(listener), watchHosts(store, listener)];
      return () => {
        for (const release of releases) release();
      };
    },
    [store],
  );
  const key = useSyncExternalStore(subscribe, getArrangementKey, getArrangementKey);

  // A mounted wrapper can precede its zone. Once its zone has registered,
  // losing the record leaves the seam's neighbor with the room to itself.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a different store starts a new registration history.
  const registered = useMemo(() => new WeakMap<HTMLElement, NodeId>(), [store]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: key tracks registration in the published view.
  const roots = useMemo(
    () =>
      mounted.filter((id) => store.published.getNode(id) || registered.get(els.get(id)!) === id),
    [els, key, mounted, registered, store],
  );

  const clips = useMemo(() => new Map([...rects].map(([id, { clip }]) => [id, clip])), [rects]);
  const buryThreshold = buryThresholdProp;
  const input: WorkspaceInput = {
    store,
    roots,
    seams,
    rects,
    clips,
    scales: rects,
    outside: rects,
    ...(zoom !== undefined ? { zoom } : {}),
    ...(seamSize !== undefined ? { seamSize } : {}),
    ...(buryThreshold !== undefined ? { buryThreshold } : {}),
  };
  const endpoints = new Map(
    watched.map((id) => [id, rootIdentity(store.published.getNode(id)?.lifecycle)]),
  );
  const gestureIdentity = (affordance: WorkspaceLayout['affordances'][number]) =>
    workspaceGestureIdentity(affordance, (id) => endpoints.get(id));

  // biome-ignore lint/correctness/useExhaustiveDependencies: `input`'s fields are listed individually; `key` tracks the store fields the arrangement reads.
  const arranged = useMemo(
    () => arrangeWorkspace(input),
    [store, roots, seams, rects, clips, zoom, seamSize, buryThreshold, key],
  );
  const zoomTarget = [...arranged.roots].find(([, root]) => root.state === 'zoomed')?.[0];
  const zoomRoot =
    zoomTarget === undefined
      ? undefined
      : { id: zoomTarget, el: els.get(zoomTarget), identity: endpoints.get(zoomTarget) };
  // A root shown straight into zoom has no measured footprint yet, so one commit
  // lays it out in the flow before it leaves. A workspace with no box of its own
  // cannot measure one, and waits in the flow until it has.
  const pendingZoom =
    zoomRoot && (boxState === 'contents' || !shapedBy(unzoomedSize.current, zoomRoot))
      ? zoomRoot
      : undefined;
  const measuring = pendingZoom !== undefined;
  const layout = measuring ? arrangeWorkspace({ ...input, zoom: null }) : arranged;
  // Events use the last committed options while a transition renders.
  const latest = useRef({ input, owner, endpoints, layout, pendingZoom });
  useLayoutEffect(() => {
    latest.current = { input, owner, endpoints, layout, pendingZoom };
    for (const id of roots) registered.set(els.get(id)!, id);
  });
  const clipHitArea = (affordance: WorkspaceLayout['affordances'][number], hit: Rect): Rect => {
    const seam = affordance.meta as WorkspaceSeam | undefined;
    const clip =
      seam && workspaceAffordanceClip(input, seam, affordance.reveal?.id as NodeId | undefined);
    return clip ? clipBox(hit, clip) : hit;
  };
  const zoomId = measuring ? undefined : zoomTarget;
  const zoomed = zoomId !== undefined;
  const remeasure = useCallback(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const currentBox = workspaceBox(wrapper);
    setBoxState(currentBox);
    if (!zoomed && currentBox === 'box') {
      const box = borderBoxSize(wrapper);
      const sizing = wrapper.ownerDocument.defaultView?.getComputedStyle(wrapper);
      const { w, h } = box;
      const live = latest.current;
      const pixels = (value: string | undefined) => Number.parseFloat(value ?? '') || 0;
      unzoomedSize.current = {
        contain: sizing?.contain,
        autoMinWidth: sizing?.minWidth === 'auto',
        autoMinHeight: sizing?.minHeight === 'auto',
        placed: new Map(
          [...live.layout.roots]
            .filter(([, root]) => root.state === 'placed')
            .map(([id]) => [id, { el: els.get(id), identity: live.endpoints.get(id) }]),
        ),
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
      if (live.pendingZoom && shapedBy(unzoomedSize.current, live.pendingZoom)) settleMeasuring();
    }
    // Match the live padding box. A size-contained auto-height workspace can
    // resolve its intrinsic height after sizing an absolutely positioned root.
    setZoomHeight(zoomed ? clientArea(wrapper).h : undefined);
    const root = zoomId === undefined ? undefined : els.get(zoomId);
    const frame =
      root && zoomId !== undefined ? measureZoomFrame(wrapper, root, zoomId) : undefined;
    setZoomFrame((prev) => (sameZoomFrame(frame, prev) ? prev : frame));
    const { input, layout } = latest.current;
    const next = measure(wrapper, els, { store: input.store, roots: layout.roots });
    setRects((prev) => (sameRects(prev, next) ? prev : next));
  }, [els, zoomId, zoomed]);

  // Every commit: a root moved by a sibling's new size reports no resize of
  // its own. The equality check is what stops this from looping.
  useLayoutEffect(remeasure);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const doc = wrapper.ownerDocument;
    const view = doc.defaultView;
    let frames = new Set<Element>();
    let shadows = new Set<ShadowRoot>();
    const refresh = () => {
      observeAncestry();
      remeasure();
    };
    const ro = view?.ResizeObserver && new view.ResizeObserver(refresh);
    // Written before the browser delivers the resizes the edit caused. Left queued, it commits with
    // the first nested container to report one, resizing a root the delivery has already passed.
    const refreshNow = () => {
      trace('workspace', 'style edit: remeasure roots before resize delivery');
      flushSync(refresh);
    };
    const styles = watchStyleInputs(
      doc,
      refreshNow,
      ({ target, type, attributeName, oldValue, addedNodes, removedNodes }) => {
        if (type === 'childList')
          return [...addedNodes, ...removedNodes].some((node) => !isMarginProbe(node));
        if (type !== 'attributes') return false;
        if (attributeName?.startsWith('data-workspace-')) return false;
        if (frames.has(target as Element)) return true;
        return (
          attributeName !== 'style' ||
          oldValue === null ||
          !(target as Element).hasAttribute('style')
        );
      },
      [],
      computedStyleEvents,
      ({ attributeName }) => attributeName === 'style',
      false,
    );
    const borderBoxes = new Set<Element>([wrapper, ...els.values()]);
    let pageFrame: number | undefined;
    const onMove = (event: Event) => {
      if (event.target === doc && view) {
        pageFrame ??= view.requestAnimationFrame(() => {
          pageFrame = undefined;
          refresh();
        });
      } else if (frames.has(event.target as Element)) refresh();
    };
    const same = <T,>(a: Set<T>, b: Set<T>) => a.size === b.size && [...a].every((el) => b.has(el));
    const observeAncestry = () => {
      const next = new Set<Element>();
      const scopes = new Set<ShadowRoot>();
      const add = (start: Element) => {
        for (let el: Element | null = start; el && !next.has(el); el = composedParent(el)) {
          next.add(el);
          const root = el.getRootNode();
          if ('host' in root) scopes.add(root as ShadowRoot);
        }
      };
      add(wrapper);
      for (const el of els.values()) add(el);
      const containing = zoomId === undefined ? undefined : els.get(zoomId)?.offsetParent;
      if (containing) add(containing);
      if (same(frames, next) && same(shadows, scopes)) return;
      for (const frame of frames) {
        if (next.has(frame)) continue;
        ro?.unobserve?.(frame);
      }
      const added = [...next].filter((frame) => !frames.has(frame));
      for (const tree of shadows) {
        if (scopes.has(tree)) continue;
        ignoreMoves(tree, onMove);
      }
      for (const tree of scopes) {
        if (shadows.has(tree)) continue;
        listenForMoves(tree, onMove);
      }
      frames = next;
      shadows = scopes;
      for (const frame of added)
        ro?.observe(frame, borderBoxes.has(frame) ? { box: 'border-box' } : undefined);
      styles.follow(scopes);
    };
    observeAncestry();
    if (view) listenForMoves(view, onMove);
    view?.addEventListener('resize', refresh);
    return () => {
      for (const tree of shadows) {
        ignoreMoves(tree, onMove);
      }
      if (pageFrame !== undefined) view?.cancelAnimationFrame(pageFrame);
      if (view) ignoreMoves(view, onMove);
      ro?.disconnect();
      view?.removeEventListener('resize', refresh);
      styles.stop();
    };
  }, [els, remeasure, zoomId]);

  const endpointsHeld = useCallback(
    (seam: WorkspaceSeam) =>
      [seam.before, seam.after].every(
        (id) =>
          latest.current.endpoints.get(id) === rootIdentity(store.truth.getNode(id)?.lifecycle),
      ),
    [store],
  );
  const dispatch = useCallback<ContainerLayout['dispatchAffordance']>(
    (event, written, _held, permits, onDispatched, log) => {
      const live = latest.current;
      if (live.owner !== owner) return;
      dispatchWorkspaceSeam(
        live.input,
        event,
        written,
        (affordance) => {
          const seam = affordance?.meta as WorkspaceSeam | undefined;
          if (seam && !endpointsHeld(seam)) return false;
          return permits?.(affordance) ?? true;
        },
        onDispatched,
        log,
      );
    },
    [owner, endpointsHeld],
  );
  const onActiveChange = useCallback(
    (id: string | null, wroteFinalResize?: boolean, affected: readonly NodeId[] = []) => {
      if (latest.current.owner !== owner) return;
      setDraggingOwner((held) => (id !== null ? owner.key : held === owner.key ? null : held));
      if (wroteFinalResize)
        setFinalResize((current) => recordFinalResize(current, store, affected));
    },
    [owner, store],
  );
  const onBuryArmChange = useCallback(
    (id: NodeId | null) => {
      if (latest.current.owner !== owner) return;
      setArm((held) =>
        id !== null ? { owner: owner.key, id } : held?.owner === owner.key ? null : held,
      );
    },
    [owner],
  );
  const permitsBury = useCallback(
    (affordance: WorkspaceLayout['affordances'][number], victim: NodeId) =>
      endpointsHeld(affordance.meta as WorkspaceSeam) &&
      canCommitWorkspaceBury(latest.current.input, affordance.id, victim),
    [endpointsHeld],
  );
  const permitsReveal = useCallback(
    (affordance: WorkspaceLayout['affordances'][number], travel?: number) => {
      const held = affordance.meta as WorkspaceSeam | undefined;
      const id = affordance.reveal?.id as NodeId | undefined;
      return (
        held !== undefined &&
        id !== undefined &&
        endpointsHeld(held) &&
        canCommitWorkspaceReveal(latest.current.input, held, id, travel)
      );
    },
    [endpointsHeld],
  );
  const shared = useMemo(
    () => ({ store, layout, armedId, zoomHeight, zoomFrame, rects }),
    [store, layout, armedId, zoomHeight, zoomFrame, rects],
  );
  const held = zoomed ? unzoomedSize.current : null;
  // The absolute zoomed root has no intrinsic footprint. Keep the last one
  // as an intrinsic size so explicit or responsive CSS can still size the box.
  const workspaceStyle: CSSProperties | undefined = held
    ? {
        ...style,
        contain: withSizeContainment(style?.contain ?? held.contain),
        containIntrinsicSize: `${held.w}px ${held.h}px`,
        ...(held.autoMinWidth && (style?.minWidth === undefined || style.minWidth === 'auto')
          ? { minWidth: 0 }
          : {}),
        ...(held.autoMinHeight && (style?.minHeight === undefined || style.minHeight === 'auto')
          ? { minHeight: 0 }
          : {}),
      }
    : style;

  return (
    <RegisterContext.Provider value={register}>
      <LayoutContext.Provider value={shared}>
        <ResizeGestureContext.Provider value={parentResizing || dragging || resizePaintPending}>
          <div
            ref={registerWrapper}
            className={className ? `windease-workspace ${className}` : 'windease-workspace'}
            style={workspaceStyle}
            data-workspace-dragging={dragging ? 'true' : undefined}
          >
            {children}
            <AffordanceLayer
              key={owner.key}
              render={affordances}
              affordances={layout.affordances}
              clipHitArea={clipHitArea}
              dispatch={dispatch}
              store={store}
              hitPad={affordanceHitPad}
              keyStep={affordanceKeyStep}
              tabStop
              onActiveChange={onActiveChange}
              onBuryArmChange={onBuryArmChange}
              permitsBury={permitsBury}
              permitsReveal={permitsReveal}
              gestureIdentity={gestureIdentity}
            />
          </div>
        </ResizeGestureContext.Provider>
      </LayoutContext.Provider>
    </RegisterContext.Provider>
  );
}

/**
 * Take over one physical axis of `style` for the border-box extent a seam was dragged to. The
 * authored size of that axis goes, in its logical form too, and the other axis and `box-sizing`
 * stay as they were. An unmeasured root is written plainly, and corrected before it paints.
 */
function writeDraggedSize(
  style: CSSProperties,
  axis: 'w' | 'h',
  extent: number,
  measured: MeasuredRoot | undefined,
  solved?: number,
): void {
  const projection = axis === 'w' ? measured?.widthAxis : measured?.heightAxis;
  const dimension = projection?.dimension ?? axis;
  const wide = dimension === 'w';
  delete style[wide === (measured?.vertical ?? false) ? 'blockSize' : 'inlineSize'];
  const borderSize = solved ?? (projection ? projectExtent(projection, extent, true) : extent);
  style[wide ? 'width' : 'height'] = Math.max(0, borderSize - (measured?.outset[dimension] ?? 0));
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
  const store = useStore();
  if (shared.store !== store)
    throw new Error(
      '<WorkspaceRoot> must be used inside a <Workspace> belonging to the same store',
    );
  const ref = useRef<HTMLDivElement>(null);
  const registerRoot = useCallback(
    (element: HTMLDivElement | null) => {
      ref.current = element;
      if (element) markRenderer(element, store);
    },
    [store],
  );
  useLayoutEffect(() => {
    register(id, ref.current);
    return () => register(id, null);
  }, [register, id]);

  // Before the workspace has heard of this root, only its own lifecycle is
  // known; that is enough to keep a hidden one from painting.
  const lifecycle = useNode(id)?.lifecycle.state;
  const hidden = lifecycle === 'hidden' || lifecycle === 'destroyed';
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
          zoom: 1,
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
                ...(frame.transform ? { transform: frame.transform, transformOrigin: '0 0' } : {}),
              }
            : {}),
          boxSizing: 'border-box',
        }
      : { ...style };
  const measured = shared.rects.get(id);
  if (size?.w !== undefined && size.h !== undefined && measured) {
    const { widthAxis: x, heightAxis: y } = measured;
    const direct = x.factor * y.factor;
    const cross = x.cross * y.cross;
    const determinant = direct - cross;
    const independent = Math.abs(determinant) > 1e-7 * Math.max(direct, cross);
    const norm = x.factor ** 2 + x.cross ** 2 + y.factor ** 2 + y.cross ** 2;
    writeDraggedSize(
      sized,
      'w',
      size.w,
      measured,
      independent
        ? (size.w * y.factor - size.h * x.cross) / determinant
        : norm && (x.factor * size.w + y.cross * size.h) / norm,
    );
    writeDraggedSize(
      sized,
      'h',
      size.h,
      measured,
      independent
        ? (size.h * x.factor - size.w * y.cross) / determinant
        : norm && (x.cross * size.w + y.factor * size.h) / norm,
    );
  } else {
    const drive = measured?.singleDrive;
    if (size?.w !== undefined)
      writeDraggedSize(
        sized,
        'w',
        size.w,
        measured,
        drive?.key === 'w' && drive.extent === size.w ? drive.local : undefined,
      );
    if (size?.h !== undefined)
      writeDraggedSize(
        sized,
        'h',
        size.h,
        measured,
        drive?.key === 'h' && drive.extent === size.h ? drive.local : undefined,
      );
  }
  const concealed = state === 'hidden' || state === 'withheld';
  if (concealed) sized.display = 'none';
  const concealment = useMemo(
    () => (concealed ? { ref, parent: ancestorConcealed } : ancestorConcealed),
    [concealed, ancestorConcealed],
  );
  const fill = state === 'placed' ? arranged?.fill : undefined;
  const fills = [fill?.w && 'w', fill?.h && 'h'].filter(Boolean).join(' ');

  return (
    <div
      ref={registerRoot}
      className={className ? `windease-workspace-root ${className}` : 'windease-workspace-root'}
      style={sized}
      data-workspace-root={id}
      data-workspace-state={state}
      data-workspace-fill={fills || undefined}
      {...buryArmed(shared.armedId === id)}
    >
      <GeometryConcealed.Provider value={concealment}>{children}</GeometryConcealed.Provider>
    </div>
  );
}
