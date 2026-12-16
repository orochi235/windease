import type { DropIntentContext } from '../index.js';

/** Prefer the tile under the pointer, then the closest edge in a grid gap. */
export function nearestDropRect(
  rects: DropIntentContext['rects'],
  point: DropIntentContext['point'],
): number {
  let nearest = -1;
  let distance = Infinity;
  for (const [index, { rect }] of rects.entries()) {
    const x = Math.max(rect.x - point.x, point.x - rect.x - rect.w, 0);
    const y = Math.max(rect.y - point.y, point.y - rect.y - rect.h, 0);
    const squared = x * x + y * y;
    if (squared < distance) {
      nearest = index;
      distance = squared;
    }
  }
  return nearest;
}
