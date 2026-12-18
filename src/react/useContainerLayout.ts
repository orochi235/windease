import type { CSSProperties } from 'react';
import {
  type RefObject,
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
import {
  detachLayoutHost,
  layoutBeforePreview,
  permitsLiveBury,
  permitsLiveReveal,
} from '../container-host/host.js';
import type {
  Affordance,
  FitMode,
  HostPreview,
  LayoutCell,
  LayoutEvent,
  MutateOptions,
  NaturalOptions,
  Node,
  NodeId,
  PlacedRect,
  PlacementCommit,
  Store,
  StrategyCommand,
  View,
} from '../index.js';
import {
  ContainerHost,
  type ContainerLayout as HostLayout,
  IDENTITY_VIEW,
  observeFit,
  trace,
  viewTransform,
} from '../index.js';
import { sameConfig } from '../same-config.js';
import {
  bindingElement,
  borderBoxSize,
  clientInsets,
  composedParent,
  type ElementInput,
} from '../view-dom.js';
import { DragContext } from './dnd/DragProvider.js';
import { previewInLayout, type ScreenDropPreview } from './dnd/useDropPreview.js';
import { useStore } from './Provider.js';
import { registerPlacementHost } from './placement-hosts.js';
import { notifyOrHold } from './renderWrites.js';
import { useOptionalStrategyRegistry } from './strategies.js';

const INACTIVE_LAYOUT: HostLayout = {
  placements: new Map(),
  affordances: [],
  viewport: null,
  unplaced: [],
  mode: 'flow',
  view: IDENTITY_VIEW,
  visible: { x: 0, y: 0, w: 0, h: 0 },
  isPreview: false,
};
const noBinding = () => () => {};
const readInactiveLayout = () => INACTIVE_LAYOUT;
/** The core's `ContainerLayout` plus the React-side dispatchers a host needs
 *  to drive affordances. */
export interface ContainerLayout extends HostLayout {
  /**
   * Feed a strategy event (e.g. drag delta on an affordance) into the
   * container's `reduce()` and persist the new state on the store. State
   * lives in the node's container state and is included in snapshots.
   * No-op when the strategy has no `reduce`.
   */
  dispatchAffordance: (
    event: LayoutEvent,
    written?: Set<NodeId>,
    held?: Set<NodeId>,
    permits?: (live: Affordance | undefined) => boolean,
    onDispatched?: (live: Affordance) => void,
  ) => boolean | void;
  /**
   * Measure `el` as `id`'s content extent for `hints.sizing`. Returns a
   * teardown. Pass an element the layout does not size — see
   * `ContainerHost.observeNatural`.
   */
  observeNatural: (
    id: NodeId,
    el: Element,
    chrome?: Element,
    options?: NaturalOptions,
  ) => () => void;
  /**
   * Make `id`'s placement controlled: a gesture hands the bag to `commit`
   * instead of writing the store. See `ContainerHost.registerPlacementControl`.
   */
  registerPlacementControl: (id: NodeId, commit: PlacementCommit) => () => void;
  /** Write a gesture's placement patch, to the store or a controlled child's
   *  host. See `ContainerHost.writePlacement`. */
  writePlacement: (
    id: NodeId,
    patch: Record<string, unknown>,
    affordanceId: string,
    opts?: MutateOptions,
  ) => void;
  /** The empty cell under a layout-pixel point, for a drop to a cell. See
   *  `ContainerHost.cellAt`. */
  cellAt: (point: { x: number; y: number }, sourceId?: NodeId) => LayoutCell | null | undefined;
  /**
   * Track `el`'s scroll offset for this container. Returns a teardown. See
   * `ContainerHost.observeScroll` — `el` is the element that actually scrolls,
   * usually a wrapper around the container box rather than the box itself.
   */
  observeScroll: (el: Element) => () => void;
  /** Set the pan and zoom this container is shown at. See `ContainerHost.setView`. */
  setView: (view: View) => void;
  /** Send the strategy a command with no affordance behind it. See `ContainerHost.command`. */
  command: (cmd: StrategyCommand) => void;
}

/**
 * Keep `bind` attached to whatever element `ref` holds after each commit. An
 * effect keyed on the ref object would never see the element behind it
 * replaced, and would leave the binding on a detached node. Re-binds only
 * when the element or `bind` itself changes; `null` binds nothing.
 */
export function useElementBinding(
  ref: ElementInput,
  bind: ((el: Element) => () => void) | null,
): void {
  const bound = useRef<{
    el: Element;
    bind: (el: Element) => () => void;
    ref: ElementInput;
    off: () => void;
  } | null>(null);
  useLayoutEffect(() => {
    const update = () => {
      const el = bind ? bindingElement(ref) : null;
      const cur = bound.current;
      if (cur && cur.el === el && cur.bind === bind && cur.ref === ref) return;
      cur?.off();
      bound.current = null;
      if (!el || !bind) return;

      const off = bind(el);
      const connection = {
        el,
        bind,
        ref,
        off: () => {
          observer?.disconnect();
          off();
        },
      };
      const observer =
        typeof ResizeObserver === 'undefined'
          ? undefined
          : new ResizeObserver(() => {
              if (bound.current === connection) update();
            });
      bound.current = connection;
      // A detach also reports a size change, even when the component that
      // supplied the ref did not render the replacement itself.
      observer?.observe(el);
    };
    update();
  });
  useLayoutEffect(
    () => () => {
      bound.current?.off();
      bound.current = null;
    },
    [],
  );
}

/**
 * Measure `viewportRef`'s element (or accept an explicit viewport size),
 * resolve the strategy registered for the container's `strategyId`, and
 * return a NodeId-keyed map of placements for the container's visible
 * children. Updates on resize, container config changes, and child changes.
 *
 * A thin wrapper over `ContainerHost`, which owns all of the above and is
 * usable with no React present.
 * When a child can first mount the viewport or pointer surface after the
 * caller's commit, pass the element from a state-setting callback ref.
 * For example, pair `useState<Element | null>(null)` with `<div ref={setElement} />`.
 *
 * @group Hooks
 */
export function useContainerLayout(
  parentId: NodeId,
  viewportRef: ElementInput,
  fixedViewport?: { w: number; h: number },
  preview?: HostPreview,
  pointer?: boolean | 'panes',
  enabled = true,
  pointerRef = viewportRef,
): ContainerLayout {
  return useDropContainerLayout(
    parentId,
    viewportRef,
    fixedViewport,
    preview,
    pointer,
    enabled,
    pointerRef,
  ).layout;
}

export function useDropContainerLayout(
  parentId: NodeId,
  viewportRef: ElementInput,
  fixedViewport?: { w: number; h: number },
  preview?: HostPreview | ScreenDropPreview,
  pointer?: boolean | 'panes',
  enabled = true,
  pointerRef = viewportRef,
  includeChild?: (node: Node) => boolean,
): {
  layout: ContainerLayout;
  readBaseLayout: () => HostLayout | undefined;
  permitsBuryCommit: (affordance: Affordance, victim: NodeId) => boolean;
  permitsReveal: (affordance: Affordance) => boolean;
} {
  const store = useStore();
  const registry = useOptionalStrategyRegistry();
  if (enabled && !registry) {
    throw new Error('useStrategyRegistry must be used inside <StrategyRegistryProvider>');
  }

  const savedView = useRef<{ store: Store; parentId: NodeId; view: View } | null>(null);
  const host = useMemo(() => {
    if (!enabled || !registry) return null;
    const next = new ContainerHost(store, parentId, registry, {
      detached: true,
      ...(includeChild ? { includeChild } : {}),
    });
    const previous = savedView.current;
    if (previous?.store === store && previous.parentId === parentId) next.setView(previous.view);
    return next;
  }, [enabled, store, parentId, registry, includeChild]);
  useLayoutEffect(() => {
    if (!host) return;
    // `host` comes from useMemo, so a StrictMode remount hands back the same
    // instance this cleanup destroyed. Re-attach rather than assume a fresh one.
    host.attach();
    savedView.current = { store, parentId, view: host.view() };
    const unregister = registerPlacementHost(store, parentId, (id, commit) =>
      host.registerPlacementControl(id, commit),
    );
    return () => {
      unregister();
      host[detachLayoutHost]();
    };
  }, [host, store, parentId]);

  const dragController = useContext(DragContext);
  useEffect(() => {
    if (!host || !dragController) return;
    return dragController.registerNaturalSizeReader(parentId, (id) => host.naturalSize(id));
  }, [dragController, host, parentId]);

  const fixedW = fixedViewport?.w;
  const fixedH = fixedViewport?.h;
  const fixed = fixedW !== undefined && fixedH !== undefined;
  const observeViewport = useMemo(() => {
    if (fixed || !host) return null;
    return (el: Element) => {
      const off = host.observe(el);
      return () => {
        off();
        host.setViewport(null);
      };
    };
  }, [host, fixed]);
  useElementBinding(viewportRef, observeViewport);
  useLayoutEffect(() => {
    if (fixedW !== undefined && fixedH !== undefined) {
      host?.setViewport({ w: fixedW, h: fixedH });
    } else if (!bindingElement(viewportRef)) host?.setViewport(null);
  });

  // A collapse policy may open an empty child for a drag, which only the drag
  // controller knows about. The host compares by identity and the controller
  // holds one object per drag, so the hover samples in between cost nothing.
  useEffect(() => {
    if (!host || !dragController || !store.collapsePolicy) return;
    host.setDrag(dragController.collapseDrag());
    const off = dragController.subscribe(() => host.setDrag(dragController.collapseDrag()));
    return () => {
      off();
      host.setDrag(null);
    };
  }, [host, store, dragController]);

  // Opt-in: binding this re-runs the layout on every pointermove, so a
  // container whose strategy does not read `pointer` never pays for it.
  const observePointer = useMemo(
    () =>
      pointer && host
        ? (el: Element) => host.observePointer(el, { over: pointer === 'panes' ? 'panes' : 'box' })
        : null,
    [host, pointer],
  );
  useElementBinding(pointerRef, observePointer);

  const subscribed = useRef<ContainerHost | null>(null);
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!host) return noBinding();
      subscribed.current = host;
      const off = host.subscribe(() => notifyOrHold(onChange));
      return () => {
        if (subscribed.current === host) subscribed.current = null;
        off();
      };
    },
    [host],
  );
  const readLayout = host?.layout ?? readInactiveLayout;
  const layout = useSyncExternalStore(subscribe, readLayout, readLayout);

  // Map the sample against the committed pointer surface and its new transform.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the view changes the DOM coordinate mapping.
  const bindPreview = useMemo(
    () =>
      host && preview && 'screen' in preview
        ? (surface: Element) => {
            host.setPreview(previewInLayout(preview, surface));
            return noBinding();
          }
        : null,
    [host, preview, layout.view],
  );
  useElementBinding(pointerRef, bindPreview);
  useLayoutEffect(() => {
    if (!bindPreview || !bindingElement(pointerRef)) {
      host?.setPreview(preview ? previewInLayout(preview, null) : null);
    }
  });

  const dispatchAffordance = useCallback(
    (...args: Parameters<ContainerLayout['dispatchAffordance']>) =>
      host?.dispatchAffordance(...args),
    [host],
  );

  const observeNatural = useCallback(
    (id: NodeId, el: Element, chrome?: Element, options?: NaturalOptions) =>
      host?.observeNatural(id, el, chrome, options) ?? noBinding(),
    [host],
  );

  const registerPlacementControl = useCallback(
    (id: NodeId, commit: PlacementCommit) =>
      host?.registerPlacementControl(id, commit) ?? noBinding(),
    [host],
  );

  const writePlacement = useCallback(
    (id: NodeId, patch: Record<string, unknown>, affordanceId: string, opts?: MutateOptions) =>
      host?.writePlacement(id, patch, affordanceId, opts),
    [host],
  );

  const observeScroll = useCallback(
    (el: Element) => host?.observeScroll(el) ?? noBinding(),
    [host],
  );

  const [, refresh] = useReducer((state: number) => state + 1, 0);
  const setView = useCallback(
    (view: View) => {
      if (!host) return;
      const before = subscribed.current === host ? undefined : host.layout().view;
      host.setView(view);
      savedView.current = { store, parentId, view: host.view() };
      // Fitting runs in layout, before useSyncExternalStore first subscribes.
      if (before !== undefined && host.layout().view !== before) refresh();
    },
    [host, store, parentId],
  );

  const command = useCallback((cmd: StrategyCommand) => host?.command(cmd), [host]);

  const cellAt = useCallback(
    (point: { x: number; y: number }, sourceId?: NodeId) => host?.cellAt(point, sourceId),
    [host],
  );
  const readBaseLayout = useCallback(() => host?.[layoutBeforePreview](), [host]);
  const permitsBuryCommit = useCallback(
    (affordance: Affordance, victim: NodeId) =>
      host?.[permitsLiveBury](affordance, victim) ?? false,
    [host],
  );
  const permitsReveal = useCallback(
    (affordance: Affordance) => host?.[permitsLiveReveal](affordance) ?? false,
    [host],
  );

  return {
    layout: {
      ...layout,
      dispatchAffordance,
      observeNatural,
      registerPlacementControl,
      writePlacement,
      observeScroll,
      setView,
      command,
      cellAt,
    },
    readBaseLayout,
    permitsBuryCommit,
    permitsReveal,
  };
}

