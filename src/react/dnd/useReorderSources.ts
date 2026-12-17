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
import { insideGrip, pressElement, type TrackedPress, trackPress } from './pointerDrag.js';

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
  const path = insideGrip(target, wrapper);
  if (!path) return false;
  if (wrapper.matches(EDITOR) || path.some((element) => element.matches(EDITOR))) return true;
  for (let element: Element | null = target; element; element = composedParent(element)) {
    if (element.matches(EDITING_HOST)) {
      return element.getAttribute('contenteditable')?.toLowerCase() !== 'false';
    }
  }
  return false;
}

function closestComposed(target: Element, selector: string): Element | null {
  for (let node: Element | null = target; node; node = composedParent(node)) {
    if (node.matches(selector)) return node;
  }
  return null;
}

function ownHandle(target: Element, wrapper: Element): boolean {
  const handle = closestComposed(target, '[data-windease-handle]');
  return (
    handle !== null &&
    (handle === wrapper || insideGrip(handle, wrapper) !== null) &&
    closestComposed(handle, '[data-node]') === closestComposed(wrapper, '[data-node]')
  );
}

const gripPolicyOwners = new WeakMap<Element, Element>();
const GRIP_POLICY = 'data-windease-grip-policy';
const INLINE_GRIP = 'data-windease-inline-grip';
const CONTENTS_GRIP = 'data-windease-contents-grip';

/** Document styles do not apply to a grip declared inside a shadow root. */
const gripStyles = new WeakMap<ShadowRoot, { element: HTMLStyleElement; count: number }>();
function retainGripStyles(grip: Element): () => void {
  const root = grip.getRootNode();
  if (!('host' in root)) return () => {};
  const shadow = root as ShadowRoot;
  let entry = gripStyles.get(shadow);
  if (!entry) {
    const style = grip.ownerDocument.createElement('style');
    style.textContent = `
      [${GRIP_POLICY}="claim"][data-windease-handle],
      [${CONTENTS_GRIP}] > *,
      [${CONTENTS_GRIP}] > [data-windease-measure-contents] > * { touch-action: none; }
      [${INLINE_GRIP}] { display: inline-block !important; }
    `;
    entry = { element: shadow.appendChild(style), count: 0 };
    gripStyles.set(shadow, entry);
  }
  entry.count++;
  const bound = entry;
  return () => {
    if (--bound.count > 0) return;
    bound.element.remove();
    gripStyles.delete(shadow);
  };
}

export function bindGripDisplay(element: Element): () => void {
  const view = element.ownerDocument.defaultView;
  const releaseStyles = retainGripStyles(element);
  const queries = new Set<Element>();
  const update = () => {
    element.removeAttribute(INLINE_GRIP);
    const style = view?.getComputedStyle(element);
    if (style && isOrdinaryInline(element, style)) element.setAttribute(INLINE_GRIP, '');
    element.toggleAttribute(CONTENTS_GRIP, style?.display === 'contents');

    const currentQueries = new Set<Element>();
    for (let ancestor = composedParent(element); ancestor; ancestor = composedParent(ancestor)) {
      const type = view?.getComputedStyle(ancestor).containerType;
      if (type && type !== 'normal') currentQueries.add(ancestor);
    }
    for (const ancestor of queries) {
      if (currentQueries.has(ancestor)) continue;
      queries.delete(ancestor);
      observer?.unobserve(ancestor);
    }
    for (const ancestor of currentQueries) {
      if (queries.has(ancestor)) continue;
      queries.add(ancestor);
      observer?.observe(ancestor);
    }
  };
  const observer = view?.ResizeObserver && new view.ResizeObserver(update);
  const changes = view?.MutationObserver && new view.MutationObserver(update);
  const attributes = { attributes: true, attributeFilter: ['class', 'style'] };
  for (let ancestor: Element | null = element; ancestor; ancestor = composedParent(ancestor)) {
    changes?.observe(ancestor, attributes);
  }
  view?.addEventListener('resize', update);
  update();
  return () => {
    observer?.disconnect();
    changes?.disconnect();
    view?.removeEventListener('resize', update);
    element.removeAttribute(INLINE_GRIP);
    element.removeAttribute(CONTENTS_GRIP);
    releaseStyles();
  };
}

