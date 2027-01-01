import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { stripStrategy } from './strip/index.js';

const sized = (id: string, w: number): LayoutItem => ({
  id,
  placement: { size: { w } },
  hints: { minSize: { w: 40, h: 0 } },
});
/** A pane folded to its header: its content sizes it, and nobody else may. */
const folded = (id: string, over: Partial<LayoutItem> = {}): LayoutItem => ({
  id,
  placement: {},
  hints: { sizing: { w: 'content' } },
  natural: { w: 30, h: 20 },
  lock: { resize: true },
  ...over,
});

function drag(items: LayoutItem[], after: string, dx: number) {
  const at = {
    items,
    container: { w: 600, h: 50 },
    state: undefined as void,
    options: { axis: 'x', resizeMode: 'neighbor' },
  };
  const affordance = stripStrategy.layout(at).affordances.find((a) => a.childId === after)!;
  const writes = (stripStrategy.dispatchAffordance!({
    ...at,
    affordance,
    event: { affordanceId: affordance.id, kind: 'drag', payload: { dx, dy: 0 } },
  } as never) ?? []) as unknown as { id: string; patch: { size?: { w: number } } }[];
  return {
    affects: affordance.affects,
    wrote: Object.fromEntries(writes.map(({ id, patch }) => [id, patch.size?.w])),
  };
}

describe('a strip seam beside a pane only its content sizes', () => {
  const row = [sized('a', 200), folded('f'), folded('g'), sized('b', 100)];

  it('trades between the panes on either side of it', () => {
    for (const after of ['a', 'f', 'g']) {
      expect(drag(row, after, 20)).toEqual({ affects: ['a', 'b'], wrote: { a: 220, b: 80 } });
      expect(drag(row, after, -20).wrote).toEqual({ a: 180, b: 120 });
      expect(drag(row, after, 500).wrote).toEqual({ a: 260, b: 40 });
    }
  });

  it('moves nothing with no pane past it to trade with', () => {
    expect(drag([folded('f'), sized('a', 200)], 'f', 20).wrote).toEqual({});
  });

  it('stays put beside a pane locked at a size of its own', () => {
    const held = { ...sized('h', 80), lock: { resize: true } };
    expect(drag([sized('a', 200), held, sized('b', 100)], 'a', 20)).toEqual({
      affects: ['a', 'h'],
      wrote: {},
    });
  });

  const seam = (after: string, options: object = {}) =>
    stripStrategy
      .layout({
        items: row,
        container: { w: 600, h: 50 },
        state: undefined as void,
        options: { axis: 'x', resizeMode: 'neighbor', ...options },
      })
      .affordances.find((a) => a.childId === after)!;

  it('reports the size of the pane its drag resizes, on every seam of the run', () => {
    for (const after of ['a', 'f', 'g'])
      expect(seam(after).bounds).toMatchObject({ valueNow: 200, valueMin: 40, valueMax: 260 });
  });

  it('buries the pane pushed to its floor, never the folded one between', () => {
    for (const after of ['a', 'f', 'g'])
      for (const overshoot of ['hide', 'destroy'])
        expect(seam(after, { overshoot }).bury).toMatchObject({ atMin: 'a', atMax: 'b' });
  });
});