/**
 * Feed a container's view from its props: `fit` derives one from `frameRef`'s
 * measured size and the designed `viewport`, otherwise `view` is used as given,
 * and neither leaves the identity. `fit` wins when both are set.
 *
 * A layout effect, so the first paint is already at the fitted scale rather
 * than a frame at full size.
 */
export function useViewBinding(
  setView: (view: View) => void,
  view: View | undefined,
  fit: FitMode | undefined,
  frameRef: RefObject<Element | null>,
  viewport: { w: number; h: number } | undefined,
): void {
  const vx = view?.x;
  const vy = view?.y;
  const vs = view?.scale;
  const vw = viewport?.w;
  const vh = viewport?.h;
  const observeFrame = useMemo(
    () =>
      fit && vw !== undefined && vh !== undefined
        ? (el: Element) => observeFit(el, { w: vw, h: vh }, fit, setView)
        : null,
    [fit, vw, vh, setView],
  );
  useElementBinding(frameRef, observeFrame);
  useLayoutEffect(() => {
    if (fit) {
      if (!observeFrame) {
        trace('layout', `fit="${fit}" ignored: no designed viewport to fit`);
        setView(IDENTITY_VIEW);
      }
      return;
    }
    setView(
      vx === undefined || vy === undefined || vs === undefined
        ? IDENTITY_VIEW
        : { x: vx, y: vy, scale: vs },
    );
  }, [setView, fit, observeFrame, vx, vy, vs]);
}

