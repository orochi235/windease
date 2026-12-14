import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { withPlacement } from './placement-of.js';
import { stripStrategy } from './strip/index.js';

function strip(items: LayoutItem[], w: number, options: Record<string, unknown> = {}, h = 200) {
  const context = { items, container: { w, h }, options, state: undefined };
  const layout = stripStrategy.layout(context);
  const seam = layout.affordances[0];
  const drag = (dx: number) => {
    if (!seam) throw new Error('Expected a strip seam');
    const writes =
      stripStrategy.dispatchAffordance?.({
        ...context,
        affordance: seam,
        event: { affordanceId: seam.id, kind: 'drag', payload: { dx, dy: 0 } },
        store: {} as never,
        parentId: 'root' as never,
      }) ?? [];
    const updated = items.map((item) => {
      const write = writes.find(({ id }) => id === item.id);
      return write ? withPlacement(item, write.patch) : item;
    });
    return { writes, layout: stripStrategy.layout({ ...context, items: updated }) };
  };
  return { layout, seam, drag };
}

const sized = (id: string, w: number, hints?: LayoutItem['hints']): LayoutItem => ({
  id,
  placement: { size: { w } },
  ...(hints ? { hints } : {}),
});
const preferred = (id: string, w: number): LayoutItem => ({
  id,
  hints: { preferredSize: { w, h: 20 } },
});

