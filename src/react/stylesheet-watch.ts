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

export const STYLE_INTERACTION_EVENTS = [
  'focusin',
  'focusout',
  'pointerover',
  'pointerout',
] as const;
export const STYLE_STATE_EVENTS = [
  ...STYLE_INTERACTION_EVENTS,
  'input',
  'change',
  'reset',
  'toggle',
];
export const FRAME_ATTRIBUTES: ReadonlySet<string> = new Set([
  'style',
  'aria-valuenow',
  'aria-valuetext',
]);
export const STYLE_PRESS_EVENTS = ['pointerdown', 'pointerup', 'pointercancel'] as const;

/** Watch style inputs in the document and in the shadow trees reached by the reader. */
export function watchStyleInputs(
  doc: Document,
  report: (topologyChanged: boolean) => void,
  accepts: (record: MutationRecord) => boolean = () => true,
  stateEvents: readonly string[] = [],
  deferredEvents: readonly string[] = [],
  deferMutation?: (record: MutationRecord) => boolean,
  watchViewport = true,
): StylesheetWatch & { settled(): void } {
  const view = doc.defaultView;
  const options = {
    attributes: true,
    attributeOldValue: true,
    childList: true,
    characterData: true,
    subtree: true,
  };
  const read = (topologyChanged = false) => {
    changes?.takeRecords();
    report(topologyChanged);
  };
  const hear = (records: MutationRecord[]) => {
    let topologyChanged = false;
    let stylesheetChanged = false;
    let textChanged = false;
    let attributes: MutationRecord[] | undefined;
    let deferred = true;
    for (const record of records) {
      if (
        (record.type !== 'attributes' ||
          (record.attributeName && SHEET_ATTRIBUTES.includes(record.attributeName))) &&
        changesStylesheet(record)
      )
        stylesheetChanged = true;
      if (!accepts(record)) continue;
      if (!deferMutation?.(record)) deferred = false;
      if (record.type === 'childList') topologyChanged = true;
      if (record.type === 'characterData') textChanged = true;
      if (record.type === 'attributes') {
        attributes ??= [];
        attributes.push(record);
        if (record.attributeName === 'slot' || record.attributeName === 'name')
          topologyChanged = true;
      }
    }
    if (
      topologyChanged ||
      stylesheetChanged ||
      textChanged ||
      (attributes && changesAttribute(attributes))
    ) {
      if (deferred && !stylesheetChanged) schedule(topologyChanged);
      else read(topologyChanged);
    }
  };
  const changes = view?.MutationObserver && new view.MutationObserver(hear);
  const onEffect = () => hearPending(false);
  const onSlot = () => hearPending(true);
  const onLoad = (event: Event) => {
    if (isStylesheet(event.target as Node | null)) hearPending(false);
  };
  const hearPending = (topologyChanged: boolean) => {
    const pending = changes?.takeRecords();
    const mayChangeTopology = pending?.some(
      (record) =>
        record.type === 'childList' ||
        record.attributeName === 'slot' ||
        record.attributeName === 'name',
    );
    read(topologyChanged || mayChangeTopology === true);
  };
  // Default actions and the browser's interaction state settle after dispatch.
  let frame: number | undefined;
  let pendingTopology = false;
  const schedule = (topologyChanged: boolean) => {
    pendingTopology ||= topologyChanged;
    if (frame !== undefined) return;
    const flush = () => {
      frame = undefined;
      const topology = pendingTopology;
      pendingTopology = false;
      hearPending(topology);
    };
    frame = view?.requestAnimationFrame(flush);
    if (frame === undefined) flush();
  };
  const onDeferredState = () => schedule(false);
  const watched = new Set<Document | ShadowRoot>();
  const listen = (tree: Document | ShadowRoot) => {
    watched.add(tree);
    changes?.observe(tree, options);
    tree.addEventListener('load', onLoad, true);
    tree.addEventListener('slotchange', onSlot, true);
    for (const type of CSS_VISIBILITY_EVENTS) tree.addEventListener(type, onEffect, true);
    for (const type of stateEvents) tree.addEventListener(type, onEffect, true);
    for (const type of deferredEvents) tree.addEventListener(type, onDeferredState, true);
  };
  const unlisten = (tree: Document | ShadowRoot) => {
    tree.removeEventListener('load', onLoad, true);
    tree.removeEventListener('slotchange', onSlot, true);
    for (const type of CSS_VISIBILITY_EVENTS) tree.removeEventListener(type, onEffect, true);
    for (const type of stateEvents) tree.removeEventListener(type, onEffect, true);
    for (const type of deferredEvents) tree.removeEventListener(type, onDeferredState, true);
    watched.delete(tree);
  };
  listen(doc);
  if (watchViewport) view?.addEventListener('resize', onEffect);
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
    },
    settled() {
      changes?.takeRecords();
    },
    stop() {
      changes?.disconnect();
      if (watchViewport) view?.removeEventListener('resize', onEffect);
      if (frame !== undefined) view?.cancelAnimationFrame(frame);
      for (const tree of watched) unlisten(tree);
    },
  };
}

/**
 * Report stylesheet, viewport, and DOM changes that can affect the computed style
 * of `el`. Like watchStylesheets, this cannot observe CSSOM changes. For
 * elements off the ancestor line, watch inline style attribute presence, but
 * skip value edits, and ignore frame writes and text changes inside `el`.
 * Script-only form state changes that send no event are invisible, like CSSOM edits.
 * The reader's ResizeObserver
 * handles their effects on box sizes. Readers that depend on sibling margins
 * must observe those separately.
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
    (topologyChanged) => {
      if (topologyChanged) sync();
      report();
    },
    ({ target, attributeName, oldValue, type }) => {
      if (target === el) return ownStyle || attributeName !== 'style';
      if (ancestors.has(target as Element)) return true;
      if (el.contains(target)) {
        return type === 'childList'
          ? true
          : type === 'attributes' &&
              attributeName !== null &&
              !FRAME_ATTRIBUTES.has(attributeName) &&
              !attributeName.startsWith('data-windease-');
      }
      return (
        attributeName !== 'style' || oldValue === null || !(target as Element).hasAttribute('style')
      );
    },
    [],
    [...STYLE_STATE_EVENTS, ...STYLE_PRESS_EVENTS],
    ({ target }) => target !== el && el.contains(target),
  );
  sync();
  return watch;
}