/** The transform that shows a laid-out box at `view`, or nothing for the
 *  identity so an unviewed container carries no transform at all. */
export function viewStyle(view: View): CSSProperties | undefined {
  const transform = viewTransform(view);
  return transform ? { transform, transformOrigin: '0 0' } : undefined;
}

/**
 * The frame a fitted container is shown in: it takes the space it is given
 * and clips, and the scaled box sits at its top-left. Under `'width'` the
 * height follows the scaled viewport, since nothing else would give it one.
 *
 * `unclipped` drops the crop and keeps everything else. The frame still
 * measures the space it was given, so the `view` it derives is unchanged.
 */
export function fitFrameStyle(
  fit: FitMode,
  viewport: { w: number; h: number } | undefined,
  view: View,
  unclipped = false,
): CSSProperties {
  return {
    position: 'relative',
    overflow: unclipped ? 'visible' : 'hidden',
    width: '100%',
    height: fit === 'width' && viewport ? viewport.h * view.scale : '100%',
  };
}

/** Takes a fitted box out of the frame's flow, so the frame's size is the
 *  space it was given rather than the unscaled box's. */
export const FITTED_BOX: CSSProperties = { position: 'absolute', left: 0, top: 0 };

/**
 * Report `scrollRef`'s offset to the container that laid these children out,
 * so a pane's visible position is what keyboard navigation compares.
 */
