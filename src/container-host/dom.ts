import { pointInVisibleBox } from '../clip-box.js';
import { changesStylesheet, watchStylesheets } from '../dom-stylesheets.js';
import { elementFrame, scrollClip, scrollOffset } from '../element-frame.js';
import { restoreInlineStyle } from '../inline-style.js';
import type { NodeId } from '../node.js';
import { type LayoutPoint, type ScreenPoint, screenPoint } from '../space.js';
import { trace } from '../trace.js';
import {
  composedContains,
  composedParent,
  isOrdinaryInline,
  pointOnDescendant,
} from '../view-dom.js';
import {
  createAncestryWatch,
  drainStyleDependencies,
  surfaceScrollListeners,
  watchStyleDependencies,
} from './ancestry.js';
import { forgetNatural, setPointer, setScroll, setViewport, writeNatural } from './inputs.js';
import { type HostState, holdNotices, NO_SCROLL, payNotice } from './state.js';
import type { NaturalOptions, PointerOptions } from './types.js';

/** How far, in layout pixels, an element may move under a resting pointer before the pointer
 *  is read again. Half a pixel: below the scroll's whole-pixel resolution. */
const RESTING_POINTER_SLACK = 0.5;

export function restingPointIsStable(previous: LayoutPoint, next: LayoutPoint): boolean {
  return (
    Math.abs(next.x - previous.x) < RESTING_POINTER_SLACK &&
    Math.abs(next.y - previous.y) < RESTING_POINTER_SLACK
  );
}

interface NaturalTarget {
  key: string;
  chrome?: Element | undefined;
  content?: { w: number; h: number };
  /** Read the width unwrapped rather than from the box (`width: 'max-content'`). */
  measureWidth?: () => number | undefined;
  measureHeight?: () => number | undefined;
  disconnectChrome?: () => void;
  refreshContent?: () => void;
  disconnectContent?: () => void;
  disconnectInline?: () => void;
  sampleInline?: () => boolean;
  inline?: boolean;
}

// Ancestor and subtree observations can cross host boundaries.
const maxContentObservers = new Map<MutationObserver, () => void>();

/** The extent inside `el`'s border and padding, or `undefined` where nothing is laid out. */
function contentExtent(
  el: Element,
  style: CSSStyleDeclaration,
  axis: 'width' | 'height',
): number | undefined {
  // An environment that does no layout (jsdom) answers with the declared value.
  if (!/px$/.test(style[axis])) return undefined;
  const size = Number.parseFloat(style[axis]);
  if (style.boxSizing !== 'border-box') return size;
  const wide = axis === 'width';
  const border = wide
    ? extent(style.borderLeftWidth, style.borderRightWidth)
    : extent(style.borderTopWidth, style.borderBottomWidth);
  const padding = wide
    ? extent(style.paddingLeft, style.paddingRight)
    : extent(style.paddingTop, style.paddingBottom);
  // The CSS border-box size includes the gutter, but the client box excludes it.
  const box = el as HTMLElement;
  const outer = wide ? box.offsetWidth : box.offsetHeight;
  const inner = wide ? el.clientWidth : el.clientHeight;
  const gutter = 'offsetWidth' in el ? Math.max(0, outer - inner - Math.round(border)) : 0;
  return Math.max(0, size - border - padding - gutter);
}

function hasTransitionTime(list: string): boolean {
  return list !== '0s' && list.split(',').some((time) => Number.parseFloat(time) > 0);
}

/** Keep both descendant and enclosing scroll positions across the forced layout. */
function preserveProbeScroll(el: Element): (() => void) | undefined {
  let offsets: Map<Element, ReturnType<typeof scrollOffset>> | undefined;
  const visited = new Set<Element>();
  const capture = (box: Element) => {
    if (visited.has(box)) return false;
    visited.add(box);
    const offset = scrollOffset(box);
    if (offset.x || offset.y) {
      offsets ??= new Map();
      offsets.set(box, offset);
    }
    return true;
  };
  const visit = (box: Element) => {
    if (!capture(box)) return;
    if (box.shadowRoot) {
      for (const child of box.shadowRoot.children) visit(child);
    }
    if (box.localName === 'slot' && 'assignedElements' in box) {
      for (const child of (box as HTMLSlotElement).assignedElements()) visit(child);
    }
    for (let child = box.firstElementChild; child; child = child.nextElementSibling) visit(child);
  };
  visit(el);
  for (let parent = composedParent(el); parent; parent = composedParent(parent)) capture(parent);
  const page = el.ownerDocument.scrollingElement;
  if (page) capture(page);
  if (!offsets) return;
  const saved = offsets;
  return () => {
    for (const [box, { x, y }] of saved) {
      const current = scrollOffset(box);
      if (x !== current.x || y !== current.y)
        box.scrollTo?.({ left: x, top: y, behavior: 'instant' });
    }
  };
}

