import { useLayoutEffect, useState } from 'react';
import { documentViewport } from '../../clip-box.js';
import type { DragController } from '../../dnd/DragController.js';
import { elementFrame, holdingAncestors } from '../../element-frame.js';
import {
  composedContains,
  composedParent,
  cumulativeZoom,
  isFullscreen,
  isNativeModal,
  isTopLayer,
  SVG_NS,
} from '../../view-dom.js';

import { scopedSheet } from '../scoped-sheet.js';

const retainBackdropRule = scopedSheet(
  '[data-windease-drag-host]::backdrop { display: none !important }',
);
const dragOverlays = new WeakSet<HTMLElement>();

/** The fullscreen element itself. Every root around a nested one reports its own
 *  shadow host in its place, so the deepest report is the real one. */
function fullscreenIn(document: Document, shadows: Iterable<ShadowRoot>): Element | null {
  let deepest: Element | null = document.fullscreenElement ?? null;
  for (const { fullscreenElement } of shadows) {
    if (fullscreenElement && (!deepest || composedContains(deepest, fullscreenElement)))
      deepest = fullscreenElement;
  }
  while (deepest?.shadowRoot?.fullscreenElement) deepest = deepest.shadowRoot.fullscreenElement;
  return deepest;
}

/** The nearest element around `element` that is in the top layer, itself included. */
function topLayerAncestor(
  element: Element | null | undefined,
  fullscreen: Element | null,
): Element | undefined {
  for (let at = element; at; at = composedParent(at))
    if (at === fullscreen || isTopLayer(at)) return at;
  return undefined;
}

/** SVG only renders HTML descendants inside a foreignObject. */
function htmlMount(layer: Element, source: Element | undefined): Element | null {
  if (layer.namespaceURI !== SVG_NS) return layer;
  for (let at = source; at && at !== layer; at = composedParent(at) ?? undefined) {
    if (at.localName === 'foreignObject' && composedContains(layer, at)) return at;
  }
  return layer.localName === 'foreignObject' ? layer : layer.querySelector('foreignObject');
}

/** Tell the ghost what of the document is on screen: less than `100vw` by `100vh` under a pinch
 *  zoom, or beside a classic scrollbar. */
function publishVisibleBox(host: HTMLElement, document: Document): void {
  const visual = document.defaultView?.visualViewport;
  const box = visual
    ? { x: visual.offsetLeft, y: visual.offsetTop, w: visual.width, h: visual.height }
    : documentViewport(document);
  if (!box) return;
  host.style.setProperty('--windease-visible-left', `${box.x}px`);
  host.style.setProperty('--windease-visible-top', `${box.y}px`);
  host.style.setProperty('--windease-visible-right', `${box.x + box.w}px`);
  host.style.setProperty('--windease-visible-bottom', `${box.y + box.h}px`);
}

/** Keep the fallback portal's fixed coordinate system aligned to the viewport. */
function alignFallback(host: HTMLElement): void {
  host.style.transform = '';
  // CSS zoom scales fixed descendants even when their containing block is the viewport.
  let needsAlignment = false;
  for (const { element, holds, style } of holdingAncestors(host)) {
    const zoom = Number.parseFloat(style.zoom);
    if (
      (element.namespaceURI === SVG_NS && element.localName === 'foreignObject') ||
      holds ||
      (zoom > 0 && zoom !== (style.zoom.endsWith('%') ? 100 : 1))
    ) {
      needsAlignment = true;
      break;
    }
  }
  if (!needsAlignment) return;
  host.style.transformOrigin = '0 0';
  const { matrix, origin } = elementFrame(host);
  const { a, b, c, d } = matrix;
  const { x, y } = origin;
  const determinant = a * d - b * c;
  if (!determinant || !Number.isFinite(determinant)) return;
  const inverse = [d, -b, -c, a, c * y - d * x, b * x - a * y].map((v) => v / determinant);
  host.style.transform = `matrix(${inverse.join(',')})`;
}

