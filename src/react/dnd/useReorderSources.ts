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
import { listenForGripTouch, retainGripTouchGuard } from '../../dnd/touchHold-dom.js';
import { machineIdentity } from '../../fsm.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { screenPoint } from '../../space.js';
import { composedParent, renderedChildren } from '../../view-dom.js';
import { watchUpgrades } from '../custom-element-upgrades.js';
import { useStore } from '../Provider.js';
import { scopedSheet } from '../scoped-sheet.js';
import { DragThresholdContext, DragTouchHoldContext } from './DragContext.js';
import { isEditable, preventNativeDrag } from './nativeDrag.js';
import {
  bindGripPresses,
  blockedByPendingPress,
  claimPointerDown,
  currentGripPath,
  gripEventPath,
  gripShows,
  insideGrip,
  replaceTrackedPress,
  retainGripPresses,
  type TrackedPress,
} from './pointerDrag.js';
import { useStoreDragController } from './useStoreDragController.js';
import { watchDragLocks } from './watchDragLocks.js';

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

const gripPolicyOwners = new WeakMap<Element, () => void>();
const GRIP_POLICY = 'data-windease-grip-policy';

/** Something bound to a grip in one tree, void once the grip moves to another. */
interface GripStyles {
  root: Node;
  release(): void;
}

/** Document styles do not apply to a grip declared inside a shadow root. */
const retainShadowGripStyles = scopedSheet(`
      [${GRIP_POLICY}="claim"][data-windease-handle] { touch-action: none; }
      [${GRIP_POLICY}="hold"][data-windease-handle],
      [data-windease-reorder="true"][data-windease-touch-scroll="hold"],
      [data-windease-drag-handle][data-windease-touch-scroll="hold"] {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
`);
const HOLD_STYLE_PROPERTIES = ['-webkit-touch-callout', '-webkit-user-select', 'user-select'];
const CLAIM_STYLE_PROPERTIES = ['touch-action'];

function retainGripStyles(grip: Element, policy: 'claim' | 'hold'): GripStyles {
  return retainShadowGripStyles(grip, true, () => {
    const { style } = grip as HTMLElement;
    if (!style) return () => {};
    const properties = policy === 'hold' ? HOLD_STYLE_PROPERTIES : CLAIM_STYLE_PROPERTIES;
    const previous = properties.map((property) => ({
      property,
      value: style.getPropertyValue(property),
      priority: style.getPropertyPriority(property),
    }));
    for (const property of properties) style.setProperty(property, 'none');
    return () => {
      for (const { property, value, priority } of previous) {
        if (style.getPropertyValue(property) === 'none' && !style.getPropertyPriority(property))
          style.setProperty(property, value, priority);
      }
    };
  });
}

const holdStyleWatches = new WeakMap<
  Document,
  {
    add(grip: Element, sync: () => void): () => void;
  }
>();

function watchHoldStyleRoots(doc: Document, Observer: typeof MutationObserver) {
  const grips = new Map<() => void, Element>();
  let roots = new Set<Node>();
  const follow = () => {
    const next = new Set<Node>();
    if (grips.size) next.add(doc);
    for (const grip of grips.values()) next.add(grip.getRootNode());
    if (roots.size === next.size && [...next].every((root) => roots.has(root))) return;
    observer.disconnect();
    for (const root of next) observer.observe(root, { childList: true, subtree: true });
    roots = next;
  };
  const observer = new Observer(() => {
    for (const sync of grips.keys()) sync();
    follow();
  });
  return {
    add(grip: Element, sync: () => void) {
      grips.set(sync, grip);
      follow();
      return () => {
        if (!grips.delete(sync)) return;
        follow();
        if (grips.size === 0) holdStyleWatches.delete(doc);
      };
    },
  };
}

