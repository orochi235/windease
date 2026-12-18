import { useLayoutEffect, useState } from 'react';
import type { DragController, DragState } from '../../dnd/DragController.js';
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
  cursor: DragState['cursor'],
): HTMLElement | null {
  const [layer, setLayer] = useState<{
    document: Document;
    host: HTMLElement;
    align: () => void;
  } | null>(null);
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
    const openedModals: Element[] = [];
    let popover = typeof host.showPopover === 'function';
    const align = () => {
      if (!popover && view) alignFallback(host, view);
    };
    const fallback = () => {
      const fullscreen =
        [...shadows].map((root) => root.fullscreenElement).find(Boolean) ??
        target.fullscreenElement;
      const usable = (element: Element) =>
        isModal(element) && (!fullscreen || composedContains(fullscreen, element));
      for (let i = openedModals.length - 1; i >= 0; i--) {
        const dialog = openedModals[i];
        if (dialog && !isModal(dialog)) openedModals.splice(i, 1);
      }
      let modal = [...openedModals].reverse().find(usable);
      const at = controller.state()?.cursor;
      if (!modal && at) {
        let hit = target.elementFromPoint?.(at.x, at.y) ?? null;
        while (hit) {
          const shadow = hit.shadowRoot ?? [...shadows].find((scope) => scope.host === hit);
          const inside = shadow?.elementFromPoint?.(at.x, at.y);
          if (!inside || inside === hit) break;
          hit = inside;
        }
        for (let element = hit; element; element = composedParent(element)) {
          if (usable(element)) {
            modal = element;
            break;
          }
        }
      }
      if (!modal && host.parentElement && usable(host.parentElement)) modal = host.parentElement;
      for (
        let node = controller.dragSourceElement;
        !modal && node;
        node = composedParent(node) ?? undefined
      ) {
        if (usable(node)) modal = node;
      }
      if (!modal) {
        for (const root of [target, ...shadows]) {
          for (const dialog of root.querySelectorAll('dialog[open]')) {
            if (usable(dialog)) modal = dialog;
          }
        }
      }
      const mount = modal ?? fullscreen ?? target.body;
      if (mount && host.parentNode !== mount) mount.append(host);
      align();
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
    const observer =
      view && typeof view.MutationObserver === 'function'
        ? new view.MutationObserver((changes) => {
            const changed = changes.filter(
              ({ type, target }) =>
                type === 'attributes' && target instanceof view.HTMLDialogElement,
            );
            if (popover) {
              if (changed.some(({ target }) => (target as HTMLDialogElement).open)) raise();
            } else {
              for (const { target: dialog, oldValue } of changed) {
                if (!(dialog instanceof view.HTMLDialogElement)) continue;
                const opened = isModal(dialog);
                if (opened && oldValue !== null) continue;
                const at = openedModals.indexOf(dialog);
                if (at >= 0) openedModals.splice(at, 1);
                if (opened) openedModals.push(dialog);
              }
              fallback();
            }
          })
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
    const unwatch = controller.watchDragShadows((root, present) => {
      if (present) {
        shadows.add(root);
        observer?.observe(root, options);
        root.addEventListener('toggle', onToggle, true);
        root.addEventListener('scroll', align, true);
      } else {
        shadows.delete(root);
        root.removeEventListener('toggle', onToggle, true);
        root.removeEventListener('scroll', align, true);
        observer?.disconnect();
        observer?.observe(target, options);
        for (const shadow of shadows) observer?.observe(shadow, options);
      }
      if (!popover) fallback();
    });
    if (!popover) fallback();
    setLayer({ document: target, host, align });
    target.addEventListener('fullscreenchange', onFullscreen);
    view?.addEventListener('scroll', align, true);
    view?.addEventListener('resize', align);
    return () => {
      unwatch();
      observer?.disconnect();
      target.removeEventListener('toggle', onToggle, true);
      target.removeEventListener('fullscreenchange', onFullscreen);
      view?.removeEventListener('scroll', align, true);
      view?.removeEventListener('resize', align);
      for (const shadow of shadows) {
        shadow.removeEventListener('toggle', onToggle, true);
        shadow.removeEventListener('scroll', align, true);
      }
      host.remove();
    };
  }, [controller, target]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: The fallback containing block can move between cursor samples.
  useLayoutEffect(() => {
    if (layer?.document === target) layer?.align();
  }, [layer, target, cursor]);
  return layer?.document === target ? layer.host : null;
}