export function useScrollOffset(
  scrollRef: ElementInput | undefined,
  observeScroll: (el: Element) => () => void,
): void {
  useElementBinding(scrollRef ?? null, observeScroll);
}

/** Clips a child the collapse policy holds to its rect. See `PlacedRect.collapsed`. */
export function collapsedStyle(rect: PlacedRect): CSSProperties | undefined {
  return rect.collapsed ? { overflow: 'hidden' } : undefined;
}

/** Draw a placement in the reserved slot, centered at its own size when turned. */
export function placedPaneStyle(rect: PlacedRect): CSSProperties {
  const { turn } = rect;
  return turn
    ? {
        position: 'absolute',
        left: rect.x + (rect.w - turn.w) / 2,
        top: rect.y + (rect.h - turn.h) / 2,
        width: turn.w,
        height: turn.h,
        transform: `rotate(${turn.deg}deg)`,
        ...collapsedStyle(rect),
      }
    : {
        position: 'absolute',
        left: rect.x,
        top: rect.y,
        width: rect.w,
        height: rect.h,
        ...collapsedStyle(rect),
      };
}

/** How long a child takes to move between placements unless `settleMs` says otherwise. */
export const DEFAULT_SETTLE_MS = 150;

/**
 * The CSS transition that animates a child between placements. A sticky child
 * animates its size only: its position tracks the scroll every frame, and an
 * eased `left` would trail behind it.
 */
