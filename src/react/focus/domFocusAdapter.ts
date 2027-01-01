import { asNodeId, type FocusAdapter, type NodeId, type Store } from '../../index.js';
import {
  composedContains,
  composedParent,
  isElement,
  isHTMLElement,
  isNativeModal,
  nativeModalAt,
  renderedBranch,
} from '../../view-dom.js';

export interface DomFocusAdapterOptions {
  root: { current: HTMLElement | null };
  /** Set while this adapter writes DOM focus, so the `focusin` it causes is
   *  ignored rather than fed back into the store. */
  applying: { current: boolean };
  applyingTarget?: { current: Element | null };
  caretOwner?: { current: NodeId | null };
  canFocus: (id: NodeId) => boolean;
  wrapperOf?: (root: HTMLElement, id: NodeId) => HTMLElement | null;
  speak: (text: string) => void;
}

const focusRoots = new WeakMap<
  Element,
  { store: Store; retire: Set<() => void>; shadows: Set<ShadowRoot> }
>();
const closedRoots = new WeakMap<Element, { tree: ShadowRoot; bindings: number }>();

function releaseShadow(tree: ShadowRoot) {
  const held = closedRoots.get(tree.host);
  if (held && --held.bindings === 0) closedRoots.delete(tree.host);
}

export function followFocusRoot(root: Element): void {
  const binding = focusRoots.get(root);
  if (!binding) return;
  const next = new Set<ShadowRoot>();
  for (
    let tree = root.getRootNode();
    'host' in tree;
    tree = (tree as ShadowRoot).host.getRootNode()
  ) {
    const shadow = tree as ShadowRoot;
    if (shadow.mode === 'closed') next.add(shadow);
  }
  for (const tree of binding.shadows) if (!next.has(tree)) releaseShadow(tree);
  for (const tree of next) {
    if (binding.shadows.has(tree)) continue;
    const held = closedRoots.get(tree.host);
    if (held) held.bindings++;
    else closedRoots.set(tree.host, { tree, bindings: 1 });
  }
  binding.shadows = next;
}

export function bindFocusRoot(root: Element, store: Store): () => void {
  const binding = { store, retire: new Set<() => void>(), shadows: new Set<ShadowRoot>() };
  focusRoots.set(root, binding);
  followFocusRoot(root);
  return () => {
    if (focusRoots.get(root) === binding) focusRoots.delete(root);
    for (const tree of binding.shadows) releaseShadow(tree);
    for (const cancel of binding.retire) cancel();
  };
}

const renderers = new WeakMap<Element, Store>();

/** Record which store's renderer drew a pane or container element. */
export function markRenderer(element: Element, store: Store): void {
  if (renderers.get(element) !== store) renderers.set(element, store);
}

/** Two stores can use one node id, so `data-node` alone does not say whose pane it is. */
export function isRenderedFor(store: Store, element: Element): boolean {
  for (let item: Element | null = element; item; item = composedParent(item)) {
    const owner = renderers.get(item) ?? focusRoots.get(item)?.store;
    if (owner) return owner === store;
  }
  return true;
}

export function isFocusRootFor(root: Element, store: Store): boolean {
  return focusRoots.get(root)?.store === store;
}

export function watchFocusRoot(root: Element, store: Store, cancel: () => void): () => void {
  const binding = focusRoots.get(root);
  if (binding?.store !== store) {
    cancel();
    return () => {};
  }
  binding.retire.add(cancel);
  return () => binding.retire.delete(cancel);
}

/** Find the DOM wrapper for a node inside the bound subtree. */
export function focusWrapper(
  root: HTMLElement,
  id: NodeId,
  accept?: (element: HTMLElement) => boolean,
): HTMLElement | null {
  // A cross-parent drop preview stamps a placeholder with the source id.
  return findInFocusScope(
    root,
    `[data-node="${CSS.escape(String(id))}"]:not([data-preview-source]:not([tabindex]))`,
    (element) => {
      const store = focusRoots.get(root)?.store;
      return (!store || isRenderedFor(store, element)) && (!accept || accept(element));
    },
  );
}

/** Search the light DOM and open shadow roots, including their assigned elements. */
export function findInFocusScope(
  root: HTMLElement,
  selector: string,
  accept?: (element: HTMLElement) => boolean,
): HTMLElement | null {
  return findInDomScope(root, selector, accept, (element) => inFocusScope(root, element));
}

