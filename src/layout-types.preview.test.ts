import { expect, it } from 'vitest';
import { desktopStrategy } from './layout/desktop/index.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import type { HostPreview, LayoutPreview } from './layout-types.js';

it('accepts a split request at the host boundary', () => {
  const request = { insertId: 'incoming', cursor: { x: 200, y: 20 } };
  const split = { ontoId: 'right', edge: 'end', axis: 'x', config: { gap: 12 } } as const;
  const host: HostPreview = { ...request, split };
  // @ts-expect-error a strategy receives the prepared row
  const direct: LayoutPreview = { ...request, reorder: false, split };
  expect(host.split?.config).toEqual({ gap: 12 });
  expect(direct.insertId).toBe('incoming');
});

it('refuses spliced arrivals to a capped grid through the direct layout contract', () => {
  const items = [{ id: 'incoming' }, { id: 'resident' }];
  const container = { w: 200, h: 100 };
  const preview = { insertId: 'incoming', cursor: { x: 0, y: 0 }, insertIndex: 0, reorder: false };
  const grid = gridStrategy.layout({
    items,
    container,
    preview,
    options: { maxItems: 1 },
    state: undefined,
  });
  const desktop = desktopStrategy(gridStrategy);
  const desktopOptions = { inner: { maxItems: 1 } };
  const desktopItems = items.map((item) => ({ ...item, placement: { icon: true } }));
  const icons = desktop.layout({
    items: desktopItems,
    container,
    preview,
    options: desktopOptions,
    state: desktop.initialState!(desktopItems, desktopOptions),
  });
  const page = pageStrategy(gridStrategy);
  const pageOptions = { mode: 'assigned', inner: { maxItems: 1 } };
  const paged = page.layout({
    items,
    container,
    preview,
    options: pageOptions,
    state: page.initialState!(items, pageOptions),
  });
  expect(
    [grid, icons, paged].map((result) => ({
      preview: result.isPreview,
      shown: [...result.placements.keys()],
    })),
  ).toEqual(Array.from({ length: 3 }, () => ({ preview: false, shown: ['resident'] })));
});