export function settleTransition(ms: number, sticky: boolean): string {
  const size = `width ${ms}ms ease, height ${ms}ms ease`;
  return sticky ? size : `left ${ms}ms ease, top ${ms}ms ease, ${size}`;
}

/**
 * The box size a layout needs to hold content that exceeds its viewport, for
 * `overflowMode: 'scroll'`. Undefined when nothing overflows, so the common
 * case adds no style at all.
 *
 * The consumer puts `overflow: auto` on a wrapper around this box; without the
 * grown extent there is nothing for that wrapper to scroll. Content at negative
 * coordinates (`overflow.left` / `top`) gets a margin before the box, since a
 * scroller cannot reach anything left of or above its own origin.
 */
export function scrollExtentStyle(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  fit?: FitMode,
  style?: Pick<CSSProperties, 'margin' | 'marginLeft' | 'marginTop'>,
): CSSProperties | undefined {
  // A fitted container scales its designed viewport into the frame it
  // measures, so growing the box to the overflow extent moves what the scale
  // is computed against and the content resizes whenever a child leaves the
  // box. Fitting and scrolling are alternatives: `fit` wins where both are on.
  if (fit) return undefined;
  const { overflow, viewport } = layout;
  if (!overflow || !viewport) return undefined;
  const out: CSSProperties = {};
  if (overflow.w > 0) out.width = viewport.w + overflow.w;
  if (overflow.h > 0) out.height = viewport.h + overflow.h;
  if (overflow.left && style?.margin === undefined && style?.marginLeft === undefined)
    out.marginLeft = overflow.left * layout.view.scale;
  if (overflow.top && style?.margin === undefined && style?.marginTop === undefined)
    out.marginTop = overflow.top * layout.view.scale;
  return out;
}

function observeComputedStyles(el: Element, read: () => void): () => void {
  const view = el.ownerDocument.defaultView;
  const Observer = view?.MutationObserver;
  const observer = Observer && new Observer(read);
  for (let node: Element | null = el; node; node = composedParent(node)) {
    observer?.observe(node, { attributes: true });
  }
  view?.addEventListener('resize', read);
  return () => {
    observer?.disconnect();
    view?.removeEventListener('resize', read);
  };
}

/** Resolve authored logical margins to the physical sides that the layout owns. */
export function useOverflowExtent(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  ref: RefObject<Element | null>,
  fit?: FitMode,
  style?: CSSProperties,
): CSSProperties | undefined {
  const hasLogicalMargins =
    style?.marginInline !== undefined ||
    style?.marginInlineStart !== undefined ||
    style?.marginInlineEnd !== undefined ||
    style?.marginBlock !== undefined ||
    style?.marginBlockStart !== undefined ||
    style?.marginBlockEnd !== undefined;
  const [axes, setAxes] = useState<{ direction: string; writingMode: string } | null>(null);
  const readAxes = useCallback((el: Element) => {
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    const direction = css?.direction || 'ltr';
    const writingMode = css?.writingMode || 'horizontal-tb';
    setAxes((previous) =>
      previous?.direction === direction && previous.writingMode === writingMode
        ? previous
        : { direction, writingMode },
    );
  }, []);
  const observeAxes = useCallback(
    (el: Element) => observeComputedStyles(el, () => readAxes(el)),
    [readAxes],
  );
  useElementBinding(ref, hasLogicalMargins ? observeAxes : null);
  useLayoutEffect(() => {
    if (hasLogicalMargins && ref.current) readAxes(ref.current);
  });
  if (!hasLogicalMargins) return scrollExtentStyle(layout, fit, style);

  // Until CSS has resolved inherited values, leave both possible origin
  // margins alone instead of scrolling against a guessed writing direction.
  if (!axes) return scrollExtentStyle(layout, fit, { margin: 0 });
  const writing = axes.writingMode;
  const rtl = axes.direction === 'rtl';
  const vertical = /^(vertical|sideways)-/.test(writing);
  const inlineStartsNear = rtl === (writing === 'sideways-lr');
  const inlineNear =
    style?.marginInline !== undefined ||
    (inlineStartsNear ? style?.marginInlineStart : style?.marginInlineEnd) !== undefined;
  const blockNear =
    style?.marginBlock !== undefined ||
    (!vertical || writing.endsWith('-lr') ? style?.marginBlockStart : style?.marginBlockEnd) !==
      undefined;
  return scrollExtentStyle(layout, fit, {
    margin: style?.margin,
    marginLeft: (vertical ? blockNear : inlineNear) ? 0 : style?.marginLeft,
    marginTop: (vertical ? inlineNear : blockNear) ? 0 : style?.marginTop,
  });
}

