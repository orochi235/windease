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
import { screenPoint } from '../../space.js';
import { composedParent, isOrdinaryInline } from '../../view-dom.js';
import { useStore } from '../Provider.js';
import { DragContext, DragThresholdContext, DragTouchHoldContext } from './DragProvider.js';
import { preventNativeDrag } from './nativeDrag.js';
import {
  blockedByPendingPress,
  claimPointerDown,
  currentGripPath,
  gripEventPath,
  gripShows,
  insideGrip,
  replaceTrackedPress,
  type TrackedPress,
} from './pointerDrag.js';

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

function isEditable(path: readonly Element[], wrapper: Element): boolean {
  if (wrapper.matches(EDITOR) || path.some((element) => element.matches(EDITOR))) return true;
  const above = [];
  for (let element: Element | null = wrapper; element; element = composedParent(element))
    above.push(element);
  for (const element of [...path, ...above]) {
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
const CONTENT_GRIP = 'data-windease-grip-content';
const INLINE_CONTENT_GRIP = 'data-windease-inline-grip-content';
const GRIP_MARKS: ReadonlySet<string> = new Set([
  GRIP_POLICY,
  INLINE_GRIP,
  CONTENTS_GRIP,
  CONTENT_GRIP,
  INLINE_CONTENT_GRIP,
]);

/** Something bound to a grip in one tree, void once the grip moves to another. */
interface GripStyles {
  root: Node;
  release(): void;
}

/** Document styles do not apply to a grip declared inside a shadow root. */
const gripStyles = new WeakMap<ShadowRoot, { element: HTMLStyleElement; count: number }>();
function retainGripStyles(grip: Element): GripStyles {
  const root = grip.getRootNode();
  if (!('host' in root)) return { root, release() {} };
  const shadow = root as ShadowRoot;
  let entry = gripStyles.get(shadow);
  if (!entry) {
    const style = grip.ownerDocument.createElement('style');
    style.textContent = `
      [${GRIP_POLICY}="claim"][data-windease-handle],
      [${CONTENTS_GRIP}] > *,
      [${CONTENTS_GRIP}] > [data-windease-measure-contents] > *,
      [${CONTENT_GRIP}] { touch-action: none; }
      [${INLINE_GRIP}], [${INLINE_CONTENT_GRIP}] { display: inline-block !important; }
      [${GRIP_POLICY}="hold"][data-windease-handle],
      [data-windease-reorder="true"][data-windease-touch-scroll="hold"],
      [data-windease-drag-handle][data-windease-touch-scroll="hold"] {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
    `;
    entry = { element: shadow.appendChild(style), count: 0 };
    gripStyles.set(shadow, entry);
  }
  entry.count++;
  const bound = entry;
  return {
    root,
    release() {
      if (--bound.count > 0) return;
      bound.element.remove();
      gripStyles.delete(shadow);
    },
  };
}

/** Keep `held` while the grip stays in its tree, or retain the styles of the one it moved to. */
function followGripStyles(grip: Element, held: GripStyles | undefined): GripStyles {
  if (held?.root === grip.getRootNode()) return held;
  held?.release();
  return retainGripStyles(grip);
}

/** Retain hold suppression CSS in a shadow root and its document's touch guard. */
export function bindHoldGrip(grip: Element | null): (() => void) | undefined {
  if (!grip) return;
  const styles = retainGripStyles(grip);
  const releaseGuard = retainGripTouchGuard(grip);
  return () => {
    styles.release();
    releaseGuard?.();
  };
}

/** Follow the boxes and slots rendered below a grip, including assigned light DOM. */
function renderedGripChildren(parent: Element): Iterable<Node> {
  if (parent.localName === 'slot' && 'assignedNodes' in parent) {
    const slot = parent as HTMLSlotElement;
    const assigned = slot.assignedNodes();
    if (assigned.length > 0) return assigned;
  }
  return (parent.shadowRoot ?? parent).childNodes;
}

type GripWatchNode = Node;

/**
 * Whether a `display: contents` grip renders text and nothing else. A box around that text keeps
 * its place in the parent's layout, while one around text and elements would join them into one item.
 */
function hasOnlyGripText(element: Element, watch: Set<GripWatchNode>): boolean {
  let text = false;
  let elements = false;
  for (const node of renderedGripChildren(element)) {
    if (node.nodeType === 1) {
      const { localName } = node as Element;
      if (localName !== 'style' && localName !== 'script') elements = true;
    }
    if (node.nodeType !== 3) continue;
    watch.add(node);
    if (node.textContent?.trim()) text = true;
  }
  return text && !elements;
}

function watchGripTree(
  observer: MutationObserver | undefined,
  watched: Set<GripWatchNode>,
  next: Set<GripWatchNode>,
  options: MutationObserverInit,
  update: () => void,
): void {
  if (watched.size === next.size && [...next].every((node) => watched.has(node))) return;
  observer?.disconnect();
  for (const node of watched) {
    if (!next.has(node)) node.removeEventListener('slotchange', update);
  }
  for (const node of next) {
    observer?.observe(node, node.nodeType === 3 ? { characterData: true } : options);
    if (!watched.has(node)) node.addEventListener('slotchange', update);
  }
  watched.clear();
  for (const node of next) watched.add(node);
}

interface UpgradeWatcher {
  refresh(): void;
  /** The waiting sets it is in, each until its element is defined. */
  joined: Set<Set<UpgradeWatcher>>;
}
const pendingUpgrades = new WeakMap<CustomElementRegistry, Map<string, Set<UpgradeWatcher>>>();

/**
 * Run `update` when a custom element it walked is defined. The upgrade can attach a shadow root
 * and bring its own `:host` display, and a MutationObserver reports neither.
 */
function watchUpgrades(view: Window | null, update: () => void) {
  const elements = view?.customElements;
  const watcher: UpgradeWatcher = { refresh: update, joined: new Set() };
  return {
    see(element: Element): void {
      const name = element.localName.includes('-') ? element.localName : element.getAttribute('is');
      if (!name || !elements || elements.get(name)) return;
      const names = pendingUpgrades.get(elements) ?? new Map<string, Set<UpgradeWatcher>>();
      pendingUpgrades.set(elements, names);
      let watchers = names.get(name);
      if (!watchers) {
        const waiting = new Set<UpgradeWatcher>();
        watchers = waiting;
        names.set(name, waiting);
        elements.whenDefined(name).then(
          () => {
            names.delete(name);
            trace('dnd', `grip: <${name}> defined, refreshing ${waiting.size} grip watchers`);
            // Emptied as it goes, so a refresh that disposes a later watcher still skips it.
            for (const settled of waiting) {
              waiting.delete(settled);
              settled.joined.delete(waiting);
              settled.refresh();
            }
          },
          // A name no element can be defined under, such as `is="Bad Name"`.
          () => {},
        );
      }
      watchers.add(watcher);
      watcher.joined.add(watchers);
    },
    dispose(): void {
      for (const waiting of watcher.joined) waiting.delete(watcher);
      watcher.joined.clear();
    },
  };
}

/**
 * Whether a change can alter how a grip or its content is displayed. Any attribute can,
 * since CSS may select on it. A grip's own marks are left out: updating for them would
 * answer itself, or volley between nested grips.
 */
function changesDisplay({ type, attributeName }: MutationRecord): boolean {
  return type !== 'attributes' || !attributeName || !GRIP_MARKS.has(attributeName);
}

interface DisplayWatcher {
  watches(node: Node): boolean;
  refresh(): void;
}
const treeDisplays = new WeakMap<Node, { watchers: Set<DisplayWatcher>; release(): void }>();
// A drag writes these every frame on panes and seams, and CSS has no reason to select on them.
const FRAME_ATTRIBUTES: ReadonlySet<string> = new Set(['style', 'aria-valuenow', 'aria-valuetext']);
// What follows a state such as `:checked` or `:focus-within`, which no attribute shows.
const STATE_EVENTS = ['change', 'focusin', 'focusout'] as const;

/**
 * Report what can change a grip's display from outside its own ancestry: an attribute on a
 * sibling of one of them, a stylesheet that loads, and a control or focus that changes state.
 * One observer serves every grip in the tree.
 */
function watchTreeDisplay(tree: Node, watcher: DisplayWatcher): () => void {
  let entry = treeDisplays.get(tree);
  if (!entry) {
    const watchers = new Set<DisplayWatcher>();
    const refresh = () => {
      for (const { refresh } of watchers) refresh();
    };
    const onLoad = ({ target }: Event) => {
      const name = (target as Partial<Element> | null)?.localName;
      if (name === 'link' || name === 'style') refresh();
    };
    const Observer = (tree.ownerDocument ?? (tree as Document)).defaultView?.MutationObserver;
    const observer =
      Observer &&
      new Observer((records) => {
        const targets = new Set<Node>();
        for (const record of records) {
          if (changesDisplay(record) && !FRAME_ATTRIBUTES.has(record.attributeName ?? ''))
            targets.add(record.target);
        }
        if (targets.size === 0) return;
        for (const watcher of watchers) {
          for (const target of targets) {
            // A node the grip watches reports to the grip itself.
            if (watcher.watches(target) || !target.parentNode) continue;
            if (!watcher.watches(target.parentNode)) continue;
            watcher.refresh();
            break;
          }
        }
      });
    observer?.observe(tree, { attributes: true, subtree: true });
    // A stylesheet's load event does not bubble.
    tree.addEventListener('load', onLoad, true);
    for (const type of STATE_EVENTS) tree.addEventListener(type, refresh, true);
    entry = {
      watchers,
      release() {
        observer?.disconnect();
        tree.removeEventListener('load', onLoad, true);
        for (const type of STATE_EVENTS) tree.removeEventListener(type, refresh, true);
      },
    };
    treeDisplays.set(tree, entry);
  }
  const { watchers, release } = entry;
  watchers.add(watcher);
  return () => {
    watchers.delete(watcher);
    if (watchers.size > 0) return;
    release();
    treeDisplays.delete(tree);
  };
}

/** Whether a node is the root of a document or shadow tree. */
function isTree(node: Node): boolean {
  return node.nodeType === 9 || node.nodeType === 11;
}

export function bindGripDisplay(element: Element): () => void {
  const view = element.ownerDocument.defaultView;
  let styles = retainGripStyles(element);
  const queries = new Set<Element>();
  const contents = new Map<Element, GripStyles>();
  const watched = new Set<GripWatchNode>();
  const trees = new Map<Node, () => void>();
  const options = { attributes: true, childList: true };
  const unmark = (child: Element, held: GripStyles) => {
    child.removeAttribute(CONTENT_GRIP);
    child.removeAttribute(INLINE_CONTENT_GRIP);
    contents.delete(child);
    held.release();
  };
  const addContent = (parent: Element, roots: Set<GripWatchNode>, marked: Set<Element>) => {
    if (!view) return;
    roots.add(parent);
    if (parent.shadowRoot) roots.add(parent.shadowRoot);
    for (const node of renderedGripChildren(parent)) {
      if (node.nodeType !== 1) continue;
      const child = node as Element;
      if (child.localName === 'style' || child.localName === 'script') continue;
      upgrades.see(child);
      if (contents.has(child)) child.removeAttribute(INLINE_CONTENT_GRIP);
      const style = view.getComputedStyle(child);
      const contentsBox = style.display === 'contents';
      const needsBox = contentsBox && hasOnlyGripText(child, roots);
      if (contentsBox && !needsBox) {
        addContent(child, roots, marked);
        continue;
      }
      roots.add(child);
      marked.add(child);
      child.setAttribute(CONTENT_GRIP, '');
      if (needsBox || isOrdinaryInline(child, style)) child.setAttribute(INLINE_CONTENT_GRIP, '');
      contents.set(child, followGripStyles(child, contents.get(child)));
    }
  };
  const update = () => {
    upgrades.see(element);
    styles = followGripStyles(element, styles);
    element.removeAttribute(INLINE_GRIP);
    const style = view?.getComputedStyle(element);
    const roots = new Set<GripWatchNode>([element]);
    const marked = new Set<Element>();
    const usesContents = style?.display === 'contents';
    const needsBox = usesContents && hasOnlyGripText(element, roots);
    if (style && (isOrdinaryInline(element, style) || needsBox))
      element.setAttribute(INLINE_GRIP, '');
    element.toggleAttribute(CONTENTS_GRIP, usesContents && !needsBox);
    if (usesContents && !needsBox) addContent(element, roots, marked);
    for (const [child, held] of contents) {
      if (!marked.has(child)) unmark(child, held);
    }

    const currentQueries = new Set<Element>();
    const addTree = ({ parentNode }: Element) => {
      if (parentNode && isTree(parentNode)) roots.add(parentNode);
    };
    addTree(element);
    for (let ancestor = composedParent(element); ancestor; ancestor = composedParent(ancestor)) {
      roots.add(ancestor);
      addTree(ancestor);
      upgrades.see(ancestor);
      const type = view?.getComputedStyle(ancestor).containerType;
      if (type && type !== 'normal') currentQueries.add(ancestor);
    }
    // Where stylesheets come and go.
    const { head } = element.ownerDocument;
    if (head) roots.add(head);
    watchGripTree(changes, watched, roots, options, update);
    for (const [tree, release] of trees) {
      if (roots.has(tree)) continue;
      trees.delete(tree);
      release();
    }
    for (const node of roots) {
      if (isTree(node) && !trees.has(node)) trees.set(node, watchTreeDisplay(node, watcher));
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
  const watcher: DisplayWatcher = { watches: (node) => watched.has(node), refresh: update };
  const observer = view?.ResizeObserver && new view.ResizeObserver(update);
  const changes =
    view?.MutationObserver &&
    new view.MutationObserver((records) => {
      if (records.some(changesDisplay)) update();
    });
  const upgrades = watchUpgrades(view, update);
  view?.addEventListener('resize', update);
  update();
  return () => {
    observer?.disconnect();
    upgrades.dispose();
    watchGripTree(changes, watched, new Set(), options, update);
    for (const release of trees.values()) release();
    view?.removeEventListener('resize', update);
    element.removeAttribute(INLINE_GRIP);
    element.removeAttribute(CONTENTS_GRIP);
    for (const [child, held] of contents) unmark(child, held);
    styles.release();
  };
}

function bindHandlePolicy(
  source: Element | null,
  policy: 'claim' | 'hold',
): (() => void) | undefined {
  if (!source) return;
  const marked = new Map<Element, GripStyles>();
  const unmark = (handle: Element, bound: GripStyles) => {
    if (gripPolicyOwners.get(handle) === source) {
      handle.removeAttribute(GRIP_POLICY);
      gripPolicyOwners.delete(handle);
    }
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
  const watched = new Set<GripWatchNode>();
  const update = () => {
    const next = new Set<Element>();
    const roots = new Set<GripWatchNode>();
    const elements = [source];
    for (const element of elements) {
      upgrades.see(element);
      if (element.shadowRoot) roots.add(element.shadowRoot);
      if (element === source || element.localName === 'slot' || element.assignedSlot)
        roots.add(element);
      for (const child of renderedGripChildren(element)) {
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
      bound?.release();
      gripPolicyOwners.set(handle, source);
      handle.setAttribute(GRIP_POLICY, policy);
      marked.set(
        handle,
        policy === 'claim' ? { root, release: bindGripDisplay(handle) } : retainGripStyles(handle),
      );
    }
    for (const [handle, bound] of marked) {
      if (!next.has(handle)) unmark(handle, bound);
    }
    watchGripTree(observer, watched, roots, watchOptions, update);
  };
  const observer = view?.MutationObserver && new view.MutationObserver(update);
  const upgrades = watchUpgrades(view, update);
  update();
  const releaseHold = policy === 'hold' ? retainGripTouchGuard(source) : undefined;
  return () => {
    upgrades.dispose();
    watchGripTree(observer, watched, new Set(), watchOptions, update);
    releaseHold?.();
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
): (childId: NodeId) => ReorderSourceProps {
  const store = useStore();
  const controller = useContext(DragContext);
  const threshold = useContext(DragThresholdContext);
  const touchHold = useContext(DragTouchHoldContext);
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const config = () =>
    parentId === undefined ? undefined : store.published.getNode(parentId)?.container?.config;
  const readMode = () => readReorderConfig(config());
  const readScroll = () => readTouchScroll(config());
  const readCanDragOut = () => parentId === undefined || !store.truth.isLocked(parentId, 'dragOut');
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
    [controller, parentId, mode, touchScroll, threshold, touchHold],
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
      if (!reorderGrip(path, grip, mode)) return;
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
      const lifecycle = store.truth.getNode(childId)?.lifecycle;
      if (!lifecycle) return;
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
          canBegin: () => {
            const child = store.truth.getNode(childId);
            const handle = reorderGrip(path, grip, mode);
            return (
              handle !== null &&
              currentGripPath(path, grip) &&
              !isEditable(path, grip) &&
              canReorder(childId) &&
              child?.lifecycle === lifecycle &&
              lifecycle.state === 'visible' &&
              child.membership?.parentId === parentId &&
              gripShows(path, handle)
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
    if (touchScroll === 'hold') return bindHoldGrip;
    if (mode === true && !touchScroll) {
      return (source: Element | null) => (source ? bindGripDisplay(source) : undefined);
    }
    return undefined;
  }, [mode, touchScroll]);

  return useCallback(
    (childId: NodeId) => {
      const claimsTouch = canDragOut && canReorder(childId);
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
