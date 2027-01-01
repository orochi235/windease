import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import { restingPointIsStable } from '../../container-host/dom.js';
import {
  detachLayoutHost,
  layoutBeforePreview,
  permitsLiveBury,
  permitsLiveReveal,
  previewScroll,
  scrollOrigin,
  updatePointerObservation,
} from '../../container-host/host.js';
import type { DragLog } from '../../drag-log.js';
import {
  type Affordance,
  ContainerHost,
  type ContainerLayout as HostLayout,
  type HostPreview,
  IDENTITY_VIEW,
  type LayoutDropCell,
  type LayoutEvent,
  type MutateOptions,
  type NaturalOptions,
  type Node,
  type NodeId,
  type PlacementCommit,
  type Store,
  type StrategyCommand,
  type View,
} from '../../index.js';
import { bindingElement, type ElementInput } from '../../view-dom.js';
import { previewInLayout, type ScreenDropPreview } from '../dnd/useDropPreview.js';
import { useStoreDragController } from '../dnd/useStoreDragController.js';
import { useStore } from '../Provider.js';
import { registerPlacementHost } from '../placement-hosts.js';
import { notifyOrHold } from '../renderWrites.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { layoutBoxHosts, noBinding, scopeHosts, useElementBinding } from './binding.js';
import { wasOriginScroll } from './overflow.js';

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

const readInactiveLayout = () => INACTIVE_LAYOUT;

/** The core's `ContainerLayout` plus the React-side dispatchers a host needs
 *  to drive affordances. */
