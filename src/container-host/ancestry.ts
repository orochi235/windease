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
 * Watch ancestor attributes, child lists and slot assignments. Call `refresh`
 * when the mutation observer or `slotsChanged` fires. `follow` runs for each
 * new set of ancestors, after `observer` has let go of everything, so whatever
 * else it watches is observed there.
 */
export function createAncestryWatch(
  el: Element,
  observer: MutationObserver | null | undefined,
  slotsChanged: () => void,
  follow: (ancestors: readonly Node[], document: Document | undefined) => void,
  attributes: 'all' | 'position' = 'position',
): AncestryWatch {
  let nodes: Node[] | undefined;
  let document: Document | undefined;
  let roots: ShadowRoot[] = [];
  const disconnect = () => {
    observer?.disconnect();
    for (const root of roots) root.removeEventListener('slotchange', slotsChanged);
    roots = [];
    nodes = undefined;
    document = undefined;
  };
  const refresh = () => {
    const next = ancestryOf(el);
    const owner = el.ownerDocument as Document | undefined;
    if (
      document === owner &&
      nodes?.length === next.length &&
      nodes.every((node, i) => node === next[i])
    )
      return;
    disconnect();
    nodes = next;
    document = owner;
    for (const node of next) {
      observer?.observe(node, {
        childList: true,
        attributes: true,
        ...(attributes === 'position' ? { attributeFilter: ['class', 'style', 'slot'] } : {}),
      });
      // A slot that is no ancestor yet can take the element, by its name or its position.
      const root = (node as Element).shadowRoot;
      if (!root) continue;
      root.addEventListener('slotchange', slotsChanged);
      roots.push(root);
    }
    follow(next, owner);
  };
  return { refresh, disconnect };
}

/** Listen for scrolls on a surface and in its composed ancestry, including shadow trees. */
export function surfaceScrollListeners(el: Element, read: (scroller: Node) => void) {
  // An element stand-in outside any document still reports its own scrolls.
  let document: Document | undefined;
  const roots = new Set<Document | ShadowRoot>();
  const ancestors = new Set<Node>();
  const scroll = (event: Event) => {
    const target = (event.composedPath()[0] ?? event.target) as Node;
    if (target === document || ancestors.has(target)) read(target);
  };
  const own = () => read(el);
  const clear = () => {
    for (const root of roots) root.removeEventListener('scroll', scroll, true);
    roots.clear();
    ancestors.clear();
    document = undefined;
  };
  el.addEventListener('scroll', own, { passive: true });
  return {
    follow(nodes: readonly Node[], owner: Document | undefined) {
      clear();
      document = owner;
      if (owner) roots.add(owner);
      for (const node of nodes) {
        if (node.nodeType === 11) roots.add(node as ShadowRoot);
        else if (node !== el) ancestors.add(node);
      }
      for (const root of roots)
        root.addEventListener('scroll', scroll, { capture: true, passive: true });
    },
    clear,
    stop() {
      clear();
      el.removeEventListener('scroll', own);
    },
  };
}
