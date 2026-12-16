import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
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
import { sameConfig } from '../../same-config.js';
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
    stackConfig: typeof stackConfig;
    splitConfig: typeof splitConfig;
    controller: DragController;
  } | null>(null);
  const previous = committed.current;
  const controller =
    previous?.store === store &&
    previous.registry === registry &&
    sameConfig(previous.stackConfig, stackConfig) &&
    sameConfig(previous.splitConfig, splitConfig)
      ? previous.controller
      : new DragController(
          store,
          registry ? (sid) => registry.get(sid) : undefined,
          stackConfig,
          splitConfig,
        );
  useInsertionEffect(() => {
    committed.current = { store, registry, stackConfig, splitConfig, controller };
  }, [store, registry, stackConfig, splitConfig, controller]);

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
  useEffect(() => () => controller.cancel(), [controller]);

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
    const cursor = target.createElement('style');
    cursor.textContent = `* { cursor: ${rejected ? 'not-allowed' : 'grabbing'} !important; }`;
    target.head.append(cursor);
    return () => cursor.remove();
  }, [render, rejected, pointerType, target]);
  const mount = useOverlayMount(target);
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

function useOverlayMount(target: Document | null): HTMLElement | null {
  const [layer, setLayer] = useState<{ document: Document; host: HTMLElement } | null>(null);
  const useTopLayer = typeof target?.defaultView?.HTMLElement.prototype.showPopover === 'function';
  useLayoutEffect(() => {
    const body = target?.body;
    if (!target || !body || !useTopLayer) return;
    const host = target.createElement('div');
    host.setAttribute('popover', 'manual');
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
    });
    body.append(host);
    try {
      host.showPopover();
      setLayer({ document: target, host });
    } catch {
      host.remove();
      setLayer({ document: target, host: body });
    }
    return () => host.remove();
  }, [target, useTopLayer]);
  if (!useTopLayer) return target?.body ?? null;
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
