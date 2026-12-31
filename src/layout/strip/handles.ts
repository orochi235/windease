import type {
  Affordance,
  AffordanceBury,
  HiddenItem,
  LayoutItem,
  Rect,
  Size,
  StickyInset,
} from '../../layout-types.js';
import { placementOf } from '../placement-of.js';
import { DEFAULT_BURY_THRESHOLD, SEAM_SIZE } from '../seam-bury.js';
import { STICKY_TRACK, type TrackedInset } from '../sticky-track.js';
import type { StripConfig } from './config.js';
import { EPS } from './step.js';

export const REVEAL_ANCHOR = Symbol('revealAnchor');
export interface RevealAffordance extends Affordance {
  [REVEAL_ANCHOR]?: string;
}

/** How far a seam travels before it arms. */
const thresholdOf = (cfg: StripConfig) => cfg.buryThreshold ?? DEFAULT_BURY_THRESHOLD;

/** The bury a seam between `item` and `next` declares, or undefined when this
 *  container has not opted in. */
export function buryFor(
  cfg: StripConfig,
  item: LayoutItem | undefined,
  next: LayoutItem | undefined,
): AffordanceBury | undefined {
  const mode = cfg.overshoot;
  if (mode !== 'destroy' && mode !== 'hide') return undefined;
  const min = mode === 'hide' && item?.lock?.hide ? undefined : item?.id;
  const max = mode === 'hide' && next?.lock?.hide ? undefined : next?.id;
  if (min === undefined && max === undefined) return undefined;
  return {
    ...(min === undefined ? {} : { atMin: min }),
    ...(max === undefined ? {} : { atMax: max }),
    threshold: thresholdOf(cfg),
    ...(mode === 'hide' ? { action: 'hide' } : {}),
  };
}

/**
 * A handle over each hidden child's slot, under `overshoot: 'hide'`: what a
 * seam dragged shut leaves behind to drag open again. One sits just past the
 * seam before its slot, so that seam can still be grabbed; a pane hidden at the
 * end of a full row opens back from the end instead.
 */
export function revealHandles(
  cfg: StripConfig,
  axis: 'x' | 'y',
  container: Size,
  hidden: HiddenItem[] | undefined,
  items: LayoutItem[],
  placed: LayoutItem[],
  starts: number[],
  end: number,
  seams: readonly Affordance[] = [],
): RevealAffordance[] {
  if (!hidden || hidden.length === 0) return [];
  if (cfg.overshoot !== 'hide' || cfg.resizeMode !== 'neighbor') return [];
  if (!(cfg.resizable ?? true)) return [];
  const padding = cfg.padding ?? 0;
  const gap = cfg.gap ?? 0;
  const main = axis === 'x' ? container.w : container.h;
  const cross = Math.max(0, (axis === 'x' ? container.h : container.w) - 2 * padding);
  const threshold = thresholdOf(cfg);

  const slotOf = (h: HiddenItem): number => {
    for (let i = Math.max(0, h.before); i < items.length; i++) {
      const at = placed.indexOf(items[i]!);
      if (at !== -1) return at;
    }
    return -1;
  };
  const orderedHidden = [...hidden].sort((a, b) => a.before - b.before);
  const slots = orderedHidden.map(slotOf);
  const edge = Math.max(
    padding,
    cfg.overflowMode === 'scroll' ? Math.max(main - padding, end) : main - padding,
  );
  const span = axis === 'x' ? 'w' : 'h';
  const reserved = seams.map(({ rect }) => [rect[axis], rect[axis] + rect[span]] as const);
  reserved.sort(([a], [b]) => a - b);
  const gaps: { from: number; to: number }[] = [];
  let cursor = padding;
  for (const [from, to] of reserved) {
    if (from > cursor) gaps.push({ from: cursor, to: Math.min(from, edge) });
    cursor = Math.max(cursor, to);
    if (cursor >= edge) break;
  }
  if (cursor < edge) gaps.push({ from: cursor, to: edge });
  let thickness = gaps.length === 0 ? 0 : Math.min(SEAM_SIZE, (edge - padding) / hidden.length);
  const fits = (size: number) =>
    gaps.reduce((n, { from, to }) => n + Math.floor((to - from + EPS) / size), 0) >= hidden.length;
  if (thickness > 0 && !fits(thickness)) {
    let low = 0;
    let high = thickness;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    thickness = low;
  }
  const positions = orderedHidden.map((h, i) => {
    const slot = slots[i]!;
    const peers = slots.filter((s) => s === slot).length;
    const nth = slots.slice(0, i).filter((s) => s === slot).length;
    let at: number;
    let direction: 1 | -1 = 1;
    if (placed.length === 0) {
      at = padding + thickness * nth;
    } else if (slot !== -1) {
      at = starts[slot]! + (slot > 0 ? Math.max(0, SEAM_SIZE / 2 - gap) : 0) + thickness * nth;
    } else if (end + thickness * peers <= edge) {
      at = end + thickness * nth;
    } else {
      at = end - thickness * (peers - nth);
      direction = -1;
    }
    const anchor = placed[slot === -1 ? placed.length - 1 : Math.max(0, slot - 1)]?.id;
    return { h, at, direction, anchor };
  });

  // Keep the hidden slots in child order when their preferred positions overlap.
  // A cluster near the trailing edge can move left if it runs out of room.
  let available = padding;
  for (const position of positions) {
    const preferred = Math.max(position.at, available);
    const gap = gaps.find(({ from, to }) => Math.max(preferred, from) + thickness <= to + EPS);
    position.at = gap ? Math.max(preferred, gap.from) : preferred;
    available = position.at + thickness;
  }
  available = edge;
  const reversedGaps = [...gaps].reverse();
  for (let index = positions.length - 1; index >= 0; index--) {
    const position = positions[index]!;
    const latest = Math.min(position.at, available - thickness);
    const gap = reversedGaps.find(({ from, to }) => Math.min(latest, to - thickness) >= from - EPS);
    position.at = gap ? Math.min(latest, gap.to - thickness) : latest;
    available = position.at;
  }

  return positions.map(({ h, at, direction, anchor }) => ({
    id: `reveal-${axis}-${h.id}`,
    kind: axis === 'x' ? 'resize-x' : 'resize-y',
    rect:
      axis === 'x'
        ? { x: at, y: padding, z: 0, w: thickness, h: cross }
        : { x: padding, y: at, z: 0, w: cross, h: thickness },
    cursor: axis === 'x' ? 'ew-resize' : 'ns-resize',
    label: 'show',
    childId: h.id,
    ...(anchor === undefined ? {} : { [REVEAL_ANCHOR]: anchor }),
    reveal: { id: h.id, threshold, direction },
  }));
}

