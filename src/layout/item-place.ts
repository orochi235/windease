import type { LayoutItem, Size } from '../layout-types.js';
import { trace } from '../trace.js';
import { readFloatSizeRecord } from './float-size-record.js';
import { placementOf } from './placement-of.js';

/** The explicit tear size for an item whose preferred hint still matches it. */
export function tearSizeOf(item: LayoutItem): Size | undefined {
  const preferred = item.hints?.preferredSize;
  const wrote = readFloatSizeRecord(placementOf(item))?.record.wrote;
  return wrote && preferred?.w === wrote.w && preferred.h === wrote.h ? preferred : undefined;
}

/** A stored size leads, then the explicit tear size, then measured or preferred size.
 *  Null when either side is missing or not a positive finite number. */
export function itemSize(item: LayoutItem): Size | null {
  const { size } = placementOf(item);
  const usable = (n: number | undefined): n is number =>
    typeof n === 'number' && Number.isFinite(n) && n > 0;
  const tear = tearSizeOf(item);
  const preferred = item.hints?.preferredSize;
  const natural = item.natural;
  const w = size?.w ?? tear?.w ?? (usable(natural?.w) ? natural.w : preferred?.w);
  const h = size?.h ?? tear?.h ?? (usable(natural?.h) ? natural.h : preferred?.h);
  return usable(w) && usable(h) ? { w, h } : null;
}

/** The spot an item asks for in its placement `x` / `y`. Null unless both are finite numbers. */
export function itemWant(item: LayoutItem): { x: number; y: number } | null {
  const { x, y } = placementOf(item);
  return Number.isFinite(x) && Number.isFinite(y) ? { x: x as number, y: y as number } : null;
}

/** A drag event's delta with each non-finite axis zeroed. A real pointer cannot produce one;
 *  a zero view scale can, so it is traced rather than applied. */
export function dragDelta(
  label: string,
  payload: { dx?: number; dy?: number },
): { dx: number; dy: number } {
  const { dx, dy } = payload;
  const bad = (n: number | undefined) => n !== undefined && !Number.isFinite(n);
  if (bad(dx) || bad(dy))
    trace('layout', `${label} drag delta (${dx}, ${dy}) is not finite, axis ignored`);
  return { dx: bad(dx) ? 0 : (dx ?? 0), dy: bad(dy) ? 0 : (dy ?? 0) };
}
