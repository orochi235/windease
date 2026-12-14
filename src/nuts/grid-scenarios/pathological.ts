import type { LayoutItem } from '../../layout-types.js';
import type { Scenario } from '../invariants.js';

const n1 = (n: number, prefix = 'i'): LayoutItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}` }));
const spanned = (id: string, cols: number, rows = 1): LayoutItem => ({
  id,
  placement: { span: { cols, rows } },
});

/** Pathological inputs no product ships on purpose but a corrupt snapshot or a bad config can. */
export const PATHOLOGICAL: Scenario[] = [
  {
    id: 'span-zero-and-negative',
    source: 'a persisted span of 0 / -3 (e.g. a dashboard JSON hand-edited to hide a panel)',
    stress: 'spans below 1 must clamp to one cell, never vanish',
    container: { w: 400, h: 200 },
    items: [spanned('zero', 0, 0), spanned('negative', -3, -3), ...n1(2)],
    options: { cols: 4 },
  },
  {
    id: 'span-fractional',
    source: 'a span computed from pixels (w / cellWidth) without rounding',
    stress: 'fractional spans floor to whole cells',
    container: { w: 400, h: 200 },
    items: [spanned('two-point-nine', 2.9, 1.5), ...n1(3)],
    options: { cols: 4 },
  },
  {
    id: 'span-nan-capped',
    source: 'a span of NaN from `parseInt` on an empty field, in a row-capped grid',
    stress: 'NaN should clamp like any other nonsense span, not unplace the item',
    container: { w: 400, h: 300 },
    items: [{ id: 'nan', placement: { span: { cols: Number.NaN, rows: Number.NaN } } }, ...n1(2)],
    options: { cols: 2, maxRows: 3 },
  },
  {
    id: 'span-huge',
    source: 'a span of 1e9 columns and rows under a row cap',
    stress: 'both axes clamp to the grid rather than overflowing or allocating',
    container: { w: 400, h: 300 },
    items: [spanned('huge', 1e9, 1e9), ...n1(2)],
    options: { cols: 3, maxRows: 3 },
  },
  {
    id: 'one-cell',
    source: 'watchOS Smart Stack: one widget visible at a time',
    stress: 'a 1×1 capped grid with three children and a 2×2 span',
    container: { w: 184, h: 224 },
    items: [spanned('big', 2, 2), ...n1(2)],
    options: { maxCols: 1, maxRows: 1 },
  },
  {
    id: 'zero-container',
    source: 'a grid mounted inside a collapsed (display: none → 0×0) parent',
    stress: 'padding and gap larger than the container',
    container: { w: 0, h: 0 },
    items: n1(3),
    options: { cols: 2, gap: 10, padding: 10 },
  },
  {
    id: 'thousand-tiles',
    source: 'a photo-library contact sheet of 1000 thumbnails',
    stress: 'first-fit reservation over a large child list',
    container: { w: 1200, h: 800 },
    items: n1(1000, 'photo'),
    options: { cols: 40, gap: 1 },
  },
  {
    id: 'cols-infinite',
    source: 'a config of `cols: Infinity` from `Math.max(...[])` on an empty width list, negated',
    stress: 'an unbounded column count',
    container: { w: 400, h: 200 },
    items: n1(3),
    options: { cols: Number.POSITIVE_INFINITY },
  },
];

/** 10k children, with a 2×2 every 97th, for cost tests. */
export const TEN_THOUSAND: LayoutItem[] = Array.from({ length: 10_000 }, (_, i) =>
  i % 97 === 0 ? spanned(`t${i}`, 2, 2) : { id: `t${i}` },
);
