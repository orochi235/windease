import { describe, expect, it } from 'vitest';
import type { Affordance } from '../layout-types.js';
import { type Row, rowFor } from '../test-utils/strip-rows.js';
import { withPlacement } from './placement-of.js';
import { stripStrategy } from './strip/index.js';

const lay = ({ items, options, container }: Row) =>
  stripStrategy.layout({ items, container, state: undefined, options });

/** Where the seam after `id` sits in a finished layout. */
function edgeOf(placements: ReturnType<typeof lay>['placements'], id: string): number | undefined {
  const rect = placements.get(id);
  return rect && rect.x + rect.w;
}

/** Where the seam after `id` sits, once the row is laid out. */
const seamOf = (row: Row, id: string) => edgeOf(lay(row).placements, id);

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
    (proposals as readonly { id: string; patch: Record<string, unknown> }[]).map(
      ({ id, patch }) => [String(id), patch],
    ),
  );
  return {
    ...row,
    items: row.items.map((item) => {
      const patch = patches.get(item.id);
      return patch ? withPlacement(item, patch) : item;
    }),
  };
}

const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);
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

// Each seeded test lays out thousands of rows, which outlasts the default limit on a slow CI runner.
describe('a strip seam reaches exactly what it advertises', { timeout: 60_000 }, () => {
  it('samples shares below and above a full row alongside unsized panes', () => {
    const totals = SEEDS.map(rowFor)
      .filter(({ items }) => items.some(({ placement }) => !placement?.share && !placement?.size))
      .map(({ items }) =>
        items.reduce(
          (total, { placement }) =>
            total +
            (typeof placement?.share === 'number' ? placement.share : (placement?.share?.w ?? 0)),
          0,
        ),
      );
    expect(totals.some((total) => total > 0 && total < 1)).toBe(true);
    expect(totals.some((total) => total > 1)).toBe(true);
  });

  it('reports the advertised value after Home and End in a centered row', () => {
    const row: Row = {
      items: [
        {
          id: 'a',
          placement: { size: { w: 100 } },
          hints: { minSize: { w: 20, h: 0 }, maxSize: { w: 180, h: 100 } },
        },
        { id: 'b', placement: { size: { w: 100 } } },
      ],
      options: { justify: 'center', overflowMode: 'scroll' },
      container: { w: 400, h: 100 },
    };
    const seam = lay(row).affordances[0]!;
    const bounds = seam.bounds!;
    expect(bounds).toMatchObject({ valueNow: 200, valueMin: 160, valueMax: 240 });
    for (const end of [bounds.valueMin, bounds.valueMax]) {
      const landed = lay(drag(row, seam, end - bounds.valueNow)).affordances[0]!;
      expect(landed.bounds?.valueNow).toBe(end);
    }
  });

  it('Home and End land the seam on the advertised endpoint', () => {
    const misses: string[] = [];
    eachSeam((row, seam, seed) => {
      const b = seam.bounds!;
      const from = seamOf(row, seam.childId!)!;
      for (const end of [b.valueMin, b.valueMax]) {
        const delta = end - b.valueNow;
        if (!Number.isFinite(delta) || delta === 0) continue;
        const next = drag(row, seam, delta);
        const landed = seamOf(next, seam.childId!);
        if (landed === undefined || Math.abs(landed - from - delta) > TOLERANCE) {
          misses.push(`seed ${seed} ${seam.id}: asked ${delta}, moved ${(landed ?? NaN) - from}`);
          continue;
        }
        // From the end it reached, that end is where it is.
        const at = lay(next).affordances.find(({ id }) => id === seam.id)?.bounds;
        if (at && Math.abs((delta > 0 ? at.valueMax : at.valueMin) - at.valueNow) > TOLERANCE)
          misses.push(
            `seed ${seed} ${seam.id}: after ${delta}, ${at.valueMin}..${at.valueMax} from ${at.valueNow}`,
          );
      }
    });
    expect(misses).toEqual([]);
  });

  it('no drag carries the seam outside its advertised range', () => {
    const misses: string[] = [];
    eachSeam((row, seam, seed) => {
      const b = seam.bounds!;
      const from = seamOf(row, seam.childId!)!;
      for (const dx of [-500, -13, -1, 1, 13, 500]) {
        const landed = seamOf(drag(row, seam, dx), seam.childId!);
        if (landed === undefined) {
          misses.push(`seed ${seed} ${seam.id}: ${dx} withheld the pane`);
          continue;
        }
        const at = b.valueNow + landed - from;
        if (at < b.valueMin - TOLERANCE || at > b.valueMax + TOLERANCE)
          misses.push(
            `seed ${seed} ${seam.id}: ${dx} reached ${at} outside ${b.valueMin}..${b.valueMax}`,
          );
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

  it('a drag moves its seam the way it was asked, or changes nothing on screen', () => {
    const misses: string[] = [];
    eachSeam((row, seam, seed) => {
      const before = lay(row).placements;
      const from = edgeOf(before, seam.childId!)!;
      for (const dx of [-60, -7, 7, 60]) {
        const after = lay(drag(row, seam, dx)).placements;
        const landed = edgeOf(after, seam.childId!);
        const moved = landed === undefined ? undefined : landed - from;
        const where = `seed ${seed} ${seam.id} ${dx}`;
        if ([...before.keys()].join() !== [...after.keys()].join())
          misses.push(`${where}: placed ${[...before.keys()]} became ${[...after.keys()]}`);
        else if (moved !== undefined && moved * dx < -TOLERANCE)
          misses.push(`${where}: moved the seam ${moved}`);
        const resized = row.items.filter(
          (item) =>
            Math.abs((before.get(item.id)?.w ?? 0) - (after.get(item.id)?.w ?? 0)) > TOLERANCE,
        );
        if (resized.length && Math.abs(moved ?? 0) <= TOLERANCE)
          misses.push(`${where}: resized ${resized.map(({ id }) => id)} with the seam still`);
        for (const item of resized)
          if (item.lock?.resize) misses.push(`${where}: resized locked ${item.id}`);
      }
    });
    expect(misses).toEqual([]);
  });
});
