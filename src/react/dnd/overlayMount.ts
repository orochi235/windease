import { useLayoutEffect, useState } from 'react';
import { documentViewport } from '../../clip-box.js';
import type { DragController } from '../../dnd/DragController.js';
import { elementFrame, holdingAncestors } from '../../element-frame.js';
import {
  composedContains,
  composedParent,
  isFullscreen,
  isNativeModal,
  isTopLayer,
} from '../../view-dom.js';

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
function alignFallback(host: HTMLElement, view: Window): void {
  host.style.transform = '';
  host.style.width = '0';
  host.style.height = '0';
  // CSS zoom scales fixed descendants even when their containing block is the viewport.
  let needsAlignment = false;
  for (const { holds, style } of holdingAncestors(host)) {
    const zoom = Number.parseFloat(style.zoom);
    if (holds || (zoom > 0 && zoom !== (style.zoom.endsWith('%') ? 100 : 1))) {
      needsAlignment = true;
      break;
    }
  }
  if (!needsAlignment) return;
  host.style.width = `${view.innerWidth}px`;
  host.style.height = `${view.innerHeight}px`;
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
    // The modals, popovers and fullscreen elements that opened while this watched, oldest first. What was
    // open before is never listed, since nothing says in what order it opened.
    const observed: Element[] = [];
    const enter = (element: Element) => {
      const at = observed.indexOf(element);
      if (at >= 0) observed.splice(at, 1);
      observed.push(element);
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
    /** A guess for when the pointer is over nothing: the last modal in DOM order, or the
     *  fullscreen element when it holds no modal. */
    const likelyLayer = (fullscreen: Element | null) => {
      for (const root of [target, ...seen]) {
        const modal = [...root.querySelectorAll('dialog[open]')]
          .reverse()
          .find(
            (dialog) =>
              isNativeModal(dialog) && (!fullscreen || composedContains(fullscreen, dialog)),
          );
        if (modal) return modal;
      }
      return fullscreen ?? undefined;
    };
    let uncertainOrder = false;
    const preexisting = new Set<Element>();
    const discoverLayers = (root: Document | ShadowRoot) => {
      for (const element of root.querySelectorAll<HTMLElement>('dialog[open], [popover]')) {
        if (!dragOverlays.has(element) && !observed.includes(element) && isTopLayer(element))
          preexisting.add(element);
      }
    };
    let provisional = false;
    let lastX: number | undefined;
    let lastY: number | undefined;
    let front: Element | undefined;
    let currentFullscreen: Element | null = null;
    const pruneObserved = (fullscreen: Element | null) => {
      for (let i = observed.length - 1; i >= 0; i--) {
        const element = observed[i];
        if (
          element &&
          (element.ownerDocument !== target ||
            !element.isConnected ||
            (element !== fullscreen && !isTopLayer(element)))
        )
          observed.splice(i, 1);
      }
    };
    const resolveMount = (joined?: 'start' | ShadowRoot, frameOnly = false) => {
      let frameHit: Element | undefined;
      if (
        frameOnly &&
        (!front ||
          (front.ownerDocument === target &&
            front.isConnected &&
            (front === currentFullscreen || isTopLayer(front))))
      ) {
        if (!provisional) return;
        const at = controller.state()?.cursor;
        if (!at || (at.x === lastX && at.y === lastY)) return;
        lastX = at.x;
        lastY = at.y;
        frameHit = layerAtCursor(currentFullscreen);
        if (!frameHit) return;
      }
      const fullscreen = fullscreenIn(target, seen);
      currentFullscreen = fullscreen;
      if (joined === 'start') {
        discoverLayers(target);
        for (const root of seen) discoverLayers(root);
      } else if (joined) discoverLayers(joined);
      if (joined && fullscreen && !observed.includes(fullscreen)) preexisting.add(fullscreen);
      for (const element of preexisting) {
        if (element.ownerDocument !== target || !element.isConnected || !isTopLayer(element))
          preexisting.delete(element);
      }
      // One found deeper in the root now joining was open all along.
      if (
        joined &&
        fullscreen &&
        (joined === 'start' || fullscreens.some((outer) => composedContains(outer, fullscreen)))
      )
        fullscreens.push(fullscreen);
      pruneObserved(fullscreen);
      uncertainOrder ||= joined !== undefined && joined !== 'start';
      const hit =
        frameHit ?? (uncertainOrder || !observed.length ? layerAtCursor(fullscreen) : undefined);
      if (hit && uncertainOrder) {
        if (hit !== observed.at(-1)) {
          for (const layer of observed) preexisting.add(layer);
          observed.length = 0;
        }
        uncertainOrder = false;
      }
      front =
        observed.at(-1) ??
        hit ??
        (joined === 'start'
          ? topLayerAncestor(controller.dragSourceElement, fullscreen)
          : undefined) ??
        likelyLayer(fullscreen) ??
        (front && preexisting.has(front) ? front : undefined);
      if (!front) uncertainOrder = false;
      provisional =
        uncertainOrder ||
        (!observed.length &&
          (preexisting.size > (front && preexisting.has(front) ? 1 : 0) || (!!front && !hit)));
      if (!frameOnly) {
        const at = controller.state()?.cursor;
        lastX = at?.x;
        lastY = at?.y;
      }
      // A shadow host counts as fullscreen for the element inside it that really is.
      if (front && fullscreen && !isNativeModal(front) && composedContains(front, fullscreen))
        front = fullscreen;
      const mount = front ? (shadowOf(front) ?? front) : target.body;
      if (mount && host.parentNode !== mount) mount.append(host);
      if (!frameOnly && view) alignFallback(host, view);
    };
    const openPopover = () => {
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
      pruneObserved(fullscreens.at(-1) ?? null);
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
      if (opened && !observed.includes(element) && isTopLayer(element)) enter(element);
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
      preexisting.delete(element);
      enter(element);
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
        if (root.host.isConnected && root.host.ownerDocument === target) continue;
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
          preexisting.delete(dialog);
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
        // Drain openings already queued, while retaining the listener for pending toggles.
        onMutations(observer?.takeRecords() ?? []);
      } else if (!seen.has(root) && root.host.isConnected && root.host.ownerDocument === target) {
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
      alignFallback(host, view);
      frame = view.requestAnimationFrame(follow);
    };
    const startFallback = () => {
      popover = false;
      host.removeAttribute('popover');
      resolveMount('start');
      if (view) frame = view.requestAnimationFrame(follow);
    };
    if (popover) {
      host.setAttribute('popover', 'manual');
      body.append(host);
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
      host.remove();
    };
  }, [controller, session, target]);
  return layer?.document === target && layer.session === session ? layer.host : null;
}