describe('strip resize regressions', () => {
  it('reports intrinsic scroll limits and resizes past the viewport', () => {
    const row = strip(
      [
        sized('a', 300, { maxSize: { w: 500, h: 200 } }),
        sized('b', 100, { minSize: { w: 100, h: 0 } }),
      ],
      300,
      { overflowMode: 'scroll' },
    );
    expect(row.seam?.bounds).toMatchObject({ valueNow: 300, valueMax: 500 });
    expect(row.drag(50).layout.placements.get('a')?.w).toBe(350);
  });

  it('starts an overlapping resize at the rendered extent', () => {
    const row = strip([sized('a', 160), sized('b', 160)], 140, { overflowMode: 'overlap' });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 160, valueMax: 160 });
    expect(row.drag(-1).layout.placements.get('a')?.w).toBe(159);
    expect(row.drag(-1).layout.placements.get('b')?.w).toBe(160);
  });

  it('advertises the attainable end-justified stepped endpoint', () => {
    const row = strip([sized('a', 100), sized('b', 100, { minSize: { w: 85, h: 0 } })], 300, {
      justify: 'end',
      step: 10,
    });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 200, valueMax: 210 });
    const end = row.drag(10).layout.affordances[0];
    expect(end?.bounds).toMatchObject({ valueNow: 210, valueMax: 210, atMax: true });
  });

  it('holds an off-step neighbor when rounding would reverse the drag', () => {
    const row = strip([{ id: 'a' }, sized('b', 50)], 104, { resizeMode: 'neighbor', step: 10 });
    expect(row.seam?.bounds?.valueNow).toBe(54);
    expect(row.drag(0.5).writes).toEqual([]);
  });

  it('holds a stepped pane whose range contains no whole step', () => {
    const row = strip(
      [
        sized('a', 105, { minSize: { w: 103, h: 0 }, maxSize: { w: 107, h: 200 } }),
        sized('b', 195),
      ],
      300,
      { step: 10 },
    );
    expect(row.seam?.bounds).toMatchObject({ valueNow: 105, valueMin: 105, valueMax: 105 });
    expect(row.drag(-1).writes).toEqual([]);
  });

  it('leaves an explicitly small pane below its floor while stepping', () => {
    const row = strip([sized('a', 16, { minSize: { w: 18, h: 0 } }), { id: 'b' }], 100, {
      step: 10,
    });
    expect(row.layout.placements.get('a')?.w).toBe(16);
    expect(row.layout.placements.get('b')?.w).toBe(84);
  });

  it('keeps a no-op drag from storing a preferred-size row', () => {
    const a = preferred('a', 100);
    a.hints = { ...a.hints, maxSize: { w: 100, h: 200 } };
    expect(strip([a, preferred('b', 100)], 300).drag(10).writes).toEqual([]);
  });

  it('renders a capped share below its cap when dragged there', () => {
    const items = ['a', 'b'].map((id) => ({
      id,
      placement: { share: 0.5 },
      hints: { maxSize: { w: 100, h: 200 } },
    }));
    const moved = strip(items, 400).drag(-20).layout;
    expect([...moved.placements.values()].map((pane) => pane.w)).toEqual([80, 100]);
  });

  it('reads legacy size and share while giving placement precedence', () => {
    const row = strip(
      [
        { id: 'a', meta: { size: { w: 65, h: 18 }, sticky: true } },
        { id: 'b', meta: { share: 0.75 }, placement: { share: 0.6 } },
        { id: 'c', meta: { share: 0.4 } },
      ],
      165,
      { overflowMode: 'scroll' },
    );
    expect([...row.layout.placements.values()].map((pane) => pane.w)).toEqual([65, 60, 40]);
    expect(row.drag(10).writes[0]?.patch.size).toEqual({ w: 75, h: 18 });
  });

  it('reserves the turned footprint of a content-sized pane', () => {
    const row = strip(
      [
        { id: 'a', natural: { w: 100, h: 40 }, hints: { sizing: { h: 'content' }, turn: 90 } },
        { id: 'b', placement: { size: { h: 20 } } },
      ],
      200,
      { axis: 'y' },
    );
    expect(row.layout.placements.get('a')?.h).toBeCloseTo(100);
    expect(row.layout.placements.get('b')?.y).toBeCloseTo(100);
  });

  it.each(['destroy', 'hide'] as const)(
    'does not arm %s at the growing pane’s cap',
    (overshoot) => {
      const row = strip(
        [
          sized('a', 100, { maxSize: { w: 100, h: 200 } }),
          sized('b', 200, { minSize: { w: 50, h: 0 } }),
        ],
        300,
        { resizeMode: 'neighbor', overshoot },
      );
      expect(row.seam?.bounds?.atMax).toBe(true);
      expect(row.seam?.bury?.atMax).toBeUndefined();
      expect(row.seam?.bury?.atMin).toBe('a');
    },
  );

  it('withholds a pane by its preferred extent after neighboring panes are resized', () => {
    const row = strip([preferred('a', 150), preferred('b', 150), preferred('c', 100)], 320, {
      overflowMode: 'unplaced',
      gap: 10,
      resizeMode: 'neighbor',
    });
    expect(row.layout.unplaced).toEqual(['c']);
    expect(row.drag(20).layout.unplaced).toEqual(['c']);
  });

  it('uses preferred admission widths beside an oversized explicit pane', () => {
    const row = strip([preferred('a', 120), preferred('b', 120), sized('c', 300)], 200, {
      overflowMode: 'unplaced',
    });
    expect(row.layout.unplaced).toEqual(['b', 'c']);
    expect(row.layout.placements.get('a')?.w).toBe(120);
  });

  it('reopens a zero-width recipient when an end-aligned seam moves left', () => {
    const row = strip([sized('a', 200), sized('b', 0)], 200, { justify: 'end' });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 200, valueMin: 0 });
    const { layout } = row.drag(-20);
    expect([...layout.placements.values()].map((pane) => pane.w)).toEqual([180, 20]);
    expect(layout.affordances[0]?.bounds?.valueNow).toBe(180);
  });

  it('redistributes to empty panes after the nonzero recipient reaches its cap', () => {
    const row = strip(
      [sized('a', 150), sized('b', 50, { maxSize: { w: 60, h: 200 } }), sized('c', 0)],
      200,
      { justify: 'end' },
    );
    const { layout } = row.drag(-20);
    expect([...layout.placements.values()].map((pane) => pane.w)).toEqual([130, 60, 10]);
  });

  it('keeps the requested peek for each eligible pane', () => {
    const row = strip([sized('a', 70), sized('b', 90), sized('c', 100)], 200, {
      overflowMode: 'overlap',
      peek: 80,
    });
    expect([...row.layout.placements.values()].map((pane) => pane.x)).toEqual([0, 70, 150]);
    expect(row.layout.overflow?.w).toBe(50);
  });
});