/** Override only the transitions the probe could start, preserving the authored list order. */
function probeTransitions(
  style: CSSStyleDeclaration,
  original: CSSStyleDeclaration,
  dimensions: readonly string[],
  inline: boolean,
): (() => void) | undefined {
  const authored = original.transitionProperty;
  if (
    !authored ||
    authored === 'none' ||
    !(hasTransitionTime(original.transitionDuration) || hasTransitionTime(original.transitionDelay))
  )
    return undefined;
  const properties = dimensions.flatMap((axis) => [axis, `min-${axis}`, `max-${axis}`]);
  properties.push('flex-grow', 'flex-shrink', 'flex-basis');
  if (inline) properties.push('display');
  const count = authored.split(',').length;
  const zeroed = (list: string) => {
    const times = list.split(',');
    return (
      Array.from({ length: count }, (_, i) => times[i % times.length]).join(',') +
      ',0s'.repeat(properties.length)
    );
  };
  const property = `${authored},${properties.join(',')}`;
  const duration = zeroed(original.transitionDuration);
  const delay = zeroed(original.transitionDelay);
  return () => {
    style.setProperty('transition-property', property, 'important');
    style.setProperty('transition-duration', duration, 'important');
    style.setProperty('transition-delay', delay, 'important');
  };
}