function bindHandlePolicy(
  source: Element | null,
  policy: 'claim' | 'hold',
): (() => void) | undefined {
  if (!source) return;
  const marked = new Map<Element, () => void>();
  const unmark = (handle: Element, releaseDisplay: () => void) => {
    if (gripPolicyOwners.get(handle) === source) {
      handle.removeAttribute(GRIP_POLICY);
      gripPolicyOwners.delete(handle);
    }
    releaseDisplay();
    marked.delete(handle);
  };
  const view = source.ownerDocument.defaultView;
  const watchOptions = {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      'data-windease-handle',
      'data-windease-reorder',
      'data-windease-drag-handle',
      'data-node',
    ],
  };
  let watched = new Set<Element | ShadowRoot>();
  const update = () => {
    const next = new Set<Element>();
    const roots = new Set<Element | ShadowRoot>([source]);
    const elements = [source];
    for (const root of roots) {
      if ('shadowRoot' in root && root.shadowRoot) roots.add(root.shadowRoot);
      for (const element of root.querySelectorAll('*')) {
        elements.push(element);
        if (element.shadowRoot) roots.add(element.shadowRoot);
      }
    }
    for (const handle of elements) {
      if (!handle.matches('[data-windease-handle]')) continue;
      const explicit = closestComposed(handle, '[data-windease-drag-handle]');
      if (
        closestComposed(handle, '[data-windease-reorder]') !== source ||
        (explicit && (explicit === source || insideGrip(explicit, source))) ||
        !ownHandle(handle, source)
      )
        continue;
      next.add(handle);
      if (marked.has(handle)) continue;
      gripPolicyOwners.set(handle, source);
      handle.setAttribute(GRIP_POLICY, policy);
      marked.set(handle, policy === 'claim' ? bindGripDisplay(handle) : () => {});
    }
    for (const [handle, releaseDisplay] of marked) {
      if (!next.has(handle)) unmark(handle, releaseDisplay);
    }
    if (roots.size !== watched.size || [...roots].some((root) => !watched.has(root))) {
      observer?.disconnect();
      for (const root of roots) observer?.observe(root, watchOptions);
      watched = roots;
    }
  };
  const observer = view?.MutationObserver && new view.MutationObserver(update);
  update();
  const releaseHold = policy === 'hold' ? retainGripTouchGuard(source) : undefined;
  return () => {
    observer?.disconnect();
    releaseHold?.();
    for (const [handle, releaseDisplay] of marked) unmark(handle, releaseDisplay);
  };
}

function isReorderGrip(
  target: Element | null,
  wrapper: Element,
  mode: true | 'handle' | undefined,
): boolean {
  if (!target || !wrapper.hasAttribute('data-windease-reorder')) return false;
  const path = insideGrip(target, wrapper);
  if (
    !path ||
    path.some((element) =>
      element.matches(
        '[data-windease-reorder], [data-affordance], [data-affordance-hit], [data-windease-drag-handle]',
      ),
    )
  )
    return false;
  if (isEditable(target, wrapper)) return false;
  return mode === true || (mode === 'handle' && ownHandle(target, wrapper));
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
      const grip = e.currentTarget;
      const target = pressElement(e.nativeEvent, grip);
      if (!isReorderGrip(target, grip, mode)) {
        if (
          e.pointerType === 'touch' &&
          !touchScroll &&
          mode === 'handle' &&
          target &&
          closestComposed(target, '[data-windease-reorder]') === grip &&
          isEditable(target, grip) &&
          ownHandle(target, grip)
        ) {
          trace(
            'dnd',
            `reorder: text field inside the handle for ${childId}; move the field outside the handle or use touchScroll: 'hold'`,
          );
        }
        return;
      }
      const lifecycle = store.getNodeTruth(childId)?.lifecycle;
      if (!lifecycle) return;
      trace('dnd', `pointerDown on reorder child ${childId} at (${e.clientX},${e.clientY})`);
      press.current?.dispose();
      press.current = trackPress(
        controller,
        childId,
        { ...e, currentTarget: grip, target },
        threshold,
        {
          ...(touchScroll === 'hold' ? { touchHold } : {}),
          canBegin: () => {
            const child = store.getNodeTruth(childId);
            return (
              grip.isConnected &&
              isReorderGrip(target, grip, mode) &&
              canReorder(childId) &&
              child?.lifecycle === lifecycle &&
              lifecycle.state === 'visible' &&
              child.membership?.parentId === parentId
            );
          },
        },
      );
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
              if (
                canReorder(childId) &&
                isReorderGrip(
                  pressElement(event.nativeEvent, event.currentTarget),
                  event.currentTarget,
                  mode,
                )
              ) {
                preventNativeDrag(event);
              }
            },
            'data-windease-reorder': mode === true ? 'true' : 'handle',
            ...(claimsTouch && bindSource ? { ref: bindSource } : {}),
            ...(touchScroll === true || (touchScroll === 'hold' && claimsTouch)
              ? { 'data-windease-touch-scroll': touchScroll === true ? 'true' : 'hold' }
              : !touchScroll && mode === true && claimsTouch
                ? { style: CLAIM_TOUCH }
                : {}),
          }
        : NONE;
    },
    [mode, controller, onPress, touchScroll, bindSource, canReorder, canDragOut],
  );
}
