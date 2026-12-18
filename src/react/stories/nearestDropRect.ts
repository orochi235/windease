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

/** Insert before or after the nearest tile, by which half of it along `axis` the point is in. */
export function nearestInsertIntent(
  { rects, point, visibleIndex }: DropIntentContext,
  axis: 'x' | 'y',
) {
  const index = nearestDropRect(rects, point);
  const target = rects[index]?.rect;
  const middle = target && (axis === 'x' ? target.x + target.w / 2 : target.y + target.h / 2);
  const seam = middle === undefined ? 0 : index + Number(point[axis] >= middle);
  return { kind: 'insert' as const, index: visibleIndex(seam) };
}