export function findInDomScope(
  root: Element,
  selector: string,
  accept: (element: HTMLElement) => boolean = () => true,
  within: (element: Element) => boolean = () => true,
  boundaries?: Set<Node>,
): HTMLElement | null {
  const visited = new Set<Element | ShadowRoot>();
  const find = (scope: Element | ShadowRoot): HTMLElement | null => {
    if (visited.has(scope)) return null;
    visited.add(scope);
    if (isHTMLElement(scope) && scope.matches(selector) && within(scope) && accept(scope)) {
      return scope;
    }
    for (const wrapper of scope.querySelectorAll(selector)) {
      if (isHTMLElement(wrapper) && within(wrapper) && accept(wrapper)) return wrapper;
    }
    const findComposedChildren = (element: Element): HTMLElement | null => {
      if (!within(element)) return null;
      if (element.shadowRoot) {
        boundaries?.add(element.shadowRoot);
        const wrapper = find(element.shadowRoot);
        if (wrapper) return wrapper;
      }
      if (element.localName === 'slot' && 'assignedElements' in element) {
        for (const assigned of (element as HTMLSlotElement).assignedElements({ flatten: true })) {
          boundaries?.add(assigned);
          const wrapper = find(assigned);
          if (wrapper) return wrapper;
        }
      }
      return null;
    };
    if ('matches' in scope) {
      const wrapper = findComposedChildren(scope);
      if (wrapper) return wrapper;
    }
    for (const element of scope.querySelectorAll('*')) {
      const wrapper = findComposedChildren(element);
      if (wrapper) return wrapper;
    }
    return null;
  };
  return find(root);
}

export function closestInComposedTree(element: Element | null, selector: string): Element | null {
  for (let current = element; current?.matches; current = composedParent(current)) {
    if (current.matches(selector)) return current;
  }
  return null;
}

export function shadowAncestry(element: Element, openOnly = false): Set<ShadowRoot> {
  const shadows = new Set<ShadowRoot>();
  for (let node: Element | null = element; node; node = composedParent(node)) {
    const tree = node.getRootNode();
    if ('host' in tree && (!openOnly || (tree as ShadowRoot).mode === 'open'))
      shadows.add(tree as ShadowRoot);
  }
  return shadows;
}

export function openShadowAncestry(element: Element): Set<ShadowRoot> {
  return shadowAncestry(element, true);
}

export const WITHHELD_ROOT = '[data-workspace-state="hidden"], [data-workspace-state="withheld"]';

export function isVisibleFocusTarget<T extends Element>(
  wrapper: T | null,
  allowContents = false,
): wrapper is T {
  if (!wrapper) return false;
  const style = wrapper.ownerDocument.defaultView?.getComputedStyle(wrapper);
  return (
    style?.visibility !== 'hidden' &&
    style?.visibility !== 'collapse' &&
    (allowContents || style?.display !== 'contents') &&
    renderableBranch(wrapper, false)
  );
}

/** Eligibility rules inherited by a branch, even when a descendant overrides visibility. */
export function canRenderFocusDescendants<T extends Element>(wrapper: T | null): wrapper is T {
  return wrapper !== null && renderableBranch(wrapper, true);
}

function renderableBranch(wrapper: Element, descendants: boolean): boolean {
  if (closestInComposedTree(wrapper, WITHHELD_ROOT)) return false;
  return renderedBranch(wrapper, undefined, descendants, true);
}

const rememberedModals = new WeakMap<HTMLElement, Element>();