/** Probe an intrinsic axis, then restore the drawn box before paint. */
function intrinsicExtent(el: Element, axis: 'width' | 'height'): number | undefined {
  const box = el as HTMLElement;
  const view = el.ownerDocument?.defaultView;
  if (!box.style || !view) return undefined;
  const original = view.getComputedStyle(box);
  const writing = original.writingMode;
  const vertical = /^(vertical|sideways)-/.test(writing);
  const logical = vertical === (axis === 'width') ? 'block-size' : 'inline-size';
  const drawnWidth = axis === 'height' ? original.width : undefined;
  const cross = vertical ? 'block-size' : 'inline-size';
  const inline = isOrdinaryInline(el, original);
  const suppressTransitions = probeTransitions(
    box.style,
    original,
    axis === 'height' ? [axis, logical, 'width', cross] : [axis, logical],
    inline,
  );
  const prior = box.getAttribute('style');
  const restoreScroll = preserveProbeScroll(box);
  drainStyleDependencies(el.ownerDocument);
  for (const [observer, queue] of maxContentObservers) {
    if (observer.takeRecords().length) queue();
  }
  try {
    suppressTransitions?.();
    if (inline) box.style.setProperty('display', 'inline-block', 'important');
    const size = (property: string, value: string) => {
      box.style.setProperty(property, value, 'important');
      box.style.setProperty(`max-${property}`, 'none', 'important');
      box.style.setProperty(`min-${property}`, '0', 'important');
    };
    if (drawnWidth !== undefined) {
      size('width', drawnWidth);
      size(cross, drawnWidth);
    }
    size(axis, 'max-content');
    size(logical, 'max-content');
    box.style.setProperty('flex-shrink', '0', 'important');
    box.style.setProperty('flex-grow', '0', 'important');
    box.style.setProperty('flex-basis', 'auto', 'important');
    const style = view.getComputedStyle(box);
    return contentExtent(box, style, axis);
  } finally {
    restoreInlineStyle(box, prior);
    if (suppressTransitions) {
      suppressTransitions();
      // Settle the restored size before enabling transitions again.
      void view.getComputedStyle(box)[axis];
      restoreInlineStyle(box, prior);
    }
    restoreScroll?.();
    drainStyleDependencies(el.ownerDocument, el);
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
  setPointerOver: ((over: NonNullable<PointerOptions['over']>) => void) | null;
  readScroll: (() => void) | null;
  scrollOriginX: number;
  scrollOriginY: number;
}

export function createDomBindings(): DomBindings {
  return {
    observer: null,
    naturalObserver: null,
    naturalTargets: new Map(),
    scrollTeardown: null,
    pointerTeardown: null,
    readPointer: null,
    setPointerOver: null,
    readScroll: null,
    scrollOriginX: 0,
    scrollOriginY: 0,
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

/** What an element's border and padding add around its content. */
function chromeExtent(el: Element): { w: number; h: number } {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  return {
    w: extent(
      style?.borderLeftWidth,
      style?.borderRightWidth,
      style?.paddingLeft,
      style?.paddingRight,
    ),
    h: extent(
      style?.borderTopWidth,
      style?.borderBottomWidth,
      style?.paddingTop,
      style?.paddingBottom,
    ),
  };
}

/** What the shell around a measurement box adds to it, for a box whose size is written from the pane's. */
export const CHROME_WIDTH = '--windease-chrome-width';
export const CHROME_HEIGHT = '--windease-chrome-height';

/** Tell the measurement box how much of the pane its shell takes. */
function writeChrome(el: Element, shell: Element): void {
  const { style } = el as HTMLElement;
  if (!style) return;
  const { w, h } = chromeExtent(shell);
  for (const [name, value] of [
    [CHROME_WIDTH, `${w}px`],
    [CHROME_HEIGHT, `${h}px`],
  ] as const) {
    if (style.getPropertyValue(name) !== value) style.setProperty(name, value);
  }
}

function reportNatural(s: HostState, owner: NaturalTarget): void {
  if (!owner.content) return;
  const chrome = owner.chrome ? chromeExtent(owner.chrome) : { w: 0, h: 0 };
  writeNatural(s, owner.key, { w: owner.content.w + chrome.w, h: owner.content.h + chrome.h });
}

/** Max-content watches open shadow roots. Closed roots are inaccessible, and attaching an open
 * root without an observable mutation is picked up on the next measurement refresh. */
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
      if (
        (owner.inline || (!entry.contentRect.width && !entry.contentRect.height)) &&
        owner.sampleInline?.()
      )
        continue;
      owner.refreshContent?.();
      const w = owner.measureWidth?.() ?? entry.contentRect.width;
      owner.content = { w, h: owner.measureHeight?.() ?? entry.contentRect.height };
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
  let inlineResize: ResizeObserver | undefined;
  let wrappingBox: Element | undefined;
  owner.disconnectInline = () => inlineResize?.disconnect();
  const release = () => {
    owner.disconnectChrome?.();
    owner.disconnectContent?.();
    owner.disconnectInline?.();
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
    const style = chrome !== el ? (el as HTMLElement).style : undefined;
    const hadStyle = style !== undefined && el.hasAttribute('style');
    const prior =
      style &&
      [CHROME_WIDTH, CHROME_HEIGHT].map((name) => ({
        name,
        value: style.getPropertyValue(name),
        priority: style.getPropertyPriority(name),
      }));
    if (chrome !== el) writeChrome(el, chrome);
    const reportChrome = () => {
      if (!owns()) return;
      if (chrome !== el) writeChrome(el, chrome);
      if (owner.inline && owner.sampleInline?.()) return;
      // A wider border can leave the box less room before its own resize is reported.
      const view = el.ownerDocument?.defaultView;
      const w =
        owner.content && !owner.measureWidth && view
          ? contentExtent(el, view.getComputedStyle(el), 'width')
          : undefined;
      if (owner.content && w !== undefined) owner.content = { ...owner.content, w };
      reportNatural(s, owner);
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
      if (style && dom.naturalTargets.get(el) === owner) {
        for (const { name, value, priority } of prior!) {
          if (value) style.setProperty(name, value, priority);
          else style.removeProperty(name);
        }
        if (!hadStyle && style.length === 0) el.removeAttribute('style');
      }
    };
  }
  if (options?.width === 'max-content') owner.measureWidth = () => intrinsicExtent(el, 'width');
  if (options?.height === 'auto') owner.measureHeight = () => intrinsicExtent(el, 'height');
  const probes = Boolean(owner.measureWidth || owner.measureHeight);
  const reobserve = () => {
    if (!observed || !owns()) return;
    dom.naturalObserver?.unobserve(el);
    dom.naturalObserver?.observe(el);
  };
  const remeasure = () => {
    if (!owns() || owner.sampleInline?.() || !owner.content) return;
    const w = owner.measureWidth?.();
    const h = owner.measureHeight?.();
    if (w === undefined && h === undefined) return;
    owner.content = { w: w ?? owner.content.w, h: h ?? owner.content.h };
    reportNatural(s, owner);
  };
  const watchContent = () => {
    if (owner.disconnectContent) return;
    const watch = watchIntrinsicWidth(el, remeasure, reobserve, probes, () => wrappingBox);
    owner.refreshContent = watch.refresh;
    owner.disconnectContent = watch.disconnect;
  };
  owner.sampleInline = () => {
    const view = el.ownerDocument?.defaultView;
    const style = view?.getComputedStyle(el);
    const inline = !!style && isOrdinaryInline(el, style);
    if (!inline) {
      if (style?.display === 'none' || style?.display === 'contents') watchContent();
      if (owner.inline) {
        owner.inline = false;
        inlineResize?.disconnect();
        wrappingBox = undefined;
        reobserve();
      }
      return false;
    }
    owner.inline = true;
    watchContent();
    let box = composedParent(el);
    for (; box; box = composedParent(box)) {
      const parentStyle = view!.getComputedStyle(box);
      if (parentStyle.display !== 'contents' && !isOrdinaryInline(box, parentStyle)) break;
    }
    if (box !== wrappingBox) {
      inlineResize?.disconnect();
      wrappingBox = box ?? undefined;
      if (box) {
        inlineResize ??= new ResizeObserver(remeasure);
        inlineResize.observe(box);
      }
    }
    // Inline offsets span the laid-out fragments, before transforms. No height applies to an
    // inline, so its offset height is already the auto height `measureHeight` would probe for.
    const { offsetWidth, offsetHeight } = el as HTMLElement;
    owner.content = {
      w:
        owner.measureWidth?.() ??
        Math.max(
          0,
          offsetWidth -
            extent(
              style.paddingLeft,
              style.paddingRight,
              style.borderLeftWidth,
              style.borderRightWidth,
            ),
        ),
      h: Math.max(
        0,
        offsetHeight -
          extent(
            style.paddingTop,
            style.paddingBottom,
            style.borderTopWidth,
            style.borderBottomWidth,
          ),
      ),
    };
    reportNatural(s, owner);
    return true;
  };
  if (probes) watchContent();
  observed = true;
  dom.naturalObserver?.observe(el);
  owner.sampleInline();
  return () => {
    if (s.naturalReleases.get(key) === release) forgetNatural(s, key);
  };
}

/** Watch content and the composed ancestry that can change its intrinsic width. */
function watchIntrinsicWidth(
  el: Element,
  remeasure: () => void,
  reobserve: () => void,
  observeQueries: boolean,
  wrappingBox: () => Element | undefined,
) {
  let watchedDocument: Document | undefined;
  let connected = el.isConnected;
  const Observer = el.ownerDocument.defaultView?.MutationObserver;
  let active = true;
  let targets = new Set<Node>();
  const events = ['load', 'input', 'change', 'slotchange'] as const;
  const refresh = () => {
    if (!active) return;
    refreshTargets();
    remeasure();
  };
  // A width probe takes records across hosts, including mutations outside their measurement boxes.
  let queued = false;
  const queueRefresh = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      refresh();
    });
  };
  const content = Observer && new Observer(queueRefresh);
  const ancestors = Observer && new Observer(queueRefresh);
  let ancestorNodes: readonly Node[] = [];
  const dependencies = watchStyleDependencies((records) => {
    const wrapping = wrappingBox();
    const affects = (record: MutationRecord) => {
      if (changesStylesheet(record)) return false;
      if (record.attributeName !== 'style') return true;
      const element = record.target as Element;
      return (
        ancestorNodes.includes(element) ||
        composedContains(el, element) ||
        (wrapping !== undefined && composedContains(wrapping, element))
      );
    };
    if (records.some(affects)) queueRefresh();
  });
  if (content) maxContentObservers.set(content, queueRefresh);
  if (ancestors) maxContentObservers.set(ancestors, queueRefresh);
  const queryResize = observeQueries
    ? new ResizeObserver((entries) => {
        if (
          entries.some(({ target }) => {
            const type = target.ownerDocument.defaultView?.getComputedStyle(target).containerType;
            return type && type !== 'normal';
          })
        )
          refresh();
      })
    : undefined;
  const ancestry = createAncestryWatch(
    el,
    ancestors,
    refresh,
    (nodes, document) => {
      ancestorNodes = nodes;
      dependencies.follow(nodes, document);
      if (document !== watchedDocument) {
        if (watchedDocument) watchDocument(watchedDocument, false);
        watchedDocument = document;
        if (document) watchDocument(document, true);
      }
      queryResize?.disconnect();
      for (const node of nodes) {
        if (node.nodeType === 1) queryResize?.observe(node as Element);
      }
    },
    'all',
  );
  const observeContent = (target: Node) =>
    content?.observe(target, {
      childList: true,
      characterData: true,
      attributes: true,
      subtree: true,
    });
  const listen = (target: EventTarget, bind: boolean) => {
    for (const event of events) {
      if (bind) target.addEventListener(event, refresh, true);
      else target.removeEventListener(event, refresh, true);
    }
  };
  const watchDocument = (doc: Document, bind: boolean) => {
    const method = bind ? 'addEventListener' : 'removeEventListener';
    doc.defaultView?.[method]('resize', refresh);
    doc.fonts?.[method]('loadingdone', refresh);
    doc.fonts?.[method]('loadingerror', refresh);
  };
  const refreshTargets = () => {
    // The old observed size can equal the size on reinsertion. Make the next
    // connected box report even if no observer saw the disconnected frame.
    const attached = el.isConnected;
    if (connected && !attached) reobserve();
    connected = attached;
    ancestry.refresh();
    const found = new Set<Node>();
    const enter = (target: Node) => {
      if (found.has(target) || target === el) return;
      found.add(target);
      if (target.nodeType === 1 || target.nodeType === 11) visit(target as Element | ShadowRoot);
    };
    const visit = (root: Element | ShadowRoot) => {
      const inspect = (element: Element) => {
        if (element.shadowRoot) enter(element.shadowRoot);
        if (element.localName === 'slot' && 'assignedNodes' in element) {
          for (const assigned of (element as HTMLSlotElement).assignedNodes()) enter(assigned);
        }
      };
      if (root.nodeType === 1) inspect(root as Element);
      for (const element of root.querySelectorAll('*')) inspect(element);
    };
    visit(el);
    let removed = false;
    for (const target of targets) {
      if (found.has(target)) continue;
      removed = true;
      listen(target, false);
    }
    if (removed) {
      content?.disconnect();
      observeContent(el);
    }
    for (const target of found) {
      if (!targets.has(target)) listen(target, true);
      if (removed || !targets.has(target)) observeContent(target);
    }
    targets = found;
  };
  observeContent(el);
  refreshTargets();
  listen(el, true);
  return {
    refresh: refreshTargets,
    disconnect() {
      active = false;
      if (content) maxContentObservers.delete(content);
      if (ancestors) maxContentObservers.delete(ancestors);
      ancestry.disconnect();
      dependencies.stop();
      content?.disconnect();
      queryResize?.disconnect();
      if (watchedDocument) watchDocument(watchedDocument, false);
      listen(el, false);
      for (const target of targets) listen(target, false);
      targets.clear();
    },
  };
}

