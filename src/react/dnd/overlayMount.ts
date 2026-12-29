import { useLayoutEffect, useState } from 'react';
import { type DragController, documentViewport } from '../../dnd/DragController.js';
import { elementFrame, holdingAncestors } from '../../element-frame.js';
import { composedContains, composedParent, isNativeModal } from '../../view-dom.js';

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

function isFullscreen(element: Element): boolean {
  try {
    return element.matches(':fullscreen');
  } catch {
    return false;
  }
}

/** The nearest element around `element` that is in the top layer, itself included. */
function topLayerAncestor(
  element: Element | null | undefined,
  fullscreen: Element | null,
): Element | undefined {
  for (let at = element; at; at = composedParent(at))
    if (at === fullscreen || isNativeModal(at) || isFullscreen(at)) return at;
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
  // The host is fixed, so the first ancestor that holds it is its containing block.
  if (![...holdingAncestors(host)].some(({ holds }) => holds)) return;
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
  const [layer, setLayer] = useState<{ document: Document; host: HTMLElement } | null>(null);
  useLayoutEffect(() => {
    const body = target?.body;
    if (!target || !body) return;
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
      zIndex: '2147483647',
    });
    const view = target.defaultView;
    const publish = () => publishVisibleBox(host, target);
    publish();
    const visual = view?.visualViewport;
    visual?.addEventListener('resize', publish);
    visual?.addEventListener('scroll', publish);
    view?.addEventListener('resize', publish);
    const shadows = new Set<ShadowRoot>();
    // The fallback's roots, kept after their target leaves: a connected one still hides its
    // fullscreen element and modals.
    const seen = new Set<ShadowRoot>();
    // The modals and fullscreen elements that opened while this watched, oldest first. What was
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
    let provisional = false;
    let front: Element | undefined;
    let currentFullscreen: Element | null = null;
    const resolveMount = (joined?: 'start' | ShadowRoot, frameOnly = false) => {
      let frameHit: Element | undefined;
      if (
        frameOnly &&
        (!front ||
          (front.isConnected &&
            (front === currentFullscreen || isNativeModal(front) || isFullscreen(front))))
      ) {
        if (!provisional) return;
        frameHit = layerAtCursor(currentFullscreen);
        if (!frameHit) return;
      }
      for (const root of seen) if (!shadows.has(root) && !root.host.isConnected) seen.delete(root);
      const fullscreen = fullscreenIn(target, seen);
      currentFullscreen = fullscreen;
      // One found deeper in the root now joining was open all along.
      if (
        joined &&
        fullscreen &&
        (joined === 'start' || fullscreens.some((outer) => composedContains(outer, fullscreen)))
      )
        fullscreens.push(fullscreen);
      for (let i = observed.length - 1; i >= 0; i--) {
        const element = observed[i];
        if (element && element !== fullscreen && !isNativeModal(element) && !isFullscreen(element))
          observed.splice(i, 1);
      }
      uncertainOrder ||= joined !== undefined && joined !== 'start';
      const hit =
        frameHit ?? (uncertainOrder || !observed.length ? layerAtCursor(fullscreen) : undefined);
      if (hit && uncertainOrder) {
        if (hit !== observed.at(-1)) observed.length = 0;
        uncertainOrder = false;
      }
      front =
        observed.at(-1) ??
        hit ??
        (joined === 'start'
          ? topLayerAncestor(controller.dragSourceElement, fullscreen)
          : undefined) ??
        likelyLayer(fullscreen);
      if (!front) uncertainOrder = false;
      provisional = front !== undefined && (uncertainOrder || (!observed.length && !hit));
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
    const onFullscreen = () => {
      if (popover) raise();
      else {
        recordFullscreen();
        resolveMount();
      }
    };
    const onToggle = (event: Event) => {
      const toggled = event.composedPath()[0];
      if (
        (event as ToggleEvent).newState === 'open' &&
        view &&
        toggled instanceof view.HTMLElement &&
        !dragOverlays.has(toggled) &&
        toggled.hasAttribute('popover')
      )
        raise();
    };
    const onMutations = (changes: MutationRecord[]) => {
      if (!view) return;
      let opened = false;
      if (!popover) recordFullscreen();
      for (const { type, target: dialog, oldValue } of changes) {
        if (type !== 'attributes' || !(dialog instanceof view.HTMLDialogElement)) continue;
        if (popover) opened ||= dialog.open;
        else if (oldValue === null && isNativeModal(dialog)) enter(dialog);
      }
      if (!popover) resolveMount();
      else if (opened) raise();
    };
    const observer =
      view && typeof view.MutationObserver === 'function'
        ? new view.MutationObserver(onMutations)
        : null;
    const options = {
      subtree: true,
      childList: !popover,
      attributes: true,
      attributeFilter: ['open'],
      attributeOldValue: true,
    };
    observer?.observe(target, options);
    target.addEventListener('toggle', onToggle, true);
    let started = false;
    const unwatch = controller.watchDragShadows((root, present) => {
      if (present) {
        shadows.add(root);
        if (!popover) seen.add(root);
        observer?.observe(root, options);
        root.addEventListener('toggle', onToggle, true);
        // What opened in this root before it was watched went unseen.
        if (!started) return;
        if (popover) raise();
        else resolveMount(root);
      } else {
        shadows.delete(root);
        root.removeEventListener('toggle', onToggle, true);
        // Disconnecting drops the queued records of every root, not only this one.
        const queued = observer?.takeRecords() ?? [];
        observer?.disconnect();
        observer?.observe(target, options);
        for (const shadow of popover ? shadows : seen) observer?.observe(shadow, options);
        onMutations(queued);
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
      options.childList = true;
      observer?.observe(target, options);
      for (const root of shadows) {
        seen.add(root);
        observer?.observe(root, options);
      }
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
    setLayer({ document: target, host });
    // Captured, so content that stops the event cannot hide its fullscreen from the ghost.
    target.addEventListener('fullscreenchange', onFullscreen, true);
    return () => {
      unwatch();
      observer?.disconnect();
      target.removeEventListener('toggle', onToggle, true);
      target.removeEventListener('fullscreenchange', onFullscreen, true);
      visual?.removeEventListener('resize', publish);
      visual?.removeEventListener('scroll', publish);
      view?.removeEventListener('resize', publish);
      view?.cancelAnimationFrame(frame);
      for (const shadow of shadows) shadow.removeEventListener('toggle', onToggle, true);
      host.remove();
    };
  }, [controller, target]);
  return layer?.document === target ? layer.host : null;
}
