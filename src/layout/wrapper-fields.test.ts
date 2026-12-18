import { expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { GRID_SEAM_BANDS, type GridSeam } from './grid/seams.js';
import { gridStrategy } from './grid/strategy.js';
import { pageStrategy } from './page.js';

it('a page moves a grid seam’s bands with the seam', () => {
  const items: LayoutItem[] = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const grid = { cols: 2, tracks: { cols: [100, 100] }, resizable: true };
  const bandsOf = (affordances: GridSeam[]) =>
    affordances.flatMap((seam) => seam[GRID_SEAM_BANDS] ?? []).map((band) => band.y);
  const bar = 20;
  const flat = gridStrategy.layout({
    items,
    container: { w: 300, h: 200 - bar },
    options: grid,
    state: undefined as never,
  });
  const paged = pageStrategy(gridStrategy as never);
  const options = { bar, barSide: 'top', inner: grid };
  const shown = paged.layout({
    items,
    container: { w: 300, h: 200 },
    options,
    state: paged.initialState(items, options),
  });
  const before = bandsOf(flat.affordances);
  if (before.length === 0) throw new Error('the fixture has no bands');
  expect(bandsOf(shown.affordances)).toEqual(before.map((y) => y + bar));
});
