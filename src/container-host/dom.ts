import { elementFrame, scrollOffset } from '../element-frame.js';
import type { NodeId } from '../node.js';
import { type LayoutPoint, type ScreenPoint, screenPoint } from '../space.js';
import { composedParent, pointInElementBox } from '../view-dom.js';
import { forgetNatural, setPointer, setScroll, setViewport, writeNatural } from './inputs.js';
import { type HostState, holdNotices, NO_SCROLL, payNotice } from './state.js';
import type { NaturalOptions } from './types.js';

interface NaturalTarget {
  key: string;
  chrome?: Element | undefined;
  content?: { w: number; h: number };
  /** Read the width unwrapped rather than from the box (`width: 'max-content'`). */
  measureWidth?: () => number | undefined;
  disconnectChrome?: () => void;
  disconnectContent?: () => void;
}

// Ancestor and subtree observations can cross host boundaries.
const maxContentObservers = new Map<MutationObserver, () => void>();

/** The width `el`'s content takes unwrapped. Lays it out once at
 *  `max-content` and restores it before anything paints or observes it;
 *  `undefined` where nothing is laid out. */
function maxContentWidth(el: Element): number | undefined {
  const box = el as HTMLElement;
  const view = el.ownerDocument?.defaultView;
  if (!box.style || !view) return undefined;
  const writing = view.getComputedStyle(box).writingMode;
  const logical = /^(vertical|sideways)-/.test(writing) ? 'block-size' : 'inline-size';
  const prior = box.getAttribute('style');
  for (const [observer, queue] of maxContentObservers) {
    if (observer.takeRecords().length) queue();
  }
  try {
    box.style.setProperty('width', 'max-content', 'important');
    box.style.setProperty('max-width', 'none', 'important');
    box.style.setProperty('min-width', '0', 'important');
    box.style.setProperty('flex-shrink', '0', 'important');
    box.style.setProperty('flex-grow', '0', 'important');
    box.style.setProperty('flex-basis', 'auto', 'important');
    box.style.setProperty(logical, 'max-content', 'important');
    box.style.setProperty(`max-${logical}`, 'none', 'important');
    box.style.setProperty(`min-${logical}`, '0', 'important');
    const style = view.getComputedStyle(box);
    const w = Number.parseFloat(style.width);
    // An environment that does no layout (jsdom) answers with the keyword.
    if (!Number.isFinite(w)) return undefined;
    const decorations =
      style.boxSizing === 'border-box'
        ? extent(
            style.borderLeftWidth,
            style.borderRightWidth,
            style.paddingLeft,
            style.paddingRight,
          )
        : 0;
    return Math.max(0, w - decorations);
  } finally {
    if (prior === null) box.removeAttribute('style');
    else box.setAttribute('style', prior);
    for (const observer of maxContentObservers.keys()) observer.takeRecords();
  }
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
  readScroll: (() => void) | null;
}

export function createDomBindings(): DomBindings {
  return {
    observer: null,
    naturalObserver: null,
    naturalTargets: new Map(),
    scrollTeardown: null,
    pointerTeardown: null,
    readPointer: null,
    readScroll: null,
  };
}

export function observe(s: HostState, dom: DomBindings, el: Element): () => void {
  if (typeof ResizeObserver === 'undefined') return () => {};
  dom.observer?.disconnect();
  const ro = new ResizeObserver((entries) => {
    if (dom.observer !== ro) return;
    const r = entries[0]?.contentRect;
    holdNotices(s, () => {
      if (r) setViewport(s, { w: r.width, h: r.height });
      dom.readPointer?.();
    });
    payNotice(s);
  });
  dom.observer = ro;
  ro.observe(el);
  return () => {
    ro.disconnect();
    if (dom.observer === ro) dom.observer = null;
  };
}

const extent = (...sides: (string | undefined)[]) =>
  sides.reduce<number>((sum, side) => sum + (Number.parseFloat(side ?? '') || 0), 0);