/** The client box can change while both ResizeObserver boxes stay the same. */
function watchScrollClip(
  el: Element,
  sample: () => void,
  followDocument: (document: Document | undefined) => void,
): () => void {
  let watchedDocument: Document | undefined;
  let sheets: ReturnType<typeof watchStylesheets> | undefined;
  const refresh = () => {
    ancestry.refresh();
    sample();
  };
  const dependencies = watchStyleDependencies(() => sample());
  const Observer = el.ownerDocument?.defaultView?.MutationObserver;
  const observer = Observer && new Observer(refresh);
  const ancestry = createAncestryWatch(el, observer, refresh, (ancestors, document) => {
    followDocument(document);
    if (document?.scrollingElement !== el) dependencies.follow(ancestors, document);
    else dependencies.stop();
    observer?.observe(el, { attributes: true, attributeFilter: ['class', 'style'] });
    if (document !== watchedDocument) {
      sheets?.stop();
      watchedDocument = document;
      sheets =
        document && document.scrollingElement !== el
          ? watchStylesheets(document, sample)
          : undefined;
    }
    sheets?.follow(
      ancestors.filter((node): node is ShadowRoot => node.nodeType === 11 && 'host' in node),
    );
  });
  el.addEventListener('transitionend', sample);
  el.addEventListener('transitioncancel', sample);
  ancestry.refresh();
  return () => {
    ancestry.disconnect();
    dependencies.stop();
    sheets?.stop();
    el.removeEventListener('transitionend', sample);
    el.removeEventListener('transitioncancel', sample);
  };
}