/** Resolve the modal even when it has no focused descendant. */
export function nativeModalFor(
  root: HTMLElement,
  active = activeElementFor(root),
  observed?: Set<Element>,
): Element | null {
  let activeModal: Element | null = null;
  for (let node = active; node; node = composedParent(node)) {
    if (!isNativeModal(node)) continue;
    activeModal = node;
    rememberedModals.set(root, node);
    if (!observed) return node;
    break;
  }
  const doc = root.ownerDocument;
  const candidates = observed ?? new Set<Element>();
  const remembered = rememberedModals.get(root);
  if (remembered?.ownerDocument === doc && isNativeModal(remembered)) candidates.add(remembered);
  const selector = 'dialog[open]';
  const collect = (dialog: Element) => {
    if (isNativeModal(dialog)) candidates.add(dialog);
  };
  doc.querySelectorAll(selector).forEach(collect);
  for (
    let tree = root.getRootNode();
    'host' in tree;
    tree = (tree as ShadowRoot).host.getRootNode()
  ) {
    (tree as ShadowRoot).querySelectorAll(selector).forEach(collect);
  }
  findInDomScope(root, selector, (dialog) => {
    collect(dialog);
    return false;
  });
  if (activeModal) return activeModal;
  let last: Element | null = null;
  for (const dialog of candidates) last = dialog;
  if (candidates.size > 1) {
    const view = doc.defaultView;
    if (view) {
      for (const [x, y] of [
        [0.5, 0.5],
        [0.1, 0.1],
        [0.9, 0.9],
        [0.1, 0.9],
        [0.9, 0.1],
      ]) {
        const hit = nativeModalAt(
          doc,
          x! * view.innerWidth,
          y! * view.innerHeight,
          (host) => closedRoots.get(host)?.tree,
        );
        if (hit && candidates.has(hit)) {
          rememberedModals.set(root, hit);
          return hit;
        }
      }
    }
    if (remembered && candidates.has(remembered)) return remembered;
  }
  if (last) rememberedModals.set(root, last);
  else rememberedModals.delete(root);
  return last;
}

export function hasFocusBox(element: HTMLElement): boolean {
  const boxes = element.getClientRects();
  if (boxes.length === 0) return true;
  for (const box of boxes) if (box.width > 0 && box.height > 0) return true;
  return false;
}

export function isVisibleCaretTarget(element: HTMLElement): boolean {
  return isVisibleFocusTarget(element) && hasFocusBox(element);
}

export function visibleFocusWrapper(
  root: HTMLElement,
  id: NodeId,
  within?: Element,
  modal = nativeModalFor(root),
  accept?: (element: HTMLElement) => boolean,
): HTMLElement | null {
  return focusWrapper(root, id, (wrapper) => {
    if ((within && !composedContains(wrapper, within)) || (accept && !accept(wrapper)))
      return false;
    return (!modal || composedContains(modal, wrapper)) && isVisibleCaretTarget(wrapper);
  });
}

export function inFocusScope(root: HTMLElement, element: Element | null): element is Element {
  return closestInComposedTree(element, '.windease-focus-root') === root;
}

export function activeElementFor(root: HTMLElement): Element | null {
  const scope = root.getRootNode();
  const active =
    'activeElement' in scope
      ? ((scope as Document | ShadowRoot).activeElement ?? root.ownerDocument.activeElement)
      : root.ownerDocument.activeElement;
  return resolveFocusTarget(active);
}

/** Follow a retargeted event into a shadow tree whose active element we can read. */
export function resolveFocusTarget(target: EventTarget | null | undefined): Element | null {
  if (!isElement(target)) return null;
  let active: Element = target;
  for (;;) {
    const tree = active.shadowRoot ?? closedRoots.get(active)?.tree;
    if (!tree?.activeElement || tree.activeElement === active) return active;
    active = tree.activeElement;
  }
}

export function blurredFocusTarget(target: EventTarget | undefined, last: Element | null) {
  if (!isElement(target)) return null;
  if (last && (target.shadowRoot || closedRoots.has(target)) && composedContains(target, last))
    return last;
  return target;
}

// Standard HTML elements that can host an author shadow root. Autonomous
// custom elements can also host one.
const shadowHosts =
  /^(article|aside|blockquote|body|div|footer|h[1-6]|header|main|nav|p|section|span)$/;

export function focusWrapperId(root: HTMLElement, target: Element | null): NodeId | null {
  if (!target || !inFocusScope(root, target)) return null;
  const raw = target.getAttribute('data-node');
  if (raw === null || target.matches('[data-preview-source]:not([tabindex])')) return null;
  const id = asNodeId(raw);
  const store = focusRoots.get(root)?.store;
  if (!store?.truth.getNode(id) || !isRenderedFor(store, target)) return null;
  for (
    let ancestor = composedParent(target);
    ancestor && ancestor !== root;
    ancestor = composedParent(ancestor)
  ) {
    if (ancestor.getAttribute('data-node') === raw && isRenderedFor(store, ancestor)) return null;
  }
  return id;
}

