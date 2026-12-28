import { composedParent } from '../view-dom.js';

const SHEET_ATTRIBUTES = ['media', 'href', 'rel', 'disabled', 'type'];

function isStylesheet(node: Node | null): boolean {
  const name = (node as Element | null)?.localName;
  return name === 'style' || name === 'link';
}

function carriesStylesheet(node: Node): boolean {
  return (
    isStylesheet(node) || (node.nodeType === 1 && !!(node as Element).querySelector('style, link'))
  );
}

function changesStylesheet(record: MutationRecord): boolean {
  if (record.type === 'characterData') return isStylesheet(record.target.parentNode);
  if (isStylesheet(record.target)) return true;
  return (
    record.type === 'childList' &&
    (Array.from(record.addedNodes).some(carriesStylesheet) ||
      Array.from(record.removedNodes).some(carriesStylesheet))
  );
}

export interface StylesheetWatch {
  /** Watch exactly these shadow trees, besides the document. */
  follow(trees: Iterable<ShadowRoot>): void;
  stop(): void;
}

const STYLESHEETS: MutationObserverInit = {
  childList: true,
  subtree: true,
  characterData: true,
  attributeFilter: SHEET_ATTRIBUTES,
};

/**
 * Report `<style>` and `<link>` elements added, removed, edited or loaded anywhere
 * in the document's light tree and in the followed shadow trees. The DOM announces
 * no change to `adoptedStyleSheets` or to rules written through the CSSOM.
 */
export function watchStylesheets(doc: Document, report: () => void): StylesheetWatch {
  const Observer = doc.defaultView?.MutationObserver;
  const hear = (records: MutationRecord[]) => {
    if (records.some(changesStylesheet)) report();
  };
  const changes = Observer && new Observer(hear);
  const onLoad = (event: Event) => {
    if (isStylesheet(event.target as Node | null)) report();
  };
  const watched = new Set<Node>();
  let stopped = false;
  const watch = (tree: Node) => {
    watched.add(tree);
    tree.addEventListener('load', onLoad, true);
    changes?.observe(tree, STYLESHEETS);
  };
  watch(doc);
  return {
    follow(trees) {
      const next = new Set<Node>(trees).add(doc);
      const left = [...watched].filter((tree) => !next.has(tree));
      if (left.length > 0) {
        // An observer lets go of one tree only by letting go of all of them, and
        // drops the edits it has yet to report.
        const pending = changes?.takeRecords() ?? [];
        changes?.disconnect();
        for (const tree of left) {
          tree.removeEventListener('load', onLoad, true);
          watched.delete(tree);
        }
        for (const tree of watched) changes?.observe(tree, STYLESHEETS);
        if (pending.length > 0) {
          queueMicrotask(() => {
            if (!stopped) hear(pending);
          });
        }
      }
      for (const tree of next) if (!watched.has(tree)) watch(tree);
    },
    stop() {
      stopped = true;
      changes?.disconnect();
      for (const tree of watched) tree.removeEventListener('load', onLoad, true);
      watched.clear();
    },
  };
}

/**
 * Report whatever can change the computed style of `el`: an attribute of it or of
 * an ancestor, a stylesheet that reaches one of them, or the window's size.
 * `ownStyle: false` leaves out the inline style of `el`, for a caller that writes it.
 */
export function watchComputedStyle(
  el: Element,
  report: () => void,
  { ownStyle = true }: { ownStyle?: boolean } = {},
): { settled(): void; stop(): void } {
  const doc = el.ownerDocument;
  const view = doc.defaultView;
  const hear = (records: MutationRecord[]) => {
    if (ownStyle || records.some((r) => r.target !== el || r.attributeName !== 'style')) report();
  };
  const attributes = view?.MutationObserver && new view.MutationObserver(hear);
  const trees = new Set<ShadowRoot>();
  for (let node: Element | null = el; node; node = composedParent(node)) {
    attributes?.observe(node, { attributes: true });
    const root = node.getRootNode();
    if ('host' in root) trees.add(root as ShadowRoot);
  }
  const sheets = watchStylesheets(doc, report);
  sheets.follow(trees);
  view?.addEventListener('resize', report);
  return {
    /** Forget the attribute changes made so far, which the caller has just read. */
    settled() {
      attributes?.takeRecords();
    },
    stop() {
      attributes?.disconnect();
      sheets.stop();
      view?.removeEventListener('resize', report);
    },
  };
}