function followHoldGripStyles(grip: Element): GripStyles {
  let styles = retainGripStyles(grip, 'hold');
  const doc = grip.ownerDocument;
  const Observer = doc.defaultView?.MutationObserver;
  if (!Observer) return styles;
  let watch = holdStyleWatches.get(doc);
  if (!watch) {
    watch = watchHoldStyleRoots(doc, Observer);
    holdStyleWatches.set(doc, watch);
  }
  const stop = watch.add(grip, () => {
    if (grip.getRootNode() === styles.root) return;
    styles.release();
    styles = retainGripStyles(grip, 'hold');
  });
  return {
    get root() {
      return styles.root;
    },
    release() {
      stop();
      styles.release();
    },
  };
}

/** Retain hold suppression CSS in a shadow root and its document's touch guard. */
export const bindHoldGrip = bindGripPresses((grip) => {
  if (!grip) return;
  const styles = followHoldGripStyles(grip);
  const releaseGuard = retainGripTouchGuard(grip);
  return () => {
    styles.release();
    releaseGuard?.();
  };
});

function watchGripTree(
  observer: MutationObserver | undefined,
  watched: Set<Node>,
  next: Set<Node>,
  options: MutationObserverInit,
  update: () => void,
): void {
  if (watched.size === next.size && [...next].every((node) => watched.has(node))) return;
  observer?.disconnect();
  for (const node of watched) {
    if (!next.has(node)) node.removeEventListener('slotchange', update);
  }
  for (const node of next) {
    observer?.observe(node, options);
    if (!watched.has(node)) node.addEventListener('slotchange', update);
  }
  watched.clear();
  for (const node of next) watched.add(node);
}

const refreshHandlePolicy = new WeakMap<Element, () => void>();

function bindHandlePolicy(
  source: Element | null,
  policy: 'claim' | 'hold',
): (() => void) | undefined {
  if (!source) return;
  const marked = new Map<Element, GripStyles>();
  const unmark = (handle: Element, bound: GripStyles) => {
    handle.removeAttribute(GRIP_POLICY);
    gripPolicyOwners.delete(handle);
    bound.release();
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
      'slot',
      'name',
    ],
  };
  const watched = new Set<Node>();
  const update = () => {
    const next = new Set<Element>();
    const roots = new Set<Node>();
    const elements = [source];
    for (const element of elements) {
      upgrades.see(element);
      if (element.shadowRoot) roots.add(element.shadowRoot);
      if (element === source || element.localName === 'slot' || element.assignedSlot)
        roots.add(element);
      for (const child of renderedChildren(element)) {
        if (child.nodeType === 1) elements.push(child as Element);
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
      const bound = marked.get(handle);
      const root = handle.getRootNode();
      if (bound?.root === root) continue;
      gripPolicyOwners.get(handle)?.();
      handle.setAttribute(GRIP_POLICY, policy);
      const styles =
        policy === 'hold' ? followHoldGripStyles(handle) : retainGripStyles(handle, policy);
      marked.set(handle, styles);
      gripPolicyOwners.set(handle, () => unmark(handle, styles));
    }
    for (const [handle, bound] of marked) {
      if (!next.has(handle)) unmark(handle, bound);
    }
    upgrades.settled();
    watchGripTree(observer, watched, roots, watchOptions, update);
  };
  const observer = view?.MutationObserver && new view.MutationObserver(update);
  const upgrades = watchUpgrades(view, update);
  update();
  refreshHandlePolicy.set(source, update);
  const releaseTouch =
    policy === 'hold' ? retainGripTouchGuard(source) : listenForGripTouch(source);
  return () => {
    upgrades.dispose();
    watchGripTree(observer, watched, new Set(), watchOptions, update);
    refreshHandlePolicy.delete(source);
    releaseTouch?.();
    for (const [handle, bound] of marked) unmark(handle, bound);
  };
}

