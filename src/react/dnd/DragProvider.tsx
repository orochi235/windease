import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import { DragController, type DragState } from '../../dnd/DragController.js';
import type { TouchHoldOptions } from '../../dnd/touchHold.js';
import { composedParent } from '../../view-dom.js';
import { useNode } from '../hooks.js';
import { useStore } from '../Provider.js';
import { useOptionalStrategyRegistry } from '../strategies.js';
import { type DragOverlayRenderer, defaultDragOverlay } from './defaultDragOverlay.js';
import { documentForDrag } from './pointerDrag.js';

/** Raw drag-controller context. Prefer {@link useDragController}. */
export const DragContext = createContext<DragController | null>(null);

/** Pixels a press travels before it becomes a drag, unless a `DragProvider` says otherwise. */
export const DEFAULT_DRAG_THRESHOLD = 4;

/** The nearest `DragProvider`'s `dragThreshold`. */
export const DragThresholdContext = createContext(DEFAULT_DRAG_THRESHOLD);

/** How long a `touchScroll: 'hold'` press holds still, and how far it may drift. */
export type TouchHoldTiming = Pick<TouchHoldOptions, 'delay' | 'slop'>;

/** The nearest `DragProvider`'s `touchHold`. */
export const DragTouchHoldContext = createContext<TouchHoldTiming>({});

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
      : new DragController(
          store,
          registry ? (sid) => registry.get(sid) : undefined,
          stackConfig,
          splitConfig,
        );
  useInsertionEffect(() => {
    committed.current = { store, registry, controller };
  }, [store, registry, controller]);
  useLayoutEffect(() => {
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
  useLayoutEffect(() => () => controller.cancel(), [controller]);

  return (
    <DragContext.Provider value={controller}>
      <DragThresholdContext.Provider value={dragThreshold}>
        <DragTouchHoldContext.Provider value={holdTiming}>
          {children}
          {dragOverlay && state ? (
            <DragOverlayPortal controller={controller} state={state} render={dragOverlay} />
          ) : null}
        </DragTouchHoldContext.Provider>
      </DragThresholdContext.Provider>
    </DragContext.Provider>
  );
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
    if (render !== defaultDragOverlay || pointerType === 'touch' || !target?.head) return;
    const style = () => {
      const element = target.createElement('style');
      element.textContent = `* { cursor: ${rejected ? 'not-allowed' : 'grabbing'} !important; }`;
      return element;
    };
    const cursor = target.head.appendChild(style());
    const styles = new Map<ShadowRoot, HTMLStyleElement>();
    const unwatch = controller.watchDragShadows((root, present) => {
      if (root.mode !== 'open') return;
      if (present && !styles.has(root)) styles.set(root, root.appendChild(style()));
      if (!present) {
        styles.get(root)?.remove();
        styles.delete(root);
      }
    });
    return () => {
      unwatch();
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

function isModal(element: Element): boolean {
  try {
    return element.matches('dialog:modal');
  } catch {
    return false;
  }
}

function useOverlayMount(target: Document | null, controller: DragController): HTMLElement | null {
  const [layer, setLayer] = useState<{ document: Document; host: HTMLElement } | null>(null);
  useLayoutEffect(() => {
    const body = target?.body;
    if (!target || !body) return;
    const host = target.createElement('div');
    Object.assign(host.style, {
      position: 'fixed',
      inset: '0 auto auto 0',
      margin: '0',
      padding: '0',
      border: '0',
      background: 'transparent',
      overflow: 'visible',
      width: '0',
      height: '0',
      pointerEvents: 'none',
      zIndex: '2147483647',
    });
    const shadows = new Set<ShadowRoot>();
    const fallback = (opened?: Element) => {
      let modal = opened;
      for (
        let node = controller.dragSourceElement;
        !modal && node;
        node = composedParent(node) ?? undefined
      ) {
        if (isModal(node)) modal = node;
      }
      if (!modal) {
        for (const root of [target, ...shadows]) {
          for (const dialog of root.querySelectorAll('dialog[open]')) {
            if (isModal(dialog)) modal = dialog;
          }
        }
      }
      const mount = modal ?? body;
      if (host.parentNode !== mount) mount.append(host);
    };
    let popover = typeof host.showPopover === 'function';
    if (popover) {
      host.setAttribute('popover', 'manual');
      body.append(host);
      try {
        host.showPopover();
      } catch {
        popover = false;
        host.removeAttribute('popover');
      }
    }
    const raise = () => {
      if (!popover) return;
      try {
        host.hidePopover();
        host.showPopover();
      } catch {
        // The document or popover can be removed while a modal is opening.
      }
    };
    const view = target.defaultView;
    const onToggle = (event: Event) => {
      const toggled = event.composedPath()[0];
      if (
        (event as ToggleEvent).newState === 'open' &&
        toggled !== host &&
        view &&
        toggled instanceof view.HTMLElement &&
        toggled.hasAttribute('popover')
      )
        raise();
    };
    const observer =
      view && typeof view.MutationObserver === 'function'
        ? new view.MutationObserver((changes) => {
            const dialogs = changes
              .map(({ target }) => target)
              .filter(
                (element): element is HTMLDialogElement =>
                  element instanceof view.HTMLDialogElement,
              );
            if (popover) {
              if (dialogs.some((dialog) => dialog.open)) raise();
            } else if (dialogs.length) {
              fallback(dialogs.filter(isModal).at(-1));
            }
          })
        : null;
    const options = { subtree: true, attributes: true, attributeFilter: ['open'] };
    observer?.observe(target, options);
    target.addEventListener('toggle', onToggle, true);
    const unwatch = controller.watchDragShadows((root, present) => {
      if (present) {
        shadows.add(root);
        observer?.observe(root, options);
        root.addEventListener('toggle', onToggle, true);
      } else {
        shadows.delete(root);
        root.removeEventListener('toggle', onToggle, true);
        observer?.disconnect();
        observer?.observe(target, options);
        for (const shadow of shadows) observer?.observe(shadow, options);
      }
      if (!popover) fallback();
    });
    if (!popover) fallback();
    setLayer({ document: target, host });
    target.addEventListener('fullscreenchange', raise);
    return () => {
      unwatch();
      observer?.disconnect();
      target.removeEventListener('toggle', onToggle, true);
      target.removeEventListener('fullscreenchange', raise);
      for (const shadow of shadows) shadow.removeEventListener('toggle', onToggle, true);
      host.remove();
    };
  }, [controller, target]);
  return layer?.document === target ? layer.host : null;
}

/**
 * The nearest {@link DragProvider}'s controller, for starting or inspecting a
 * drag imperatively. Throws when no provider is mounted.
 * @group Hooks
 */
export function useDragController(): DragController {
  const ctrl = useContext(DragContext);
  if (!ctrl) {
    throw new Error('useDragController must be used inside <DragProvider>');
  }
  return ctrl;
}
