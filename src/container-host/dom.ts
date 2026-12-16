import type { NodeId } from '../node.js';
import { composedParent, layoutContentPointIn } from '../view-dom.js';
import { forgetNatural, setPointer, setScroll, setViewport, writeNatural } from './inputs.js';
import { type HostState, NO_SCROLL } from './state.js';
import type { NaturalOptions } from './types.js';

interface NaturalTarget {
  key: string;
  chrome?: Element | undefined;
  content?: { w: number; h: number };
  /** Read the width unwrapped rather than from the box (`width: 'max-content'`). */
  maxContent?: boolean;
  disconnectChrome?: () => void;
  disconnectContent?: () => void;
}

/** The width `el`'s content takes unwrapped. Lays it out once at
 *  `max-content` and restores it before anything paints or observes it;
 *  `undefined` where nothing is laid out. */
function maxContentWidth(el: Element): number | undefined {
  const box = el as HTMLElement;
  const view = el.ownerDocument?.defaultView;
  if (!box.style || !view) return undefined;
  const prior = box.style.width;
  box.style.width = 'max-content';
  const w = Number.parseFloat(view.getComputedStyle(box).width);
  box.style.width = prior;
  // An environment that does no layout (jsdom) answers with the keyword.
  return Number.isFinite(w) ? w : undefined;
}

/** The DOM adapter's own state: observers and listener teardowns. The core
 *  `HostState` sees only the release it registers per measured child. */
export interface DomBindings {
  observer: ResizeObserver | null;
  naturalObserver: ResizeObserver | null;
  /** Which child key each observed element measures. */
  readonly naturalTargets: Map<Element, NaturalTarget>;
  scrollTeardown: (() => void) | null;
  pointerTeardown: (() => void) | null;
  readPointer: (() => boolean) | null;
}

export function createDomBindings(): DomBindings {
  return {
    observer: null,
    naturalObserver: null,
    naturalTargets: new Map(),
    scrollTeardown: null,
    pointerTeardown: null,
    readPointer: null,
  };
}

export function observe(s: HostState, dom: DomBindings, el: Element): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  dom.observer?.disconnect();
  const ro = new ResizeObserver((entries) => {
    const r = entries[0]?.contentRect;
    if (r) setViewport(s, { w: r.width, h: r.height });
  });
  ro.observe(el);
  dom.observer = ro;
  return () => {
    ro.disconnect();
    if (dom.observer === ro) dom.observer = null;
  };
}

function reportNatural(s: HostState, owner: NaturalTarget): void {
  if (!owner.content) return;
  const shell = owner.chrome;
  const style = shell?.ownerDocument.defaultView?.getComputedStyle(shell);
  const extent = (...sides: (string | undefined)[]) =>
    sides.reduce<number>((sum, side) => sum + (Number.parseFloat(side ?? '') || 0), 0);
  writeNatural(s, owner.key, {
    w:
      owner.content.w +
      extent(
        style?.borderLeftWidth,
        style?.borderRightWidth,
        style?.paddingLeft,
        style?.paddingRight,
      ),
    h:
      owner.content.h +
      extent(
        style?.borderTopWidth,
        style?.borderBottomWidth,
        style?.paddingTop,
        style?.paddingBottom,
      ),
  });
}

export function observeNatural(
  s: HostState,
  dom: DomBindings,
  id: NodeId,
  el: Element,
  chrome?: Element,
  options?: NaturalOptions,
): () => void {
  const key = String(id);
  // A content-sized pane reaches this on every mount, unlike `observe`,
  // which a fixed viewport skips. Environments without ResizeObserver (jsdom)
  // must render the fallback size rather than throw.
  if (typeof ResizeObserver === 'undefined') return () => {};
  dom.naturalObserver ??= new ResizeObserver((entries) => {
    for (const entry of entries) {
      const owner = dom.naturalTargets.get(entry.target);
      if (owner === undefined) continue;
      const w =
        (owner.maxContent ? maxContentWidth(entry.target) : undefined) ?? entry.contentRect.width;
      owner.content = { w, h: entry.contentRect.height };
      reportNatural(s, owner);
    }
  });
  const previous = dom.naturalTargets.get(el)?.key;
  if (previous !== undefined && previous !== key) forgetNatural(s, previous);
  if (s.naturalReleases.has(key)) forgetNatural(s, key);
  const owner: NaturalTarget = { key, chrome, maxContent: options?.width === 'max-content' };
  const release = () => {
    owner.disconnectChrome?.();
    owner.disconnectContent?.();
    dom.naturalTargets.delete(el);
    dom.naturalObserver?.unobserve(el);
  };
  dom.naturalTargets.set(el, owner);
  if (chrome && chrome !== el) {
    const reportChrome = () => {
      if (dom.naturalTargets.get(el) === owner) reportNatural(s, owner);
    };
    const resize = new ResizeObserver(reportChrome);
    resize.observe(chrome, { box: 'border-box' });
    const win = chrome.ownerDocument.defaultView;
    const mutation = win?.MutationObserver ? new win.MutationObserver(reportChrome) : undefined;
    mutation?.observe(chrome, { attributes: true, attributeFilter: ['class', 'style'] });
    owner.disconnectChrome = () => {
      resize.disconnect();
      mutation?.disconnect();
    };
  }
  const ContentObserver = owner.maxContent
    ? el.ownerDocument?.defaultView?.MutationObserver
    : undefined;
  if (ContentObserver) {
    // Content can get wider without the wrapped box changing size, which the
    // ResizeObserver never reports. Attributes stay unobserved: the width read
    // writes `el`'s own style.
    const content = new ContentObserver(() => {
      if (dom.naturalTargets.get(el) !== owner || !owner.content) return;
      const w = maxContentWidth(el);
      if (w === undefined) return;
      owner.content = { ...owner.content, w };
      reportNatural(s, owner);
    });
    content.observe(el, { childList: true, characterData: true, subtree: true });
    owner.disconnectContent = () => content.disconnect();
  }
  s.naturalReleases.set(key, release);
  dom.naturalObserver.observe(el);
  return () => {
    if (s.naturalReleases.get(key) === release) forgetNatural(s, key);
  };
}

