interface TouchGuard {
  retained: number;
  claims: Map<number | undefined, number>;
  onTouchMove(event: TouchEvent): void;
}

const guards = new WeakMap<Window, TouchGuard>();
const noop = () => {};

function guardFor(targetWindow: Window): TouchGuard {
  const existing = guards.get(targetWindow);
  if (existing) return existing;
  const claims = new Map<number | undefined, number>();
  const guard: TouchGuard = {
    retained: 0,
    claims,
    onTouchMove(event) {
      if (!event.cancelable || claims.size === 0) return;
      if (
        claims.has(undefined) ||
        Array.from(event.changedTouches ?? []).some((touch) => claims.has(touch.identifier))
      ) {
        event.preventDefault();
      }
    },
  };
  guards.set(targetWindow, guard);
  return guard;
}

/**
 * Keep a non-passive `touchmove` capture listener on `targetWindow` until the returned
 * function is called. A browser decides at `touchstart` whether it may scroll
 * without waiting on script, so retain it while a hold-to-drag source is mounted.
 */
export function retainTouchMoveGuard(targetWindow?: Window): () => void {
  const view = targetWindow ?? (typeof window === 'undefined' ? undefined : window);
  return view ? retainTouchMoveGuardFor(view) : noop;
}

/** @internal Keep one touch guard per drag source document. */
export function retainTouchMoveGuardFor(targetWindow: Window): () => void {
  const guard = guardFor(targetWindow);
  if (guard.retained++ === 0) {
    targetWindow.addEventListener('touchmove', guard.onTouchMove, {
      passive: false,
      capture: true,
    });
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--guard.retained === 0) {
      targetWindow.removeEventListener('touchmove', guard.onTouchMove, true);
    }
  };
}

/** Cancel moves of the claimed touch until released. Without an identifier,
 *  cancel all touch moves. Needs a retained guard in the same window. */
export function claimTouchMoves(identifier?: number, targetWindow?: Window): () => void {
  const view = targetWindow ?? (typeof window === 'undefined' ? undefined : window);
  return view ? claimTouchMovesFor(view, identifier) : noop;
}

/** @internal Claim only moves in the pressed grip's window. */
export function claimTouchMovesFor(targetWindow: Window, identifier?: number): () => void {
  const { claims } = guardFor(targetWindow);
  claims.set(identifier, (claims.get(identifier) ?? 0) + 1);
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const remaining = (claims.get(identifier) ?? 1) - 1;
    if (remaining) claims.set(identifier, remaining);
    else claims.delete(identifier);
  };
}

/**
 * @internal Let a claimed touch on `grip` be canceled, without slowing scrolling elsewhere on
 * the page. A `display: contents` grip has no box for the browser to find the listener by, so
 * a touch on it still scrolls unless an ancestor listens.
 */
export function listenForGripTouch(grip: Element | null): (() => void) | undefined {
  if (!grip) return;
  const onTouchMove = (event: Event) => {
    const view = grip.ownerDocument.defaultView;
    if (view) guards.get(view)?.onTouchMove(event as TouchEvent);
  };
  grip.addEventListener('touchmove', onTouchMove, { passive: false });
  return () => grip.removeEventListener('touchmove', onTouchMove);
}

/** @internal React ref cleanup retains each mounted grip's own touch guard. */
export function retainGripTouchGuard(element: Element | null): (() => void) | undefined {
  const targetWindow = element?.ownerDocument.defaultView;
  return targetWindow ? retainTouchMoveGuardFor(targetWindow) : undefined;
}
