import { describe, expect, it } from 'vitest';
import type { Affordance } from '../layout-types.js';
import { withPlacement } from './placement-of.js';
import { stripStrategy } from './strip/index.js';
import { type Row, rowFor } from '../test-utils/strip-rows.js';

const lay = ({ items, options, container }: Row) =>
  stripStrategy.layout({ items, container, state: undefined, options });

/** Where the seam after `id` sits, once the row is laid out. */
function seamOf(row: Row, id: string): number | undefined {
  const rect = lay(row).placements.get(id);
  return rect && rect.x + rect.w;
}

function drag(row: Row, seam: Affordance, dx: number): Row {
  const proposals =
    stripStrategy.dispatchAffordance?.({
      event: { kind: 'drag', affordanceId: seam.id, payload: { dx, dy: 0 } },
      affordance: seam,
      items: row.items,
      container: row.container,
      options: row.options,
      state: undefined,
    } as never) ?? [];
  const patches = new Map(
    (proposals as { id: string; patch: Record<string, unknown> }[]).map(({ id, patch }) => [
      String(id),
      patch,
    ]),
  );
  return {
    ...row,
    items: row.items.map((item) => {
      const patch = patches.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    }),
  };
}

const SEEDS = Array.from({ length: 400 }, (_, i) => i + 1);
const TOLERANCE = 1e-6;

function eachSeam(fn: (row: Row, seam: Affordance, seed: number) => void) {
  for (const seed of SEEDS) {
    const row = rowFor(seed);
    for (const seam of lay(row).affordances) {
      if (seam.reveal || !seam.bounds || !seam.childId) continue;
      fn(row, seam, seed);
    }
  }
}

describe('a strip seam reaches exactly what it advertises', () => {
  it('Home and End land the seam on the advertised endpoint', () => {
    const misses: string[] = [];
    eachSeam((row, seam, seed) => {
      const b = seam.bounds!;
      const from = seamOf(row, seam.childId!)!;
      for (const end of [b.valueMin, b.valueMax]) {
        const delta = end - b.valueNow;
        if (!Number.isFinite(delta) || delta === 0) continue;
        const landed = seamOf(drag(row, seam, delta), seam.childId!);
        if (landed === undefined || Math.abs(landed - from - delta) > TOLERANCE)
          misses.push(`seed ${seed} ${seam.id}: asked ${delta}, moved ${(landed ?? NaN) - from}`);
      }
    });
    expect(misses).toEqual([]);
  });

  it('no drag carries the seam outside its advertised range', () => {
    const misses: string[] = [];
    eachSeam((row, seam, seed) => {
      const b = seam.bounds!;
      const from = seamOf(row, seam.childId!)!;
      for (const dx of [-500, -97, -13, -1, 1, 13, 97, 500]) {
        const landed = seamOf(drag(row, seam, dx), seam.childId!);
        if (landed === undefined) {
          misses.push(`seed ${seed} ${seam.id}: ${dx} withheld the pane`);
          continue;
        }
        const at = b.valueNow + landed - from;
        if (at < b.valueMin - TOLERANCE || at > b.valueMax + TOLERANCE)
          misses.push(`seed ${seed} ${seam.id}: ${dx} reached ${at} outside ${b.valueMin}..${b.valueMax}`);
      }
    });
    expect(misses).toEqual([]);
  });

  it('a seam at an end does not move further that way', () => {
    const misses: string[] = [];
    eachSeam((row, seam, seed) => {
      const b = seam.bounds!;
      const from = seamOf(row, seam.childId!)!;
      for (const [at, dx] of [
        [b.atMin, -40],
        [b.atMax, 40],
      ] as const) {
        if (!at) continue;
        const landed = seamOf(drag(row, seam, dx), seam.childId!);
        if (landed !== undefined && Math.abs(landed - from) > TOLERANCE)
          misses.push(`seed ${seed} ${seam.id}: at its end, ${dx} moved it ${landed - from}`);
      }
    });
    expect(misses).toEqual([]);
  });
});
