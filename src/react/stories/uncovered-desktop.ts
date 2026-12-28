import type { KeyboardEvent } from 'react';
import { asNodeId, desktopStrategy, type Rect, type Store } from '../../index.js';

export type Box = Pick<Rect, 'x' | 'y' | 'w' | 'h'>;

/** A strip thinner than this shows nothing. A drag leaves fractions of a pixel between aligned edges. */
const THINNEST = 0.5;

function subtractWindow(rect: Box, window: Box): Box[] {
  const left = Math.max(rect.x, window.x);
  const top = Math.max(rect.y, window.y);
  const right = Math.min(rect.x + rect.w, window.x + window.w);
  const bottom = Math.min(rect.y + rect.h, window.y + window.h);
  if (left >= right || top >= bottom) return [rect];
  return [
    { ...rect, h: top - rect.y },
    { ...rect, y: bottom, h: rect.y + rect.h - bottom },
    { x: rect.x, y: top, w: left - rect.x, h: bottom - top },
    { x: right, y: top, w: rect.x + rect.w - right, h: bottom - top },
  ].filter(({ w, h }) => w >= THINNEST && h >= THINNEST);
}

/**
 * `desktopStrategy` without the handles and controls that higher windows cover, so none of them
 * is a tab stop nobody can see. `showsControl` answers for a click control painted smaller than
 * its button, given the parts of the button still bare.
 */
export function uncoveredDesktopStrategy(
  showsControl: (parts: Box[], button: Box) => boolean = () => true,
) {
  const desktop = desktopStrategy();
  return {
    ...desktop,
    layout(input: Parameters<typeof desktop.layout>[0]) {
      const result = desktop.layout(input);
      const { w, h } = input.container;
      return {
        ...result,
        affordances: result.affordances.filter(({ childId, kind, rect }) => {
          const x = Math.max(0, rect.x);
          const y = Math.max(0, rect.y);
          const visible = {
            x,
            y,
            w: Math.min(w, rect.x + rect.w) - x,
            h: Math.min(h, rect.y + rect.h) - y,
          };
          if (visible.w <= 0 || visible.h <= 0) return false;
          let uncovered: Box[] = [visible];
          const shows = () => kind !== 'click' || showsControl(uncovered, rect);
          const owner = childId === undefined ? undefined : result.placements.get(childId);
          if (!owner) return shows();
          for (const window of result.placements.values()) {
            if (window.z <= owner.z) continue;
            uncovered = uncovered.flatMap((part) => subtractWindow(part, window));
            if (uncovered.length === 0) return false;
          }
          return shows();
        }),
      };
    },
  };
}

/**
 * Raises a window as an arrow key moves or resizes it, as pressing its handle does. Without it the
 * keys can push a focused handle under another window, where it is dropped and focus with it.
 */
export function raiseOnMoveKey(store: Store) {
  return ({ key, target }: KeyboardEvent) => {
    if (!key.startsWith('Arrow') || !(target instanceof Element)) return;
    const handle = target.getAttribute('data-affordance-hit');
    const id = handle?.match(/^desktop:(?:drag|resize:[^:]+):(.+)$/)?.[1];
    if (id !== undefined) store.raise(asNodeId(id));
  };
}