function reportNatural(s: HostState, owner: NaturalTarget): void {
  if (!owner.content) return;
  const shell = owner.chrome;
  const style = shell?.ownerDocument.defaultView?.getComputedStyle(shell);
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
    const observed = entries.map((entry) => ({
      entry,
      owner: dom.naturalTargets.get(entry.target),
    }));
    for (const { entry, owner } of observed) {
      if (owner === undefined || dom.naturalTargets.get(entry.target) !== owner) continue;
      const w = owner.measureWidth?.() ?? entry.contentRect.width;
      owner.content = { w, h: entry.contentRect.height };
      reportNatural(s, owner);
    }
  });
  const previous = dom.naturalTargets.get(el)?.key;
  if (previous !== undefined && previous !== key) {
    const unobserve = s.naturalReleases.get(previous);
    s.naturalReleases.delete(previous);
    unobserve?.();
  }
  const previousRelease = s.naturalReleases.get(key);
  previousRelease?.();
  const owner: NaturalTarget = { key, chrome };
  let observed = false;
  const release = () => {
    owner.disconnectChrome?.();
    owner.disconnectContent?.();
    if (dom.naturalTargets.get(el) === owner) {
      dom.naturalTargets.delete(el);
      if (observed) dom.naturalObserver?.unobserve(el);
    }
  };
  const owns = () => dom.naturalTargets.get(el) === owner && s.naturalReleases.get(key) === release;
  dom.naturalTargets.set(el, owner);
  s.naturalReleases.set(key, release);
  // Clearing an old measurement can synchronously notify a host subscriber.
  // Reserve both registrations first so a newer bind or destruction wins.
  if (previous !== undefined && previous !== key) writeNatural(s, previous, null);
  if (owns() && previousRelease) writeNatural(s, key, null);
  if (!owns()) return () => {};
  if (chrome) {
    const reportChrome = () => {
      if (owns()) reportNatural(s, owner);
    };
    const borderResize = new ResizeObserver(reportChrome);
    const contentResize = chrome === el ? undefined : new ResizeObserver(reportChrome);
    borderResize.observe(chrome, { box: 'border-box' });
    contentResize?.observe(chrome, { box: 'content-box' });
    const win = chrome.ownerDocument.defaultView;
    const mutation = win?.MutationObserver ? new win.MutationObserver(reportChrome) : undefined;
    mutation?.observe(chrome, { attributes: true, attributeFilter: ['class', 'style'] });
    owner.disconnectChrome = () => {
      borderResize.disconnect();
      contentResize?.disconnect();
      mutation?.disconnect();
    };
  }
  if (options?.width === 'max-content') {
    const remeasure = () => {
      if (!owns() || !owner.content) return;
      const w = owner.measureWidth?.();
      if (w === undefined) return;
      owner.content = { ...owner.content, w };
      reportNatural(s, owner);
    };
    const ContentObserver = el.ownerDocument?.defaultView?.MutationObserver;
    const refresh = () => {
      if (!owns()) return;
      watchAncestry();
      remeasure();
    };
    const content = ContentObserver ? new ContentObserver(refresh) : undefined;
    owner.measureWidth = () => maxContentWidth(el);
    if (content) {
      let queued = false;
      maxContentObservers.set(content, () => {
        if (queued) return;
        queued = true;
        queueMicrotask(() => {
          queued = false;
          refresh();
        });
      });
    }
    let parents: Node[] = [];
    const ancestryOf = () => {
      const next = new Set<Node>();
      for (let item: Element | null = el; item; item = composedParent(item)) {
        if (item !== el) next.add(item);
        if (item.parentNode) next.add(item.parentNode);
      }
      return [...next];
    };
    const watchAncestry = () => {
      const next = ancestryOf();
      if (parents.length === next.length && parents.every((parent, i) => parent === next[i]))
        return;
      content?.disconnect();
      parents = next;
      watchContent();
    };
    const watchContent = () => {
      content?.observe(el, {
        childList: true,
        characterData: true,
        attributes: true,
        subtree: true,
      });
      for (const ancestor of parents) {
        content?.observe(ancestor, {
          childList: true,
          attributes: true,
          attributeFilter: ['class', 'style', 'slot'],
        });
      }
    };
    parents = ancestryOf();
    watchContent();
    const fonts = el.ownerDocument?.fonts;
    fonts?.addEventListener('loadingdone', remeasure);
    fonts?.addEventListener('loadingerror', remeasure);
    el.addEventListener?.('load', remeasure, true);
    el.addEventListener?.('input', remeasure, true);
    el.addEventListener?.('change', remeasure, true);
    owner.disconnectContent = () => {
      if (content) {
        maxContentObservers.delete(content);
        content.disconnect();
      }
      fonts?.removeEventListener('loadingdone', remeasure);
      fonts?.removeEventListener('loadingerror', remeasure);
      el.removeEventListener?.('load', remeasure, true);
      el.removeEventListener?.('input', remeasure, true);
      el.removeEventListener?.('change', remeasure, true);
    };
  }
  observed = true;
  dom.naturalObserver?.observe(el);
  return () => {
    if (s.naturalReleases.get(key) === release) forgetNatural(s, key);
  };
}