/** Depth of a sticky pane and its seam: above the panes that scroll under
 *  it, and above their seams, which a host draws at depth 1. */
const STICKY_Z = 2;

/**
 * Where each `placement.sticky` pane sticks: its inset from the visible
 * leading edge once scrolling would carry it past, stacked after the sticky
 * panes before it. Raises those panes and their seams to `STICKY_Z` in place.
 */
export function stickTo(
  items: LayoutItem[],
  sizes: number[],
  axis: 'x' | 'y',
  padding: number,
  spacing: number,
  placements: Map<string, Rect>,
  affordances: Affordance[],
): Map<string, StickyInset> {
  const out = new Map<string, StickyInset>();
  const seams = new Map(affordances.filter((a) => !a.reveal).map((a) => [a.childId, a]));
  const reveals = affordances.filter((a) => a.reveal);
  const span = axis === 'x' ? 'w' : 'h';
  const across = axis === 'x' ? 'y' : 'x';
  const crossSpan = axis === 'x' ? 'h' : 'w';
  let at = padding;
  items.forEach((it, i) => {
    if (placementOf(it).sticky !== true) return;
    const size = sizes[i] ?? 0;
    const rect = placements.get(it.id);
    if (rect) placements.set(it.id, { ...rect, z: STICKY_Z });
    out.set(it.id, { [axis]: at, [STICKY_TRACK[axis]]: i } as TrackedInset);
    const seam = seams.get(it.id);
    if (seam && rect) {
      seam.rect = { ...seam.rect, z: STICKY_Z };
      // From the pane's edge, so seams stuck on one edge get equal insets.
      seam.sticky = { [axis]: at + size - SEAM_SIZE / 2, [STICKY_TRACK[axis]]: i } as TrackedInset;
    }
    // A reveal occupying the pane's slot must travel with its frozen surface.
    if (rect) {
      for (const reveal of reveals) {
        const hit = reveal.rect;
        if (
          reveal.sticky ||
          hit[axis] >= rect[axis] + rect[span] ||
          hit[axis] + hit[span] <= rect[axis] ||
          hit[across] >= rect[across] + rect[crossSpan] ||
          hit[across] + hit[crossSpan] <= rect[across]
        )
          continue;
        reveal.rect = { ...hit, z: STICKY_Z };
        reveal.sticky = {
          [axis]: at + hit[axis] - rect[axis],
          [STICKY_TRACK[axis]]: i,
        } as TrackedInset;
        (reveal as RevealAffordance)[REVEAL_ANCHOR] = it.id;
      }
    }
    // A negative gap wider than the pane must not stack the next one back
    // past the leading edge.
    at += Math.max(0, size + spacing);
  });
  return out;
}
