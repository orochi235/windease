import type { NodeId } from '../node.js';
import { layoutPointIn } from '../view-dom.js';
import { forgetNatural, setPointer, setScroll, setViewport, writeNatural } from './inputs.js';
import { type HostState, NO_SCROLL } from './state.js';

/** The DOM adapter's own state: observers and listener teardowns. The core
 *  `HostState` sees only the release it registers per measured child. */
export interface DomBindings {
  observer: ResizeObserver | null;
  naturalObserver: ResizeObserver | null;
  /** Which child key each observed element measures. */
  readonly naturalTargets: Map<Element, string>;
  scrollTeardown: (() => void) | null;
  pointerTeardown: (() => void) | null;
}

export function createDomBindings(): DomBindings {
  return {
    observer: null,
    naturalObserver: null,
    naturalTargets: new Map(),
    scrollTeardown: null,
    pointerTeardown: null,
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

export function observeNatural(
  s: HostState,
  dom: DomBindings,
  id: NodeId,
  el: Element,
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
      const r = entry.contentRect;
      writeNatural(s, owner, { w: r.width, h: r.height });
    }
  });
  const previous = dom.naturalTargets.get(el);
  if (previous !== undefined && previous !== key) forgetNatural(s, previous);
  if (s.naturalReleases.has(key)) forgetNatural(s, key);
  const release = () => {
    dom.naturalTargets.delete(el);
    dom.naturalObserver?.unobserve(el);
  };
  dom.naturalTargets.set(el, key);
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
  const read = () => setScroll(s, { x: el.scrollLeft, y: el.scrollTop });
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
  previous?.();
  const move = (e: Event) => {
    const ev = e as PointerEvent;
    setPointer(s, layoutPointIn({ x: ev.clientX, y: ev.clientY }, el));
  };
  const leave = () => setPointer(s, null);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointercancel', leave);
  const off = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('pointercancel', leave);
    if (dom.pointerTeardown !== off) return;
    dom.pointerTeardown = null;
    setPointer(s, null);
  };
  dom.pointerTeardown = off;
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
  dom.naturalTargets.clear();
}
