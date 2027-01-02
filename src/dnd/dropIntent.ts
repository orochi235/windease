import type { ItemId, LayoutDropCell } from '../layout-types.js';
import type { ScreenPointInput, ScreenRectInput } from '../space.js';
import { insertionIndexByMidpoint } from './insertionIndex.js';

/** @internal How the container that resolved this split wants it drawn, whichever host draws it. */
/** @internal An insert requested from the edge of a painted pane. */
export const WRAPPED_INSERT_EDGE = Symbol('wrappedInsertEdge');

export const SPLIT_PREVIEW = Symbol('splitPreview');

/** What a prospective split draws. See `<Container splitPreview>`. */
export type SplitPreviewMode = 'none' | 'element' | 'layout';

/** What kind of drop the cursor is asking for. */
export type DropIntent =
  | { kind: 'insert'; index: number; [WRAPPED_INSERT_EDGE]?: true }
  | { kind: 'stack'; ontoId: ItemId }
  /** `axis` is the strip axis of the group a split would create — the *cross*
   *  axis of the container that resolved this, not that container's own. */
  | {
      kind: 'split';
      ontoId: ItemId;
      edge: 'start' | 'end';
      axis: 'x' | 'y';
      /** @internal */
      [SPLIT_PREVIEW]?: SplitPreviewMode;
    }
  /** Place the child in this grid cell, as `placement.cell`. */
  | { kind: 'cell'; cell: LayoutDropCell }
  /** The target rejects this point. */
  | { kind: 'reject' };

/** Which restructuring intents a hit-test may return. Everything is off by
 *  default: both stacking and splitting reshape the tree. */
export interface DropIntentOptions {
  /** Carve a centre band that stacks onto the hovered child. */
  stack?: boolean;
  /** Carve cross-axis bands that split the hovered child. */
  split?: boolean;
  /** Mark main-axis edge inserts that may wrap an incoming pane. */
  wrapInsert?: boolean;
  /** Band thickness as a fraction of the child's extent. Defaults to 0.25. */
  band?: number;
  /** The main axis runs from the higher screen coordinate to the lower one. */
  descending?: boolean;
}

/** Largest band fraction that still leaves a centre, so no pane is ever too
 *  narrow to stack onto. */
const MAX_BAND = 0.49;
/** @internal Band thickness when `band` is unset, as a fraction of the extent. */
export const DEFAULT_BAND = 0.25;

/**
 * Resolve what a drop at `cursor` is asking for, from the same child rects the
 * insertion index is computed over. Pure: the caller measures.
 *
 * Within the hovered child, bands along the main axis resolve to `insert` at
 * the neighbouring seam, bands along the cross axis to `split`, and the centre
 * to `stack`. Corners go to the main axis. Bands are carved only for the
 * intents `options` enables. With no bands enabled, ascending order uses
 * `insertionIndexByMidpoint`. Descending order counts the midpoints passed
 * from the high end.
 */
export function resolveDropIntent(
  rects: readonly { id: ItemId; rect: ScreenRectInput }[],
  cursor: ScreenPointInput,
  axis: 'x' | 'y',
  options: DropIntentOptions = {},
): DropIntent {
  const bounds = rects.map(({ rect }) => ({
    left: rect.x,
    right: rect.x + rect.w,
    top: rect.y,
    bottom: rect.y + rect.h,
  }));
  const main = cursor[axis];
  const insert = (): DropIntent => {
    if (!options.descending)
      return { kind: 'insert', index: insertionIndexByMidpoint(bounds, main, axis) };
    const index = rects.findIndex(
      ({ rect }) => main > rect[axis] + (axis === 'x' ? rect.w : rect.h) / 2,
    );
    return { kind: 'insert', index: index < 0 ? rects.length : index };
  };

  if (!options.stack && !options.split && !options.wrapInsert) return insert();

  let hit = -1;
  let top = Number.NEGATIVE_INFINITY;
  for (const [index, { rect }] of rects.entries()) {
    const { x, y, w, h, z } = rect;
    if (!(w > 0 && h > 0)) continue;
    if (cursor.x < x || cursor.x > x + w || cursor.y < y || cursor.y > y + h || z < top) {
      continue;
    }
    top = z;
    hit = index;
  }
  if (hit === -1) return insert();

  return intentInPane(rects[hit]!, cursor, axis, options, hit) ?? insert();
}

/** Read drop bands after the caller has resolved the painted pane. */
export function intentInPane(
  { id, rect }: { id: ItemId; rect: Pick<ScreenRectInput, 'x' | 'y' | 'w' | 'h'> },
  cursor: Pick<ScreenPointInput, 'x' | 'y'>,
  axis: 'x' | 'y',
  options: DropIntentOptions,
  hit: number,
): DropIntent | undefined {
  const main = cursor[axis];
  const band = Math.min(options.band ?? DEFAULT_BAND, MAX_BAND);
  const mainStart = axis === 'x' ? rect.x : rect.y;
  const mainExtent = axis === 'x' ? rect.w : rect.h;

  // Main axis wins the corners: an insert is the reversible answer, and a
  // gesture that reaches a corner was usually aiming at the seam.
  const mainOffset = options.descending ? mainStart + mainExtent - main : main - mainStart;
  if (mainOffset < mainExtent * band || mainOffset > mainExtent * (1 - band)) {
    return {
      kind: 'insert',
      index: mainOffset < mainExtent * band ? hit : hit + 1,
      ...(options.wrapInsert ? { [WRAPPED_INSERT_EDGE]: true } : {}),
    };
  }

  if (options.split) {
    const cross: 'x' | 'y' = axis === 'x' ? 'y' : 'x';
    const crossPos = axis === 'x' ? cursor.y : cursor.x;
    const crossStart = axis === 'x' ? rect.y : rect.x;
    const crossExtent = axis === 'x' ? rect.h : rect.w;
    const crossOffset = crossPos - crossStart;
    if (crossOffset < crossExtent * band) {
      return { kind: 'split', ontoId: id, edge: 'start', axis: cross };
    }
    if (crossOffset > crossExtent * (1 - band)) {
      return { kind: 'split', ontoId: id, edge: 'end', axis: cross };
    }
  }

  if (options.stack) return { kind: 'stack', ontoId: id };
  return undefined;
}
