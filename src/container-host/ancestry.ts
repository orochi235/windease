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

const STYLE_DEPENDENCIES: MutationObserverInit = {
  attributes: true,
  childList: true,
  characterData: true,
  subtree: true,
};

type StyleListener = (records: readonly MutationRecord[]) => void;

const styleWatches = new WeakMap<Document, ReturnType<typeof documentStyleWatch>>();

function documentStyleWatch(document: Document) {
  const Observer = document.defaultView?.MutationObserver;
  const listeners = new Map<StyleListener, readonly ShadowRoot[]>();
  const roots = new Set<ShadowRoot>();
  let pending: MutationRecord[] = [];
  const report = (records: MutationRecord[]) => {
    if (records.length) {
      for (const listener of listeners.keys()) listener(records);
    }
  };
  const observer = Observer && new Observer(report);
  const enqueue = (records: MutationRecord[]) => {
    if (!records.length) return;
    if (!pending.length) {
      queueMicrotask(() => {
        const batch = pending;
        pending = [];
        report(batch);
      });
    }
    for (const record of records) pending.push(record);
  };
  const addRoot = (root: ShadowRoot) => {
    if (roots.has(root)) return;
    roots.add(root);
    observer?.observe(root, STYLE_DEPENDENCIES);
  };
  observer?.observe(document, STYLE_DEPENDENCIES);
  return {
    follow(listener: StyleListener, next: readonly ShadowRoot[]) {
      const before = listeners.get(listener);
      listeners.set(listener, next);
      if (before?.some((root) => !next.includes(root))) this.trim();
      else for (const root of next) addRoot(root);
    },
    forget(listener: StyleListener) {
      if (!listeners.delete(listener)) return;
      if (listeners.size) {
        if (roots.size) this.trim();
      } else {
        observer?.disconnect();
        styleWatches.delete(document);
      }
    },
    trim() {
      const wanted = new Set<ShadowRoot>();
      for (const trees of listeners.values()) for (const root of trees) wanted.add(root);
      if ([...roots].some((root) => !wanted.has(root))) {
        enqueue(observer?.takeRecords() ?? []);
        observer?.disconnect();
        observer?.observe(document, STYLE_DEPENDENCIES);
        roots.clear();
      }
      for (const root of wanted) addRoot(root);
    },
    drain(probe?: Element) {
      const records = observer?.takeRecords();
      if (!records?.length) return;
      enqueue(
        probe
          ? records.filter((record) => record.target !== probe || record.attributeName !== 'style')
          : records,
      );
    },
  };
}

/** Share the document's selector and text invalidation between its measurement bindings. */
export function watchStyleDependencies(listener: StyleListener) {
  let watch: ReturnType<typeof documentStyleWatch> | undefined;
  return {
    follow(ancestors: readonly Node[], document: Document | undefined) {
      let next = document && styleWatches.get(document);
      if (document?.nodeType === 9 && document.defaultView && !next) {
        next = documentStyleWatch(document);
        styleWatches.set(document, next);
      }
      if (watch !== next) {
        watch?.forget(listener);
        watch = next;
      }
      watch?.follow(
        listener,
        ancestors.filter((node): node is ShadowRoot => node.nodeType === 11 && 'host' in node),
      );
    },
    stop() {
      watch?.forget(listener);
      watch = undefined;
    },
  };
}

/** Preserve other pending changes but drop the style writes of a completed synchronous probe. */
export function drainStyleDependencies(document: Document, probe?: Element): void {
  styleWatches.get(document)?.drain(probe);
}
