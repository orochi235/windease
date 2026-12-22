import type { Affordance, LayoutItem, PlacedRect, StickyInset } from '../../layout-types.js';
import { trace } from '../../trace.js';
import type { ReservedCell } from '../cell-packer.js';
import { placementOf } from '../placement-of.js';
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
function stickyInsets(tracks: ReadonlySet<number>, axis: Axis): Map<number, number> {
  const out = new Map<number, number>();
  let at = axis.start(0);
  for (const i of [...tracks].sort((a, b) => a - b)) {
    out.set(i, at);
    at += i < axis.count - 1 ? axis.start(i + 1) - axis.start(i) : axis.size(i);
  }
  return out;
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
  const cols = new Set<number>();
  const rows = new Set<number>();
  for (const it of items) {
    const axes = stickyAxes(it);
    const cell = geom.cells.get(it.id);
    if (!axes || !cell) continue;
    marked.push([it, cell, axes]);
    if (axes.x) for (let c = cell.col; c < cell.col + cell.cols; c++) cols.add(c);
    if (axes.y) for (let r = cell.row; r < cell.row + cell.rows; r++) rows.add(r);
  }
  const out = new Map<string, StickyInset>();
  if (marked.length === 0) return out;
  const colAt = stickyInsets(cols, geom.x);
  const rowAt = stickyInsets(rows, geom.y);
  for (const [it, cell, axes] of marked) {
    const inset: StickyInset = {};
    if (axes.x) inset.x = colAt.get(cell.col) ?? 0;
    if (axes.y) inset.y = rowAt.get(cell.row) ?? 0;
    out.set(it.id, inset);
    const rect = placements.get(it.id);
    if (rect) placements.set(it.id, { ...rect, z: axes.x && axes.y ? 4 : 2 });
  }
  // One z cannot put a seam above the heading row it crosses and below the
  // frozen column it scrolls under; the heading row is where widths are dragged.
  for (const a of affordances) {
    const pane = a.childId;
    const inset = pane === undefined ? undefined : out.get(pane);
    const rect = pane === undefined ? undefined : placements.get(pane);
    if (inset && rect) {
      a.rect = { ...a.rect, z: rect.z + 1 };
      a.sticky = {
        ...(inset.x === undefined ? {} : { x: inset.x + a.rect.x - rect.x }),
        ...(inset.y === undefined ? {} : { y: inset.y + a.rect.y - rect.y }),
      };
    }
    const track = /^track-([xy])-(\d+)$/.exec(a.id);
    if (!track) continue;
    a.rect = { ...a.rect, z: 3 };
    const i = Number(track[2]);
    const across = track[1] === 'x';
    const at = (across ? colAt : rowAt).get(i);
    if (at !== undefined) {
      const start = (across ? geom.x : geom.y).start(i);
      a.sticky = across ? { x: at + a.rect.x - start } : { y: at + a.rect.y - start };
    }
    const bands = (a as GridSeam)[GRID_SEAM_BANDS];
    const crossInsets = across ? rowAt : colAt;
    const crossKey = across ? 'y' : 'x';
    for (const [index, band] of (bands ?? []).entries()) {
      const inset = crossInsets.get(index);
      if (inset !== undefined || a.sticky) {
        band.sticky = { ...a.sticky, ...(inset === undefined ? {} : { [crossKey]: inset }) };
      }
    }
  }
  trace('layout', `grid: ${out.size} sticky cells over ${cols.size} cols, ${rows.size} rows`);
  return out;
}
