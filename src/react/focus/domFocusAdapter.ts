import { asNodeId, type FocusAdapter, type NodeId, type Store } from '../../index.js';
import { composedContains, composedParent, isNativeModal } from '../../view-dom.js';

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

const focusRoots = new WeakMap<Element, { store: Store; retire: Set<() => void> }>();

export function bindFocusRoot(root: Element, store: Store): () => void {
  const binding = { store, retire: new Set<() => void>() };
  focusRoots.set(root, binding);
  return () => {
    if (focusRoots.get(root) === binding) focusRoots.delete(root);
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
  const HTMLElementHere = root.ownerDocument.defaultView?.HTMLElement;
  if (!HTMLElementHere) return null;
  const visited = new Set<Element | ShadowRoot>();
  const find = (scope: Element | ShadowRoot): HTMLElement | null => {
    if (visited.has(scope)) return null;
    visited.add(scope);
    if (
      scope instanceof HTMLElementHere &&
      scope.matches(selector) &&
      within(scope) &&
      accept(scope)
    ) {
      return scope;
    }
    for (const wrapper of scope.querySelectorAll(selector)) {
      if (wrapper instanceof HTMLElementHere && within(wrapper) && accept(wrapper)) return wrapper;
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

export function openShadowAncestry(element: Element): Set<ShadowRoot> {
  const shadows = new Set<ShadowRoot>();
  for (let node: Element | null = element; node; node = composedParent(node)) {
    const tree = node.getRootNode();
    if ('host' in tree && (tree as ShadowRoot).mode === 'open') shadows.add(tree as ShadowRoot);
  }
  return shadows;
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
  const view = wrapper.ownerDocument.defaultView;
  let child: Element | null = null;
  let escapesInert = false;
  for (let node: Element | null = wrapper; node; node = composedParent(node)) {
    const css = view?.getComputedStyle(node);
    const parent = node.parentElement;
    if (
      (!escapesInert && node.hasAttribute('inert')) ||
      css?.display === 'none' ||
      ((child || descendants) && css?.contentVisibility === 'hidden') ||
      (parent?.shadowRoot && !node.assignedSlot) ||
      (parent?.localName === 'slot' &&
        'assignedNodes' in parent &&
        (parent as HTMLSlotElement).assignedNodes().length > 0) ||
      (child &&
        node.localName === 'details' &&
        !node.hasAttribute('open') &&
        node.querySelector(':scope > summary') !== child)
    ) {
      return false;
    }
    if (isNativeModal(node)) escapesInert = true;
    child = node;
  }
  return true;
}

const rememberedModals = new WeakMap<HTMLElement, Element>();

/** Resolve the modal even when it has no focused descendant. */
export function nativeModalFor(root: HTMLElement, active = activeElementFor(root)): Element | null {
  for (let node = active; node; node = composedParent(node)) {
    if (!isNativeModal(node)) continue;
    rememberedModals.set(root, node);
    return node;
  }
  const remembered = rememberedModals.get(root);
  if (remembered && isNativeModal(remembered)) return remembered;
  rememberedModals.delete(root);
  const selector = 'dialog:modal';
  let modal: Element | null;
  try {
    modal = root.ownerDocument.querySelector(selector);
    if (!modal) {
      for (const shadow of openShadowAncestry(root)) {
        modal = shadow.querySelector(selector);
        if (modal) break;
      }
    }
    modal ??= findInDomScope(root, selector);
  } catch {
    // Older DOM implementations do not support the native modal selector.
    return null;
  }
  if (modal) rememberedModals.set(root, modal);
  return modal;
}

export function hasFocusBox(element: HTMLElement): boolean {
  const box = element.getClientRects()[0];
  return !box || (box.width > 0 && box.height > 0);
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
    if (!isVisibleFocusTarget(wrapper) || (modal && !composedContains(modal, wrapper)))
      return false;
    return hasFocusBox(wrapper);
  });
}

export function inFocusScope(root: HTMLElement, element: Element | null): element is Element {
  return closestInComposedTree(element, '.windease-focus-root') === root;
}

export function activeElementFor(root: HTMLElement): Element | null {
  const scope = root.getRootNode();
  let active =
    'activeElement' in scope
      ? ((scope as Document | ShadowRoot).activeElement ?? root.ownerDocument.activeElement)
      : root.ownerDocument.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

// Standard HTML elements that can host an author shadow root. Autonomous
// custom elements can also host one.
const shadowHosts =
  /^(article|aside|blockquote|body|div|footer|h[1-6]|header|main|nav|p|section|span)$/;

export function isOpaqueFocusHost(target: Element | null): boolean {
  if (!target || target.shadowRoot || target.hasAttribute('data-node')) return false;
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
