import type { DropConfig } from '../../container-config.js';

export interface GridConfig {
  cols?: number;
  rows?: number;
  /**
   * Caps for the auto-balance pass. Ignored when the corresponding explicit
   * dimension (cols/rows) is set. When both maxCols and maxRows are set,
   * items beyond maxCols * maxRows go to `unplaced`. An active cap in either
   * dimension conflicts with `maxItems`. A cap ignored by an explicit
   * dimension may appear alongside `maxItems`.
   */
  maxCols?: number;
  maxRows?: number;
  /**
   * Absolute cap on the number of items the zone accepts. Conflicts with
   * active `maxCols` or `maxRows` caps. Items beyond this count go to
   * `unplaced` and the default `canAccept` rejects drops that would overflow it.
   */
  maxItems?: number;
  /**
   * When true (default), cells expand to fill the container even when items
   * don't occupy every slot — e.g. 2 items in a maxCols=2/maxRows=2 grid use
   * a 2×1 layout, each filling half the container's width and the full
   * height. When false, the grid keeps the full configured (or max)
   * dimensions, leaving empty cells when underfilled. Has no effect when
   * neither cfg.cols/cfg.rows nor maxCols/maxRows is set.
   */
  fill?: boolean;
  /**
   * When neither cols nor rows is set, how the column count is chosen.
   *
   * 'wide' (default) and 'tall' auto-balance on the item count alone, keeping
   * the *grid* as square as possible: `ceil(sqrt(n))` columns for 'wide',
   * `floor(sqrt(n))` for 'tall'. They say nothing about the container they are
   * squaring inside, so a non-square one leaves cells smaller than they had to
   * be — ten items in a container half again as tall as it is wide take four
   * columns and three short rows.
   *
   * 'fit' chooses the count that makes the *cells* biggest and squarest for
   * the container it is given, which is the one to reach for whenever the
   * container is not roughly square or changes shape. It needs a container;
   * without one it falls back to 'wide'. With `cell.h`, it scores the fixed
   * height and breaks ties toward the squarest cell.
   */
  orientation?: 'wide' | 'tall' | 'fit';
  /**
   * Which direction auto-placed items search for space. Row flow (default)
   * fills left to right. Column flow fills top to bottom, then moves right
   * when the row cap leaves no room. Set `maxRows` to wrap into more columns,
   * or use `rows` when `cols` is unset. Without a row cap, column flow keeps growing down.
   * Explicit cells still reserve their positions before either flow runs.
   */
  flow?: 'row' | 'column';
  gap?: number;
  padding?: number;
  /**
   * When true, emit resize affordances on each placed item's trailing edges.
   * Dragging one writes `placement.span` — cell counts, not pixels, so the
   * extent moves a whole cell at a time. Default false: a grid is a tiling,
   * and a seam that only ever snaps is worth opting into.
   */
  resizable?: boolean;
  /**
   * What to do when the cells the container gives are smaller than the items'
   * `hints.minSize` floors. A grid derives its cells from the container, so
   * unlike a strip it only overflows once something states a floor.
   *
   * `'squeeze'` (default) ignores the floors and divides the container up
   * however small that makes the cells. This is what the strategy has always
   * done.
   *
   * `'scroll'` lays the cells out at their floors and reports the excess as
   * `overflow`, for a host that sizes a scrolling box to it.
   *
   * `'unplaced'` keeps the rows that fit at the floors and sends the rest to
   * `unplaced`, composing with the count caps above. A container too narrow
   * for the floors still reports width `overflow`, since dropping rows cannot
   * widen a cell.
   */
  overflowMode?: 'squeeze' | 'scroll' | 'unplaced';
  /**
   * Fixed cell size in pixels, per axis. A fixed axis keeps its cells that size
   * instead of dividing the container among them, and with a fixed `w` and no
   * `cols` the column count is however many cells fit across the container.
   * Rows past the container's height are `overflow`, or `unplaced` under
   * `overflowMode: 'unplaced'`. A fixed axis ignores `hints.minSize` floors.
   * An unfixed axis follows `overflowMode`.
   */
  cell?: { w?: number; h?: number };
  /**
   * Where leftover width goes when the occupied columns don't span the
   * container: fixed cells narrower than it, or trailing columns nothing sits
   * in (`fill: false`, or a set `cols` with few items). Columns move as whole
   * tracks, so every row stays aligned. Default `'start'`.
   */
  justify?: GridJustify;
  /**
   * `justify` for rows: where leftover height goes when the rows don't fill the
   * container, which takes fixed cell heights or pixel row tracks. Rows move as
   * whole tracks. Default `'start'`.
   */
  align?: GridJustify;
  /**
   * Per-track sizes, by index: a number of pixels, or `{ share }` of what the
   * pixel tracks and gaps leave, the way CSS `fr` splits it. A tracked axis has
   * uneven cells. `tracks.cols` sets the column count when `cols` is unset;
   * `tracks.rows` only sizes rows, which still come from the content. A track
   * past the list takes the fixed `cell` size on that axis, or `{ share: 1 }`.
   *
   * With `resizable`, a tracked axis gets a seam after each pixel track and
   * between two share tracks instead of per-item span seams. A seam drag
   * writes the new sizes back into this key through `updateContainerConfig`.
   */
  tracks?: { cols?: TrackSize[]; rows?: TrackSize[] };
  /**
   * `'up'` is gravity, as a Grafana dashboard has: celled items float up into
   * the free rows above them, in order of their stated row, and the rest flow
   * around them. Where two cells collide the lower one is pushed down beneath
   * the other instead of going to `unplaced`, so growing a celled item pushes
   * the items below it down. Layout-time only: `placement.cell` keeps the row
   * that was stated.
   */
  compact?: 'up';
  drop?: DropConfig;
}

/**
 * One grid track's size: pixels, or a share of the length the pixel tracks and
 * gaps leave.
 * @group Strategies
 */
export type TrackSize = number | { share: number };

export type GridJustify = 'start' | 'center' | 'end' | 'between' | 'evenly';
