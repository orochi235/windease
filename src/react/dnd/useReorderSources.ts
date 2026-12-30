import {
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import { readReorderConfig, readTouchScroll } from '../../container-config.js';
import { retainGripTouchGuard } from '../../dnd/touchHold-dom.js';
import { machineIdentity } from '../../fsm.js';
import type { NodeId } from '../../index.js';
import { trace } from '../../index.js';
import { screenPoint } from '../../space.js';
import { composedParent, isOrdinaryInline, renderedChildren } from '../../view-dom.js';
import { useStore } from '../Provider.js';
import {
  STYLE_INTERACTION_EVENTS,
  STYLE_PRESS_EVENTS,
  watchStyleInputs,
} from '../stylesheet-watch.js';
import { DragThresholdContext, DragTouchHoldContext } from './DragContext.js';
import { isEditable, preventNativeDrag } from './nativeDrag.js';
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
const gripStyles = new WeakMap<ShadowRoot, { remove: () => void; count: number }>();
function retainGripStyles(grip: Element): GripStyles {
  const root = grip.getRootNode();
  if (!('host' in root)) return { root, release() {} };
  const shadow = root as ShadowRoot;
  let entry = gripStyles.get(shadow);
  if (!entry) {
    const rules = `
      [${GRIP_POLICY}="claim"][data-windease-handle],
      [${CONTENTS_GRIP}] > *,
      [${CONTENTS_GRIP}] > [data-windease-measure-contents] > *,
      [${CONTENT_GRIP}] { touch-action: none; }
      @layer windease-grip-box {
        [${INLINE_GRIP}], [${INLINE_CONTENT_GRIP}] { display: inline-block !important; }
      }
      [${GRIP_POLICY}="hold"][data-windease-handle],
      [data-windease-reorder="true"][data-windease-touch-scroll="hold"],
      [data-windease-drag-handle][data-windease-touch-scroll="hold"] {
        -webkit-touch-callout: none;
        -webkit-user-select: none;
        user-select: none;
      }
    `;
    const Sheet = grip.ownerDocument.defaultView?.CSSStyleSheet;
    let remove: () => void;
    if (Sheet?.prototype.replaceSync && shadow.adoptedStyleSheets) {
      const sheet = new Sheet();
      sheet.replaceSync(rules);
      shadow.adoptedStyleSheets = [...shadow.adoptedStyleSheets, sheet];
      remove = () => {
        shadow.adoptedStyleSheets = shadow.adoptedStyleSheets.filter((value) => value !== sheet);
      };
    } else {
      const style = grip.ownerDocument.createElement('style');
      style.textContent = rules;
      shadow.append(style);
      remove = () => style.remove();
    }
    entry = { remove, count: 0 };
    gripStyles.set(shadow, entry);
  }
  entry.count++;
  const bound = entry;
  return {
    root,
    release() {
      if (--bound.count > 0) return;
      bound.remove();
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

type GripWatchNode = Node;

/**
 * Whether a `display: contents` grip renders text and nothing else. A box around that text keeps
 * its place in the parent's layout, while one around text and elements would join them into one item.
 */
function hasOnlyGripText(
  element: Element,
  watch: Set<GripWatchNode>,
  seeUpgrade: (child: Element) => void,
): boolean {
  const view = element.ownerDocument.defaultView;
  let text = false;
  let boxes = false;
  const visit = (parent: Element) => {
    for (const node of renderedChildren(parent)) {
      if (node.nodeType === 3) {
        watch.add(node);
        if (node.textContent?.trim()) text = true;
      } else if (node.nodeType === 1) {
        const child = node as Element;
        if (child.localName === 'style' || child.localName === 'script') continue;
        watch.add(child);
        seeUpgrade(child);
        if (child.shadowRoot) watch.add(child.shadowRoot);
        const display = authoredGripDisplay(child, view)?.display;
        if (display === 'contents') visit(child);
        else if (display !== 'none') boxes = true;
      }
    }
  };
  visit(element);
  return text && !boxes;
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
  let current = new Set<Set<UpgradeWatcher>>();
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
      current.add(watchers);
    },
    settled(): void {
      for (const waiting of watcher.joined) {
        if (!current.has(waiting)) waiting.delete(watcher);
      }
      const previous = watcher.joined;
      watcher.joined = current;
      current = previous;
      current.clear();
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
  includes(node: Node): boolean;
  trees: Set<ShadowRoot>;
  refresh(): void;
}

const FRAME_ATTRIBUTES: ReadonlySet<string> = new Set(['style', 'aria-valuenow', 'aria-valuetext']);
const displayWatches = new WeakMap<Document, ReturnType<typeof gripDisplayWatch>>();

function gripDisplayWatch(doc: Document) {
  const grips = new Set<DisplayWatcher>();
  const inputs = watchStyleInputs(
    doc,
    () => {
      for (const grip of grips) grip.refresh();
      follow();
    },
    (record) => {
      if (!changesDisplay(record)) return false;
      if (!FRAME_ATTRIBUTES.has(record.attributeName ?? '')) return true;
      for (const grip of grips) if (grip.includes(record.target)) return true;
      return false;
    },
    ['change', ...STYLE_INTERACTION_EVENTS],
    STYLE_PRESS_EVENTS,
  );
  const follow = () => {
    const trees = new Set<ShadowRoot>();
    for (const grip of grips) for (const tree of grip.trees) trees.add(tree);
    inputs.follow(trees);
  };
  return { grips, follow, stop: inputs.stop };
}

function authoredGripDisplay(element: Element, view: Window | null) {
  if (!view) return undefined;
  const own = element.hasAttribute(INLINE_GRIP);
  const child = element.hasAttribute(INLINE_CONTENT_GRIP);
  if (own) element.removeAttribute(INLINE_GRIP);
  if (child) element.removeAttribute(INLINE_CONTENT_GRIP);
  const style = view.getComputedStyle(element);
  const display = style.display;
  const inline = isOrdinaryInline(element, style);
  if (own) element.setAttribute(INLINE_GRIP, '');
  if (child) element.setAttribute(INLINE_CONTENT_GRIP, '');
  return { display, inline };
}

const contentGripClaims = new WeakMap<Element, { touch: number; inline: number }>();

/** A box shared by nested grips keeps each mark until its last claimant releases it. */
function changeContentGrip(element: Element, touch: number, inline: number): void {
  const claims = contentGripClaims.get(element) ?? { touch: 0, inline: 0 };
  claims.touch += touch;
  claims.inline += inline;
  element.toggleAttribute(CONTENT_GRIP, claims.touch > 0);
  element.toggleAttribute(INLINE_CONTENT_GRIP, claims.inline > 0);
  if (claims.touch) contentGripClaims.set(element, claims);
  else contentGripClaims.delete(element);
}

export function bindGripDisplay(element: Element): () => void {
  const view = element.ownerDocument.defaultView;
  let styles = retainGripStyles(element);
  const queries = new Set<Element>();
  const contents = new Map<Element, { styles: GripStyles; inline: boolean }>();
  const doc = element.ownerDocument;
  const display = displayWatches.get(doc) ?? gripDisplayWatch(doc);
  displayWatches.set(doc, display);
  let watched = new Set<GripWatchNode>();
  const unmark = (child: Element, held: { styles: GripStyles; inline: boolean }) => {
    changeContentGrip(child, -1, held.inline ? -1 : 0);
    contents.delete(child);
    held.styles.release();
  };
  const addContent = (parent: Element, roots: Set<GripWatchNode>, marked: Set<Element>) => {
    if (!view) return;
    roots.add(parent);
    if (parent.shadowRoot) roots.add(parent.shadowRoot);
    for (const node of renderedChildren(parent)) {
      if (node.nodeType !== 1) continue;
      const child = node as Element;
      if (child.localName === 'style' || child.localName === 'script') continue;
      upgrades.see(child);
      const style = authoredGripDisplay(child, view);
      const contentsBox = style?.display === 'contents';
      const needsBox = contentsBox && hasOnlyGripText(child, roots, upgrades.see);
      if (contentsBox && !needsBox) {
        addContent(child, roots, marked);
        continue;
      }
      roots.add(child);
      if (child.shadowRoot) roots.add(child.shadowRoot);
      marked.add(child);
      const held = contents.get(child);
      const inline = needsBox || style?.inline === true;
      const inlineDelta = Number(inline) - Number(held?.inline === true);
      if (!held || inlineDelta) changeContentGrip(child, held ? 0 : 1, inlineDelta);
      contents.set(child, { styles: followGripStyles(child, held?.styles), inline });
    }
  };
  const update = () => {
    upgrades.see(element);
    styles = followGripStyles(element, styles);
    const style = authoredGripDisplay(element, view);
    const roots = new Set<GripWatchNode>([element]);
    if (element.shadowRoot) roots.add(element.shadowRoot);
    const marked = new Set<Element>();
    const usesContents = style?.display === 'contents';
    const needsBox = usesContents && hasOnlyGripText(element, roots, upgrades.see);
    element.toggleAttribute(INLINE_GRIP, style?.inline === true || needsBox);
    element.toggleAttribute(CONTENTS_GRIP, usesContents && !needsBox);
    if (usesContents && !needsBox) addContent(element, roots, marked);
    for (const [child, held] of contents) {
      if (!marked.has(child)) unmark(child, held);
    }

    const currentQueries = new Set<Element>();
    for (let ancestor = composedParent(element); ancestor; ancestor = composedParent(ancestor)) {
      roots.add(ancestor);
      upgrades.see(ancestor);
      const type = view?.getComputedStyle(ancestor).containerType;
      if (type && type !== 'normal') currentQueries.add(ancestor);
    }
    upgrades.settled();
    watched = roots;
    watcher.trees.clear();
    for (const node of roots) {
      const root = node.getRootNode();
      if ('host' in root) watcher.trees.add(root as ShadowRoot);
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
  const watcher: DisplayWatcher = {
    includes: (node) => watched.has(node) || element.contains(node),
    trees: new Set(),
    refresh: update,
  };
  display.grips.add(watcher);
  const refresh = () => {
    update();
    display.follow();
  };
  const observer = view?.ResizeObserver && new view.ResizeObserver(refresh);
  const upgrades = watchUpgrades(view, refresh);
  refresh();
  return () => {
    observer?.disconnect();
    upgrades.dispose();
    display.grips.delete(watcher);
    if (display.grips.size) display.follow();
    else {
      display.stop();
      displayWatches.delete(doc);
    }
    element.removeAttribute(INLINE_GRIP);
    element.removeAttribute(CONTENTS_GRIP);
    for (const [child, held] of contents) unmark(child, held);
    styles.release();
  };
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
  const watched = new Set<GripWatchNode>();
  let releaseLateGuard: (() => void) | undefined;
  const update = () => {
    const next = new Set<Element>();
    const roots = new Set<GripWatchNode>();
    const elements = [source];
    let hasLateHost = false;
    for (const element of elements) {
      upgrades.see(element);
      if (element.shadowRoot) roots.add(element.shadowRoot);
      else if (
        policy === 'claim' &&
        !hasLateHost &&
        element.localName.includes('-') &&
        view?.customElements.get(element.localName)
      )
        hasLateHost = true;
      if (element === source || element.localName === 'slot' || element.assignedSlot)
        roots.add(element);
      for (const child of renderedChildren(element)) {
        if (child.nodeType === 1) elements.push(child as Element);
      }
    }
    if (hasLateHost) releaseLateGuard ??= retainGripTouchGuard(source);
    else {
      releaseLateGuard?.();
      releaseLateGuard = undefined;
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
        policy === 'claim' ? { root, release: bindGripDisplay(handle) } : retainGripStyles(handle);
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
  if (policy === 'claim') refreshHandlePolicy.set(source, update);
  const releaseHold = policy === 'hold' ? retainGripTouchGuard(source) : undefined;
  return () => {
    upgrades.dispose();
    watchGripTree(observer, watched, new Set(), watchOptions, update);
    refreshHandlePolicy.delete(source);
    releaseLateGuard?.();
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
  const controller = useStoreDragController();
  const threshold = useContext(DragThresholdContext);
  const touchHold = useContext(DragTouchHoldContext);
  const subscribe = useCallback((cb: () => void) => store.subscribe(cb), [store]);
  const config = () =>
    parentId === undefined ? undefined : store.published.getNode(parentId)?.container?.config;
  const readMode = () => readReorderConfig(config());
  const readScroll = () => readTouchScroll(config());
  const [lockVersion, locksChanged] = useReducer((version: number) => version + 1, 0);
  useLayoutEffect(() => {
    if (parentId === undefined) return;
    return watchDragLocks(
      store,
      (id) =>
        id === parentId ||
        store.published.getNode(id)?.membership?.parentId === parentId ||
        store.truth.getNode(id)?.membership?.parentId === parentId,
      locksChanged,
    );
  }, [parentId, store]);
  const mode = useSyncExternalStore(subscribe, readMode, readMode);
  const touchScroll = useSyncExternalStore(subscribe, readScroll, readScroll);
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
        mode === 'handle' &&
        e.pointerType === 'touch' &&
        !touchScroll &&
        !handle.hasAttribute(GRIP_POLICY)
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
          ...(refresh ? { claimTouch: true } : {}),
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
      return (source: Element | null) =>
        bindHandlePolicy(source, touchScroll === 'hold' ? 'hold' : 'claim');
    }
    if (touchScroll === 'hold') return bindHoldGrip;
    if (mode === true && !touchScroll) {
      return (source: Element | null) => (source ? bindGripDisplay(source) : undefined);
    }
    return undefined;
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
            ...(claimsTouch && bindSource ? { ref: bindSource } : {}),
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
