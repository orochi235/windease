import type { DropIntentContext } from '../index.js';

type Axis = DropIntentContext['axis'];
type Rect = DropIntentContext['rects'][number]['rect'];

const middle = (rect: Rect, axis: Axis) => rect[axis] + (axis === 'x' ? rect.w : rect.h) / 2;

export function dockInsertIntent({
  axis,
  descending,
  rects,
  point,
  visibleIndex,
}: DropIntentContext) {
  const first = rects[0]?.rect;
  const last = rects.at(-1)?.rect;
  const reversed =
    axis === 'x' ? descending : first && last && middle(first, 'x') > middle(last, 'x');
  const seam = rects.findIndex(({ rect }) =>
    reversed ? point.x > middle(rect, 'x') : point.x < middle(rect, 'x'),
  );
  return { kind: 'insert' as const, index: visibleIndex(seam === -1 ? rects.length : seam) };
}

/** Pick the nearest tile, then insert on the half in the requested axis's layout order. */
export function nearestInsertIntent(
  { rects, point, visibleIndex, axis: inferred, descending }: DropIntentContext,
  axis: Axis,
  preferColumn = false,
) {
  let index = -1;
  let distance = Infinity;
  let across = Infinity;
  let afterColumns = preferColumn;
  let direction = inferred === axis ? (descending ? -1 : 1) : 0;
  let fallback = 0;
  let previous: Rect | undefined;
  const cross = axis === 'x' ? 'y' : 'x';
  const extent = axis === 'x' ? 'h' : 'w';
  for (const [i, { rect }] of rects.entries()) {
    const pastRight = point.x - rect.x - rect.w;
    afterColumns &&= pastRight > 0;
    const x = Math.max(rect.x - point.x, pastRight, 0);
    const y = Math.max(rect.y - point.y, point.y - rect.y - rect.h, 0);
    const nextAcross = preferColumn ? x : 0;
    const next = preferColumn ? y : x * x + y * y;
    if (nextAcross < across || (nextAcross === across && next < distance)) {
      index = i;
      across = nextAcross;
      distance = next;
    }
    if (!direction && previous) {
      const step = Math.sign(middle(rect, axis) - middle(previous, axis));
      fallback ||= step;
      // A wrap can jump back along the main axis. Prefer a pair sharing a row or column.
      if (
        rect[cross] < previous[cross] + previous[extent] &&
        previous[cross] < rect[cross] + rect[extent]
      )
        direction = step;
    }
    previous = rect;
  }
  if (afterColumns) return { kind: 'insert' as const, index: visibleIndex(rects.length) };
  const target = rects[index]?.rect;
  const seam = target
    ? index + Number((point[axis] - middle(target, axis)) * (direction || fallback || 1) >= 0)
    : 0;
  return { kind: 'insert' as const, index: visibleIndex(seam) };
}
