import {
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { readReorderConfig, readTouchScroll } from '../../container-config.js';
import { retainTouchMoveGuard } from '../../dnd/touchHold-dom.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { useStore } from '../Provider.js';
import { DragContext, DragThresholdContext, DragTouchHoldContext } from './DragProvider.js';
import { preventNativeDrag } from './nativeDrag.js';
import { trackPress } from './pointerDrag.js';

/** What a child's wrapper spreads to become a `reorder` drag source. */
export interface ReorderSourceProps {
  onPointerDown?: (e: ReactPointerEvent<HTMLElement>) => void;
  draggable?: false;
  onDragStart?: (e: DragEvent<HTMLElement>) => void;
  'data-windease-reorder'?: 'true' | 'handle';
  'data-windease-touch-scroll'?: 'true' | 'hold';
  /** Merged into the wrapper's own style by whoever renders it. */
  style?: CSSProperties;
}

const NONE: ReorderSourceProps = {};
// A finger that presses and moves is a scroll unless the element claims the
// touch; the browser then sends `pointercancel` and the drag never starts.
const CLAIM_TOUCH: CSSProperties = { touchAction: 'none' };

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/** Whether `target`'s nearest element matching `selector` sits inside `wrapper`. */
function within(target: Element, selector: string, wrapper: Element): boolean {
  const hit = target.closest(selector);
  return hit !== null && wrapper.contains(hit);
}

function isReorderGrip(
  target: EventTarget,
  wrapper: Element,
  mode: true | 'handle' | undefined,
): boolean {
  if (!(target instanceof Element) || target.closest('[data-windease-reorder]') !== wrapper)
    return false;
  if (
    within(target, '[data-affordance], [data-affordance-hit], [data-windease-drag-handle]', wrapper)
  )
    return false;
  if (within(target, EDITABLE, wrapper)) return false;
  return mode === true || (mode === 'handle' && within(target, '[data-windease-handle]', wrapper));
}

/**
 * The props that make each child of `parentId` a drag source when its config
 * declares `reorder`. Returns a per-child builder so `<Container>`, which
 * renders every child's wrapper in one component, and a preset shell, which
 * renders its own, share one reading of the config.
 */
export function useReorderSources(
  parentId: NodeId | undefined,
): (childId: NodeId) => ReorderSourceProps {
  const store = useStore();
  const controller = useContext(DragContext);
  const threshold = useContext(DragThresholdContext);
  const touchHold = useContext(DragTouchHoldContext);
  const mode = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () =>
      parentId === undefined
        ? undefined
        : readReorderConfig(store.getNode(parentId)?.container?.config),
  );
  const touchScroll = useSyncExternalStore(
    (cb) => store.subscribe(cb),
    () =>
      parentId === undefined
        ? undefined
        : readTouchScroll(store.getNode(parentId)?.container?.config),
  );
  const holds = Boolean(mode && controller && touchScroll === 'hold');
  const dispose = useRef<(() => void) | null>(null);

  useEffect(() => (holds ? retainTouchMoveGuard() : undefined), [holds]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: changes to the reorder owner dispose its outstanding press.
  useEffect(
    () => () => {
      dispose.current?.();
      dispose.current = null;
    },
    [controller, parentId, mode],
  );

  useEffect(() => {
    if (mode && !controller) {
      trace('dnd', `reorder: ${parentId} declares reorder=${mode} but no DragProvider — inert`);
    }
  }, [mode, controller, parentId]);

  const onPress = useCallback(
    (childId: NodeId) => (e: ReactPointerEvent<HTMLElement>) => {
      if (!controller || controller.state() || e.button > 0) return;
      if (touchScroll === true && e.pointerType === 'touch') return;
      if (!isReorderGrip(e.target, e.currentTarget, mode)) {
        const { target, currentTarget } = e;
        if (
          e.pointerType === 'touch' &&
          !touchScroll &&
          mode === 'handle' &&
          target instanceof Element &&
          target.closest('[data-windease-reorder]') === currentTarget &&
          within(target, EDITABLE, currentTarget) &&
          within(target, '[data-windease-handle]', currentTarget)
        ) {
          trace(
            'dnd',
            `reorder: text field inside the handle for ${childId}; move the field outside the handle or use touchScroll: 'hold'`,
          );
        }
        return;
      }
      trace('dnd', `pointerDown on reorder child ${childId} at (${e.clientX},${e.clientY})`);
      dispose.current?.();
      dispose.current = trackPress(
        controller,
        childId,
        e,
        threshold,
        touchScroll === 'hold' ? { touchHold } : undefined,
      );
    },
    [controller, threshold, touchHold, mode, touchScroll],
  );

  return useCallback(
    (childId: NodeId) =>
      mode && controller
        ? {
            onPointerDown: onPress(childId),
            draggable: false,
            onDragStart: (event) => {
              if (isReorderGrip(event.target, event.currentTarget, mode)) preventNativeDrag(event);
            },
            'data-windease-reorder': mode === true ? 'true' : 'handle',
            ...(touchScroll
              ? { 'data-windease-touch-scroll': touchScroll === true ? 'true' : 'hold' }
              : mode === true
                ? { style: CLAIM_TOUCH }
                : {}),
          }
        : NONE,
    [mode, controller, onPress, touchScroll],
  );
}