export function observeScroll(s: HostState, dom: DomBindings, el: Element): () => void {
  const previous = dom.scrollTeardown;
  dom.scrollTeardown = null;
  previous?.();
  const read = () => {
    const offset = scrollOffset(el);
    setScroll(
      s,
      { x: offset.x - dom.scrollOriginX, y: offset.y - dom.scrollOriginY },
      scrollClip(el),
    );
  };
  const sample = () => sampleScroll(s, dom);
  dom.readScroll = read;
  let scrollTarget: Element | Document | undefined;
  let win: Window | null | undefined;
  const resizes = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(sample);
  resizes?.observe(el);
  const followDocument = (document: Document | undefined) => {
    const page = document?.scrollingElement === el;
    const next = page ? document : el;
    if (scrollTarget === next) return;
    scrollTarget?.removeEventListener('scroll', sample);
    win?.removeEventListener('resize', sample);
    scrollTarget = next;
    scrollTarget?.addEventListener('scroll', sample, { passive: true });
    win = page ? document?.defaultView : null;
    // The page scroller's visible box follows the window, not the element.
    win?.addEventListener('resize', sample);
  };
  const borderResizes =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sample) : undefined;
  borderResizes?.observe(el, { box: 'border-box' });
  const stopStyles = watchScrollClip(el, sample, followDocument);
  const off = () => {
    scrollTarget?.removeEventListener('scroll', sample);
    resizes?.disconnect();
    borderResizes?.disconnect();
    stopStyles();
    win?.removeEventListener('resize', sample);
    if (dom.scrollTeardown !== off) return;
    dom.scrollTeardown = null;
    dom.readScroll = null;
    setScroll(s, NO_SCROLL);
  };
  dom.scrollTeardown = off;
  sample();
  return off;
}

