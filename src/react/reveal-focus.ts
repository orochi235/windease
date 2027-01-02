import { type NodeId, trace } from '../index.js';
import { shownChildren } from '../showing.js';
import { type Store, whenTransactionSettles } from '../store/index.js';
import { composedParent } from '../view-dom.js';
import {
  activeElementFor,
  closestInComposedTree,
  findInDomScope,
  findInFocusScope,
  isFocusRootFor,
  isRenderedFor,
  isVisibleCaretTarget,
  isVisibleFocusTarget,
  nativeModalFor,
  shadowAncestry,
  visibleFocusWrapper,
  watchFocusRoot,
} from './focus/domFocusAdapter.js';

/** How long a shown pane may take to mount, or its first focusable child to register,
 *  before its reveal gives up the caret. */
const HANDOFF_MS = 2000;

type Tree = Document | ShadowRoot;

function revealedFocusTarget(
  store: Store,
  id: NodeId,
  canPresent: (id: NodeId) => boolean,
): NodeId | undefined {
  const node = store.truth.getNode(id);
  if (node?.lifecycle.state !== 'visible') return undefined;
  if (store.truth.canFocus(id) && canPresent(id)) return id;
  const shown = shownChildren(store.truth, node);
  for (const child of store.truth.getChildren(id)) {
    if (shown !== undefined && !shown.has(child.id)) continue;
    const target = revealedFocusTarget(store, child.id, canPresent);
    if (target !== undefined) return target;
  }
  return undefined;
}

/** A pane that takes no focus and holds no children. One that can hold them may
 *  only be waiting for a child to register, as one behind a Suspense boundary does. */
function neverFocusable(store: Store, id: NodeId): boolean {
  const node = store.truth.getNode(id);
  return node?.focus === undefined && node?.container === undefined;
}

/** The open shadow trees and slotted elements a wrapper search from `root` passes through. */
function searchedTrees(root: Element): Set<ShadowRoot> {
  const shadows = new Set<ShadowRoot>();
  const slotted = new Set<Element>();
  const walk = (scope: Element | ShadowRoot) => {
    const visit = (element: Element) => {
      const shadow = element.shadowRoot;
      if (shadow && !shadows.has(shadow)) {
        shadows.add(shadow);
        walk(shadow);
      }
      if (element.localName !== 'slot' || !('assignedElements' in element)) return;
      for (const assigned of (element as HTMLSlotElement).assignedElements({ flatten: true })) {
        if (root.contains(assigned) || slotted.has(assigned)) continue;
        slotted.add(assigned);
        walk(assigned);
      }
    };
    if ('matches' in scope) visit(scope);
    for (const element of scope.querySelectorAll('*')) visit(element);
  };
  walk(root);
  return shadows;
}

/**
 * Show a pane from its focused reveal button, then hand the caret to it once it
 * mounts. The request ends when the user or the host moves the caret, when its
 * owner leaves `store`, or when the pane stays unmounted for `HANDOFF_MS`.
 */
