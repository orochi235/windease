import type { NodeId } from '../node.js';
import { layoutContentPointIn } from '../view-dom.js';
import { forgetNatural, setPointer, setScroll, setViewport, writeNatural } from './inputs.js';
import { type HostState, NO_SCROLL } from './state.js';

interface NaturalTarget {
  key: string;
  chrome?: Element | undefined;
  content?: { w: number; h: number };
  disconnectChrome?: () => void;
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
      owner.content = { w: entry.contentRect.width, h: entry.contentRect.height };
      reportNatural(s, owner);
    }
  });
  const previous = dom.naturalTargets.get(el)?.key;
  if (previous !== undefined && previous !== key) forgetNatural(s, previous);
  if (s.naturalReleases.has(key)) forgetNatural(s, key);
  const owner: NaturalTarget = { key, chrome };
  const release = () => {
    owner.disconnectChrome?.();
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
  const move = (e: Event) => {
    const ev = e as PointerEvent;
    pointer = { x: ev.clientX, y: ev.clientY };
    read();
  };
  const leave = () => {
    pointer = null;
    setPointer(s, null);
  };
  // React and other bindings may apply the transform after calling setView.
  const viewChange = typeof MutationObserver === 'undefined' ? null : new MutationObserver(read);
  viewChange?.observe(el, { attributes: true, attributeFilter: ['style', 'class'] });
  el.addEventListener('scroll', read, { passive: true });
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointercancel', leave);
  const off = () => {
    viewChange?.disconnect();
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
  for (const owner of dom.naturalTargets.values()) owner.disconnectChrome?.();
  dom.naturalTargets.clear();
}