/** Read the corrected scroll and the resting pointer under a single host notice. */
export function setScrollOrigin(s: HostState, dom: DomBindings, x: number, y: number): void {
  if (dom.scrollOriginX === x && dom.scrollOriginY === y) return;
  dom.scrollOriginX = x;
  dom.scrollOriginY = y;
  if (dom.readScroll) sampleScroll(s, dom);
}

function sampleScroll(s: HostState, dom: DomBindings, readPreview?: () => void): void {
  holdNotices(s, () => {
    dom.readScroll?.();
    dom.readPointer?.();
    readPreview?.();
  });
  payNotice(s);
}

/** Resample a screen-space preview only while a surface has one bound. */
export function observePreviewScroll(
  s: HostState,
  dom: DomBindings,
  el: Element,
  read: (scroller: Node) => void,
): () => void {
  const listeners = surfaceScrollListeners(el, (scroller) =>
    sampleScroll(s, dom, () => read(scroller)),
  );
  const refresh = () => ancestry.refresh();
  const Observer = el.ownerDocument.defaultView?.MutationObserver;
  const observer = Observer && new Observer(refresh);
  const ancestry = createAncestryWatch(el, observer, refresh, listeners.follow);
  refresh();
  return () => {
    listeners.stop();
    ancestry.disconnect();
  };
}