export function isOpaqueFocusHost(root: HTMLElement, target: Element | null): boolean {
  if (!target || target.shadowRoot || focusWrapperId(root, target) !== null) return false;
  const { localName } = target;
  return localName.includes('-') || shadowHosts.test(localName);
}

/** Whether the wrapping element delegated its focus into its open shadow tree. */
export function delegatesFocusTo(wrapper: Element, target: Element | null): boolean {
  const shadow = wrapper.shadowRoot;
  const active = shadow?.delegatesFocus ? shadow.activeElement : null;
  return active !== null && target !== null && composedContains(active, target);
}

/** Focus inside nonfocusable nested panes belongs to its focusable ancestor. */
export function focusOwner(
  root: HTMLElement,
  element: Element | null,
  canFocus: (id: NodeId) => boolean,
): NodeId | null {
  if (!inFocusScope(root, element)) return null;
  const store = focusRoots.get(root)?.store;
  let wrapper = closestInComposedTree(element, '[data-node]');
  while (wrapper && inFocusScope(root, wrapper)) {
    const raw = wrapper.getAttribute('data-node');
    if (raw !== null && (!store || isRenderedFor(store, wrapper)) && canFocus(asNodeId(raw)))
      return asNodeId(raw);
    wrapper = closestInComposedTree(composedParent(wrapper), '[data-node]');
  }
  return null;
}

/**
 * The DOM implementation of `FocusAdapter`: moves the caret onto the wrapper
 * carrying `data-node`, and hands announcements to a live region the caller
 * renders. A canvas host writes its own — draw a ring, push to its own live
 * region — and the rest of the focus stack is unchanged.
 */
export function createDomFocusAdapter({
  root,
  applying,
  applyingTarget,
  caretOwner,
  canFocus,
  wrapperOf = focusWrapper,
  speak,
}: DomFocusAdapterOptions): FocusAdapter {
  let lastPresented: NodeId | null = null;
  return {
    present(id: NodeId | null) {
      const el = root.current;
      if (!el) return;
      const active = activeElementFor(el);
      const previous = lastPresented;
      lastPresented = id;
      if (id === null) {
        if (!active || !('blur' in active) || typeof active.blur !== 'function') return;
        const owner = focusOwner(
          el,
          active,
          (candidate) =>
            candidate === previous || candidate === caretOwner?.current || canFocus(candidate),
        );
        if (owner === null) return;
        active.blur();
        if (activeElementFor(el) !== active) return;
        // Focus may be retargeted to the host of an opaque editor. Move it to a
        // visible surface we can blur while suppressing the resulting focusin.
        const wrapper = wrapperOf(el, owner);
        const prior = applying.current;
        const priorTarget = applyingTarget?.current ?? null;
        applying.current = true;
        try {
          if (wrapper && wrapper !== active) {
            if (applyingTarget) applyingTarget.current = wrapper;
            wrapper.focus({ preventScroll: true });
            const focused = activeElementFor(el);
            if (
              focused !== active &&
              focused &&
              composedContains(wrapper, focused) &&
              'blur' in focused &&
              typeof focused.blur === 'function'
            )
              focused.blur();
          }
          if (activeElementFor(el) === active) {
            if (applyingTarget) applyingTarget.current = el;
            const tabIndex = el.getAttribute('tabindex');
            el.tabIndex = -1;
            try {
              el.focus({ preventScroll: true });
              if (activeElementFor(el) === el) el.blur();
            } finally {
              if (tabIndex === null) el.removeAttribute('tabindex');
              else el.setAttribute('tabindex', tabIndex);
            }
          }
        } finally {
          applying.current = prior;
          if (applyingTarget) applyingTarget.current = priorTarget;
        }
        return;
      }
      const wrapper = wrapperOf(el, id);
      if (!wrapper || delegatesFocusTo(wrapper, active) || focusOwner(el, active, canFocus) === id)
        return;
      const prior = applying.current;
      const priorTarget = applyingTarget?.current ?? null;
      applying.current = true;
      if (applyingTarget) applyingTarget.current = wrapper;
      try {
        wrapper.focus();
      } finally {
        applying.current = prior;
        if (applyingTarget) applyingTarget.current = priorTarget;
      }
    },
    announce: speak,
  };
}
