import { asNodeId, type FocusAdapter, type NodeId } from '../../index.js';
import { composedContains, composedParent } from '../../view-dom.js';

export interface DomFocusAdapterOptions {
  root: { current: HTMLElement | null };
  /** Set while this adapter writes DOM focus, so the `focusin` it causes is
   *  ignored rather than fed back into the store. */
  applying: { current: boolean };
  canFocus: (id: NodeId) => boolean;
  wrapperOf?: (root: HTMLElement, id: NodeId) => HTMLElement | null;
  speak: (text: string) => void;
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
    accept,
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
  root: HTMLElement,
  selector: string,
  accept: (element: HTMLElement) => boolean = () => true,
  within: (element: Element) => boolean = () => true,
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
        const wrapper = find(element.shadowRoot);
        if (wrapper) return wrapper;
      }
      if (element.localName === 'slot' && 'assignedElements' in element) {
        for (const assigned of (element as HTMLSlotElement).assignedElements({ flatten: true })) {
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

export function isVisibleFocusTarget<T extends Element>(wrapper: T | null): wrapper is T {
  if (!wrapper || closestInComposedTree(wrapper, WITHHELD_ROOT)) return false;
  const view = wrapper.ownerDocument.defaultView;
  const visibility = view?.getComputedStyle(wrapper).visibility;
  if (visibility === 'hidden' || visibility === 'collapse') return false;
  let child: Element | null = null;
  for (let node: Element | null = wrapper; node; node = composedParent(node)) {
    const css = view?.getComputedStyle(node);
    const parent = node.parentElement;
    if (
      node.hasAttribute('inert') ||
      css?.display === 'none' ||
      (!child && css?.display === 'contents') ||
      (child && css?.contentVisibility === 'hidden') ||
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
    child = node;
  }
  return true;
}

export function visibleFocusWrapper(root: HTMLElement, id: NodeId): HTMLElement | null {
  let modal: Element | null = null;
  try {
    modal = closestInComposedTree(activeElementFor(root), ':modal');
  } catch {
    // Older DOM implementations do not support the native modal selector.
  }
  return focusWrapper(
    root,
    id,
    (wrapper) => isVisibleFocusTarget(wrapper) && (!modal || composedContains(modal, wrapper)),
  );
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

/** Focus inside nonfocusable nested panes belongs to its focusable ancestor. */
export function focusOwner(
  root: HTMLElement,
  element: Element | null,
  canFocus: (id: NodeId) => boolean,
): NodeId | null {
  if (!inFocusScope(root, element)) return null;
  let wrapper = closestInComposedTree(element, '[data-node]');
  while (wrapper && inFocusScope(root, wrapper)) {
    const raw = wrapper.getAttribute('data-node');
    if (raw !== null && canFocus(asNodeId(raw))) return asNodeId(raw);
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
  canFocus,
  wrapperOf = focusWrapper,
  speak,
}: DomFocusAdapterOptions): FocusAdapter {
  return {
    present(id: NodeId | null) {
      const el = root.current;
      if (!el) return;
      const active = activeElementFor(el);
      if (id === null) {
        if (
          active &&
          'blur' in active &&
          typeof active.blur === 'function' &&
          focusOwner(el, active, canFocus) !== null
        ) {
          active.blur();
        }
        return;
      }
      const wrapper = wrapperOf(el, id);
      if (!wrapper || focusOwner(el, active, canFocus) === id) return;
      applying.current = true;
      try {
        wrapper.focus();
      } finally {
        applying.current = false;
      }
    },
    announce: speak,
  };
}
