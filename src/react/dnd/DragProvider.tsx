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
import { elementFrame, holdingAncestors } from '../../element-frame.js';
import { composedContains, composedParent } from '../../view-dom.js';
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
      const selector = pointerType === 'pen' ? '*' : ':is(*, #windease-mouse-drag)';
      element.textContent = `${selector} { cursor: ${rejected ? 'not-allowed' : 'grabbing'} !important; }`;
      return element;
    };
    const cursor = target.head.appendChild(style());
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
      cursor.remove();
      for (const element of styles.values()) element.remove();
    };
  }, [controller, render, rejected, pointerType, target]);
  const mount = useOverlayMount(target, controller, cursor);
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

const dragOverlays = new WeakSet<HTMLElement>();

function isModal(element: Element): boolean {
  if (!element.isConnected) return false;
  try {
    return element.matches('dialog:modal');
  } catch {
    return false;
  }
}

/** Keep the fallback portal's fixed coordinate system aligned to the viewport. */
function alignFallback(host: HTMLElement, view: Window): void {
  host.style.transform = '';
  host.style.width = '0';
  host.style.height = '0';
  // The host is fixed, so the first ancestor that holds it is its containing block.
  if (![...holdingAncestors(host)].some(({ holds }) => holds)) return;
  host.style.width = `${view.innerWidth}px`;
  host.style.height = `${view.innerHeight}px`;
  host.style.transformOrigin = '0 0';
  const { matrix, origin } = elementFrame(host);
  const { a, b, c, d } = matrix;
  const { x, y } = origin;
  const determinant = a * d - b * c;
  if (!determinant || !Number.isFinite(determinant)) return;
  const inverse = [d, -b, -c, a, c * y - d * x, b * x - a * y].map((v) => v / determinant);
  host.style.transform = `matrix(${inverse.join(',')})`;
}

function useOverlayMount(
  target: Document | null,
  controller: DragController,
  cursor: DragState['cursor'],
): HTMLElement | null {
  const [layer, setLayer] = useState<{
    document: Document;
    host: HTMLElement;
    align: () => void;
  } | null>(null);
  useLayoutEffect(() => {
    const body = target?.body;
    if (!target || !body) return;
    const host = target.createElement('div');
    dragOverlays.add(host);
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
    const view = target.defaultView;
    const shadows = new Set<ShadowRoot>();
    const openedModals: Element[] = [];
    let popover = typeof host.showPopover === 'function';
    const align = () => {
      if (!popover && view) alignFallback(host, view);
    };
    const fallback = () => {
      const fullscreen =
        [...shadows].map((root) => root.fullscreenElement).find(Boolean) ??
        target.fullscreenElement;
      const usable = (element: Element) =>
        isModal(element) && (!fullscreen || composedContains(fullscreen, element));
      for (let i = openedModals.length - 1; i >= 0; i--) {
        const dialog = openedModals[i];
        if (dialog && !isModal(dialog)) openedModals.splice(i, 1);
      }
      let modal = [...openedModals].reverse().find(usable);
      const at = controller.state()?.cursor;
      if (!modal && at) {
        let hit = target.elementFromPoint?.(at.x, at.y) ?? null;
        while (hit) {
          const shadow = hit.shadowRoot ?? [...shadows].find((scope) => scope.host === hit);
          const inside = shadow?.elementFromPoint?.(at.x, at.y);
          if (!inside || inside === hit) break;
          hit = inside;
        }
        for (let element = hit; element; element = composedParent(element)) {
          if (usable(element)) {
            modal = element;
            break;
          }
        }
      }
      if (!modal && host.parentElement && usable(host.parentElement)) modal = host.parentElement;
      for (
        let node = controller.dragSourceElement;
        !modal && node;
        node = composedParent(node) ?? undefined
      ) {
        if (usable(node)) modal = node;
      }
      if (!modal) {
        for (const root of [target, ...shadows]) {
          for (const dialog of root.querySelectorAll('dialog[open]')) {
            if (usable(dialog)) modal = dialog;
          }
        }
      }
      const mount = modal ?? fullscreen ?? target.body;
      if (mount && host.parentNode !== mount) mount.append(host);
      align();
    };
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
    const onFullscreen = () => {
      if (popover) raise();
      else fallback();
    };
    const onToggle = (event: Event) => {
      const toggled = event.composedPath()[0];
      if (
        (event as ToggleEvent).newState === 'open' &&
        view &&
        toggled instanceof view.HTMLElement &&
        !dragOverlays.has(toggled) &&
        toggled.hasAttribute('popover')
      )
        raise();
    };
    const observer =
      view && typeof view.MutationObserver === 'function'
        ? new view.MutationObserver((changes) => {
            const changed = changes.filter(
              ({ type, target }) =>
                type === 'attributes' && target instanceof view.HTMLDialogElement,
            );
            if (popover) {
              if (changed.some(({ target }) => (target as HTMLDialogElement).open)) raise();
            } else {
              for (const { target: dialog, oldValue } of changed) {
                if (!(dialog instanceof view.HTMLDialogElement)) continue;
                const opened = isModal(dialog);
                if (opened && oldValue !== null) continue;
                const at = openedModals.indexOf(dialog);
                if (at >= 0) openedModals.splice(at, 1);
                if (opened) openedModals.push(dialog);
              }
              fallback();
            }
          })
        : null;
    const options = {
      subtree: true,
      childList: !popover,
      attributes: true,
      attributeFilter: ['open'],
      attributeOldValue: true,
    };
    observer?.observe(target, options);
    target.addEventListener('toggle', onToggle, true);
    const unwatch = controller.watchDragShadows((root, present) => {
      if (present) {
        shadows.add(root);
        observer?.observe(root, options);
        root.addEventListener('toggle', onToggle, true);
        root.addEventListener('scroll', align, true);
      } else {
        shadows.delete(root);
        root.removeEventListener('toggle', onToggle, true);
        root.removeEventListener('scroll', align, true);
        observer?.disconnect();
        observer?.observe(target, options);
        for (const shadow of shadows) observer?.observe(shadow, options);
      }
      if (!popover) fallback();
    });
    if (!popover) fallback();
    setLayer({ document: target, host, align });
    target.addEventListener('fullscreenchange', onFullscreen);
    view?.addEventListener('scroll', align, true);
    view?.addEventListener('resize', align);
    return () => {
      unwatch();
      observer?.disconnect();
      target.removeEventListener('toggle', onToggle, true);
      target.removeEventListener('fullscreenchange', onFullscreen);
      view?.removeEventListener('scroll', align, true);
      view?.removeEventListener('resize', align);
      for (const shadow of shadows) {
        shadow.removeEventListener('toggle', onToggle, true);
        shadow.removeEventListener('scroll', align, true);
      }
      host.remove();
    };
  }, [controller, target]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: The fallback containing block can move between cursor samples.
  useLayoutEffect(() => {
    if (layer?.document === target) layer?.align();
  }, [layer, target, cursor]);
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
