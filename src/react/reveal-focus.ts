import { type NodeId, trace } from '../index.js';
import { shownChildren } from '../showing.js';
import type { Store } from '../store/index.js';
import { composedParent } from '../view-dom.js';
import {
  activeElementFor,
  closestInComposedTree,
  findInDomScope,
  findInFocusScope,
  isVisibleFocusTarget,
  nativeModalFor,
  openShadowAncestry,
  visibleFocusWrapper,
  watchFocusRoot,
} from './focus/domFocusAdapter.js';
import { watchStylesheets } from './stylesheet-watch.js';

/** How long a shown pane may take to mount, or its first focusable child to register,
 *  before its reveal gives up the caret. */
const HANDOFF_MS = 2000;

const ELIGIBILITY: MutationObserverInit = {
  attributes: true,
  attributeFilter: [
    'class',
    'style',
    'hidden',
    'inert',
    'data-node',
    'data-workspace-state',
    'open',
    'slot',
    'name',
  ],
};
const SUBTREE: MutationObserverInit = { ...ELIGIBILITY, childList: true, subtree: true };
const STRUCTURE: MutationObserverInit = { childList: true, subtree: true };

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
function searchedTrees(root: Element): { shadows: Set<ShadowRoot>; slotted: Set<Element> } {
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
  return { shadows, slotted };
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
  const binding = closestInComposedTree(button, '.windease-focus-root') as HTMLElement | null;
  const workspaceScope = closestInComposedTree(button, '.windease-workspace') as HTMLElement | null;
  const workspace = store.truth.getNode(id)?.membership === undefined ? workspaceScope : null;
  const scope = binding ?? workspaceScope ?? (composedParent(button) as HTMLElement | null);
  // Capture ownership before showing the pane, whose listeners can move focus.
  const hosts = new Set<Element>([...openShadowAncestry(button)].map((tree) => tree.host));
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
  show();
  if (!scope || !shown() || store.truth.focusedId !== selected || !caretUnclaimed()) return;

  const rootSelector = `[data-workspace-root="${CSS.escape(id)}"]`;
  let fallback: HTMLElement | null = null;
  let cancelled = false;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  let trees = new Set<Tree>();
  let observed = new Map<Node, MutationObserverInit>();
  const releases: (() => void)[] = [];
  const cancel = () => {
    if (cancelled) return;
    cancelled = true;
    for (const release of releases) release();
    observer?.disconnect();
    clearTimeout(expiry);
    for (const tree of trees) unlisten(tree);
  };
  const onFocus = (event: Event) => {
    const target = event.composedPath()[0];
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
    tree.addEventListener('slotchange', retry, true);
  };
  const unlisten = (tree: Tree) => {
    tree.removeEventListener('focusin', onFocus, true);
    tree.removeEventListener('focusout', onBlur, true);
    tree.removeEventListener('pointerdown', cancel, true);
    tree.removeEventListener('keydown', onKey, true);
    tree.removeEventListener('slotchange', retry, true);
  };
  /** Follow every tree and ancestor that can make the wrapper eligible, and no detached one. */
  const track = () => {
    const root = fallback ?? scope;
    const { shadows, slotted } = searchedTrees(root);
    const next = new Set<Tree>([
      doc,
      ...openShadowAncestry(button),
      ...openShadowAncestry(root),
      ...shadows,
    ]);
    for (const tree of trees) if (!next.has(tree)) unlisten(tree);
    for (const tree of next) if (!trees.has(tree)) listen(tree);
    trees = next;
    sheets.follow([...next].filter((tree): tree is ShadowRoot => tree !== doc));
    if (!observer) return;
    const targets = new Map<Node, MutationObserverInit>();
    for (let el = composedParent(scope); el; el = composedParent(el)) targets.set(el, ELIGIBILITY);
    for (const el of slotted) targets.set(el, SUBTREE);
    for (const tree of next) targets.set(tree, tree === doc ? STRUCTURE : SUBTREE);
    targets.set(scope, SUBTREE);
    if (
      targets.size === observed.size &&
      [...targets].every(([target, options]) => observed.get(target) === options)
    )
      return;
    observer.disconnect();
    for (const [target, options] of targets) observer.observe(target, options);
    observed = targets;
  };
  const retry = () => {
    if (cancelled) return;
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
    // The host can replace the root's element while its pane loads.
    if (fallback && !(fallback.isConnected && fallback.matches(rootSelector))) fallback = null;
    const modal = binding ? nativeModalFor(binding) : null;
    if (!fallback && workspace) {
      fallback = binding
        ? (findInFocusScope(binding, rootSelector, isVisibleFocusTarget) ??
          visibleFocusWrapper(binding, id, undefined, modal))
        : findInDomScope(
            workspace,
            rootSelector,
            (candidate) =>
              isVisibleFocusTarget(candidate) &&
              closestInComposedTree(candidate, '.windease-workspace') === workspace,
          );
      if (fallback) takeCaret(fallback);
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
      return findInDomScope(search, `[data-node="${CSS.escape(candidate)}"]`, isVisibleFocusTarget);
    };
    const target = revealedFocusTarget(store, id, (candidate) => wrapperOf(candidate) !== null);
    if (target !== undefined) {
      cancel();
      store.focusNode(target);
      // A focus binding moves the caret itself, and a revealed root already holds it.
      if (binding || fallback || store.truth.focusedId !== target || !caretUnclaimed()) return;
      const wrapper = wrapperOf(target);
      if (wrapper) takeCaret(wrapper);
    } else if ((!workspace || fallback) && neverFocusable(store, id)) {
      cancel();
    }
  };
  const observer = view?.MutationObserver && new view.MutationObserver(retry);
  // A rule can show the pane without touching an element the observer follows.
  const sheets = watchStylesheets(doc, retry);
  releases.push(sheets.stop);
  view?.addEventListener('resize', retry);
  releases.push(() => view?.removeEventListener('resize', retry));
  if (binding) releases.push(watchFocusRoot(binding, store, cancel));
  if (cancelled) return;
  if (hold) releases.push(hold(cancel));
  track();
  releases.push(store.subscribe(() => queueMicrotask(retry)));
  retry();
}

function takeCaret(element: HTMLElement): void {
  if (!element.hasAttribute('tabindex')) element.tabIndex = -1;
  element.focus({ preventScroll: true });
}
