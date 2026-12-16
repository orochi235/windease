import {
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { readReorderConfig, readTouchScroll } from '../../container-config.js';
import { retainGripTouchGuard } from '../../dnd/touchHold-dom.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { composedParent, isOrdinaryInline } from '../../view-dom.js';
import { useStore } from '../Provider.js';
import { DragContext, DragThresholdContext, DragTouchHoldContext } from './DragProvider.js';
import { preventNativeDrag } from './nativeDrag.js';
import { type TrackedPress, trackPress } from './pointerDrag.js';

/** What a child's wrapper spreads to become a `reorder` drag source. */
export interface ReorderSourceProps {
  ref?: typeof retainGripTouchGuard;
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

const EDITOR = 'input, textarea, select';
const EDITING_HOST =
  '[contenteditable=""], [contenteditable="true" i], [contenteditable="false" i], [contenteditable="plaintext-only" i]';

function isEditable(target: Element, wrapper: Element): boolean {
  if (within(target, EDITOR, wrapper)) return true;
  const host = target.closest(EDITING_HOST);
  return host !== null && host.getAttribute('contenteditable')?.toLowerCase() !== 'false';
}

/** Whether `target`'s nearest element matching `selector` sits inside `wrapper`. */
function within(target: Element, selector: string, wrapper: Element): boolean {
  const hit = target.closest(selector);
  return hit !== null && wrapper.contains(hit);
}

function ownHandle(target: Element, wrapper: Element): boolean {
  const handle = target.closest('[data-windease-handle]');
  return (
    handle !== null &&
    wrapper.contains(handle) &&
    handle.closest('[data-node]') === wrapper.closest('[data-node]')
  );
}

const gripPolicyOwners = new WeakMap<Element, Element>();
const GRIP_POLICY = 'data-windease-grip-policy';
const INLINE_GRIP = 'data-windease-inline-grip';

export function updateInlineGrip(element: Element): void {
  element.removeAttribute(INLINE_GRIP);
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style && isOrdinaryInline(element, style)) element.setAttribute(INLINE_GRIP, '');
}

export function observeGripAncestors(
  observer: MutationObserver | undefined,
  source: Element,
): void {
  for (let ancestor = composedParent(source); ancestor; ancestor = composedParent(ancestor)) {
    observer?.observe(ancestor, { attributes: true, attributeFilter: ['class', 'style'] });
  }
}

function bindHandlePolicy(
  source: Element | null,
  policy: 'claim' | 'hold',
): (() => void) | undefined {
  if (!source) return;
  let marked = new Set<Element>();
  const update = () => {
    const next = new Set<Element>();
    const handles = [...source.querySelectorAll('[data-windease-handle]')];
    if (source.matches('[data-windease-handle]')) handles.unshift(source);
    for (const handle of handles) {
      if (handle.closest('[data-windease-reorder]') !== source || !ownHandle(handle, source))
        continue;
      gripPolicyOwners.set(handle, source);
      handle.setAttribute(GRIP_POLICY, policy);
      handle.removeAttribute(INLINE_GRIP);
      if (policy === 'claim') updateInlineGrip(handle);
      next.add(handle);
    }
    for (const handle of marked) {
      if (!next.has(handle) && gripPolicyOwners.get(handle) === source) {
        handle.removeAttribute(GRIP_POLICY);
        handle.removeAttribute(INLINE_GRIP);
        gripPolicyOwners.delete(handle);
      }
    }
    marked = next;
  };
  update();
  const view = source.ownerDocument.defaultView;
  let frame: number | undefined;
  const onResize = () => {
    if (frame !== undefined || !view) return;
    frame = view.requestAnimationFrame(() => {
      frame = undefined;
      update();
    });
  };
  if (policy === 'claim') view?.addEventListener('resize', onResize);
  const observerClass = view?.MutationObserver;
  const observer = observerClass && new observerClass(update);
  observer?.observe(source, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      'data-windease-handle',
      'data-windease-reorder',
      'data-node',
      'class',
      'style',
    ],
  });
  if (policy === 'claim') observeGripAncestors(observer || undefined, source);
  const releaseHold = policy === 'hold' ? retainGripTouchGuard(source) : undefined;
  return () => {
    observer?.disconnect();
    if (policy === 'claim') view?.removeEventListener('resize', onResize);
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    releaseHold?.();
    for (const handle of marked) {
      if (gripPolicyOwners.get(handle) === source) {
        handle.removeAttribute(GRIP_POLICY);
        handle.removeAttribute(INLINE_GRIP);
        gripPolicyOwners.delete(handle);
      }
    }
  };
}