export function observePointer(
  s: HostState,
  dom: DomBindings,
  el: Element,
  options: PointerOptions = {},
): () => void {
  const previous = dom.pointerTeardown;
  dom.pointerTeardown = null;
  dom.readPointer = null;
  dom.setPointerOver = null;
  previous?.();
  let over = options.over ?? 'box';
  const pointers = new Map<number, ScreenPoint>();
  /** `pointerMoved` is true when the pointer itself moved; otherwise the element did, under a resting
   *  pointer, and a shift under {@link RESTING_POINTER_SLACK} keeps the point it had. A layout
   *  that reads the pointer can move its own element (an overflow margin the scroll can only
   *  partly absorb), and re-reading every sub-pixel of that fed the layout its own rounding
   *  noise: a resting pointer over a swelled hand flipped between two points forever. */
  const read = (pointerMoved = false) => {
    if (pointers.size === 0) return false;
    let point: LayoutPoint | null = null;
    for (const pointer of pointers.values()) {
      if (pointInVisibleBox(pointer, el) || (over === 'panes' && pointOnDescendant(pointer, el))) {
        point = elementFrame(el).toLayout(pointer);
      }
    }
    const had = s.pointer;
    if (!pointerMoved && had && point && restingPointIsStable(had, point)) return false;
    const changed = setPointer(s, point);
    if (changed && !pointerMoved)
      trace(
        'container',
        `pointer: re-read under a moved element → ${point ? `${point.x},${point.y}` : 'off'}`,
      );
    return changed;
  };
  const reread = () => read();
  let win: Window | null | undefined;
  let frame: number | undefined;
  const trackPosition = () => {
    frame = undefined;
    if (pointers.size === 0) return;
    // A transform can change orientation without changing the bounding box.
    read();
    if (pointers.size > 0) frame = win?.requestAnimationFrame?.(trackPosition);
  };
  const scroll = surfaceScrollListeners(el, () => sampleScroll(s, dom));
  // React and other bindings may apply the transform after calling setView.
  const Observer = el.ownerDocument?.defaultView?.MutationObserver ?? globalThis.MutationObserver;
  const moved = () => {
    ancestry.refresh();
    read();
  };
  const viewChange = Observer ? new Observer(moved) : null;
  const ancestry = createAncestryWatch(el, viewChange, moved, (nodes, document) => {
    viewChange?.observe(el, { attributes: true, attributeFilter: ['class', 'style', 'slot'] });
    scroll.follow(nodes, document);
    bindWindow(document?.defaultView);
  });
  const move = (e: Event) => {
    const first = pointers.size === 0;
    const ev = e as PointerEvent;
    pointers.delete(ev.pointerId);
    pointers.set(ev.pointerId, screenPoint(ev));
    if (first) ancestry.refresh();
    read(true);
  };
  // A touch has no hover: its enter is the finger landing, and reading it would reshape the
  // layout under the finger before the tap's click is hit-tested (a swelled card lifts and
  // takes the click meant for the button under it). A touch counts once it moves.
  const enter = (e: Event) => {
    if ((e as PointerEvent).pointerType === 'touch') return;
    move(e);
  };
  const bindWindow = (next?: Window | null) => {
    if (win === next) return;
    if (frame !== undefined) win?.cancelAnimationFrame(frame);
    frame = undefined;
    win?.removeEventListener('resize', reread);
    win?.removeEventListener('blur', clear);
    win = next;
    frame = win?.requestAnimationFrame?.(trackPosition);
    win?.addEventListener('resize', reread);
    win?.addEventListener('blur', clear);
  };
  const stopWatching = () => {
    pointers.clear();
    bindWindow();
    scroll.clear();
    ancestry.disconnect();
  };
  const clear = () => {
    stopWatching();
    setPointer(s, null);
  };
  const leave = (event: Event) => {
    if (!pointers.delete((event as PointerEvent).pointerId)) return;
    if (pointers.size > 0) {
      read(true);
      return;
    }
    clear();
  };
  el.addEventListener('pointermove', move, true);
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointercancel', leave, true);
  const off = () => {
    stopWatching();
    scroll.stop();
    el.removeEventListener('pointermove', move, true);
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointerleave', leave);
    el.removeEventListener('pointercancel', leave, true);
    if (dom.pointerTeardown !== off) return;
    dom.pointerTeardown = null;
    dom.readPointer = null;
    dom.setPointerOver = null;
    setPointer(s, null);
  };
  dom.pointerTeardown = off;
  dom.readPointer = read;
  dom.setPointerOver = (next) => {
    if (next === over) return;
    over = next;
    read(true);
  };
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
    owner.disconnectInline?.();
  }
  dom.naturalTargets.clear();
}