export function revealAndFocus(
  store: Store,
  id: NodeId,
  button: HTMLButtonElement,
  show: () => void,
  hold?: (cancel: () => void) => () => void,
): void {
  const doc = button.ownerDocument;
  const view = doc.defaultView;
  const focusRoot = closestInComposedTree(button, '.windease-focus-root') as HTMLElement | null;
  const binding = focusRoot && isFocusRootFor(focusRoot, store) ? focusRoot : null;
  const workspaceScope = closestInComposedTree(button, '.windease-workspace') as HTMLElement | null;
  const workspace = store.truth.getNode(id)?.membership === undefined ? workspaceScope : null;
  const scope = binding ?? workspaceScope ?? (composedParent(button) as HTMLElement | null);
  // Capture ownership before showing the pane, whose listeners can move focus.
  const hosts = new Set<Element>([...shadowAncestry(button)].map((tree) => tree.host));
  const selected = store.truth.focusedId;
  const caret = activeElementFor(button);
  const lifecycle = store.truth.getNode(id)?.lifecycle;
  const shown = () => {
    const node = store.truth.getNode(id);
    return node?.lifecycle === lifecycle && node?.lifecycle.state === 'visible';
  };
  const caretUnclaimed = () => {
    const active = activeElementFor(button);
    return (
      !active || active === doc.body || active === button || active === caret || hosts.has(active)
    );
  };
  const rootSelector = `[data-workspace-root="${CSS.escape(id)}"]`;
  const ownsRoot = (candidate: HTMLElement): boolean => {
    if (!candidate.matches(rootSelector) || !isRenderedFor(store, candidate)) return false;
    const owner = closestInComposedTree(candidate, '.windease-workspace');
    return owner === workspace || (binding !== null && owner === null);
  };
  const visibleRoot = (candidate: HTMLElement) =>
    ownsRoot(candidate) && isVisibleCaretTarget(candidate);
  let fallback: HTMLElement | null = null;
  let returnTabIndex: (() => void) | undefined;
  let cancelled = false;
  let frame: number | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let trees = new Set<Tree>();
  const releases: (() => void)[] = [];
  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    if (fallback && activeElementFor(fallback) !== fallback) returnTabIndex?.();
    for (const release of releases) release();
    clearTimeout(expiry);
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    for (const tree of trees) unlisten(tree);
  };
  const onFocus = () => {
    const target = activeElementFor(button);
    if (fallback && activeElementFor(fallback) === fallback) return;
    if (target !== button && target !== fallback && target !== doc.body) cancel();
  };
  const onBlur = (event: Event) => {
    const target = event.composedPath()[0];
    const left = target === button ? button : target === fallback ? fallback : null;
    if (!left) return;
    // Removing or hiding the holder blurs it too, and that loss is what the handoff repairs.
    queueMicrotask(() => {
      if (cancelled || !left.isConnected || !isVisibleFocusTarget(left)) return;
      const active = activeElementFor(left);
      if (active !== button && active !== fallback) cancel();
    });
  };
  const onKey = (event: Event) => {
    if ((event as KeyboardEvent).key === 'Tab' || (event as KeyboardEvent).key === 'Escape')
      cancel();
  };
  const listen = (tree: Tree) => {
    tree.addEventListener('focusin', onFocus, true);
    tree.addEventListener('focusout', onBlur, true);
    tree.addEventListener('pointerdown', cancel, true);
    tree.addEventListener('keydown', onKey, true);
  };
  const unlisten = (tree: Tree) => {
    tree.removeEventListener('focusin', onFocus, true);
    tree.removeEventListener('focusout', onBlur, true);
    tree.removeEventListener('pointerdown', cancel, true);
    tree.removeEventListener('keydown', onKey, true);
  };
  const releaseHold = hold?.(cancel);
  if (cancelled) {
    releaseHold?.();
    return;
  }
  if (releaseHold) releases.push(releaseHold);
  trees = new Set<Tree>([doc, ...shadowAncestry(button)]);
  if (scope) for (const tree of shadowAncestry(scope)) trees.add(tree);
  for (const tree of trees) listen(tree);
  try {
    show();
  } catch (error) {
    cancel();
    throw error;
  }
  if (!scope || cancelled || !shown() || store.truth.focusedId !== selected || !caretUnclaimed()) {
    cancel();
    return;
  }

  /** Follow every tree and ancestor that can make the wrapper eligible, and no detached one. */
  const track = () => {
    const root = binding ?? fallback ?? scope;
    const shadows = searchedTrees(root);
    const next = new Set<Tree>([
      doc,
      ...shadowAncestry(button),
      ...shadowAncestry(root),
      ...shadows,
    ]);
    for (const tree of trees) if (!next.has(tree)) unlisten(tree);
    for (const tree of next) if (!trees.has(tree)) listen(tree);
    trees = next;
  };
  let started = false;
  const retry = () => {
    if (!started || cancelled) return;
    if (
      !scope.isConnected ||
      workspaceScope?.isConnected === false ||
      store.truth.focusedId !== selected ||
      !shown()
    ) {
      cancel();
      return;
    }
    // Truth changes immediately, but the pane cannot mount before publication.
    if (store.published.getNode(id)?.lifecycle.state !== 'visible') return;
    expiry ??= setTimeout(() => {
      trace('container', `reveal: ${id} mounted no focus target in ${HANDOFF_MS}ms`);
      cancel();
    }, HANDOFF_MS);
    // Eligibility can change in layout or CSS without an observable event.
    frame ??= view?.requestAnimationFrame(() => {
      frame = undefined;
      retry();
    });
    // The host can replace the root's element while its pane loads.
    if (fallback && activeElementFor(fallback) !== fallback) {
      returnTabIndex?.();
      returnTabIndex = undefined;
    }
    if (fallback && !(fallback.isConnected && ownsRoot(fallback))) {
      returnTabIndex?.();
      returnTabIndex = undefined;
      fallback = null;
    }
    const modal = binding ? nativeModalFor(binding) : null;
    if (!fallback && workspace && caretUnclaimed()) {
      fallback = binding
        ? (findInFocusScope(binding, rootSelector, visibleRoot) ??
          visibleFocusWrapper(binding, id, undefined, modal, ownsRoot))
        : findInDomScope(workspace, rootSelector, visibleRoot);
      if (fallback) returnTabIndex = takeCaret(fallback);
    }
    if (store.truth.focusedId !== selected || cancelled) {
      cancel();
      return;
    }
    track();
    const search = workspace ? fallback : scope;
    const wrapperOf = (candidate: NodeId) => {
      if (binding) return visibleFocusWrapper(binding, candidate, undefined, modal);
      if (!search) return null;
      return findInDomScope(
        search,
        `[data-node="${CSS.escape(candidate)}"]`,
        (element) => isRenderedFor(store, element) && isVisibleCaretTarget(element),
      );
    };
    const target = revealedFocusTarget(store, id, (candidate) => wrapperOf(candidate) !== null);
    if (target !== undefined) {
      cancel();
      store.focusNode(target);
      // Preserve provisional root focus while the root still holds it.
      if (
        binding ||
        (fallback && activeElementFor(fallback) === fallback) ||
        store.truth.focusedId !== target ||
        !caretUnclaimed()
      )
        return;
      const wrapper = wrapperOf(target);
      if (wrapper) takeCaret(wrapper);
    } else if ((!workspace || fallback) && neverFocusable(store, id)) {
      cancel();
    }
  };
  const start = () => {
    started = true;
    retry();
  };
  const waits = whenTransactionSettles(store, (stood) => {
    if (stood) queueMicrotask(start);
    else cancel();
  });
  if (binding) releases.push(watchFocusRoot(binding, store, cancel));
  if (cancelled) return;
  track();
  releases.push(store.subscribe(() => queueMicrotask(retry)));
  if (!waits) queueMicrotask(start);
}

function takeCaret(element: HTMLElement): (() => void) | undefined {
  if (element.hasAttribute('tabindex')) {
    element.focus({ preventScroll: true });
    return;
  }
  let borrowed = true;
  const restore = () => {
    if (!borrowed) return;
    borrowed = false;
    element.removeEventListener('blur', onBlur);
    if (element.getAttribute('tabindex') === '-1') element.removeAttribute('tabindex');
  };
  const onBlur = () => {
    if (activeElementFor(element) !== element) restore();
  };
  element.tabIndex = -1;
  element.focus({ preventScroll: true });
  if (activeElementFor(element) !== element) {
    restore();
    return;
  }
  element.addEventListener('blur', onBlur);
  return restore;
}
