import type { FocusAdapter, NodeId } from '../../index.js';

export interface DomFocusAdapterOptions {
  root: { current: HTMLElement | null };
  /** Set while this adapter writes DOM focus, so the `focusin` it causes is
   *  ignored rather than fed back into the store. */
  applying: { current: boolean };
  speak: (text: string) => void;
}

/** Find the DOM wrapper for a node inside the bound subtree. */
export function focusWrapper(root: HTMLElement, id: NodeId): HTMLElement | null {
  // A cross-parent drop preview stamps a placeholder with the source id.
  const wrapper = root.querySelector(
    `[data-node="${CSS.escape(String(id))}"]:not([data-preview-source]:not([tabindex]))`,
  );
  const HTMLElementHere = root.ownerDocument.defaultView?.HTMLElement;
  return HTMLElementHere && wrapper instanceof HTMLElementHere ? wrapper : null;
}

export function activeElementFor(root: HTMLElement): Element | null {
  const scope = root.getRootNode();
  return 'activeElement' in scope
    ? (scope as Document | ShadowRoot).activeElement
    : root.ownerDocument.activeElement;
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
  speak,
}: DomFocusAdapterOptions): FocusAdapter {
  return {
    present(id: NodeId | null) {
      const el = root.current;
      if (!el) return;
      const HTMLElementHere = el.ownerDocument.defaultView?.HTMLElement;
      const active = activeElementFor(el);
      if (id === null) {
        if (
          HTMLElementHere &&
          active instanceof HTMLElementHere &&
          el.contains(active) &&
          active.closest('[data-node]')
        ) {
          active.blur();
        }
        return;
      }
      const wrapper = focusWrapper(el, id);
      if (!wrapper || active?.closest('[data-node]') === wrapper) return;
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
