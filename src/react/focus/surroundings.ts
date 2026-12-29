import { composedParent } from '../../view-dom.js';

export const CONTENTS = { attributes: true, childList: true, subtree: true };
export const AROUND = { attributes: true, childList: true };
const ATTRIBUTES = { attributes: true };

/** Ancestors and their child elements can change which CSS selectors match a shell. */
export function watchSurroundings(
  watched: Map<Node, MutationObserverInit>,
  element: Element,
): void {
  const add = (parent: Element | ShadowRoot) => {
    const previous = watched.get(parent);
    if (!previous || previous === ATTRIBUTES) watched.set(parent, AROUND);
    for (const sibling of parent.children)
      if (!watched.has(sibling)) watched.set(sibling, ATTRIBUTES);
  };
  for (let item: Element | null = element; item; item = composedParent(item)) {
    const parent = item.parentNode;
    if (parent && ('host' in parent || parent.nodeType === 1)) add(parent as Element | ShadowRoot);
    const composed = composedParent(item);
    if (composed && composed !== parent) add(composed);
  }
}
