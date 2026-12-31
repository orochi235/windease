import type { Affordance, LayoutItem, PlacedRect, Rect, StickyInset } from '../../layout-types.js';
import { trace } from '../../trace.js';
import type { ReservedCell } from '../cell-packer.js';
import { placementOf } from '../placement-of.js';
import { STICKY_TRACK, type TrackedInset } from '../sticky-track.js';
import type { Axis } from './axis.js';
import type { GridGeometry } from './geometry.js';
import { GRID_SEAM_BANDS, type GridSeam } from './seams.js';

/** Which axes a cell's `placement.sticky` holds it on: `'y'` at the top edge
 *  (a column heading), `'x'` at the left (a row number), `true` both. */
function stickyAxes(item: LayoutItem): { x: boolean; y: boolean } | undefined {
  const v = placementOf(item).sticky;
  if (v === true) return { x: true, y: true };
  if (v === 'x') return { x: true, y: false };
  if (v === 'y') return { x: false, y: true };
  return undefined;
}

/** Each sticky track's inset from the visible leading edge: the sticky tracks
 *  before it stacked from the first track's start, as strip stacks its panes. */
function stickyInsets(tracks: ReadonlyMap<number, string>, axis: Axis): Map<number, number> {
  const out = new Map<number, number>();
  let at = Math.max(0, axis.start(0));
  for (const i of [...tracks.keys()].sort((a, b) => a - b)) {
    out.set(i, at);
    at += i < axis.count - 1 ? Math.max(0, axis.start(i + 1) - axis.start(i)) : axis.size(i);
  }
  return out;
}

/** Occupied sides of the boundaries between panes sticky on both axes. */
class StickyBoundaries {
  private readonly before = new Map<number, Set<number>>();
  private readonly after = new Map<number, Set<number>>();
  readonly joined = new Set<number>();

  mark(start: number, end: number, band: number) {
    this.markSide(start - 1, band, this.after, this.before);
    this.markSide(end - 1, band, this.before, this.after);
  }

  private markSide(
    seam: number,
    band: number,
    side: Map<number, Set<number>>,
    opposite: Map<number, Set<number>>,
  ) {
    if (seam < 0 || this.joined.has(seam)) return;
    if (opposite.get(seam)?.has(band)) {
      this.joined.add(seam);
      return;
    }
    let bands = side.get(seam);
    if (!bands) {
      bands = new Set();
      side.set(seam, bands);
    }
    bands.add(band);
  }
}

/**
 * Where each `placement.sticky` cell sticks, keyed by id. Raises those cells
 * above the ones that scroll under them (a cell sticky on both axes above
 * those sticky on one, and every seam between the two), and makes the seam of
 * a sticky track move with it.
 */
export function stickCells(
  items: LayoutItem[],
  geom: GridGeometry,
  placements: Map<string, PlacedRect>,
  affordances: Affordance[],
): Map<string, StickyInset> {
  const marked: Array<[LayoutItem, ReservedCell, { x: boolean; y: boolean }]> = [];
  const xEdges = affordances.length > 0 && geom.colTracks ? new StickyBoundaries() : undefined;
  const yEdges = affordances.length > 0 && geom.rowTracks ? new StickyBoundaries() : undefined;
  const cols = new Map<number, string>();
  const rows = new Map<number, string>();
  const anchor = (tracks: Map<number, string>, index: number, id: string, axis: 'x' | 'y') => {
    const previous = tracks.get(index);
    if (previous === undefined || placements.get(id)![axis] < placements.get(previous)![axis]) {
      tracks.set(index, id);
    }
  };
  for (const it of items) {
    const axes = stickyAxes(it);
    const cell = geom.cells.get(it.id);
    if (!axes || !cell) continue;
    marked.push([it, cell, axes]);
    if (axes.x) {
      for (let c = cell.col; c < cell.col + cell.cols; c++) {
        anchor(cols, c, it.id, 'x');
        if (axes.y) yEdges?.mark(cell.row, cell.row + cell.rows, c);
      }
    }
    if (axes.y) {
      for (let r = cell.row; r < cell.row + cell.rows; r++) {
        anchor(rows, r, it.id, 'y');
        if (axes.x) xEdges?.mark(cell.col, cell.col + cell.cols, r);
      }
    }
  }
  const out = new Map<string, StickyInset>();
  if (marked.length === 0) return out;
  const colAt = stickyInsets(cols, geom.x);
  const rowAt = stickyInsets(rows, geom.y);
  for (const [it, cell, axes] of marked) {
    const inset: TrackedInset = {};
    if (axes.x) {
      inset.x = colAt.get(cell.col) ?? 0;
      inset[STICKY_TRACK.x] = cell.col;
    }
    if (axes.y) {
      inset.y = rowAt.get(cell.row) ?? 0;
      inset[STICKY_TRACK.y] = cell.row;
    }
    out.set(it.id, inset);
    const rect = placements.get(it.id);
    if (rect) placements.set(it.id, { ...rect, z: axes.x && axes.y ? 4 : 2 });
  }
  const anchoredInset = (owner: string | undefined, rect: Rect, axis: 'x' | 'y') =>
    owner === undefined
      ? undefined
      : out.get(owner)![axis]! + rect[axis] - placements.get(owner)![axis];
  // One z cannot put a seam above the heading row it crosses and below the
  // frozen column it scrolls under; the heading row is where widths are dragged.
  for (const a of affordances) {
    const pane = a.childId;
    const inset = pane === undefined ? undefined : out.get(pane);
    const rect = pane === undefined ? undefined : placements.get(pane);
    if (inset && rect) {
      a.rect = { ...a.rect, z: rect.z + 1 };
      a.sticky = {
        ...inset,
        ...(inset.x === undefined ? {} : { x: inset.x + a.rect.x - rect.x }),
        ...(inset.y === undefined ? {} : { y: inset.y + a.rect.y - rect.y }),
      };
    }
    const track = /^track-([xy])-(\d+)$/.exec(a.id);
    if (!track) continue;
    const i = Number(track[2]);
    const across = track[1] === 'x';
    const axis = across ? 'x' : 'y';
    const owner = (across ? cols : rows).get(i);
    const joined = (across ? xEdges : yEdges)?.joined.has(i);
    a.rect = { ...a.rect, z: owner !== undefined && joined ? 5 : 3 };
    const seamInset = anchoredInset(owner, a.rect, axis);
    if (seamInset !== undefined) {
      const track = (out.get(owner!) as TrackedInset)[STICKY_TRACK[axis]];
      a.sticky = { [axis]: seamInset, [STICKY_TRACK[axis]]: track } as TrackedInset;
    }
    const bands = (a as GridSeam)[GRID_SEAM_BANDS];
    const crossOwners = across ? rows : cols;
    const crossKey = across ? 'y' : 'x';
    for (const [index, band] of (bands ?? []).entries()) {
      const crossOwner = crossOwners.get(index);
      const inset = anchoredInset(crossOwner, band, crossKey);
      if (inset !== undefined || a.sticky) {
        const track =
          crossOwner === undefined
            ? undefined
            : (out.get(crossOwner) as TrackedInset)[STICKY_TRACK[crossKey]];
        band.sticky = {
          ...a.sticky,
          ...(inset === undefined ? {} : { [crossKey]: inset, [STICKY_TRACK[crossKey]]: track }),
        };
      }
    }
  }
  trace('layout', `grid: ${out.size} sticky cells over ${cols.size} cols, ${rows.size} rows`);
  return out;
}