export function observeScroll(s: HostState, dom: DomBindings, el: Element): () => void {
  const previous = dom.scrollTeardown;
  dom.scrollTeardown = null;
  previous?.();
  const read = () => {
    setScroll(s, { x: el.scrollLeft, y: el.scrollTop });
    // A scroll wrapper moves the layout element under a stationary pointer.
    dom.readPointer?.();
  };
  el.addEventListener('scroll', read, { passive: true });
  const off = () => {
    el.removeEventListener('scroll', read);
    if (dom.scrollTeardown !== off) return;
    dom.scrollTeardown = null;
    setScroll(s, NO_SCROLL);
  };
  dom.scrollTeardown = off;
  read();
  return off;
}

export function observePointer(s: HostState, dom: DomBindings, el: Element): () => void {
  const previous = dom.pointerTeardown;
  dom.pointerTeardown = null;
  dom.readPointer = null;
  previous?.();
  let pointer: { x: number; y: number } | null = null;
  const read = () => pointer !== null && setPointer(s, layoutContentPointIn(pointer, el));
  const doc = el.ownerDocument;
  const scrollRoots = new Set<Document | ShadowRoot>();
  const ancestors = new Set<Element>();
  const scroll = (event: Event) => {
    const target = event.composedPath()[0] ?? event.target;
    if (target === doc || ancestors.has(target as Element)) read();
  };
  // React and other bindings may apply the transform after calling setView.
  const Observer = doc?.defaultView?.MutationObserver ?? globalThis.MutationObserver;
  const viewChange = Observer ? new Observer(read) : null;
  const move = (e: Event) => {
    if (pointer === null) {
      if (doc) scrollRoots.add(doc);
      for (let node: Element | null = el; node; node = composedParent(node)) {
        ancestors.add(node);
        const root = node.getRootNode?.();
        if (root && 'host' in root) scrollRoots.add(root as ShadowRoot);
        viewChange?.observe(node, { attributes: true, attributeFilter: ['style', 'class'] });
      }
      for (const root of scrollRoots) {
        root.addEventListener('scroll', scroll, { capture: true, passive: true });
      }
    }
    const ev = e as PointerEvent;
    pointer = { x: ev.clientX, y: ev.clientY };
    read();
  };
  const stopWatching = () => {
    pointer = null;
    for (const root of scrollRoots) root.removeEventListener('scroll', scroll, true);
    scrollRoots.clear();
    ancestors.clear();
    viewChange?.disconnect();
  };
  const leave = () => {
    stopWatching();
    setPointer(s, null);
  };
  // A detached element's own scroll events do not reach its owner document.
  el.addEventListener('scroll', read, { passive: true });
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointercancel', leave);
  const off = () => {
    stopWatching();
    el.removeEventListener('scroll', read);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('pointercancel', leave);
    if (dom.pointerTeardown !== off) return;
    dom.pointerTeardown = null;
    dom.readPointer = null;
    setPointer(s, null);
  };
  dom.pointerTeardown = off;
  dom.readPointer = read;
  setPointer(s, null);
  return off;
}

/** Disconnect every observer and listener the adapter holds. */
export function destroyDom(dom: DomBindings): void {
  dom.observer?.disconnect();
  dom.observer = null;
  dom.naturalObserver?.disconnect();
  dom.naturalObserver = null;
  dom.scrollTeardown?.();
  dom.pointerTeardown?.();
  for (const owner of dom.naturalTargets.values()) {
    owner.disconnectChrome?.();
    owner.disconnectContent?.();
  }
  dom.naturalTargets.clear();
}
