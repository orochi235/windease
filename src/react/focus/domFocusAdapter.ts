import { asNodeId, type FocusAdapter, type NodeId } from '../../index.js';
import { composedParent } from '../../view-dom.js';

export interface DomFocusAdapterOptions {
  root: { current: HTMLElement | null };
  /** Set while this adapter writes DOM focus, so the `focusin` it causes is
   *  ignored rather than fed back into the store. */
  applying: { current: boolean };
  canFocus: (id: NodeId) => boolean;
  speak: (text: string) => void;
}

/** Find the DOM wrapper for a node inside the bound subtree. */
export function focusWrapper(root: HTMLElement, id: NodeId): HTMLElement | null {
  // A cross-parent drop preview stamps a placeholder with the source id.
  return findInFocusScope(
    root,
    `[data-node="${CSS.escape(String(id))}"]:not([data-preview-source]:not([tabindex]))`,
  );
}

/** Search the light DOM first, then open shadow roots in this focus scope. */
export function findInFocusScope(root: HTMLElement, selector: string): HTMLElement | null {
  const HTMLElementHere = root.ownerDocument.defaultView?.HTMLElement;
  if (!HTMLElementHere) return null;
  const find = (scope: HTMLElement | ShadowRoot): HTMLElement | null => {
    for (const wrapper of scope.querySelectorAll(selector)) {
      if (wrapper instanceof HTMLElementHere && inFocusScope(root, wrapper)) return wrapper;
    }
    for (const host of scope.querySelectorAll('*')) {
      if (!host.shadowRoot || !inFocusScope(root, host)) continue;
      const wrapper = find(host.shadowRoot);
      if (wrapper) return wrapper;
    }
    return null;
  };
  return find(root) ?? (root.shadowRoot ? find(root.shadowRoot) : null);
}

export function closestInComposedTree(element: Element | null, selector: string): Element | null {
  for (let current = element; current?.matches; current = composedParent(current)) {
    if (current.matches(selector)) return current;
  }
  return null;
}

export function inFocusScope(root: HTMLElement, element: Element | null): element is Element {
  return closestInComposedTree(element, '.windease-focus-root') === root;
}

export function activeElementFor(root: HTMLElement): Element | null {
  const scope = root.getRootNode();
  let active =
    'activeElement' in scope
      ? (scope as Document | ShadowRoot).activeElement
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
      const wrapper = focusWrapper(el, id);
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
