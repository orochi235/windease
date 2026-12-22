import { CSS_VISIBILITY_EVENTS } from './css-visibility-events.js';

/**
 * Events that leave the shell or a pane somewhere new. None crosses a shadow
 * root, so every tree around the shell needs its own listener. A CSS transition or animation changes no
 * attribute and resizes nothing, so its end is the only notice it gives.
 */
const MOVE_EVENTS = ['scroll', ...CSS_VISIBILITY_EVENTS];
const CAPTURE = { passive: true, capture: true };

export function listenForMoves(target: EventTarget, listener: (event: Event) => void): void {
  for (const type of MOVE_EVENTS) target.addEventListener(type, listener, CAPTURE);
}

export function ignoreMoves(target: EventTarget, listener: (event: Event) => void): void {
  for (const type of MOVE_EVENTS) target.removeEventListener(type, listener, CAPTURE);
}
