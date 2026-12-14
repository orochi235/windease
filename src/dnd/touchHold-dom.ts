let retained = 0;
const claims = new Map<number | undefined, number>();

function onTouchMove(e: TouchEvent): void {
  if (!e.cancelable || claims.size === 0) return;
  if (
    claims.has(undefined) ||
    Array.from(e.changedTouches ?? []).some((touch) => claims.has(touch.identifier))
  ) {
    e.preventDefault();
  }
}

/**
 * Keep a non-passive `touchmove` capture listener on `window` until the returned
 * function is called. A browser decides at `touchstart` whether it may scroll
 * without waiting on script, so a listener added once a hold arms comes too
 * late to stop the scroll: hold it for as long as a hold-to-drag source is
 * mounted.
 */
export function retainTouchMoveGuard(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (retained++ === 0)
    window.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--retained === 0) window.removeEventListener('touchmove', onTouchMove, true);
  };
}

/** Cancel moves of the claimed touch until released. Without an identifier,
 *  cancel all touch moves. Needs a retained guard. */
export function claimTouchMoves(identifier?: number): () => void {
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
