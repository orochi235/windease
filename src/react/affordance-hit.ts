import type { CSSProperties } from 'react';
import { arrangementOf, raiseModeFor } from '../focus/arrangement.js';
import type { Affordance, NodeId, Rect } from '../index.js';
import { desktopResizeEdge } from '../layout/desktop/resize-edge.js';
import { unscopedAffordanceId } from '../layout/forward.js';
import type { Store } from '../store/index.js';

export const AFFORDANCE_BASE: CSSProperties = {
  position: 'absolute',
  touchAction: 'none',
  userSelect: 'none',
  // Sit above sibling panels so the +hitPad slack catches pointer events and
  // wins the cursor against adjacent panel content.
  zIndex: 1,
};

/**
 * Raises the child an affordance belongs to — a window's title band, its
 * minimize box — when that child's parent says `raise`. The affordance draws
 * beside the child's wrapper, not inside it, so the wrapper's own click-raise
 * never sees the press. Safe on pointerdown: the pressed element is the
 * affordance. A desktop host preserves the window's displayed position on raise.
 */
export function raiseOnPress(store: Store, affordance: Affordance, owner?: NodeId): void {
  const id = affordance.childId as NodeId | undefined;
  if (id === undefined) return;
  const parentId = store.truth.getNode(id)?.membership?.parentId;
  if (parentId === undefined || (owner !== undefined && parentId !== owner)) return;
  const parent = store.truth.getNode(parentId);
  const child = store.truth.getNode(id);
  const origin = unscopedAffordanceId(affordance.id);
  // Pressing a tiled seam cannot raise one of the tiles and move the seam.
  if (
    affordance.bounds &&
    ((parent && child && arrangementOf(store.truth, parent)?.includes(child)) ||
      origin === `resize-x-${id}` ||
      origin === `resize-y-${id}` ||
      (affordance.affects?.length ?? 0) > 1)
  ) {
    return;
  }
  if (raiseModeFor(store.truth, parent, undefined, child) !== 'click') return;
  if (store.truth.isLocked(parentId, 'arrange')) return;
  store.raise(id);
}

export const CLICK_RESET: CSSProperties = {
  padding: 0,
  border: 0,
  background: 'transparent',
  font: 'inherit',
  color: 'inherit',
};

/** The pane a control must paint beside. Shared seam and reveal handles use their own layer. */
export function childAffordanceOwner(affordance: Affordance): NodeId | undefined {
  const id = affordance.childId as NodeId | undefined;
  return !affordance.reveal && affordance.affects?.some((affected) => affected !== id) !== true
    ? id
    : undefined;
}

/** The CSS layer a control's hit box paints in. */
export function affordancePaintDepth(affordance: Affordance): number {
  // A handle over a stacked child sits at that child's depth; later in the DOM,
  // it wins over its own child and loses to the ones above.
  if (affordance.paintDepth !== undefined) return affordance.paintDepth;
  const owned = !affordance.sharedPaint && childAffordanceOwner(affordance) !== undefined;
  return owned || affordance.rect.z > 1 ? Math.round(affordance.rect.z) : 1;
}

/**
 * Expands the hit area perpendicular to the gutter so a 4px line is easier to
 * grab. The outer box catches pointer events; the inner one is the visible
 * rect at the strategy's reported size and carries `data-affordance`, so
 * consumer CSS styles it and not the invisible padding.
 */
export function hitArea(
  affordance: Affordance,
  hitPad: number,
  toward?: 1 | -1,
  clip?: (hit: Rect) => Rect,
) {
  const isXish =
    affordance.kind === 'drag-x' ||
    affordance.kind === 'drag-xy' ||
    affordance.kind === 'resize-x' ||
    affordance.kind === 'resize-xy';
  const isYish =
    affordance.kind === 'drag-y' ||
    affordance.kind === 'drag-xy' ||
    affordance.kind === 'resize-y' ||
    affordance.kind === 'resize-xy';
  // With `toward`, the slack goes on that side alone: the other is a row's
  // edge or the seam before the slot.
  const edge = affordance.hitEdge ?? desktopResizeEdge(affordance.id);
  const slice = affordance.seamSlice;
  const sliceDirection =
    slice?.index === 0 ? -1 : slice && slice.index === slice.count - 1 ? 1 : undefined;
  const directionX = slice
    ? sliceDirection
    : (toward ?? (edge?.includes('w') ? -1 : edge?.includes('e') ? 1 : undefined));
  const directionY = slice
    ? sliceDirection
    : (toward ?? (edge?.includes('n') ? -1 : edge?.includes('s') ? 1 : undefined));
  const pad = slice && sliceDirection === undefined ? 0 : hitPad;
  const rect = affordance.rect;
  const padded = {
    ...rect,
    x: rect.x - (isXish && directionX !== 1 ? pad : 0),
    y: rect.y - (isYish && directionY !== 1 ? pad : 0),
    w: rect.w + (isXish ? pad * (directionX === undefined ? 2 : 1) : 0),
    h: rect.h + (isYish ? pad * (directionY === undefined ? 2 : 1) : 0),
  };
  const hit = clip?.(padded) ?? padded;
  const padX = rect.x - hit.x;
  const padY = rect.y - hit.y;
  const outerStyle: CSSProperties = {
    ...AFFORDANCE_BASE,
    left: hit.x,
    top: hit.y,
    width: hit.w,
    height: hit.h,
    zIndex: affordancePaintDepth(affordance),
  };
  if (affordance.cursor) outerStyle.cursor = affordance.cursor;
  const innerStyle: CSSProperties = {
    position: 'absolute',
    left: padX,
    top: padY,
    width: affordance.rect.w,
    height: affordance.rect.h,
    pointerEvents: 'none',
  };
  return { padX, padY, outerStyle, innerStyle };
}

/** Marks an element armed to be buried. */
export function buryArmed(on: boolean): Record<string, string> {
  return on ? { 'data-bury-armed': 'true' } : {};
}

/** Raise on click after the press has completed, keeping the pointer target stable. */
export function clickRaiseHandler(store: Store, parentId: NodeId | undefined, id: NodeId) {
  if (parentId === undefined) return undefined;
  return () => {
    const child = store.truth.getNode(id);
    if (
      child?.membership?.parentId === parentId &&
      raiseModeFor(store.truth, store.truth.getNode(parentId), undefined, child) === 'click' &&
      !store.truth.isLocked(parentId, 'arrange')
    ) {
      store.raise(id);
    }
  };
}