const FRAME_ITEM_STYLES = new Set([
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginInline',
  'marginInlineStart',
  'marginInlineEnd',
  'marginBlock',
  'marginBlockStart',
  'marginBlockEnd',
  'order',
  'alignSelf',
  'justifySelf',
  'placeSelf',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'gridArea',
  'gridColumn',
  'gridColumnStart',
  'gridColumnEnd',
  'gridRow',
  'gridRowStart',
  'gridRowEnd',
  'zIndex',
]);

interface ScrollFrameMeasurement {
  w: number;
  h: number;
  x: number;
  y: number;
  marginLeft: number;
  marginTop: number;
  direction: CSSProperties['direction'];
  writingMode: CSSProperties['writingMode'];
  frameItems: CSSProperties;
}

/** Divide authored CSS between the frame in the parent layout and its content box. */
export function splitFrameStyles(style?: CSSProperties): {
  frameItems: CSSProperties;
  boxStyle: CSSProperties;
} {
  const authored = Object.entries(style ?? {}).filter(([, value]) => value !== undefined);
  return {
    frameItems: Object.fromEntries(authored.filter(([key]) => FRAME_ITEM_STYLES.has(key))),
    boxStyle: Object.fromEntries(authored.filter(([key]) => !FRAME_ITEM_STYLES.has(key))),
  };
}

/** Clip a zoomed-out layout box to its rendered scroll footprint.
 * Transformed elements still contribute their pre-transform bounds to overflow. */
export function zoomedScrollFrame(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  extent: CSSProperties | undefined,
  style?: CSSProperties,
  measured?: ScrollFrameMeasurement,
): { frameStyle: CSSProperties; boxStyle: CSSProperties } | undefined {
  const { viewport, overflow, view } = layout;
  if (!viewport || view.scale >= 1) return undefined;
  const left =
    typeof extent?.marginLeft === 'number' ? extent.marginLeft : (measured?.marginLeft ?? 0);
  const top = typeof extent?.marginTop === 'number' ? extent.marginTop : (measured?.marginTop ?? 0);
  // Authored spacing and item placement belong to the box that takes part in
  // the parent layout. Transfer only supplied values, preserving shorthand order.
  const { frameItems, boxStyle } = splitFrameStyles(style);
  const itemStyles = { ...measured?.frameItems };
  if (frameItems.gridArea !== undefined || frameItems.gridRow !== undefined) {
    delete itemStyles.gridRowStart;
    delete itemStyles.gridRowEnd;
  }
  if (frameItems.gridArea !== undefined || frameItems.gridColumn !== undefined) {
    delete itemStyles.gridColumnStart;
    delete itemStyles.gridColumnEnd;
  }
  if (frameItems.flex !== undefined) {
    delete itemStyles.flexGrow;
    delete itemStyles.flexShrink;
    delete itemStyles.flexBasis;
  }
  if (frameItems.placeSelf !== undefined) {
    delete itemStyles.alignSelf;
    delete itemStyles.justifySelf;
  }
  const contentRight = (measured?.x ?? 0) + viewport.w + (overflow?.w ?? 0);
  const contentBottom = (measured?.y ?? 0) + viewport.h + (overflow?.h ?? 0);
  const width = Math.max(measured?.w ?? 0, contentRight) * view.scale;
  const height = Math.max(measured?.h ?? 0, contentBottom) * view.scale;
  const frameWidth = Math.max(0, left + view.x + width);
  const frameHeight = Math.max(0, top + view.y + height);
  return {
    frameStyle: {
      position: 'relative',
      overflow: 'clip',
      width: frameWidth,
      height: frameHeight,
      minWidth: frameWidth,
      minHeight: frameHeight,
      direction: style?.direction ?? measured?.direction,
      writingMode: style?.writingMode ?? measured?.writingMode,
      // The frame takes the rendered size unless an explicit item style
      // gives it a flex basis.
      flexBasis: 'auto',
      ...itemStyles,
      ...frameItems,
    },
    boxStyle,
  };
}

