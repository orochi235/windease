import type { DragEvent as ReactDragEvent } from 'react';

/**
 * Refuse the browser's own drag-and-drop on a pointer-driven handle.
 *
 * WebKit starts a native drag on a plain element partway through a pointer
 * gesture and then stops delivering pointer events entirely — no further
 * `pointermove`, no `pointerup`, no `pointercancel` — so a drag freezes
 * wherever it was and the handle never learns the gesture ended.
 *
 * @internal
 */
export function preventNativeDrag(event: ReactDragEvent<Element>): void {
  event.preventDefault();
}

/**
 * Refuse the browser's drags and text selection anywhere in the page while `handle` is held,
 * until the returned function is called.
 *
 * A press on selected text drags the selection, and that drag starts on the selected element
 * rather than the handle, where {@link preventNativeDrag} never hears it. The gesture would then
 * freeze the same way. A held handle selects nothing either, so it leaves none for the next press.
 *
 * @internal
 */
export function holdNativeDrag(handle: Element): () => void {
  // A closed shadow root hides its own events from the window.
  const root = handle.getRootNode();
  const targets = new Set<EventTarget | null>([handle.ownerDocument.defaultView, root]);
  const refuse = (event: Event) => event.preventDefault();
  for (const target of targets)
    for (const type of ['dragstart', 'selectstart']) target?.addEventListener(type, refuse, true);
  return () => {
    for (const target of targets)
      for (const type of ['dragstart', 'selectstart'])
        target?.removeEventListener(type, refuse, true);
  };
}

const EDITOR = 'input, textarea, select';
const EDITING_HOST =
  '[contenteditable=""], [contenteditable="true" i], [contenteditable="false" i], [contenteditable="plaintext-only" i]';

export function isEditable(path: readonly Element[], wrapper: Element): boolean {
  if (wrapper.matches(EDITOR) || path.some((element) => element.matches(EDITOR))) return true;
  const pressed = path[0] ?? wrapper;
  if ('isContentEditable' in pressed) return pressed.isContentEditable === true;
  for (let element: Element | null = pressed; element; element = element.parentElement) {
    if (element.matches(EDITING_HOST)) {
      return element.getAttribute('contenteditable')?.toLowerCase() !== 'false';
    }
  }
  return pressed.ownerDocument.designMode?.toLowerCase() === 'on';
}