/** The element the drag ghost portals into: above every modal, popover and fullscreen element. */
export function useOverlayMount(
  target: Document | null,
  controller: DragController,
): HTMLElement | null {
  const session = controller.collapseDrag();
  const [layer, setLayer] = useState<{
    document: Document;
    host: HTMLElement;
    session: NonNullable<typeof session>;
  } | null>(null);
  useLayoutEffect(() => {
    const body = target?.body;
    if (!target || !body || !session) return;
    const host = target.createElement('div');
    dragOverlays.add(host);
    Object.assign(host.style, {
      all: 'unset',
      display: 'block',
      position: 'fixed',
      inset: '0 auto auto 0',
      margin: '0',
      padding: '0',
      border: '0',
      background: 'transparent',
      overflow: 'visible',
      width: '0',
      height: '0',
      pointerEvents: 'none',
      visibility: 'visible',
      zIndex: '2147483647',
    });
    const view = target.defaultView;
    const publish = () => publishVisibleBox(host, target);
    publish();
    const visual = view?.visualViewport;
    visual?.addEventListener('resize', publish);
    visual?.addEventListener('scroll', publish);
    view?.addEventListener('resize', publish);
    // Keep each root while it belongs to the drag document, even after its last target leaves.
    const seen = new Set<ShadowRoot>();
    const registered = new Set<ShadowRoot>();
    // Bottom to top, including openings announced before entering the layer.
    const layers: Element[] = [];
    const pending = new Set<Element>();
    const remove = (element: Element) => {
      const index = layers.indexOf(element);
      if (index >= 0) layers.splice(index, 1);
      pending.delete(element);
    };
    const enter = (element: Element) => {
      remove(element);
      layers.push(element);
    };
    // The fullscreen elements known to be open, which tells one opening from one coming back
    // when another closes.
    let fullscreens: Element[] = [];
    let popover = typeof host.showPopover === 'function';
    const shadowOf = (element: Element) => {
      if (element.shadowRoot) return element.shadowRoot;
      for (const root of seen) if (root.host === element) return root;
      return undefined;
    };
    /** What the pointer is over names the frontmost layer: a modal makes everything outside it
     *  inert, and its backdrop hits the dialog. */
    const layerAtCursor = (fullscreen: Element | null) => {
      const at = controller.state()?.cursor;
      if (!at) return undefined;
      let hit = target.elementFromPoint?.(at.x, at.y) ?? null;
      while (hit) {
        const shadow = shadowOf(hit);
        const inside = shadow?.elementFromPoint?.(at.x, at.y);
        if (!inside || inside === hit) break;
        hit = inside;
      }
      return topLayerAncestor(hit, fullscreen);
    };
    let guessed = false;
    let lastX: number | undefined;
    let lastY: number | undefined;
    let front: Element | undefined;
    let currentFullscreen: Element | null = null;
    const open = (element: Element) =>
      element.ownerDocument === target &&
      element.isConnected &&
      (element === currentFullscreen || isTopLayer(element));
    const pruneLayers = (expiredAnnouncements: boolean) => {
      for (let index = layers.length - 1; index >= 0; index--) {
        const element = layers[index]!;
        if (open(element)) pending.delete(element);
        else if (
          expiredAnnouncements ||
          !pending.has(element) ||
          !element.isConnected ||
          element.ownerDocument !== target
        )
          remove(element);
      }
    };
    const discoverLayers = (
      roots: readonly (Document | ShadowRoot)[],
      fullscreen: Element | null,
    ) => {
      const modals: Element[] = [];
      const add = (element: Element) => {
        if (!layers.includes(element)) {
          layers.push(element);
          guessed = true;
        }
      };
      for (const root of roots) {
        for (const element of root.querySelectorAll<HTMLElement>('dialog[open], [popover]')) {
          if (dragOverlays.has(element) || !open(element)) continue;
          if (isNativeModal(element)) {
            if (!fullscreen || composedContains(fullscreen, element)) modals.push(element);
          } else if (element !== fullscreen) add(element);
        }
      }
      if (fullscreen) add(fullscreen);
      for (const modal of modals) add(modal);
    };
    const resolveMount = (joined?: 'start' | ShadowRoot, frameOnly = false) => {
      const at = controller.state()?.cursor;
      const moved = at && (at.x !== lastX || at.y !== lastY);
      if (frameOnly && !pending.size && (!front || open(front)) && (!guessed || !moved)) return;
      lastX = at?.x;
      lastY = at?.y;
      const fullscreen = fullscreenIn(target, seen);
      currentFullscreen = fullscreen;
      pruneLayers(frameOnly);
      if (joined === 'start') {
        discoverLayers([...Array.from(seen).reverse(), target], fullscreen);
        const source = topLayerAncestor(controller.dragSourceElement, fullscreen);
        if (source) enter(source);
      } else if (joined) discoverLayers([joined], fullscreen);
      if (fullscreen && !fullscreens.includes(fullscreen)) fullscreens.push(fullscreen);
      const hit =
        guessed && (joined || moved || (front && !open(front)))
          ? layerAtCursor(fullscreen)
          : undefined;
      if (hit && open(hit)) {
        enter(hit);
        // Moving the pointer can reveal a previously unobserved layer.
      }
      front = undefined;
      for (let index = layers.length - 1; index >= 0; index--) {
        const layer = layers[index]!;
        if (open(layer)) {
          front = layer;
          break;
        }
      }
      // A shadow host counts as fullscreen for the element inside it that really is.
      if (front && fullscreen && !isNativeModal(front) && composedContains(front, fullscreen))
        front = fullscreen;
      const mount = front
        ? (shadowOf(front) ?? htmlMount(front, controller.dragSourceElement))
        : target.body;
      if (mount && host.parentNode !== mount) mount.append(host);
      if (!frameOnly && view) alignFallback(host);
    };
    const openPopover = () => {
      const zoom = host.parentElement ? cumulativeZoom(host.parentElement) : 1;
      host.style.zoom = zoom === 1 ? '' : String(1 / zoom);
      try {
        host.showPopover();
      } catch {
        return false;
      }
      try {
        return host.matches(':popover-open');
      } catch {
        // Some hosts expose the API without the corresponding selector.
        return true;
      }
    };
    const raise = () => {
      if (!popover) return;
      try {
        host.hidePopover();
      } catch {
        // The document or popover can be removed while a modal is opening.
      }
      if (!openPopover()) startFallback();
    };
    const recordFullscreen = () => {
      const fullscreen = fullscreenIn(target, seen);
      const entered = fullscreen && !fullscreens.includes(fullscreen);
      fullscreens = fullscreens.filter((el) => el === fullscreen || isFullscreen(el));
      if (entered) {
        fullscreens.push(fullscreen);
        enter(fullscreen);
      }
    };
    const respond = (opened: boolean, joined?: ShadowRoot) => {
      if (!popover) {
        resolveMount(joined);
        return;
      }

      currentFullscreen = fullscreens.at(-1) ?? null;
      pruneLayers(false);
      const detached = !host.isConnected || host.ownerDocument !== target;
      if (detached) target.body?.append(host);
      if (opened || detached) raise();
    };
    const onFullscreen = () => {
      recordFullscreen();
      respond(true);
    };
    const toggledPopover = (event: Event) => {
      const toggled = event.composedPath()[0];
      if (!toggled || !('nodeType' in toggled) || toggled.nodeType !== 1) return;
      const element = toggled as HTMLElement;
      if (
        !element.isConnected ||
        element.ownerDocument !== target ||
        dragOverlays.has(element) ||
        !element.hasAttribute('popover')
      )
        return;
      return element;
    };
    const onToggle = (event: Event) => {
      const element = toggledPopover(event);
      if (!element) return;
      const opened = (event as ToggleEvent).newState === 'open';
      if (opened && isTopLayer(element)) {
        if (!layers.includes(element)) enter(element);
        pending.delete(element);
      } else if (!isTopLayer(element)) remove(element);
      respond(opened);
    };
    const onHostToggle = (event: Event) => {
      if (
        popover &&
        (event as ToggleEvent).newState === 'closed' &&
        !isTopLayer(host) &&
        !openPopover()
      )
        startFallback();
    };
    const onBeforeToggle = (event: Event) => {
      const element = toggledPopover(event);
      if (!element || (event as ToggleEvent).newState !== 'open') return;
      const changes = observer?.takeRecords();
      if (changes?.length) onMutations(changes);
      if (pending.has(element)) return;
      remove(element);
      // A reentrant opening enters before any enclosing beforetoggle finishes.
      const firstPending = layers.findIndex((layer) => pending.has(layer) && !open(layer));
      if (firstPending === -1) layers.push(element);
      else layers.splice(firstPending, 0, element);
      pending.add(element);
    };
    const options = {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
      attributeOldValue: true,
    };
    const onMutations = (changes: MutationRecord[]) => {
      let pruned = false;
      for (const root of seen) {
        if (root.host.ownerDocument === target && (root.host.isConnected || registered.has(root)))
          continue;
        root.removeEventListener('toggle', onToggle, true);
        root.removeEventListener('beforetoggle', onBeforeToggle, true);
        seen.delete(root);
        pruned = true;
      }
      if (pruned && observer) {
        changes.push(...observer.takeRecords());
        observer.disconnect();
        observer.observe(target, options);
        for (const root of seen) observer.observe(root, options);
      }
      let opened = false;
      recordFullscreen();
      for (const { type, target: node, oldValue } of changes) {
        if (type !== 'attributes') continue;
        const dialog = node as HTMLDialogElement;
        if (
          dialog.localName !== 'dialog' ||
          !dialog.isConnected ||
          dialog.ownerDocument !== target ||
          oldValue !== null ||
          !dialog.open
        )
          continue;
        opened = true;
        if (isNativeModal(dialog)) {
          if (pending.size) guessed = true;
          enter(dialog);
        }
      }
      respond(opened);
    };
    const observer =
      view && typeof view.MutationObserver === 'function'
        ? new view.MutationObserver(onMutations)
        : null;
    observer?.observe(target, options);
    host.addEventListener('toggle', onHostToggle);
    target.addEventListener('toggle', onToggle, true);
    target.addEventListener('beforetoggle', onBeforeToggle, true);
    let started = false;
    const unwatch = controller.watchDragShadows((root, present) => {
      if (!present) {
        registered.delete(root);
        // Drain openings already queued, while retaining the listener for pending toggles.
        onMutations(observer?.takeRecords() ?? []);
        return;
      }
      if (root.host.ownerDocument !== target) return;
      registered.add(root);
      if (!seen.has(root) && root.host.isConnected) {
        seen.add(root);
        observer?.observe(root, options);
        root.addEventListener('toggle', onToggle, true);
        root.addEventListener('beforetoggle', onBeforeToggle, true);
        // What opened in this root before it was watched went unseen.
        if (started) respond(true, root);
      }
    });
    // A containing block can move with no event to say so: a transition, an animation, a script.
    let frame = 0;
    const follow = () => {
      if (!view) return;
      resolveMount(undefined, true);
      alignFallback(host);
      frame = view.requestAnimationFrame(follow);
    };
    let backdrop: ReturnType<typeof retainBackdropRule> | undefined;
    const startFallback = () => {
      backdrop?.release();
      backdrop = undefined;
      popover = false;
      host.removeAttribute('popover');
      host.style.zoom = '';
      resolveMount('start');
      if (view) frame = view.requestAnimationFrame(follow);
    };
    if (popover) {
      host.setAttribute('popover', 'manual');
      host.setAttribute('data-windease-drag-host', '');
      body.append(host);
      backdrop = retainBackdropRule(host);
      if (!openPopover()) startFallback();
    } else {
      startFallback();
    }
    started = true;
    setLayer({ document: target, host, session });
    // Captured, so content that stops the event cannot hide its fullscreen from the ghost.
    target.addEventListener('fullscreenchange', onFullscreen, true);
    return () => {
      unwatch();
      observer?.disconnect();
      host.removeEventListener('toggle', onHostToggle);
      target.removeEventListener('toggle', onToggle, true);
      target.removeEventListener('beforetoggle', onBeforeToggle, true);
      target.removeEventListener('fullscreenchange', onFullscreen, true);
      visual?.removeEventListener('resize', publish);
      visual?.removeEventListener('scroll', publish);
      view?.removeEventListener('resize', publish);
      view?.cancelAnimationFrame(frame);
      for (const shadow of seen) {
        shadow.removeEventListener('toggle', onToggle, true);
        shadow.removeEventListener('beforetoggle', onBeforeToggle, true);
      }
      backdrop?.release();
      host.remove();
    };
  }, [controller, session, target]);
  return layer?.document === target && layer.session === session ? layer.host : null;
}