function isReorderGrip(
  target: EventTarget,
  wrapper: Element,
  mode: true | 'handle' | undefined,
): boolean {
  if (
    !(target instanceof (wrapper.ownerDocument?.defaultView?.Element ?? Element)) ||
    target.closest('[data-windease-reorder]') !== wrapper
  )
    return false;
  if (
    within(target, '[data-affordance], [data-affordance-hit], [data-windease-drag-handle]', wrapper)
  )
    return false;
  if (isEditable(target, wrapper)) return false;
  return mode === true || (mode === 'handle' && ownHandle(target, wrapper));
}

/** A nested reorder source owns its region, including its editable descendants. */
export function hasNestedReorderSource(target: EventTarget, outer: Element): boolean {
  if (!(target instanceof (outer.ownerDocument?.defaultView?.Element ?? Element))) return false;
  const source = target.closest('[data-windease-reorder]');
  return source !== null && source !== outer && outer.contains(source);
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
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const config = () =>
    parentId === undefined ? undefined : store.getNode(parentId)?.container?.config;
  const readMode = () => readReorderConfig(config());
  const readScroll = () => readTouchScroll(config());
  const readCanDragOut = () => parentId === undefined || !store.isLocked(parentId, 'dragOut');
  const mode = useSyncExternalStore(subscribe, readMode, readMode);
  const touchScroll = useSyncExternalStore(subscribe, readScroll, readScroll);
  const canDragOut = useSyncExternalStore(subscribe, readCanDragOut, readCanDragOut);
  const press = useRef<TrackedPress | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: changes to the reorder owner dispose its outstanding press.
  useLayoutEffect(
    () => () => {
      press.current?.dispose();
      press.current = null;
    },
    [controller, parentId, mode, touchScroll],
  );

  useEffect(() => {
    if (mode && !controller) {
      trace('dnd', `reorder: ${parentId} declares reorder=${mode} but no DragProvider — inert`);
    }
  }, [mode, controller, parentId]);

  const canReorder = useCallback(
    (childId: NodeId) =>
      !store.isLocked(childId, 'move') &&
      (parentId === undefined || !store.isLocked(parentId, 'dragOut')),
    [parentId, store],
  );
  const onPress = useCallback(
    (childId: NodeId) => (e: ReactPointerEvent<HTMLElement>) => {
      if (!controller || controller.state() || e.button > 0) return;
      if (touchScroll === true && e.pointerType === 'touch') return;
      if (!canReorder(childId)) return;
      if (press.current?.blocksTouch(e)) return;
      if (!isReorderGrip(e.target, e.currentTarget, mode)) {
        const { target, currentTarget } = e;
        if (
          e.pointerType === 'touch' &&
          !touchScroll &&
          mode === 'handle' &&
          target instanceof (currentTarget.ownerDocument?.defaultView?.Element ?? Element) &&
          target.closest('[data-windease-reorder]') === currentTarget &&
          isEditable(target, currentTarget) &&
          ownHandle(target, currentTarget)
        ) {
          trace(
            'dnd',
            `reorder: text field inside the handle for ${childId}; move the field outside the handle or use touchScroll: 'hold'`,
          );
        }
        return;
      }
      trace('dnd', `pointerDown on reorder child ${childId} at (${e.clientX},${e.clientY})`);
      press.current?.dispose();
      const { currentTarget: grip, target } = e;
      press.current = trackPress(controller, childId, e, threshold, {
        ...(touchScroll === 'hold' ? { touchHold } : {}),
        canBegin: () => {
          const child = store.getNodeTruth(childId);
          return (
            grip.isConnected &&
            isReorderGrip(target, grip, mode) &&
            canReorder(childId) &&
            child?.lifecycle.state === 'visible' &&
            child.membership?.parentId === parentId
          );
        },
      });
    },
    [controller, threshold, touchHold, mode, touchScroll, store, parentId, canReorder],
  );

  const bindSource = useMemo(() => {
    if (mode === 'handle' && touchScroll !== true) {
      return (source: Element | null) =>
        bindHandlePolicy(source, touchScroll === 'hold' ? 'hold' : 'claim');
    }
    return touchScroll === 'hold' ? retainGripTouchGuard : undefined;
  }, [mode, touchScroll]);

  return useCallback(
    (childId: NodeId) => {
      const claimsTouch = canDragOut && canReorder(childId);
      return mode && controller
        ? {
            onPointerDown: onPress(childId),
            draggable: false,
            onDragStart: (event) => {
              if (canReorder(childId) && isReorderGrip(event.target, event.currentTarget, mode)) {
                preventNativeDrag(event);
              }
            },
            'data-windease-reorder': mode === true ? 'true' : 'handle',
            ...(claimsTouch && bindSource ? { ref: bindSource } : {}),
            ...(touchScroll
              ? { 'data-windease-touch-scroll': touchScroll === true ? 'true' : 'hold' }
              : mode === true && claimsTouch
                ? { style: CLAIM_TOUCH }
                : {}),
          }
        : NONE;
    },
    [mode, controller, onPress, touchScroll, bindSource, canReorder, canDragOut],
  );
}
