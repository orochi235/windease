import { composedParent } from '../view-dom.js';

/** Follows the nodes above one element in the composed tree. */
export interface AncestryWatch {
  /** Read the ancestors again, and watch the new ones if they changed. */
  refresh(): void;
  disconnect(): void;
}

/** Every node above `el` in the composed tree, with the light parents of slotted ones. */
function ancestryOf(el: Element): Node[] {
  const nodes = new Set<Node>();
  for (let item: Element | null = el; item; item = composedParent(item)) {
    if (item !== el) nodes.add(item);
    if (item.parentNode) nodes.add(item.parentNode);
  }
  return [...nodes];
}

/**
 * Watch what is above `el`: the class, style and slot of each ancestor, and the
 * child lists and slot assignments that decide which ancestors those are.
 * `observer` reports the first three to its own callback, which must call
 * `refresh`; `slotsChanged` hears the last, and must too. `follow` runs for each
 * new set of ancestors, after `observer` has let go of everything, so whatever
 * else it watches is observed there.
 */
export function createAncestryWatch(
  el: Element,
  observer: MutationObserver | null | undefined,
  slotsChanged: () => void,
  follow: (ancestors: readonly Node[]) => void,
): AncestryWatch {
  let nodes: Node[] | undefined;
  let roots: ShadowRoot[] = [];
  const disconnect = () => {
    observer?.disconnect();
    for (const root of roots) root.removeEventListener('slotchange', slotsChanged);
    roots = [];
    nodes = undefined;
  };
  const refresh = () => {
    const next = ancestryOf(el);
    if (nodes?.length === next.length && nodes.every((node, i) => node === next[i])) return;
    disconnect();
    nodes = next;
    for (const node of next) {
      observer?.observe(node, {
        childList: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'slot'],
      });
      // A slot that is no ancestor yet can take the element, by its name or its position.
      const root = (node as Element).shadowRoot;
      if (!root) continue;
      root.addEventListener('slotchange', slotsChanged);
      roots.push(root);
    }
    follow(next);
  };
  return { refresh, disconnect };
}
