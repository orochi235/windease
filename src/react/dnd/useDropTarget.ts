import {
  type RefObject,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import type { DragController, DropTargetOptions } from '../../dnd/DragController.js';
import type { AcceptPolicy } from '../../dnd/DragEngine/index.js';
import { screenBox } from '../../element-frame.js';
import type { DropIntent, NodeId } from '../../index.js';
import type { ScreenRect } from '../../space.js';
import { composedParent } from '../../view-dom.js';
import { DragContext } from './DragProvider.js';

/** Event callbacks read the latest committed inputs without replacing their registration. */
export function useCommittedOptions<T>(options: T): RefObject<T> {
  const latest = useRef(options);
  useInsertionEffect(() => {
    latest.current = options;
  });
  return latest;
}

function eligibleElement(target: Element | null, checkPaint = false): Element | null {
  if (!target?.isConnected) return null;
  const view = checkPaint ? target.ownerDocument.defaultView : undefined;
  const visibility = view?.getComputedStyle(target).visibility;
  if (visibility === 'hidden' || visibility === 'collapse') return null;
  for (let node: Element | null = target; node; node = composedParent(node)) {
    if (node.hasAttribute('inert')) return null;
    const css = view?.getComputedStyle(node);
    if (css?.display === 'none' || css?.contentVisibility === 'hidden') return null;
  }
  return target;
}

/**
 * Whether a change on a target or an ancestor can move the target or what it holds.
 * A child added or removed can, and so can any attribute, since CSS may select on
 * it. The hover's own marks are left out: resampling for them would answer itself.
 */
function movesGeometry({ type, target, attributeName, oldValue }: MutationRecord): boolean {
  if (type === 'childList') return true;
  if (!attributeName || attributeName === 'data-drop-target') return false;
  if (attributeName === 'data-drop-rejected') return false;
  return (target as Element).getAttribute(attributeName) !== oldValue;
}

/** Keep a target's layer stable while its options and live element change. */
export function useDropRegistration(
  controller: DragController | null,
  id: NodeId,
  enabled: boolean,
  ref: RefObject<Element | null>,
  options: DropTargetOptions,
  acceptPolicy?: AcceptPolicy,
  intentResolver?: object,
  indexResolver?: object,
  resolverInputs?: readonly unknown[],
): void {
  const latest = useCommittedOptions({
    ref,
    options,
    acceptPolicy,
    intentResolver,
    indexResolver,
    resolverInputs,
  });
  const binding = useRef<{
    registration: ReturnType<DragController['registerDropTarget']>;
    options: DropTargetOptions;
    element: WeakRef<Element> | undefined;
    scroller: WeakRef<Element> | undefined;
    acceptPolicy: AcceptPolicy | undefined;
    intentResolver: object | undefined;
    indexResolver: object | undefined;
    resolverInputs: readonly unknown[] | undefined;
    watch(): void;
  } | null>(null);
  useLayoutEffect(() => {
    if (!controller || !enabled) return;
    const { options, acceptPolicy, intentResolver, indexResolver, resolverInputs } = latest.current;
    const readElement = () => eligibleElement(latest.current.ref.current);
    const readScroller = (target: DropTargetOptions) =>
      (typeof target.scrollEl === 'function' ? target.scrollEl() : target.scrollEl) ?? null;
    const weak = (element: Element | null) => (element ? new WeakRef(element) : undefined);
    const registration = controller.registerDropTarget(id, readElement, options);
    let observer: MutationObserver | undefined;
    // `undefined` until the first look, and again when what it holds is out of date.
    let watched: Element | null | undefined;
    const ancestry = new Set<Node>();
    let connected = false;
    let painted: Element | null = null;
    const roots = new Set<ShadowRoot>();
    const stopWatching = () => {
      observer?.disconnect();
      observer = undefined;
      painted = null;
      ancestry.clear();
      for (const root of roots) root.removeEventListener('slotchange', onSlotChange);
      roots.clear();
    };
    const update = (changes: MutationRecord[], slotChanged = false) => {
      const current = binding.current;
      if (!current) return;
      const raw = latest.current.ref.current;
      const next = new Set<Node>();
      for (let node = raw; node; node = composedParent(node)) {
        next.add(node);
        const root = node.getRootNode();
        if ('host' in root) next.add(root);
        if (node.shadowRoot) next.add(node.shadowRoot);
      }
      const moved =
        watched !== raw ||
        connected !== !!raw?.isConnected ||
        next.size !== ancestry.size ||
        [...next].some((node) => !ancestry.has(node)) ||
        changes.some(({ removedNodes }) =>
          Array.from(removedNodes).some((node) => ancestry.has(node)),
        );
      const rendered = eligibleElement(raw, true);
      if (rendered !== painted || moved || slotChanged || changes.some(movesGeometry)) {
        painted = rendered;
        current.element = weak(readElement());
        controller.refreshHoverGeometry();
      }
      if (moved) {
        watched = undefined;
        watch();
      }
    };
    const onSlotChange = () => update([], true);
    const watch = () => {
      const element = controller.state() ? latest.current.ref.current : null;
      if (element === watched) return;
      stopWatching();
      watched = element;
      connected = !!element?.isConnected;
      if (!element) return;
      const Observer = element.ownerDocument.defaultView?.MutationObserver;
      if (!Observer) return;
      painted = eligibleElement(element, true);
      observer = new Observer((changes) => update(changes));
      const addRoot = (root: ShadowRoot | null) => {
        if (!root) return;
        ancestry.add(root);
        if (roots.has(root)) return;
        roots.add(root);
        observer?.observe(root, { childList: true });
        root.addEventListener('slotchange', onSlotChange);
      };
      for (let node: Element | null = element; node; node = composedParent(node)) {
        ancestry.add(node);
        observer.observe(node, { attributes: true, attributeOldValue: true, childList: true });
        const root = node.getRootNode();
        if ('host' in root) addRoot(root as ShadowRoot);
        addRoot(node.shadowRoot);
      }
    };
    let hovered: ScreenRect | undefined;
    // No observer reports a ref bound to another element, an insertion into a
    // tree that is not being watched, or a box moved by a transition or a stylesheet.
    const checkElement = () => {
      const element = latest.current.ref.current;
      if (element !== watched || connected !== !!element?.isConnected) update([]);
      const last = hovered;
      hovered =
        element && controller.state()?.hover?.targetId === id ? screenBox(element) : undefined;
      if (
        last &&
        hovered &&
        (last.x !== hovered.x ||
          last.y !== hovered.y ||
          last.w !== hovered.w ||
          last.h !== hovered.h)
      )
        controller.refreshHoverGeometry();
    };
    binding.current = {
      registration,
      options,
      element: weak(readElement()),
      scroller: weak(readScroller(options)),
      acceptPolicy,
      intentResolver,
      indexResolver,
      resolverInputs,
      watch,
    };
    const unsubscribe = controller.subscribe(watch);
    const removeCheck = controller.addFrameCheck(checkElement);
    watch();
    return () => {
      unsubscribe();
      removeCheck();
      stopWatching();
      registration();
      binding.current = null;
    };
  }, [controller, id, enabled, latest]);
  useLayoutEffect(() => {
    const current = binding.current;
    current?.watch();
    const element = eligibleElement(ref.current);
    const scroller =
      (typeof options.scrollEl === 'function' ? options.scrollEl() : options.scrollEl) ?? null;
    if (
      !current ||
      (current.options === options &&
        (current.element?.deref() ?? null) === element &&
        (current.scroller?.deref() ?? null) === scroller &&
        current.acceptPolicy === acceptPolicy &&
        current.intentResolver === intentResolver &&
        current.indexResolver === indexResolver &&
        current.resolverInputs?.length === resolverInputs?.length &&
        (resolverInputs?.every((input, i) => Object.is(input, current.resolverInputs?.[i])) ??
          true))
    )
      return;
    current.options = options;
    current.element = element ? new WeakRef(element) : undefined;
    current.scroller = scroller ? new WeakRef(scroller) : undefined;
    current.acceptPolicy = acceptPolicy;
    current.intentResolver = intentResolver;
    current.indexResolver = indexResolver;
    current.resolverInputs = resolverInputs;
    // Keep the same registration order, and refresh stationary offers using committed refs.
    current.registration.update(options);
  });
}

/** Options for {@link useDropTarget}. */
export interface UseDropTargetOptions {
  /** Whether this target takes the drop, from the prospective post-drop child
   *  list. `true` accepts even where the strategy would refuse, `false`
   *  refuses, `undefined` defers to it. */
  acceptPolicy?: AcceptPolicy;
  /** When false, skip registration. Useful for opt-in props on declarative
   *  presets where the hook must be called unconditionally to preserve hook
   *  order, but registration should depend on a runtime flag. Defaults to
   *  true. */
  enabled?: boolean;
  /** Map a cursor point (viewport coords) to a prospective insertion index
   *  among all the target's lifecycle-visible children, excluding the dragged
   *  node. Include children that a strategy withholds from the DOM, such as
   *  those on other pages. Returning undefined leaves `insertIndex` unset
   *  on the drag state (the strategy then falls back to "append"). */
  getInsertionIndex?: (point: { x: number; y: number }) => number | undefined;
  /** Map a cursor point to what kind of drop it is asking for. Takes
   *  precedence over `getInsertionIndex`. */
  getDropIntent?: (point: { x: number; y: number }) => DropIntent | undefined;
}

/**
 * Register `nodeId`'s element as a drop target. On drop within the element's
 * bounding rect, the controller invokes `store.moveNode(source, nodeId)`.
 *
 * @group Hooks
 */
export function useDropTarget(
  nodeId: NodeId,
  ref: RefObject<Element | null>,
  options: UseDropTargetOptions = {},
): void {
  const { enabled } = options;
  const latest = useCommittedOptions(options);
  const hasPolicy = options.acceptPolicy !== undefined;
  const hasIntent = options.getDropIntent !== undefined;
  const hasIndex = options.getInsertionIndex !== undefined;
  // Always read the controller via useContext (not useDragController) so that
  // trees without a <DragProvider> can still call this hook with
  // `enabled: false` (e.g. PresetShell's unconditional call). When enabled
  // and there's no provider, surface the same error the strict accessor
  // would have thrown.
  const controller = useContext(DragContext);
  if (enabled !== false && !controller) {
    throw new Error('useDropTarget requires a <DragProvider> ancestor');
  }
  const registrationOptions = useMemo<DropTargetOptions>(
    () => ({
      ...(hasPolicy ? { acceptPolicy: (details) => latest.current.acceptPolicy?.(details) } : {}),
      ...(hasIndex
        ? { getInsertionIndex: (point) => latest.current.getInsertionIndex?.(point) }
        : {}),
      ...(hasIntent
        ? { splits: true, getDropIntent: (point) => latest.current.getDropIntent?.(point) }
        : {}),
    }),
    [hasPolicy, hasIndex, hasIntent, latest],
  );
  useDropRegistration(
    controller,
    nodeId,
    enabled !== false,
    ref,
    registrationOptions,
    options.acceptPolicy,
    options.getDropIntent,
    options.getInsertionIndex,
  );
}