/** The element whose press reorders the wrapper's child: the wrapper, or its marked handle. */
function reorderGrip(
  path: readonly Element[],
  wrapper: Element,
  mode: true | 'handle' | undefined,
): Element | null {
  if (!wrapper.hasAttribute('data-windease-reorder')) return null;
  if (
    path.some((element) =>
      element.matches(
        '[data-windease-reorder], [data-affordance], [data-affordance-hit], [data-windease-drag-handle]',
      ),
    )
  )
    return null;
  if (mode === true) return wrapper;
  if (mode !== 'handle') return null;
  const chain = [...path, wrapper];
  const at = chain.findIndex((element) => element.hasAttribute('data-windease-handle'));
  return chain.slice(at, -1).some((element) => element.hasAttribute('data-node'))
    ? null
    : (chain[at] ?? null);
}

/**
 * The props that make each child of `parentId` a drag source when its config
 * declares `reorder`. Returns a per-child builder so `<Container>`, which
 * renders every child's wrapper in one component, and a preset shell, which
 * renders its own, share one reading of the config.
 */
export function useReorderSources(
  parentId: NodeId | undefined,
  sourceId?: NodeId,
): (childId: NodeId) => ReorderSourceProps {
  const store = useStore();
  const controller = useStoreDragController();
  const threshold = useContext(DragThresholdContext);
  const touchHold = useContext(DragTouchHoldContext);
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const config = () =>
    parentId === undefined ? undefined : store.published.getNode(parentId)?.container?.config;
  const readMode = () => readReorderConfig(config());
  const readScroll = () => readTouchScroll(config());
  const mode = useSyncExternalStore(subscribe, readMode, readMode);
  const touchScroll = useSyncExternalStore(subscribe, readScroll, readScroll);
  const watchesLocks = !!mode && !!controller;
  const subscribeLocks = useCallback(
    (changed: () => void) => {
      if (!watchesLocks || parentId === undefined) return () => {};
      return watchDragLocks(
        store,
        (id) =>
          id === parentId ||
          (sourceId === undefined
            ? store.published.getNode(id)?.membership?.parentId === parentId ||
              store.truth.getNode(id)?.membership?.parentId === parentId
            : sourceId === id),
        changed,
      );
    },
    [parentId, sourceId, store, watchesLocks],
  );
  const readLocks = () => {
    if (!watchesLocks || parentId === undefined) return '';
    const { truth, published } = store;
    if (truth.isLocked(parentId, 'dragOut')) return 'blocked';
    if (sourceId !== undefined) return truth.isLocked(sourceId, 'move') ? 'locked' : '';
    const locked: NodeId[] = [];
    for (const child of published.getNode(parentId)?.container?.childOrder ?? []) {
      if (truth.isLocked(child, 'move')) locked.push(child);
    }
    return JSON.stringify(locked);
  };
  const lockVersion = useSyncExternalStore(subscribeLocks, readLocks, readLocks);
  const press = useRef<TrackedPress | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: changes to the reorder owner dispose its outstanding press.
  useLayoutEffect(
    () => () => {
      press.current?.dispose();
      press.current = null;
    },
    [controller, parentId, mode, threshold],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: touch policy changes only invalidate a touch press.
  useLayoutEffect(
    () => () => {
      if (!press.current?.touch) return;
      press.current.dispose();
      press.current = null;
    },
    [touchScroll, touchHold],
  );

  useEffect(() => {
    if (mode && !controller) {
      trace('dnd', `reorder: ${parentId} declares reorder=${mode} but no DragProvider — inert`);
    }
  }, [mode, controller, parentId]);

  const canReorder = useCallback(
    (childId: NodeId) =>
      !store.truth.isLocked(childId, 'move') &&
      (parentId === undefined || !store.truth.isLocked(parentId, 'dragOut')),
    [parentId, store],
  );
  const onPress = useCallback(
    (childId: NodeId) => (e: ReactPointerEvent<HTMLElement>) => {
      if (!controller || e.button > 0) return;
      const grip = e.currentTarget;
      const path = gripEventPath(e.nativeEvent, grip);
      if (!path || !grip.hasAttribute('data-windease-reorder') || !claimPointerDown(e.nativeEvent))
        return;
      const handle = reorderGrip(path, grip, mode);
      if (!handle) return;
      if (
        controller.state() ||
        (touchScroll === true && e.pointerType === 'touch') ||
        !canReorder(childId) ||
        blockedByPendingPress(controller, e)
      )
        return;
      if (isEditable(path, grip)) {
        if (e.pointerType === 'touch' && !touchScroll && mode === 'handle') {
          trace(
            'dnd',
            `reorder: text field inside the handle for ${childId}; move the field outside the handle or use touchScroll: 'hold'`,
          );
        }
        return;
      }
      const target = path[0] ?? grip;
      const drawn = store.published.getNode(childId);
      const live = store.truth.getNode(childId);
      if (!drawn || !live) return;
      const identity = machineIdentity(drawn.lifecycle);
      if (identity !== machineIdentity(live.lifecycle)) return;
      const refresh =
        mode === 'handle' && touchScroll !== true && !handle.hasAttribute(GRIP_POLICY)
          ? refreshHandlePolicy.get(grip)
          : undefined;
      const at = screenPoint(e);
      trace('dnd', `pointerDown on reorder child ${childId} at (${at.x},${at.y})`);
      replaceTrackedPress(
        press,
        controller,
        childId,
        { ...e, currentTarget: grip, target, path },
        threshold,
        {
          ...(touchScroll === 'hold' ? { touchHold } : {}),
          modalGrip: mode === 'handle' ? handle : target,
          ...(refresh && !touchScroll && e.pointerType === 'touch'
            ? { lateTouchGrip: handle }
            : {}),
          canBegin: () => {
            const child = store.truth.getNode(childId);
            const current = currentGripPath(path, grip);
            const handle = current && reorderGrip(current, grip, mode);
            return (
              current !== null &&
              handle?.isConnected === true &&
              !isEditable(current, grip) &&
              canReorder(childId) &&
              child?.lifecycle.state === 'visible' &&
              machineIdentity(child.lifecycle) === identity &&
              child.membership?.parentId === parentId &&
              gripShows(current, handle)
            );
          },
        },
      );
      refresh?.();
    },
    [controller, threshold, touchHold, mode, touchScroll, store, parentId, canReorder],
  );

  const bindSource = useMemo(() => {
    if (mode === 'handle' && touchScroll !== true) {
      return bindGripPresses((source) =>
        bindHandlePolicy(source, touchScroll === 'hold' ? 'hold' : 'claim'),
      );
    }
    if (touchScroll === 'hold') return bindHoldGrip;
    return mode === true && !touchScroll ? bindGripPresses(listenForGripTouch) : retainGripPresses;
  }, [mode, touchScroll]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: lock changes rebuild the per-child props for memoized consumers.
  return useCallback(
    (childId: NodeId) => {
      const claimsTouch = canReorder(childId);
      return mode && controller
        ? {
            onPointerDown: onPress(childId),
            draggable: false,
            onDragStart: (event) => {
              const grip = event.currentTarget;
              const path = gripEventPath(event.nativeEvent, grip);
              if (
                path &&
                canReorder(childId) &&
                reorderGrip(path, grip, mode) &&
                !isEditable(path, grip)
              ) {
                preventNativeDrag(event);
              }
            },
            'data-windease-reorder': mode === true ? 'true' : 'handle',
            ref: claimsTouch ? bindSource : retainGripPresses,
            ...(touchScroll === true || (touchScroll === 'hold' && claimsTouch)
              ? { 'data-windease-touch-scroll': touchScroll === true ? 'true' : 'hold' }
              : !touchScroll && mode === true && claimsTouch
                ? { style: CLAIM_TOUCH }
                : {}),
          }
        : NONE;
    },
    [mode, controller, onPress, touchScroll, bindSource, canReorder, lockVersion],
  );
}
