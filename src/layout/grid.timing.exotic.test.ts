// Wall-clock budgets: they measure the machine and its load as much as the code,
// so they run on demand (`npm run test:exotic`), never in the routine suite.
import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { gridStrategy } from './grid/index.js';

type Cell = { col: number; row: number };
type Span = { cols?: number; rows?: number };

const at = (id: string, cell: Cell, span?: Span): LayoutItem => ({
  id,
  placement: { cell, ...(span ? { span } : {}) },
});
const flow = (id: string): LayoutItem => ({ id });

const run = (
  items: LayoutItem[],
  options: Record<string, unknown>,
  container = { w: 40, h: 400 },
) => gridStrategy.layout({ items, container, state: undefined as void, options });

describe('grid layout timing', () => {
  it('lays out 3000 celled items with a flow tail quickly', () => {
    const items = [
      ...Array.from({ length: 3000 }, (_, i) =>
        at(`c${i}`, { col: (i * 7) % 100, row: Math.floor(i / 50) }),
      ),
      ...Array.from({ length: 500 }, (_, i) => flow(`f${i}`)),
    ];
    const t = performance.now();
    const r = run(items, { cols: 100 }, { w: 1000, h: 1000 });
    expect(performance.now() - t).toBeLessThan(150);
    expect(r.placements.size).toBeGreaterThan(3000);
  });

  it('compacts 3000 scattered cells in well under 150ms', () => {
    const items = Array.from({ length: 3000 }, (_, i) =>
      at(`c${i}`, { col: (i * 7) % 96, row: i * 3 }, { cols: 1 + (i % 4), rows: 1 + (i % 3) }),
    );
    const options = { cols: 100, compact: 'up' };
    run(items, options);
    const t = performance.now();
    const r = run(items, options);
    expect(performance.now() - t).toBeLessThan(150);
    expect(r.unplaced).toBeUndefined();
  });

  it('lays out a resizable 200-panel dashboard quickly', () => {
    const items = Array.from({ length: 200 }, (_, i) =>
      at(`p${i}`, { col: (i % 4) * 6, row: Math.floor(i / 4) * 8 }, { cols: 6, rows: 8 }),
    );
    const options = { cols: 24, cell: { h: 30 }, compact: 'up', resizable: true };
    const t = performance.now();
    run(items, options);
    expect(performance.now() - t).toBeLessThan(150);
  });

  it('lays out a 200-column, 5000-cell sheet quickly', () => {
    const cols = Array.from({ length: 200 }, (_, i) => (i % 3 === 0 ? { share: 1 } : 60));
    const items = Array.from({ length: 5000 }, (_, i) => ({ id: `c${i}` }));
    const t = performance.now();
    run(items, { tracks: { cols, rows: [24, 24, 40] }, cell: { h: 20 } }, { w: 4000, h: 2000 });
    expect(performance.now() - t).toBeLessThan(100);
  });
});