/** Measure the unscaled box as configured by the host before clipping its rendered area. */
export function useZoomedScrollFrame(
  layout: Pick<ContainerLayout, 'overflow' | 'viewport' | 'view'>,
  extent: CSSProperties | undefined,
  ref: RefObject<Element | null>,
  style: CSSProperties | undefined,
  enabled: boolean,
): ReturnType<typeof zoomedScrollFrame> {
  const clipping = enabled && layout.viewport !== null && layout.view.scale < 1;
  const [measured, setMeasured] = useState<ScrollFrameMeasurement>();
  const readBox = useCallback((el: Element) => {
    const size = borderBoxSize(el);
    const inset = clientInsets(el);
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    const marginLeft = Number.parseFloat(style?.marginLeft ?? '') || 0;
    const marginTop = Number.parseFloat(style?.marginTop ?? '') || 0;
    const direction = style?.direction as CSSProperties['direction'];
    const writingMode = style?.writingMode as CSSProperties['writingMode'];
    const frameItems: CSSProperties = style
      ? {
          marginRight: style.marginRight,
          marginBottom: style.marginBottom,
          order: style.order,
          alignSelf: style.alignSelf,
          justifySelf: style.justifySelf,
          flexGrow: style.flexGrow,
          flexShrink: style.flexShrink,
          gridRowStart: style.gridRowStart,
          gridRowEnd: style.gridRowEnd,
          gridColumnStart: style.gridColumnStart,
          gridColumnEnd: style.gridColumnEnd,
          zIndex: style.zIndex === 'auto' ? undefined : style.zIndex || undefined,
        }
      : {};
    setMeasured((previous) =>
      previous?.w === size.w &&
      previous.h === size.h &&
      previous.x === inset.x &&
      previous.y === inset.y &&
      previous.marginLeft === marginLeft &&
      previous.marginTop === marginTop &&
      previous.direction === direction &&
      previous.writingMode === writingMode &&
      sameConfig(previous.frameItems, frameItems)
        ? previous
        : { ...size, ...inset, marginLeft, marginTop, direction, writingMode, frameItems },
    );
  }, []);
  const observeBox = useMemo(() => {
    if (!clipping) return null;
    return (el: Element) => {
      const offStyles = observeComputedStyles(el, () => readBox(el));
      const Observer = el.ownerDocument.defaultView?.ResizeObserver;
      if (!Observer) return offStyles;
      // A new border can shrink a border-box element's content without moving
      // its outer edge. Conversely, a content-box border can grow the border box alone.
      const border = new Observer(() => readBox(el));
      const content = new Observer(() => readBox(el));
      border.observe(el, { box: 'border-box' });
      content.observe(el, { box: 'content-box' });
      return () => {
        offStyles();
        border.disconnect();
        content.disconnect();
      };
    };
  }, [clipping, readBox]);
  useElementBinding(ref, observeBox);
  useLayoutEffect(() => {
    if (clipping && ref.current) readBox(ref.current);
    else setMeasured(undefined);
  });
  return clipping ? zoomedScrollFrame(layout, extent, style, measured) : undefined;
}

/**
 * Hold the container's origin still on screen while its box's left / top margin
 * changes, by scrolling `scrollRef` by the same amount. Without it, dragging a
 * window past the left edge would push every other window right. Starts from no
 * margin, so a layout that opens with one scrolls to its origin.
 *
 * Only the layout-generated margin is compensated. An explicit consumer
 * margin supersedes it and stays visible.
 */
