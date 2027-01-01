import {
  type ReactNode,
  useCallback,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { DragController, type DragState } from '../../dnd/DragController.js';
import { strategyGetter } from '../../strategy-getter.js';
import { useNode } from '../hooks.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import {
  DEFAULT_DRAG_THRESHOLD,
  DragContext,
  DragThresholdContext,
  DragTouchHoldContext,
  type TouchHoldTiming,
} from './DragContext.js';
import { type DragOverlayRenderer, defaultDragOverlay } from './defaultDragOverlay.js';
import { useOverlayMount } from './overlayMount.js';
import { documentForDrag, retainPointerPresses } from './pointerDrag.js';
import { useStoreDragController } from './useStoreDragController.js';

export interface DragProviderProps {
  children: ReactNode;
  /**
   * Render the drag ghost. Receives the current cursor, dragging node, and
   * hover state. Defaults to `defaultDragOverlay`. Pass `null` to disable
   * the overlay entirely (e.g. if you render your own).
   */
  dragOverlay?: DragOverlayRenderer | null;
  /** Container config given to a stack a drop creates. `headerSize` is the one
   *  that matters: the tab strip is yours to draw, so its height is yours to
   *  declare. */
  stackConfig?: Record<string, unknown>;
  /** Container config given to the strip a split drop creates, merged over its
   *  default `fill` and over the `reorder`, `touchScroll`, and `drop` it
   *  takes from the container it splits. The split intent always sets `axis`. */
  splitConfig?: Record<string, unknown>;
  /**
   * Pixels a press on a `DragHandle` or a `reorder` child travels before it
   * becomes a drag. Below it, the press stays a click. `0` starts the drag on
   * press. Default 4.
   */
  dragThreshold?: number;
  /**
   * How a `touchScroll: 'hold'` press becomes a drag: `delay` is the
   * milliseconds the finger holds still (default 450), `slop` the pixels it
   * may drift meanwhile before the press counts as a scroll (default 8).
   */
  touchHold?: TouchHoldTiming;
}

/**
 * Owns the drag session for its subtree: binds pointer events, tracks the
 * hovered target, and renders the drag overlay. Required above any drag handle
 * or drop target.
 * @group Components
 */
export function DragProvider({
  children,
  dragOverlay = defaultDragOverlay,
  stackConfig,
  splitConfig,
  dragThreshold = DEFAULT_DRAG_THRESHOLD,
  touchHold,
}: DragProviderProps) {
  const store = useStore();
  const registry = useOptionalStrategyRegistry();
  const committed = useRef<{
    store: typeof store;
    registry: typeof registry;
    controller: DragController;
  } | null>(null);
  const previous = committed.current;
  const controller =
    previous?.store === store && previous.registry === registry
      ? previous.controller
      : new DragController(store, strategyGetter(registry), stackConfig, splitConfig);
  useInsertionEffect(() => {
    committed.current = { store, registry, controller };
  }, [store, registry, controller]);
  // Before any layout effect, so a child that drops from one uses the defaults it rendered with.
  useInsertionEffect(() => {
    controller.setCreationConfig(stackConfig, splitConfig);
  }, [controller, stackConfig, splitConfig]);

  const delay = touchHold?.delay;
  const slop = touchHold?.slop;
  const holdTiming = useMemo(() => {
    const timing: TouchHoldTiming = {};
    if (delay !== undefined) timing.delay = delay;
    if (slop !== undefined) timing.slop = slop;
    return timing;
  }, [delay, slop]);

  const state = useSyncExternalStore(
    useCallback((changed) => controller.subscribe(changed), [controller]),
    useCallback(() => controller.state(), [controller]),
    () => null,
  );
  useLayoutEffect(() => () => controller.retire(), [controller]);

  return (
    <DragContext.Provider value={controller}>
      <DragThresholdContext.Provider value={dragThreshold}>
        <DragTouchHoldContext.Provider value={holdTiming}>
          <ReviveDragController controller={controller} />
          {children}
          {dragOverlay && state ? (
            <DragOverlayPortal controller={controller} state={state} render={dragOverlay} />
          ) : null}
        </DragTouchHoldContext.Provider>
      </DragThresholdContext.Provider>
    </DragContext.Provider>
  );
}

// This sibling's layout effect runs before the effects in the app's children.
function ReviveDragController({ controller }: { controller: DragController }) {
  useLayoutEffect(() => controller.revive(), [controller]);
  useLayoutEffect(
    () => (typeof window === 'undefined' ? undefined : retainPointerPresses(window)),
    [],
  );
  return null;
}

function DragOverlayPortal({
  controller,
  state,
  render,
}: {
  controller: DragController;
  state: DragState;
  render: DragOverlayRenderer;
}) {
  const node = useNode(state.draggingId);
  const cursor = state.cursor;
  const rejected = state.hover?.accepted === false;
  const pointerType = controller.dragPointerType;
  const target = documentForDrag(controller) ?? (typeof document === 'undefined' ? null : document);
  useLayoutEffect(() => {
    if (render !== defaultDragOverlay || pointerType === 'touch' || !target) return;
    const style = () => {
      const element = target.createElement('style');
      const selector = pointerType === 'pen' ? '*' : ':is(*, #windease-mouse-drag)';
      element.textContent = `${selector} { cursor: ${rejected ? 'not-allowed' : 'grabbing'} !important; }`;
      return element;
    };
    const cursor = style();
    const attachCursor = () => {
      if (target.head && cursor.parentNode !== target.head) target.head.appendChild(cursor);
    };
    attachCursor();
    const Observer = target.defaultView?.MutationObserver;
    const observer =
      Observer &&
      new Observer(() => {
        if (html !== target.documentElement) watchHead();
        attachCursor();
      });
    let html: Element | null;
    const watchHead = () => {
      html = target.documentElement;
      observer?.disconnect();
      observer?.observe(target, { childList: true });
      if (html) observer?.observe(html, { childList: true });
    };
    watchHead();
    const styles = new Map<ShadowRoot, HTMLStyleElement>();
    const unwatch = controller.watchDragShadows((root, present) => {
      if (present && !styles.has(root)) styles.set(root, root.appendChild(style()));
      if (!present) {
        styles.get(root)?.remove();
        styles.delete(root);
      }
    });
    return () => {
      unwatch();
      observer?.disconnect();
      cursor.remove();
      for (const element of styles.values()) element.remove();
    };
  }, [controller, render, rejected, pointerType, target]);
  const mount = useOverlayMount(target, controller);
  const overlay = render({
    draggingId: state.draggingId,
    cursor,
    node,
    hover: state.hover,
    rejected,
  });
  if (mount) return createPortal(overlay, mount);
  return target?.body ? null : overlay;
}

/**
 * The nearest {@link DragProvider}'s controller, for starting or inspecting a
 * drag imperatively. Throws when no provider is mounted.
 * @group Hooks
 */
export function useDragController(): DragController {
  const ctrl = useStoreDragController();
  if (!ctrl) {
    throw new Error('useDragController must be used inside <DragProvider>');
  }
  return ctrl;
}
