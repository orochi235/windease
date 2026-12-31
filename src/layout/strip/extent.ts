import type { LayoutItem, Size } from '../../layout-types.js';
import { trace } from '../../trace.js';
import { placementOf } from '../placement-of.js';
import { turnedExtent, turns } from '../turn.js';

/** A size input as the row may use it: finite and non-negative. Anything else
 *  (a corrupt persisted size, a NaN from a consumer's arithmetic) is treated
 *  as absent rather than rendered, and traced so it can be found. */
export function sane(v: unknown, item: LayoutItem, field: string): number | undefined {
  if (typeof v !== 'number') return undefined;
  if (Number.isFinite(v) && v >= 0) return v;
  trace('layout', `strip: ignoring ${field} ${v} on ${item.id}`);
  return undefined;
}

/** The extent a collapse policy chose for this item, when it chose one. */
export function collapseOf(item: LayoutItem): number | undefined {
  return sane(item.collapse?.extent, item, 'collapse.extent');
}

/** The angle this child declares, or undefined when it does not turn. */
export function turnOf(item: LayoutItem): number | undefined {
  if (collapseOf(item) !== undefined) return undefined;
  const deg = item.hints?.turn;
  return deg !== undefined && turns(deg) ? deg : undefined;
}

/** The box a child is drawn at, before any turn — its preferredSize, else what
 *  the adapter measured. Content-sized axes prefer measurements. A pane
 *  without either uses its slot for the drawn box. */
export function drawnBox(item: LayoutItem): Size | undefined {
  const extent = (axis: 'w' | 'h') => {
    const natural = sane(item.natural?.[axis], item, 'natural');
    const preferred = sane(item.hints?.preferredSize?.[axis], item, 'preferredSize');
    return item.hints?.sizing?.[axis] === 'content'
      ? (natural ?? preferred)
      : // A zero preferred size states no extent, so a measurement stands in.
        preferred || (natural ?? preferred);
  };
  const w = extent('w');
  const h = extent('h');
  if (w === undefined || h === undefined || w <= 0 || h <= 0) return undefined;
  return { w, h };
}

/** Whether this pane takes whatever the others leave. It outranks every other size the pane states,
 *  and no seam writes a size over it. */
export function fillsRow(item: LayoutItem): boolean {
  return placementOf(item).fill === true && collapseOf(item) === undefined;
}

export function explicitAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  if (fillsRow(item)) return undefined;
  const size = placementOf(item).size;
  return sane(axis === 'x' ? size?.w : size?.h, item, `placement.size.${axis === 'x' ? 'w' : 'h'}`);
}

/** A measured content extent, honored only on an axis the item asked to be
 *  sized by content. Absent until an adapter has measured — the first layout
 *  pass always runs without it.
 *
 *  Floored at `minSize` here, unlike an explicit `placement.size`, which
 *  `clampExplicitSizes` renders as written even below the item's own minimum.
 *  That exemption exists so a consumer can deliberately collapse a pane; a
 *  measurement states no such intent. */
function naturalAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  if (fillsRow(item)) return undefined;
  const asked = axis === 'x' ? item.hints?.sizing?.w : item.hints?.sizing?.h;
  if (asked !== 'content') return undefined;
  const measured = sane(axis === 'x' ? item.natural?.w : item.natural?.h, item, 'natural');
  if (measured === undefined) return undefined;
  const deg = turnOf(item);
  const box = deg === undefined ? undefined : drawnBox(item);
  const turned = box && deg !== undefined ? turnedExtent(box.w, box.h, deg) : undefined;
  const extent = (axis === 'x' ? turned?.w : turned?.h) ?? measured;
  return Math.max(extent, effectiveMinAxis(item, axis));
}

/** Whether the item is sized by content nothing has measured yet, so its
 *  fallback extent says nothing about the one it will have. */
export function awaitsMeasure(item: LayoutItem, axis: 'x' | 'y'): boolean {
  if (fillsRow(item)) return false;
  const key = axisKey(axis);
  return item.hints?.sizing?.[key] === 'content' && item.natural?.[key] === undefined;
}

/** The extent this item is asking for, whatever it asked with. A measurement
 *  is a stated size like any other: it scales under pressure and it loses to
 *  an explicit `placement.size`, which is how a gutter drag pins a pane. */
export function requestedAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  return collapseOf(item) ?? explicitAxis(item, axis) ?? naturalAxis(item, axis);
}

/** The fraction of the row this item asks for, when it states one and no
 *  pixel size outranks it. Zero is refused with the rest: a pane that shares
 *  nothing is the fill pane it would otherwise be. */
export function shareAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  if (requestedAxis(item, axis) !== undefined) return undefined;
  if (fillsRow(item)) return undefined;
  const share = placementOf(item).share;
  const v = typeof share === 'object' && share !== null ? share[axisKey(axis)] : share;
  if (v === undefined) return undefined;
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  trace('layout', `strip: ignoring placement.share ${v} on ${item.id}`);
  return undefined;
}

const axisKey = (axis: 'x' | 'y') => (axis === 'x' ? 'w' : 'h');

type Share = NonNullable<NonNullable<LayoutItem['placement']>['share']>;

/** `share` with `axis` set to `v`, leaving the other axis as it was. */
export function withShare(share: unknown, axis: 'x' | 'y', v: number): Share {
  const kept =
    typeof share === 'number'
      ? { w: share, h: share }
      : typeof share === 'object' && share !== null
        ? share
        : {};
  return { ...(kept as { w?: number; h?: number }), [axisKey(axis)]: v };
}

export function effectiveMinAxis(item: LayoutItem, axis: 'x' | 'y'): number {
  const held = collapseOf(item);
  if (held !== undefined) return held;
  const m = item.hints?.minSize;
  const intrinsic = sane(axis === 'x' ? m?.w : m?.h, item, 'minSize') ?? 0;
  const slot = sane(placementOf(item).minMain, item, 'placement.minMain');
  return slot === undefined ? intrinsic : Math.max(slot, intrinsic);
}

export function effectiveMaxAxis(item: LayoutItem, axis: 'x' | 'y'): number | undefined {
  const held = collapseOf(item);
  if (held !== undefined) return held;
  const m = item.hints?.maxSize;
  return sane(axis === 'x' ? m?.w : m?.h, item, 'maxSize');
}