export function useOverflowOrigin(
  scrollRef: ElementInput | undefined,
  extent: Pick<CSSProperties, 'marginLeft' | 'marginTop'> | undefined,
  style?: Pick<CSSProperties, 'margin' | 'marginLeft' | 'marginTop'>,
): void {
  const left =
    style?.margin === undefined &&
    style?.marginLeft === undefined &&
    typeof extent?.marginLeft === 'number'
      ? extent.marginLeft
      : 0;
  const top =
    style?.margin === undefined &&
    style?.marginTop === undefined &&
    typeof extent?.marginTop === 'number'
      ? extent.marginTop
      : 0;
  const applied = useRef(
    new WeakMap<
      Element,
      {
        left: number;
        top: number;
        rangeX: number;
        rangeY: number;
      }
    >(),
  );
  // Where the browser last left the scroll. A shrinking margin shrinks the
  // extent, and the browser clamps a scroll at the far end before this hook can
  // read it, so the read alone would compensate twice.
  const known = useRef(new WeakMap<Element, { left: number; top: number }>());

  const margins = useRef({ left, top });
  useLayoutEffect(() => {
    margins.current = { left, top };
  }, [left, top]);

  const compensate = useCallback((el: Element) => {
    const { left, top } = margins.current;
    const previous = applied.current.get(el);
    const dx = left - (previous?.left ?? 0);
    const dy = top - (previous?.top ?? 0);
    const rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
    const rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
    applied.current.set(el, { left, top, rangeX, rangeY });
    if (dx === 0 && dy === 0) return;
    const k = known.current.get(el);
    const css = el.ownerDocument.defaultView?.getComputedStyle(el);
    const writingMode = css?.writingMode ?? '';
    const vertical = /^(vertical|sideways)-/.test(writingMode);
    const rtl = css?.direction === 'rtl';
    const reverseX = vertical ? writingMode.endsWith('-rl') : rtl;
    const reverseY = vertical && rtl !== (writingMode === 'sideways-lr');
    const nextLeft = compensatedScroll(
      el.scrollLeft,
      k?.left,
      rangeX,
      previous?.rangeX ?? Math.max(0, rangeX - left),
      dx,
      reverseX,
    );
    const nextTop = compensatedScroll(
      el.scrollTop,
      k?.top,
      rangeY,
      previous?.rangeY ?? Math.max(0, rangeY - top),
      dy,
      reverseY,
    );
    // The layout margin already changed in this frame, even on a smooth
    // scroller. Keep both axes in sync with a single immediate correction.
    if (typeof el.scrollTo === 'function') {
      el.scrollTo({ left: nextLeft, top: nextTop, behavior: 'instant' });
    } else {
      if (nextLeft !== el.scrollLeft) el.scrollLeft = nextLeft;
      if (nextTop !== el.scrollTop) el.scrollTop = nextTop;
    }
    const offset = { left: el.scrollLeft, top: el.scrollTop };
    known.current.set(el, offset);
    trace(
      'zone',
      `overflow origin: margin Δ(${dx}, ${dy}) → scroll (${offset.left}, ${offset.top})`,
    );
  }, []);

  const trackScroll = useCallback(
    (el: Element) => {
      const note = () => {
        known.current.set(el, { left: el.scrollLeft, top: el.scrollTop });
        const previous = applied.current.get(el);
        if (previous) {
          previous.rangeX = Math.max(0, el.scrollWidth - el.clientWidth);
          previous.rangeY = Math.max(0, el.scrollHeight - el.clientHeight);
        }
      };
      known.current.set(el, { left: el.scrollLeft, top: el.scrollTop });
      compensate(el);
      el.addEventListener('scroll', note, { passive: true });
      // A resource can grow overflow without changing the scroller's own size.
      el.addEventListener('load', note, true);
      const view = el.ownerDocument.defaultView;
      const Observer = view?.ResizeObserver;
      const observer = Observer && new Observer(note);
      observer?.observe(el);
      const children = new Set<Element>();
      const observeChildren = () => {
        const current = new Set(el.children);
        for (const child of children) if (!current.has(child)) observer?.unobserve(child);
        for (const child of current) if (!children.has(child)) observer?.observe(child);
        children.clear();
        for (const child of current) children.add(child);
      };
      observeChildren();
      const Mutation = view?.MutationObserver;
      const changes =
        Mutation &&
        new Mutation(() => {
          observeChildren();
          note();
        });
      changes?.observe(el, { childList: true, subtree: true });
      return () => {
        observer?.disconnect();
        changes?.disconnect();
        el.removeEventListener('scroll', note);
        el.removeEventListener('load', note, true);
        known.current.delete(el);
      };
    },
    [compensate],
  );
  useElementBinding(scrollRef ?? null, trackScroll);
  useLayoutEffect(() => {
    const el = bindingElement(scrollRef);
    if (el) compensate(el);
  });
}

function compensatedScroll(
  now: number,
  was: number | undefined,
  range: number,
  priorRange: number,
  delta: number,
  reversed: boolean,
): number {
  if (delta === 0 && (!reversed || range === priorRange)) return now;
  if (!reversed) return unclamped(now, was, range, priorRange) + delta;
  // The leading edge is at the far end of a reversed axis. Adjust from the
  // physical left/top edge and then return to the browser's negative range.
  const from = unclamped(-now, was === undefined ? undefined : -was, range, priorRange);
  return priorRange - from + delta - range;
}

/** Recover the prior offset when a smaller range clamped it to the far end. */
function unclamped(now: number, was: number | undefined, max: number, priorMax: number): number {
  if (priorMax <= max || was === undefined || now >= was) return now;
  return now >= max - 1 ? was : now;
}
