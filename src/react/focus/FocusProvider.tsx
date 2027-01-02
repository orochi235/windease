import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { elementFrame, layoutArrow } from '../../element-frame.js';
import { hasReachableRect } from '../../focus/navigable.js';
import { isFocusable } from '../../focus/successor.js';
import {
  applyMove,
  bindAnnouncer,
  type GeometrySource,
  type NavDirection,
  type NavIntent,
  type NodeId,
  navigableLeaves,
  resolveMove,
  resolveNavigation,
} from '../../index.js';
import { registeredOrderControls } from '../../move.js';
import { composedParent, isElement } from '../../view-dom.js';
import { containerControl } from '../container-controls.js';
import { useStoreDragController } from '../dnd/useStoreDragController.js';
import { useStore } from '../Provider.js';
import { useStrategyRegistry } from '../strategies.js';
import { layoutHostInPath } from '../useContainerLayout.js';
import { watchAncestry } from './ancestry-watch.js';
import {
  activeElementFor,
  bindFocusRoot,
  blurredFocusTarget,
  closestInComposedTree,
  createDomFocusAdapter,
  delegatesFocusTo,
  findInFocusScope,
  focusOwner,
  focusWrapper,
  focusWrapperId,
  followFocusRoot,
  inFocusScope,
  isOpaqueFocusHost,
  isVisibleFocusTarget,
  markRenderer,
  nativeModalFor,
  resolveFocusTarget,
  visibleFocusWrapper,
  WITHHELD_ROOT,
} from './domFocusAdapter.js';
import { type FocusBinding, FocusBindingContext } from './FocusBindingContext.js';
import { createPaneScopes } from './pane-scopes.js';
import {
  type ScopedGeometrySource,
  useGeometryRegistry,
  useScopedGeometrySource,
} from './useGeometrySource.js';
import { watchVisibility } from './visibility-watch.js';

function visibleGeometry(
  root: HTMLElement,
  geometry: ScopedGeometrySource,
  modal: Element | null,
): GeometrySource {
  const visible = new Map<NodeId, boolean>();
  const isInFocusScope = (id: NodeId) => {
    const cached = visible.get(id);
    if (cached !== undefined) return cached;
    const allowed = Boolean(visibleFocusWrapper(root, id, undefined, modal));
    visible.set(id, allowed);
    return allowed;
  };
  const scoped = modal ? geometry.withinModal(modal) : geometry;
  return {
    ...geometry,
    ...scoped,
    isInFocusScope,
    rectOf: (id) => (isInFocusScope(id) ? scoped.rectOf(id) : null),
  };
}

/**
 * The enclosing {@link FocusProvider}'s binding, or `null` when there is none.
 * Presets use it to register themselves as focusable; absence is legitimate,
 * so this returns null rather than throwing.
 */
export function useFocusBinding(): FocusBinding | null {
  return useContext(FocusBindingContext);
}

/** Resolve the roving stop against the committed rendering of the entry pane. */
export function paneTabIndex(
  binding: FocusBinding | null,
  rovingId: NodeId | null | undefined,
  id: NodeId,
  element: Element | null,
  container = false,
): 0 | -1 {
  const entry = binding?.entryElement;
  return rovingId === id && (!entry || (container ? entry.parentElement : entry) === element)
    ? 0
    : -1;
}

/** Register a pane's element with its store and the focus scope around it. */
export function usePaneFocusScope(
  wrapper: RefObject<Element | null>,
  binding: FocusBinding | null,
): void {
  const store = useStore();
  const observe = binding?.observeScope;
  const current = useRef<{
    element: Element;
    observe: NonNullable<typeof observe>;
    off: () => void;
  } | null>(null);
  useLayoutEffect(() => {
    const element = wrapper.current;
    if (element) markRenderer(element, store);
    if (current.current?.element === element && current.current.observe === observe) return;
    current.current?.off();
    current.current = element && observe ? { element, observe, off: observe(element) } : null;
  });
  useLayoutEffect(
    () => () => {
      current.current?.off();
      current.current = null;
    },
    [],
  );
}

