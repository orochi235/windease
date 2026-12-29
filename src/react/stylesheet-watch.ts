import { composedParent } from '../view-dom.js';

import { CSS_VISIBILITY_EVENTS } from './focus/css-visibility-events.js';

const SHEET_ATTRIBUTES = ['media', 'href', 'rel', 'disabled', 'type', 'title'];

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

/** Whether an attribute holds something other than it did before the first of `records`. */
function changesAttribute(records: readonly MutationRecord[]): boolean {
  const seen = new Map<Node, Set<string>>();
  return records.some(({ target, attributeName, attributeNamespace, oldValue }) => {
    const names = seen.get(target) ?? new Set<string>();
    seen.set(target, names);
    const key = `${attributeNamespace ?? ''}|${attributeName}`;
    if (names.has(key)) return false;
    names.add(key);
    return (target as Element).getAttributeNS(attributeNamespace, attributeName!) !== oldValue;
  });
}

/** Watch style inputs in the document and in the shadow trees reached by the reader. */
export function watchStyleInputs(
  doc: Document,
  report: () => void,
  accepts: (record: MutationRecord) => boolean = () => true,
): StylesheetWatch & { settled(): void } {
  const view = doc.defaultView;
  const options = { attributes: true, attributeOldValue: true, childList: true, subtree: true };
  const reread = () => {
    changes?.takeRecords();
    report();
  };
  const hear = (records: MutationRecord[]) => {
    const heard = records.filter(accepts);
    if (
      heard.some((record) => record.type === 'childList') ||
      changesAttribute(heard.filter((record) => record.type === 'attributes'))
    )
      reread();
  };
  const changes = view?.MutationObserver && new view.MutationObserver(hear);
  const sheets = watchStylesheets(doc, reread);
  const watched = new Set<Document | ShadowRoot>();
  const listen = (tree: Document | ShadowRoot) => {
    watched.add(tree);
    changes?.observe(tree, options);
    tree.addEventListener('slotchange', reread, true);
    for (const type of CSS_VISIBILITY_EVENTS) tree.addEventListener(type, reread, true);
  };
  const unlisten = (tree: Document | ShadowRoot) => {
    tree.removeEventListener('slotchange', reread, true);
    for (const type of CSS_VISIBILITY_EVENTS) tree.removeEventListener(type, reread, true);
    watched.delete(tree);
  };
  listen(doc);
  view?.addEventListener('resize', reread);
  return {
    follow(trees) {
      const next = new Set(trees);
      let dropped = false;
      for (const tree of watched) {
        if (tree === doc || next.has(tree as ShadowRoot)) continue;
        unlisten(tree);
        dropped = true;
      }
      if (dropped) {
        // The reader follows trees as part of its read, so any pending changes
        // are already reflected in what it sees.
        changes?.disconnect();
        for (const tree of watched) changes?.observe(tree, options);
      }
      for (const tree of next) if (!watched.has(tree)) listen(tree);
      sheets.follow(next);
    },
    settled() {
      changes?.takeRecords();
    },
    stop() {
      changes?.disconnect();
      sheets.stop();
      view?.removeEventListener('resize', reread);
      for (const tree of watched) unlisten(tree);
    },
  };
}

/**
 * Report stylesheet, viewport, and DOM changes that can affect the computed style
 * of `el`. Like watchStylesheets, this cannot observe CSSOM changes. For
 * elements off the ancestor line, ignore inline styles and changes inside
 * `el`: the reader's ResizeObserver handles their effects on box sizes.
 * `ownStyle: false` also leaves out the inline style of `el` itself.
 */
export function watchComputedStyle(
  el: Element,
  report: () => void,
  { ownStyle = true }: { ownStyle?: boolean } = {},
): { settled(): void; stop(): void } {
  const ancestors = new Set<Element>();
  const sync = () => {
    ancestors.clear();
    const trees = new Set<ShadowRoot>();
    for (let node: Element | null = el; node; node = composedParent(node)) {
      ancestors.add(node);
      const root = node.getRootNode();
      if ('host' in root) trees.add(root as ShadowRoot);
    }
    watch.follow(trees);
  };
  const watch = watchStyleInputs(
    el.ownerDocument,
    () => {
      sync();
      report();
    },
    ({ target, attributeName }) => {
      if (target === el) return ownStyle || attributeName !== 'style';
      if (ancestors.has(target as Element)) return true;
      return attributeName !== 'style' && !el.contains(target);
    },
  );
  sync();
  return watch;
}