export interface ContainerLayout extends HostLayout {
  /**
   * Feed an event (e.g. a drag delta on an affordance) to the strategy, checked
   * against the live layout first. Its `dispatchAffordance` may answer with a
   * placement proposal, which the host writes to the store or hands to a child's
   * placement control. Its `reduce` answers with new container state, which the
   * store keeps and snapshots include. A strategy with neither hook ignores the
   * event.
   */
  dispatchAffordance: (
    event: LayoutEvent,
    written?: Set<NodeId>,
    held?: Set<NodeId>,
    permits?: (live: Affordance | undefined) => boolean,
    onDispatched?: (live: Affordance) => void,
    log?: DragLog,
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
  cellAt: (point: { x: number; y: number }, sourceId?: NodeId) => LayoutDropCell | null | undefined;
  /**
   * Track `el`'s scroll offset for this container. Returns a teardown. See
   * `ContainerHost.observeScroll` — `el` is the element that actually scrolls,
   * usually a wrapper around the container box rather than the box itself.
   */
  observeScroll: (el: Element) => () => void;
  setScrollOrigin: (x: number, y: number) => void;
  /** Set the pan and zoom this container is shown at. See `ContainerHost.setView`. */
  setView: (view: View) => void;
  /** Send the strategy a command with no affordance behind it. See `ContainerHost.command`. */
  command: (cmd: StrategyCommand) => void;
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
  permitsReveal: (affordance: Affordance, travel?: number) => boolean;
} {
  const store = useStore();
  const registry = useOptionalStrategyRegistry();
  if (enabled && !registry) {
    throw new Error('useStrategyRegistry must be used inside <StrategyRegistryProvider>');
  }

  const savedView = useRef<{
    store: Store;
    parentId: NodeId;
    view: View;
    host: ContainerHost;
  } | null>(null);
  const host = useMemo(() => {
    if (!enabled || !registry) return null;
    const next = new ContainerHost(store, parentId, registry, {
      detached: true,
      ...(includeChild ? { includeChild } : {}),
    });
    const previous = savedView.current;
    if (previous?.store === store && previous.parentId === parentId) {
      next.setView(previous.view);
      // A new registry replaces the host, not the box. Without its size the first
      // layout is empty, which unmounts a seam that is being dragged.
      next.setViewport(previous.host.layout().viewport);
    }
    return next;
  }, [enabled, store, parentId, registry, includeChild]);
  useLayoutEffect(() => {
    if (!host) return;
    // `host` comes from useMemo, so a StrictMode remount hands back the same
    // instance this cleanup destroyed. Re-attach rather than assume a fresh one.
    host.attach();
    savedView.current = { store, parentId, view: host.view(), host };
    const unregister = registerPlacementHost(store, parentId, (id, commit) =>
      host.registerPlacementControl(id, commit),
    );
    return () => {
      unregister();
      host[detachLayoutHost]();
    };
  }, [host, store, parentId]);

  const dragController = useStoreDragController();
  useEffect(() => {
    if (!host || !dragController) return;
    return dragController.registerNaturalSizeReader(
      parentId,
      (id) => host.naturalSize(id),
      undefined,
      () => bindingElement(pointerRef) ?? bindingElement(viewportRef),
    );
  }, [dragController, host, parentId, pointerRef, viewportRef]);

  const fixedW = fixedViewport?.w;
  const fixedH = fixedViewport?.h;
  const fixed = fixedW !== undefined && fixedH !== undefined;
  const observeViewport = useMemo(() => {
    if (!host || fixed) return null;
    return (el: Element) => {
      const off = host.observe(el);
      return () => {
        off();
        host.setViewport(null);
      };
    };
  }, [host, fixed]);
  useElementBinding(viewportRef, observeViewport);
  // Under the box the panes are drawn in: two views of one parent can share a scroller.
  const nameLayoutBox = useMemo(() => {
    if (!host) return null;
    return (el: Element) => {
      const hosts = layoutBoxHosts.get(el) ?? new Map<NodeId, ContainerHost>();
      hosts.set(parentId, host);
      layoutBoxHosts.set(el, hosts);
      return () => {
        if (hosts.get(parentId) === host) hosts.delete(parentId);
        if (!hosts.size) layoutBoxHosts.delete(el);
      };
    };
  }, [host, parentId]);
  useElementBinding(pointerRef, nameLayoutBox);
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
  const pointerEnabled = Boolean(pointer);
  const pointerOver = useRef<'box' | 'panes'>('box');
  useLayoutEffect(() => {
    pointerOver.current = pointer === 'panes' ? 'panes' : 'box';
    if (pointerEnabled) host?.[updatePointerObservation](pointerOver.current);
  }, [host, pointer, pointerEnabled]);
  const observePointer = useMemo(
    () =>
      pointerEnabled && host
        ? (el: Element) => host.observePointer(el, { over: pointerOver.current })
        : null,
    [host, pointerEnabled],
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

  const remapPreview = useRef<(() => void) | null>(null);
  const committed = useRef<{ layout: HostLayout; bindPreview: unknown } | null>(null);
  // Map the sample against the committed pointer surface and its new transform.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the view changes the DOM coordinate mapping.
  const bindPreview = useMemo(
    () =>
      host && preview && 'screen' in preview
        ? (surface: Element) => {
            let last = previewInLayout(preview, surface);
            host.setPreview(last);
            const read = () => {
              const next = previewInLayout(preview, surface);
              if (restingPointIsStable(last.cursor, next.cursor)) return;
              last = next;
              host.setPreview(next);
            };
            remapPreview.current = read;
            const off = host[previewScroll](surface, (scroller) => {
              if (!wasOriginScroll(surface, scroller)) read();
            });
            return () => {
              off();
              if (remapPreview.current === read) remapPreview.current = null;
            };
          }
        : null,
    [host, preview, layout.view],
  );
  useElementBinding(pointerRef, bindPreview);
  useLayoutEffect(() => {
    const surface = bindPreview && bindingElement(pointerRef);
    if (!surface) {
      host?.setPreview(preview ? previewInLayout(preview, null) : null);
    } else if (
      preview &&
      committed.current?.layout === layout &&
      committed.current.bindPreview === bindPreview
    ) {
      // The caller rendered with nothing new to lay out, and may have moved the surface.
      // A commit that drew a new layout is left to the next sample: a strategy whose
      // answer moves the surface it reads the cursor on would otherwise never settle.
      remapPreview.current?.();
    }
    committed.current = { layout, bindPreview };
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
  if (host) scopeHosts.set(registerPlacementControl, host);

  const writePlacement = useCallback(
    (id: NodeId, patch: Record<string, unknown>, affordanceId: string, opts?: MutateOptions) =>
      host?.writePlacement(id, patch, affordanceId, opts),
    [host],
  );

  const setScrollOrigin = useCallback((x: number, y: number) => host?.[scrollOrigin](x, y), [host]);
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
      savedView.current = { store, parentId, view: host.view(), host };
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
    (affordance: Affordance, travel?: number) =>
      host?.[permitsLiveReveal](affordance, travel) ?? false,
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
      setScrollOrigin,
      setView,
      command,
      cellAt,
    },
    readBaseLayout,
    permitsBuryCommit,
    permitsReveal,
  };
}
