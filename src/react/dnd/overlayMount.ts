import { useLayoutEffect, useState } from 'react';
import type { DragController } from '../../dnd/DragController.js';
import { elementFrame, holdingAncestors } from '../../element-frame.js';
import { composedContains, composedParent } from '../../view-dom.js';

const dragOverlays = new WeakSet<HTMLElement>();

function isModal(element: Element): boolean {
  if (!element.isConnected) return false;
  try {
    return element.matches('dialog:modal');
  } catch {
    return false;
  }
}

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

function closestModal(element: Element | null | undefined): Element | undefined {
  for (let at = element; at; at = composedParent(at)) if (isModal(at)) return at;
  return undefined;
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
    const shadows = new Set<ShadowRoot>();
    // The fallback's roots, kept after their target leaves: a connected one still hides its
    // fullscreen element and modals.
    const seen = new Set<ShadowRoot>();
    // Modals and fullscreen elements in the order they entered the top layer, oldest first.
    const topLayer: Element[] = [];
    const enter = (element: Element) => {
      const at = topLayer.indexOf(element);
      if (at >= 0) topLayer.splice(at, 1);
      topLayer.push(element);
    };
    let popover = typeof host.showPopover === 'function';
    const modalAtCursor = () => {
      const at = controller.state()?.cursor;
      if (!at) return undefined;
      let hit = target.elementFromPoint?.(at.x, at.y) ?? null;
      while (hit) {
        const shadow = hit.shadowRoot ?? [...seen].find((scope) => scope.host === hit);
        const inside = shadow?.elementFromPoint?.(at.x, at.y);
        if (!inside || inside === hit) break;
        hit = inside;
      }
      return closestModal(hit);
    };
    /** Place the modals that opened unseen: the one under the cursor is on top, and
     *  any other is above the fullscreen element only when inside it. */
    const enterUnseen = (root: Document | ShadowRoot, fullscreen: Element | null) => {
      const hit = modalAtCursor();
      if (hit && !topLayer.includes(hit)) topLayer.push(hit);
      for (const dialog of [...root.querySelectorAll('dialog[open]')].reverse()) {
        if (!isModal(dialog) || topLayer.includes(dialog)) continue;
        const above = fullscreen !== null && composedContains(fullscreen, dialog);
        topLayer.splice(above ? topLayer.indexOf(fullscreen) + 1 : 0, 0, dialog);
      }
    };
    const fallback = (joined: Iterable<Document | ShadowRoot> = []) => {
      for (const root of seen) if (!shadows.has(root) && !root.host.isConnected) seen.delete(root);
      const fullscreen = fullscreenIn(target, seen);
      for (let i = topLayer.length - 1; i >= 0; i--) {
        const element = topLayer[i];
        if (element && element !== fullscreen && !isModal(element) && !isFullscreen(element))
          topLayer.splice(i, 1);
      }
      if (fullscreen && !topLayer.includes(fullscreen)) topLayer.push(fullscreen);
      for (const root of joined) {
        if (root === target) {
          const source = closestModal(controller.dragSourceElement);
          if (source) enter(source);
        }
        enterUnseen(root, fullscreen);
      }
      let top = topLayer.at(-1);
      if (!top || !isModal(top)) {
        const hit = modalAtCursor();
        if (hit && !topLayer.includes(hit)) topLayer.push(hit);
        top = topLayer.at(-1);
      }
      const mount = top ?? target.body;
      if (mount && host.parentNode !== mount) mount.append(host);
      if (view) alignFallback(host, view);
    };
    if (popover) {
      host.setAttribute('popover', 'manual');
      body.append(host);
      try {
        host.showPopover();
      } catch {
        popover = false;
        host.removeAttribute('popover');
      }
    }
    const raise = () => {
      if (!popover) return;
      try {
        host.hidePopover();
        host.showPopover();
      } catch {
        // The document or popover can be removed while a modal is opening.
      }
    };
    const onFullscreen = () => {
      if (popover) raise();
      else fallback();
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
      for (const { type, target: dialog, oldValue } of changes) {
        if (type !== 'attributes' || !(dialog instanceof view.HTMLDialogElement)) continue;
        if (popover) opened ||= dialog.open;
        else if (oldValue === null && isModal(dialog)) enter(dialog);
      }
      if (!popover) fallback();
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
        else fallback([root]);
      } else {
        shadows.delete(root);
        root.removeEventListener('toggle', onToggle, true);
        // Disconnecting drops the queued records of every root, not only this one.
        const queued = observer?.takeRecords() ?? [];
        observer?.disconnect();
        observer?.observe(target, options);
        for (const shadow of shadows) observer?.observe(shadow, options);
        onMutations(queued);
      }
    });
    started = true;
    if (!popover) fallback([target, ...shadows]);
    setLayer({ document: target, host });
    // Captured, so content that stops the event cannot hide its fullscreen from the ghost.
    target.addEventListener('fullscreenchange', onFullscreen, true);
    // A containing block can move with no event to say so: a transition, an animation, a script.
    let frame = 0;
    const follow = () => {
      if (!view) return;
      alignFallback(host, view);
      frame = view.requestAnimationFrame(follow);
    };
    if (!popover && view) frame = view.requestAnimationFrame(follow);
    return () => {
      unwatch();
      observer?.disconnect();
      target.removeEventListener('toggle', onToggle, true);
      target.removeEventListener('fullscreenchange', onFullscreen, true);
      view?.cancelAnimationFrame(frame);
      for (const shadow of shadows) shadow.removeEventListener('toggle', onToggle, true);
      host.remove();
    };
  }, [controller, target]);
  return layer?.document === target ? layer.host : null;
}
