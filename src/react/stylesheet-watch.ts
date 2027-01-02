import {
  changesStylesheet,
  followStyleTrees,
  isStylesheet,
  SHEET_ATTRIBUTES,
  type StylesheetWatch,
  watchStylesheetMedia,
} from '../dom-stylesheets.js';
import { composedParent } from '../view-dom.js';

import { CSS_VISIBILITY_EVENTS } from './focus/css-visibility-events.js';

export { type StylesheetWatch, watchStylesheets } from '../dom-stylesheets.js';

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

const STYLE_INTERACTION_EVENTS = ['focusin', 'focusout', 'pointerover', 'pointerout'] as const;
const STYLE_STATE_EVENTS = [...STYLE_INTERACTION_EVENTS, 'input', 'change', 'reset', 'toggle'];
const FRAME_ATTRIBUTES: ReadonlySet<string> = new Set(['style', 'aria-valuenow', 'aria-valuetext']);
const STYLE_PRESS_EVENTS = ['pointerdown', 'pointerup', 'pointercancel'] as const;
export const computedStyleEvents = [...STYLE_STATE_EVENTS, ...STYLE_PRESS_EVENTS];

function changesTopology({ type, attributeName }: MutationRecord): boolean {
  return (
    type === 'childList' ||
    attributeName === 'slot' ||
    attributeName === 'name' ||
    attributeName === 'data-node' ||
    attributeName === 'data-placement-box'
  );
}

/** Watch style inputs in the document and in the shadow trees reached by the reader. */
export function watchStyleInputs(
  doc: Document,
  report: (topologyChanged: boolean) => void,
  accepts: (record: MutationRecord) => boolean = () => true,
  stateEvents: readonly string[] = [],
  deferredEvents: readonly string[] = [],
  deferMutation?: (record: MutationRecord) => boolean,
  watchViewport = true,
): StylesheetWatch & { takePending(): boolean; settled(): void } {
  const view = doc.defaultView;
  const options = {
    attributes: true,
    attributeOldValue: true,
    childList: true,
    characterData: true,
    subtree: true,
  };
  const read = (topologyChanged = false) => {
    report(topologyChanged);
  };
  const changesSheet = (record: MutationRecord) =>
    (record.type !== 'attributes' ||
      (record.attributeName && SHEET_ATTRIBUTES.includes(record.attributeName))) &&
    changesStylesheet(record);
  const hear = (records: MutationRecord[], notify = true): boolean => {
    let topologyChanged = false;
    let stylesheetChanged = false;
    let textChanged = false;
    let attributes: MutationRecord[] | undefined;
    let deferred = true;
    for (const record of records) {
      if (changesSheet(record)) stylesheetChanged = true;
      if (!accepts(record)) continue;
      if (!deferMutation?.(record)) deferred = false;
      if (changesTopology(record)) topologyChanged = true;
      if (record.type === 'characterData') textChanged = true;
      if (record.type === 'attributes') {
        attributes ??= [];
        attributes.push(record);
      }
    }
    if (stylesheetChanged) media.refresh();
    if (
      topologyChanged ||
      stylesheetChanged ||
      textChanged ||
      (attributes && changesAttribute(attributes))
    ) {
      if (notify) {
        if (deferred && !stylesheetChanged) schedule(topologyChanged);
        else read(topologyChanged);
      }
      return true;
    }
    return false;
  };
  const changes = view?.MutationObserver && new view.MutationObserver((records) => hear(records));
  const onEffect = () => hearPending(false);
  const onSlot = () => hearPending(true);
  const onLoad = (event: Event) => {
    if (!isStylesheet(event.target as Node | null)) return;
    media.refresh();
    hearPending(false);
  };
  const hearPending = (topologyChanged: boolean) => {
    const pending = changes?.takeRecords();
    let stylesheetChanged = false;
    if (pending) {
      for (const record of pending) {
        stylesheetChanged ||= !!changesSheet(record);
        topologyChanged ||= accepts(record) && changesTopology(record);
        if (stylesheetChanged && topologyChanged) break;
      }
    }
    if (stylesheetChanged) media.refresh();
    read(topologyChanged);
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
  const media = watchStylesheetMedia(doc, watched, onEffect);
  let treesChanged = false;
  const listen = (tree: Document | ShadowRoot) => {
    treesChanged = true;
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
    treesChanged = true;
    watched.delete(tree);
  };
  let stopped = false;
  listen(doc);
  media.refresh();
  view?.addEventListener('hashchange', onEffect);
  if (watchViewport) view?.addEventListener('resize', onEffect);
  return {
    follow(trees) {
      treesChanged = false;
      const pending = followStyleTrees(doc, watched, trees, changes, options, listen, unlisten);
      if (treesChanged) media.refresh();
      if (pending.length)
        queueMicrotask(() => {
          if (!stopped) hear(pending);
        });
    },
    takePending() {
      const records = changes?.takeRecords();
      return records !== undefined && records.length > 0 && hear(records, false);
    },
    settled() {
      changes?.takeRecords();
    },
    stop() {
      stopped = true;
      media.stop();
      changes?.disconnect();
      view?.removeEventListener('hashchange', onEffect);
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
): { takePending(): boolean; settled(): void; stop(): void } {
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
    computedStyleEvents,
    ({ target }) => target !== el && el.contains(target),
  );
  sync();
  return {
    ...watch,
    takePending() {
      if (!watch.takePending()) return false;
      sync();
      return true;
    },
  };
}