export interface FocusProviderProps {
  children: ReactNode;
  /**
   * Speak structural changes that move no focus — the focused pane closing,
   * or being relocated — through a polite live region. On by default; turn it
   * off for a host that owns its own live region.
   */
  announce?: boolean;
}

/**
 * Reflects store focus onto the DOM and handles keyboard navigation for its
 * subtree. Enclose every rendered root of a store in one FocusProvider so
 * it can present the focus selection shared by those roots.
 * A shadow root attached to a pane wrapper must be open. Place components
 * with closed shadow roots inside the pane to keep editing keys in the widget.
 */
export function FocusProvider({ children, announce = true }: FocusProviderProps) {
  const store = useStore();
  const drag = useStoreDragController();
  const applying = useRef(false);
  const applyingTarget = useRef<Element | null>(null);
  const caretOwner = useRef<NodeId | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root) return bindFocusRoot(root, store);
  }, [store]);
  const [entryId, setEntryId] = useState<NodeId | null | undefined>(undefined);
  const [entryElement, setEntryElement] = useState<HTMLElement | null>(null);
  const [spoken, setSpoken] = useState<{ text: string; seq: number } | null>(null);
  const [paneScopes] = useState(createPaneScopes);
  const recomputeEntry = useRef<(() => void) | null>(null);
  const onWrapperMount = useRef<(() => void) | null>(null);
  const rebindHome = useRef<(() => void) | null>(null);
  const refreshAfterMove = useRef<(() => void) | null>(null);
  // The DOM reports neither a rule such as `:checked` hiding a pane, nor a
  // pane's host gaining a shadow root, nor a boxless root landing in a shadow
  // tree. So the scopes and geometry are re-read when the tab stop is used.
  const settle = useRef<(() => void) | null>(null);
  const observeScope = useCallback(
    (element: Element) => {
      queueMicrotask(() => onWrapperMount.current?.());
      return paneScopes.observe(element);
    },
    [paneScopes],
  );
  const binding = useMemo<FocusBinding>(
    () => ({ applying, entryId, entryElement, observeScope }),
    [entryId, entryElement, observeScope],
  );

  const adapter = useMemo(
    () =>
      createDomFocusAdapter({
        root: rootRef,
        applying,
        applyingTarget,
        caretOwner,
        canFocus: (id) => store.truth.canFocus(id),
        wrapperOf: visibleFocusWrapper,
        speak: (text) => setSpoken((prev) => ({ text, seq: (prev?.seq ?? 0) + 1 })),
      }),
    [store],
  );

  const lastFocused = useRef<NodeId | null>(null);
  const caretOurs = useRef(false);
  const pendingBlur = useRef<Element | null>(null);
  const boundStore = useRef<typeof store | null>(null);
  const presentation = useRef<{ store: typeof store; id: NodeId } | null>(null);
  const [presentSeq, setPresentSeq] = useState(0);

  // Whether the caret belongs to this layout, tracked across the gesture
  // rather than sampled when the store notifies. A drag tears the wrapper out
  // to show it in the ghost, so by drop time the caret is already on `body`
  // and a live check would say the layout never had it.
  //
  // What separates "the DOM changed under the caret" from "the user aimed
  // somewhere else" is a pointerdown, not the focus event: Chromium and
  // Firefox both report the torn-out element as still connected, and WebKit
  // fires no focusout at all.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    caretOurs.current = false;
    caretOwner.current = null;
    presentation.current = null;
    const aimedOutside = { current: false };
    const boundTrees = new Set<Node>();
    const provisional = new WeakMap<Event, () => void>();
    const readPath = (event: Event) => {
      // An outer capture listener may only see the host of a closed tree.
      // Apply its answer for genuine host events, but undo it before a deeper
      // listener handles the same event with a more complete path.
      provisional.get(event)?.();
      provisional.delete(event);
      const path = event.composedPath();
      if ([...boundTrees].some((tree) => 'host' in tree && (tree as ShadowRoot).host === path[0])) {
        const caret = caretOurs.current;
        const blur = pendingBlur.current;
        const request = presentation.current;
        const aimed = aimedOutside.current;
        provisional.set(event, () => {
          caretOurs.current = caret;
          pendingBlur.current = blur;
          presentation.current = request;
          aimedOutside.current = aimed;
        });
      }
      return path;
    };
    const onPointerDown = (e: Event) => {
      const path = readPath(e);
      aimedOutside.current =
        path.find((target) => isElement(target) && target.matches('.windease-focus-root')) !== el;
      if (aimedOutside.current) {
        caretOurs.current = false;
        pendingBlur.current = null;
        presentation.current = null;
      }
    };
    const focusFrom = (initial: Element | null) => {
      const target = applyingTarget.current;
      if (closestInComposedTree(initial, WITHHELD_ROOT)) return;
      if (target && (initial === target || delegatesFocusTo(target, initial))) {
        // Consume the presentation event so subsequent redirects feed back into the model.
        applyingTarget.current = null;
        return;
      }
      const id = focusOwner(el, initial, (candidate) => store.truth.canFocus(candidate));
      if (id !== null && store.truth.focusedId !== id && isFocusable(store.truth, id))
        store.focusNode(id);
    };
    const settled = new WeakSet<Event>();
    /** Every enclosing tree hears the event, the document first. */
    const settleFor = (event: Event) => {
      if (settled.has(event)) return;
      settled.add(event);
      settle.current?.();
      recomputeEntry.current?.();
    };
    // Tab is only listened to: React commits the new stop in the microtask
    // after this listener, before the browser moves the caret.
    const onTab = (event: Event) => {
      if ((event as KeyboardEvent).key === 'Tab') settleFor(event);
    };
    const handled = new WeakSet<Event>();
    let lastFocusTarget: Element | null = null;
    const onIn = (event?: Event) => {
      if (event && handled.has(event)) return;
      const target = resolveFocusTarget(event?.composedPath()[0]) ?? activeElementFor(el);
      lastFocusTarget = target;
      if (!inFocusScope(el, target)) return;
      if (event) handled.add(event);
      if (event && !caretOurs.current) settle.current?.();
      caretOwner.current = focusOwner(el, target, (id) => store.truth.canFocus(id));
      caretOurs.current = caretOwner.current !== null;
      pendingBlur.current = null;
      aimedOutside.current = false;
      if (!caretOurs.current || target?.matches('[data-affordance-hit]')) {
        presentation.current = null;
      }
      if ((event || store.truth.focusedId === null) && !target?.matches('[data-affordance-hit]')) {
        focusFrom(target);
      }
      if (event) recomputeEntry.current?.();
    };
    const blurWatches = new Set<ReturnType<typeof watchAncestry>>();
    const onOut = (e: Event) => {
      if (handled.has(e)) return;
      const blurred = blurredFocusTarget(e.composedPath()[0], lastFocusTarget);
      if (!inFocusScope(el, blurred)) return;
      handled.add(e);
      const next = (e as FocusEvent).relatedTarget as Element | null;
      if (next && next !== el.ownerDocument.body) {
        pendingBlur.current = null;
        caretOurs.current = inFocusScope(el, next);
        if (!caretOurs.current) presentation.current = null;
        return;
      }
      if (aimedOutside.current) {
        caretOurs.current = false;
        presentation.current = null;
        return;
      }
      pendingBlur.current = blurred;
      const ancestry = watchAncestry(blurred, () => {});
      blurWatches.add(ancestry);
      // A removing element may still be connected when focusout fires.
      // If it remains after the event, this was an explicit blur.
      queueMicrotask(() => {
        if (!blurWatches.delete(ancestry)) return;
        const moved = ancestry.removals() > 0;
        ancestry.stop();
        if (pendingBlur.current !== blurred) return;
        pendingBlur.current = null;
        if (moved) {
          refreshAfterMove.current?.();
          return;
        }
        if (
          blurred.isConnected &&
          inFocusScope(el, blurred) &&
          isVisibleFocusTarget(blurred) &&
          !closestInComposedTree(blurred, '[data-preview-source]')
        ) {
          caretOurs.current = false;
          presentation.current = null;
        }
      });
    };
    const onDocumentFocus = (event: Event) => {
      const target = resolveFocusTarget(readPath(event)[0]);
      if (!target || target === el.ownerDocument.body || inFocusScope(el, target)) return;
      caretOurs.current = false;
      pendingBlur.current = null;
      presentation.current = null;
      settleFor(event);
    };
    if (inFocusScope(el, activeElementFor(el))) onIn();
    // Captured, because a widget may stop its own focus events from bubbling.
    el.addEventListener('focusin', onIn, true);
    el.addEventListener('focusout', onOut, true);
    const unbind = (tree: Node) => {
      tree.removeEventListener('focusin', onDocumentFocus, true);
      tree.removeEventListener('pointerdown', onPointerDown, true);
      tree.removeEventListener('keydown', onTab, true);
      boundTrees.delete(tree);
    };
    const followHome = () => {
      followFocusRoot(el);
      const next = new Set<Node>([el.ownerDocument]);
      let tree = el.getRootNode();
      while ('host' in tree) {
        next.add(tree);
        tree = (tree as ShadowRoot).host.getRootNode();
      }
      for (const bound of boundTrees) if (!next.has(bound)) unbind(bound);
      for (const tree of next) {
        if (boundTrees.has(tree)) continue;
        tree.addEventListener('focusin', onDocumentFocus, true);
        tree.addEventListener('pointerdown', onPointerDown, true);
        tree.addEventListener('keydown', onTab, true);
        boundTrees.add(tree);
      }
    };
    followHome();
    rebindHome.current = followHome;
    const unwatch = paneScopes.watch({
      tree(scope, held) {
        if (held) {
          scope.addEventListener('focusin', onIn, true);
          scope.addEventListener('focusout', onOut, true);
        } else {
          scope.removeEventListener('focusin', onIn, true);
          scope.removeEventListener('focusout', onOut, true);
        }
      },
    });
    return () => {
      unwatch();
      rebindHome.current = null;
      for (const tree of boundTrees) unbind(tree);
      el.removeEventListener('focusin', onIn, true);
      el.removeEventListener('focusout', onOut, true);
      for (const watch of blurWatches) watch.stop();
      blurWatches.clear();
      pendingBlur.current = null;
    };
  }, [store, paneScopes]);

  // A focus dwell can publish a selection truth has already replaced. The newer
  // one is presented when it publishes, so the older never takes the caret.
  const presentSelection = useCallback(
    (id: NodeId | null) => {
      presentation.current = null;
      if (store.truth.focusedId !== id) return;
      if (id !== null) presentation.current = { store, id };
      adapter.present(id);
      if (store.truth.focusedId !== id && presentation.current?.id === id)
        presentation.current = null;
      if (id !== null) setPresentSeq((seq) => seq + 1);
    },
    [store, adapter],
  );

  useEffect(() => {
    // Present an existing selection as soon as its DOM wrapper is mounted.
    lastFocused.current = store.published.focusedId;
    const root = rootRef.current;
    const caretInside = root && inFocusScope(root, activeElementFor(root));
    if (lastFocused.current !== null && (boundStore.current === null || caretInside)) {
      presentSelection(lastFocused.current);
    }
    boundStore.current = store;
    return store.subscribe(() => {
      const id = store.published.focusedId;
      const changed = id !== lastFocused.current;
      lastFocused.current = id;
      // An explicit focus move commands the caret. Any other store change may
      // only put back a caret the layout already had — a host that focused
      // something of its own keeps it.
      if (!changed) {
        const root = rootRef.current;
        if (!root || !caretOurs.current || inFocusScope(root, pendingBlur.current)) {
          return;
        }
        if (activeElementFor(root)?.matches('[data-affordance-hit]')) return;
      }
      presentSelection(id);
    });
  }, [store, presentSelection]);

  // A moved or replaced node can mount after the store publishes. Keep the
  // request until its wrapper is available or focus has moved somewhere else.
  const pendingFrame = useRef<{ view: Window; id: number } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: replacing the store cancels a frame requested for the last one.
  useEffect(
    () => () => {
      const frame = pendingFrame.current;
      if (frame) frame.view.cancelAnimationFrame(frame.id);
      pendingFrame.current = null;
    },
    [store],
  );
  const presentPending = useCallback(
    function retryPresentation() {
      const request = presentation.current;
      const root = rootRef.current;
      if (request?.store !== store || store.published.focusedId !== request.id || !root) return;
      if (store.truth.focusedId !== request.id) {
        presentation.current = null;
        return;
      }
      const wrapper = visibleFocusWrapper(root, request.id);
      if (inFocusScope(root, pendingBlur.current)) return;
      if (!wrapper) {
        const view = root.ownerDocument.defaultView;
        if (!view || pendingFrame.current) return;
        for (
          let node: Element | null = focusWrapper(root, request.id);
          node;
          node = composedParent(node)
        ) {
          if (
            !node
              .getAnimations?.()
              .some((effect) => effect.pending || effect.playState === 'running')
          )
            continue;
          pendingFrame.current = {
            view,
            id: view.requestAnimationFrame(() => {
              pendingFrame.current = null;
              retryPresentation();
            }),
          };
          break;
        }
        return;
      }
      adapter.present(request.id);
      const active = activeElementFor(root);
      if (
        delegatesFocusTo(wrapper, active) ||
        focusOwner(root, active, (id) => store.truth.canFocus(id)) === request.id
      ) {
        presentation.current = null;
      }
    },
    [store, adapter],
  );
  useEffect(() => {
    if (presentSeq !== 0) presentPending();
  }, [presentSeq, presentPending]);

  const rects = useScopedGeometrySource(rootRef);
  const geometry = useMemo(
    () => (drag ? { ...rects, activeDrag: () => drag.collapseDrag() } : rects),
    [rects, drag],
  );
  const registry = useGeometryRegistry();
  const strategies = useStrategyRegistry();

  useEffect(() => {
    if (!announce) {
      setSpoken(null);
      return;
    }
    return bindAnnouncer(store, adapter, registry ? geometry : undefined);
  }, [store, adapter, announce, geometry, registry]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let watchedModals = new Set<Element>();
    const Observer = root.ownerDocument.defaultView?.MutationObserver;
    const modalChanges = Observer && new Observer(() => recompute());
    const recompute = () => {
      const active = activeElementFor(root);
      const modals = new Set<Element>();
      const modal = nativeModalFor(root, active, modals);
      if (
        modals.size !== watchedModals.size ||
        [...watchedModals].some((dialog) => !modals.has(dialog))
      ) {
        modalChanges?.disconnect();
        watchedModals = modals;
        for (const dialog of modals)
          modalChanges?.observe(dialog, { attributes: true, attributeFilter: ['open'] });
      }
      const visible = navigableLeaves(store, visibleGeometry(root, geometry, modal));
      const current = store.published.focusedId;
      const selected =
        current !== null ? visibleFocusWrapper(root, current, undefined, modal) : null;
      // Layout previews can briefly omit the source from navigation geometry.
      // Keep its tab stop while its real wrapper is still mounted and visible.
      const entry =
        current !== null &&
        selected &&
        hasReachableRect(store, geometry, current, undefined, 'mounted-wrapper')
          ? undefined
          : (visible[0] ?? null);
      setEntryId(entry);
      const id = entry === undefined ? current : entry;
      setEntryElement(
        id === null
          ? null
          : (active && visibleFocusWrapper(root, id, active, modal)) ||
              (id === current ? selected : visibleFocusWrapper(root, id, undefined, modal)),
      );
    };
    recomputeEntry.current = recompute;
    recompute();
    const offStore = store.subscribe(recompute);
    let settling = false;
    const onMount = () => {
      if (settling) return;
      recompute();
      presentPending();
    };
    onWrapperMount.current = onMount;
    const offGeometry = registry?.subscribe(onMount);
    const refreshVisible = () => {
      if (!root.isConnected) return;
      onMount();
      const id = store.published.focusedId;
      const active = activeElementFor(root);
      if (
        id !== null &&
        store.truth.focusedId === id &&
        caretOurs.current &&
        (!active || active === root.ownerDocument.body) &&
        !inFocusScope(root, pendingBlur.current) &&
        visibleFocusWrapper(root, id)
      ) {
        adapter.present(id);
      }
    };
    const visibility = watchVisibility(
      root,
      paneScopes,
      () => followDom(),
      refreshVisible,
      () => {
        registry?.refreshFlowGeometry();
        refreshVisible();
      },
    );
    const observeVisibility = visibility.follow;
    const ancestry = watchAncestry(root, () => {
      rebindHome.current?.();
      observeVisibility();
      paneScopes.follow();
      registry?.refreshFlowGeometry();
      refreshVisible();
    });
    refreshAfterMove.current = refreshVisible;
    const followDom = () => {
      if (ancestry.sync()) {
        rebindHome.current?.();
        observeVisibility();
      }
      paneScopes.follow();
    };
    const unwatch = paneScopes.watch({
      changed: observeVisibility,
      slotted() {
        followDom();
        onMount();
      },
    });
    observeVisibility();
    settle.current = () => {
      // The user is moving the caret, so nothing here may move it too, and the
      // caller recomputes the stop once.
      settling = true;
      try {
        followDom();
        registry?.refreshFlowGeometry();
      } finally {
        settling = false;
      }
    };
    return () => {
      recomputeEntry.current = null;
      settle.current = null;
      onWrapperMount.current = null;
      unwatch();
      refreshAfterMove.current = null;
      ancestry.stop();
      visibility.stop();
      modalChanges?.disconnect();
      offStore();
      offGeometry?.();
    };
  }, [store, geometry, registry, adapter, presentPending, paneScopes]);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const path = e.nativeEvent.composedPath();
    const target = resolveFocusTarget(path[0] ?? e.target);
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !inFocusScope(el, target))
      return;
    const wrapperId = focusWrapperId(el, target);
    const canFocus = (candidate: NodeId) => store.truth.canFocus(candidate);
    // A key pressed in content leaves the pane holding it. A separator belongs
    // to its container, so navigation from one starts at the selection.
    const from =
      wrapperId !== null
        ? focusOwner(el, target, canFocus)
        : ((e.key === 'F6' && !target?.matches('[data-affordance-hit]')
            ? focusOwner(el, target, canFocus)
            : null) ?? store.truth.focusedId);
    const modal = nativeModalFor(el);
    const navigationGeometry = visibleGeometry(el, geometry, modal);

    const arrow: NavDirection | null =
      e.key === 'ArrowLeft'
        ? 'left'
        : e.key === 'ArrowRight'
          ? 'right'
          : e.key === 'ArrowUp'
            ? 'up'
            : e.key === 'ArrowDown'
              ? 'down'
              : null;

    const parentId = arrow && from !== null ? store.published.getParent(from)?.id : undefined;
    const sourceHost = parentId === undefined ? undefined : layoutHostInPath(path, parentId);

    // Shift+arrow rearranges instead of navigating: the pane takes the slot
    // the same arrow would have moved the caret to, in its own parent or in
    // whichever container that node lives in.
    if (arrow && e.shiftKey && wrapperId != null) {
      if (from === null || from !== wrapperId) return;
      registry?.refreshFlowGeometry();
      const acceptance = {
        strategies,
        geometry: navigationGeometry,
        ...(registry
          ? {
              allowsSiblingReorder: (parentId: NodeId) =>
                registry.allowsSiblingReorder(parentId, target ?? undefined, el),
            }
          : {}),
        // A drag controller's answer comes first: a host can register its own there, over a
        // container's. Without a controller, or where it has none, the container's stands.
        acceptPolicyFor: (parentId: NodeId) =>
          drag?.acceptPolicyFor(parentId) ?? containerControl(store, parentId, 'acceptPolicy'),
        [registeredOrderControls]: true as const,
        orderControlFor: (parentId: NodeId) =>
          drag?.orderControlFor(parentId) ?? containerControl(store, parentId, 'commitOrder'),
        ...(drag
          ? {
              naturalSizeOf: (parentId: NodeId, id: NodeId) => drag.naturalSizeOf(parentId, id),
            }
          : {}),
      };
      const plan = resolveMove({
        store,
        from,
        direction: arrow,
        sourceHost,
        ...acceptance,
      });
      if (!plan) return;
      if (plan.kind === 'reparent') {
        const requestedParent = plan.anchorParentId ?? plan.parentId;
        const workspaceRoot = `[data-workspace-root="${CSS.escape(requestedParent)}"]`;
        if (
          !visibleFocusWrapper(el, requestedParent, undefined, modal) &&
          !findInFocusScope(el, workspaceRoot, isVisibleFocusTarget) &&
          (focusWrapper(el, requestedParent) || findInFocusScope(el, workspaceRoot))
        )
          return;
      }
      e.preventDefault();
      applyMove(store, plan, acceptance);
      return;
    }

    let intent: NavIntent | null = null;
    if (e.key === 'F6') {
      intent = e.shiftKey ? 'cyclePrev' : 'cycleNext';
    } else if (arrow && target?.matches('[data-affordance-hit][aria-orientation]')) {
      const orientation = target.getAttribute('aria-orientation');
      const horizontal = layoutArrow(e.key, () => elementFrame(target))?.axis === 'x';
      if (orientation === (horizontal ? 'horizontal' : 'vertical')) intent = arrow;
    } else if (wrapperId != null) {
      if (arrow) intent = arrow;
      else if (e.key === 'Home') intent = 'first';
      else if (e.key === 'End') intent = 'last';
    }
    if (!intent) return;
    registry?.refreshFlowGeometry();

    const cycling = intent === 'cycleNext' || intent === 'cyclePrev';
    if (from === null && !cycling) return;
    const to = resolveNavigation({
      store,
      from,
      intent,
      geometry: navigationGeometry,
      strategies,
      sourceHost,
    });
    if (to === null) return;
    const targetWrapper = visibleFocusWrapper(el, to, undefined, modal);
    if (!targetWrapper) return;
    // A modal inside a closed tree is opaque here, but the browser still
    // refuses to move focus out of it. Ask the browser before selecting.
    const probe = cycling && target === activeElementFor(el) && isOpaqueFocusHost(el, target);
    if (probe) {
      const prior = applying.current;
      const priorTarget = applyingTarget.current;
      applying.current = true;
      applyingTarget.current = targetWrapper;
      try {
        targetWrapper.focus({ preventScroll: true });
      } finally {
        applying.current = prior;
        applyingTarget.current = priorTarget;
      }
      const active = activeElementFor(el);
      if (active !== targetWrapper && !delegatesFocusTo(targetWrapper, active)) return;
      targetWrapper.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    e.preventDefault();
    // Selecting the selected pane notifies nobody, so the caret moves here.
    if (to !== store.truth.focusedId) store.focusNode(to);
    else if (!probe) targetWrapper.focus();
  };

  return (
    <FocusBindingContext.Provider value={binding}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: This delegates navigation from the focused descendants. */}
      <div ref={rootRef} className="windease-focus-root" onKeyDown={onKeyDown}>
        {children}
        {announce ? (
          <div className="windease-live-region" aria-live="polite" aria-atomic="true">
            {/* Keyed so an identical message replaces the node rather than
                re-rendering it — a screen reader ignores an unchanged region. */}
            {spoken ? <span key={spoken.seq}>{spoken.text}</span> : null}
          </div>
        ) : null}
      </div>
    </FocusBindingContext.Provider>
  );
}