export function observeScroll(s: HostState, dom: DomBindings, el: Element): () => void {
  const previous = dom.scrollTeardown;
  dom.scrollTeardown = null;
  previous?.();
  const read = () => setScroll(s, scrollOffset(el));
  const sample = () => sampleScroll(s, dom);
  dom.readScroll = read;
  el.addEventListener('scroll', sample, { passive: true });
  const off = () => {
    el.removeEventListener('scroll', sample);
    if (dom.scrollTeardown !== off) return;
    dom.scrollTeardown = null;
    dom.readScroll = null;
    setScroll(s, NO_SCROLL);
  };
  dom.scrollTeardown = off;
  sample();
  return off;
}

function sampleScroll(s: HostState, dom: DomBindings): void {
  holdNotices(s, () => {
    dom.readScroll?.();
    dom.readPointer?.();
  });
  payNotice(s);
}

export function observePointer(s: HostState, dom: DomBindings, el: Element): () => void {
  const previous = dom.pointerTeardown;
  dom.pointerTeardown = null;
  dom.readPointer = null;
  previous?.();
  const pointers = new Map<number, ScreenPoint>();
  const read = () => {
    if (pointers.size === 0) return false;
    let point: LayoutPoint | null = null;
    for (const pointer of pointers.values()) {
      if (pointInElementBox(pointer, el)) point = elementFrame(el).toLayout(pointer);
    }
    return setPointer(s, point);
  };
  const doc = el.ownerDocument;
  const win = doc?.defaultView;
  let frame: number | undefined;
  const trackPosition = () => {
    frame = undefined;
    if (pointers.size === 0) return;
    // A transform can change orientation without changing the bounding box.
    read();
    if (pointers.size > 0) frame = win?.requestAnimationFrame?.(trackPosition);
  };
  const scrollRoots = new Set<Document | ShadowRoot>();
  const ancestors = new Set<Element>();
  const scroll = (event: Event) => {
    const target = event.composedPath()[0] ?? event.target;
    if (target === doc || ancestors.has(target as Element)) sampleScroll(s, dom);
  };
  // React and other bindings may apply the transform after calling setView.
  const Observer = doc?.defaultView?.MutationObserver ?? globalThis.MutationObserver;
  const viewChange = Observer ? new Observer(read) : null;
  const move = (e: Event) => {
    if (pointers.size === 0) {
      frame = win?.requestAnimationFrame?.(trackPosition);
      win?.addEventListener('resize', read);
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
    pointers.delete(ev.pointerId);
    pointers.set(ev.pointerId, screenPoint(ev));
    read();
  };
  const stopWatching = () => {
    pointers.clear();
    if (frame !== undefined) win?.cancelAnimationFrame(frame);
    frame = undefined;
    win?.removeEventListener('resize', read);
    for (const root of scrollRoots) root.removeEventListener('scroll', scroll, true);
    scrollRoots.clear();
    ancestors.clear();
    viewChange?.disconnect();
  };
  const clear = () => {
    stopWatching();
    setPointer(s, null);
  };
  const leave = (event: Event) => {
    if (!pointers.delete((event as PointerEvent).pointerId)) return;
    if (pointers.size > 0) {
      read();
      return;
    }
    clear();
  };
  win?.addEventListener('blur', clear);
  // A detached element's own scroll events do not reach its owner document.
  const sample = () => sampleScroll(s, dom);
  el.addEventListener('scroll', sample, { passive: true });
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerenter', move);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointercancel', leave);
  const off = () => {
    stopWatching();
    win?.removeEventListener('blur', clear);
    el.removeEventListener('scroll', sample);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerenter', move);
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
