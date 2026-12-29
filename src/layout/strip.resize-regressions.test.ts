import { describe, expect, it } from 'vitest';
import type { LayoutItem } from '../layout-types.js';
import { withPlacement } from './placement-of.js';
import { stripStrategy } from './strip/index.js';

function strip(items: LayoutItem[], w: number, options: Record<string, unknown> = {}, h = 200) {
  const context = { items, container: { w, h }, options, state: undefined };
  const layout = stripStrategy.layout(context);
  const seam = layout.affordances[0];
  const drag = (dx: number, childId = items[0]?.id) => {
    const seam = layout.affordances.find((a) => a.childId === childId);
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
  it('stops at the first extent that exhausts end-aligned overlap travel', () => {
    const row = strip([sized('a', 100), sized('b', 100)], 180, {
      justify: 'end',
      overflowMode: 'overlap',
    });
    const displaced = row.drag(-21).layout;
    expect(displaced.placements.get('a')?.w).toBeCloseTo(80);
    expect(displaced.affordances[0]?.bounds?.valueNow).toBeCloseTo(80);
  });

  it('leaves unused space after a start-aligned shrink when its trailing pane is capped', () => {
    const row = strip(
      [{ id: 'flex' }, sized('held', 100), sized('cap', 100, { maxSize: { w: 100, h: 200 } })],
      300,
    );
    const displaced = row.drag(-20, 'held').layout;
    expect([...displaced.placements.values()].map(({ w }) => w)).toEqual([100, 80, 100]);
    const pane = displaced.placements.get('held')!;
    expect(pane.x + pane.w).toBe(180);
  });

  it('keeps a preferred-size sibling when resizing an already overflowing scroll row', () => {
    const row = strip([preferred('a', 150), preferred('b', 150)], 200, { overflowMode: 'scroll' });
    const displaced = row.drag(20).layout;
    expect([...displaced.placements.values()].map(({ w }) => w)).toEqual([170, 150]);
    expect(displaced.overflow?.w).toBe(120);
  });

  it('uses the closest stepped seam after a centered full row gains slack', () => {
    const row = strip([sized('a', 100), sized('b', 100)], 200, { justify: 'center', step: 10 });
    const displaced = row.drag(-4).layout;
    const pane = displaced.placements.get('a')!;
    expect(pane.w).toBe(90);
    expect(pane.x + pane.w).toBe(95);
  });

  it('advertises centered shrinking by rendered seam travel before and after admission', () => {
    const ordinary = strip([sized('a', 100), sized('b', 100)], 400, { justify: 'center' });
    expect(ordinary.seam?.bounds).toMatchObject({ valueNow: 200, valueMin: 150 });

    const row = strip([sized('a', 100), sized('b', 250), sized('c', 100)], 300, {
      justify: 'center',
      overflowMode: 'unplaced',
    });
    const bounds = row.seam!.bounds!;
    expect(bounds.valueNow - bounds.valueMin).toBeCloseTo(25);
  });

  it('accounts for the centered slack left by holding a resize-locked sibling', () => {
    const locked = { ...preferred('b', 100), lock: { resize: true } };
    const row = strip([preferred('a', 100), locked], 200, { justify: 'center' });
    const displaced = row.drag(-20).layout;
    const pane = displaced.placements.get('a')!;
    expect(pane.w).toBeCloseTo(60);
    expect(pane.x + pane.w).toBeCloseTo(80);
    expect(displaced.placements.get('b')?.w).toBe(100);
  });

  it('keeps a centered seam held when the nearest width step moves farther than intended', () => {
    const row = strip([sized('a', 100), sized('b', 100)], 215, { justify: 'center', step: 20 });
    expect(row.drag(5.5).writes).toEqual([]);
  });

  it.each(['overlap', 'squeeze'])(
    'holds an off-step neighbor seam in %s when its position is closer',
    (overflowMode) => {
      const row = strip([{ id: 'auto' }, sized('fixed', 50)], 104, {
        step: 10,
        resizeMode: 'neighbor',
        overflowMode,
      });
      expect(row.layout.placements.get('auto')?.w).toBe(54);
      expect(row.drag(2).writes).toEqual([]);
    },
  );

  it('preserves sibling width when a resize first creates overlap', () => {
    const row = strip([sized('a', 100, { maxSize: { w: 300, h: 200 } }), sized('b', 100)], 250, {
      overflowMode: 'overlap',
    });
    const { placements } = row.drag(80).layout;
    expect(placements.get('a')?.w).toBe(180);
    expect(placements.get('b')).toMatchObject({ x: 150, w: 100 });
  });

  it('lets an unbounded pane overlap a resize-locked sibling', () => {
    const b = { ...sized('b', 100), lock: { resize: true } };
    const row = strip([sized('a', 100), b], 220, { overflowMode: 'overlap' });
    expect(row.seam?.bounds?.valueMax).toBeGreaterThan(120);
    const { placements } = row.drag(40).layout;
    expect(placements.get('a')?.w).toBe(140);
    expect(placements.get('b')).toMatchObject({ x: 120, w: 100 });
  });

  it('clamps a pane below its own floor when the only sibling is resize-locked', () => {
    const a = sized('a', 20, { minSize: { w: 100, h: 0 } });
    const b = { ...sized('b', 100), lock: { resize: true } };
    const row = strip([a, b], 120);
    expect(row.seam?.bounds).toMatchObject({ valueNow: 20, valueMax: 20 });
    expect(row.drag(20).writes).toEqual([]);
    expect(row.drag(20).layout.placements.get('b')?.w).toBe(100);
  });

  it('shares seam-position bounds with overlap drags and their bury endpoints', () => {
    const row = strip(
      ['a', 'b', 'c'].map((id) => sized(id, 100)),
      200,
      {
        overflowMode: 'overlap',
        resizeMode: 'neighbor',
        overshoot: 'hide',
      },
    );
    const seam = row.layout.affordances.find(({ childId }) => childId === 'b');
    expect(seam?.bounds).toMatchObject({ valueNow: 150, valueMin: 24 });
    expect(seam?.bury?.atMin).toBe('b');
    expect(row.drag(-126, 'b').layout.placements.get('b')).toMatchObject({ x: 24, w: 0 });
  });

  it('limits both the neighbor endpoint and bury eligibility to admitted extents', () => {
    const rows: LayoutItem[] = [sized('a', 100), sized('b', 250), sized('c', 100)];
    const options = { overflowMode: 'unplaced', resizeMode: 'neighbor', overshoot: 'hide' };
    const row = strip(rows, 300, options);
    expect(row.seam?.bounds?.valueMin).toBeCloseTo(50, 5);
    expect(row.seam?.bury?.atMin).toBeUndefined();
    const moved = row.drag(-150).layout;
    expect(moved.unplaced).toEqual(['b']);
    expect(moved.placements.get('a')?.w).toBeCloseTo(50, 5);
  });

  it('advertises the same last admitted step that End can reach', () => {
    const a = { ...preferred('a', 150), placement: { share: 1 } };
    const row = strip([a, sized('b', 150), sized('c', 30)], 300, {
      overflowMode: 'unplaced',
      resizeMode: 'neighbor',
      step: 10,
    });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 120, valueMax: 270 });
    const { layout } = row.drag(150);
    expect(layout.placements.get('a')?.w).toBe(270);
    expect(layout.placements.get('c')?.w).toBe(30);
    expect(layout.unplaced ?? []).toEqual([]);
  });

  it.each([undefined, 10, 100])(
    'admits a share through zero despite its preferred hint (step %s)',
    (step) => {
      const b = { ...preferred('b', 150), placement: { share: 1 } };
      const row = strip([sized('a', 100), b, sized('c', 100)], 300, {
        overflowMode: 'unplaced',
        resizeMode: 'neighbor',
        overshoot: 'hide',
        step,
      });
      expect(row.seam?.bounds).toMatchObject({ valueNow: 100, valueMax: 200 });
      expect(row.seam?.bury?.atMax).toBe('b');
      for (const travel of [100, 200]) {
        const { layout } = row.drag(travel);
        expect(layout.unplaced ?? []).toEqual([]);
        expect(layout.placements.get('a')?.w).toBe(200);
        expect(layout.placements.get('b')?.w).toBe(0);
        expect(layout.placements.get('c')?.w).toBe(100);
      }
    },
  );

  it('still stores zero when the neighbor stays admitted all the way there', () => {
    const b = { id: 'b', placement: { share: 1 } };
    const row = strip([sized('a', 100), b, sized('c', 100)], 300, {
      overflowMode: 'unplaced',
      resizeMode: 'neighbor',
      overshoot: 'hide',
      step: 10,
    });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 100, valueMax: 200 });
    expect(row.seam?.bury?.atMax).toBe('b');
    const { layout, writes } = row.drag(100);
    expect(writes).toContainEqual({ id: 'b', patch: { size: { w: 0 } } });
    expect(layout.placements.get('b')?.w).toBe(0);
    expect(layout.unplaced ?? []).toEqual([]);
  });

  it('retains the displayed panes when a redistribute drag approaches a withheld pane', () => {
    const rows = [sized('a', 100), sized('b', 250), sized('c', 100)];
    const row = strip(rows, 300, { overflowMode: 'unplaced' });
    const moved = row.drag(-60).layout;
    expect(moved.unplaced).toEqual(['b']);
    expect(moved.placements.get('a')?.w).toBeCloseTo(50, 5);
    expect(moved.placements.get('c')?.w).toBe(100);
  });

  it.each([
    ['start', 100],
    ['end', 200],
  ] as const)('reports the last admitted extent for Home in a %s row', (justify, last) => {
    const row = strip([sized('a', 100), sized('b', 250), sized('c', last)], 300, {
      overflowMode: 'unplaced',
      justify,
    });
    const { valueMin, valueNow } = row.seam!.bounds!;
    expect(valueMin).toBeGreaterThan(50);
    expect(valueMin).toBeCloseTo(50, 5);

    const moved = row.drag(valueMin - valueNow).layout;
    expect(moved.unplaced).toEqual(['b']);
    expect(moved.placements.get('a')?.w).toBeCloseTo(valueMin, 8);
    expect(moved.affordances[0]?.bounds?.atMin).toBe(true);
  });

  it('keeps a whole step clear of the next admitted pane', () => {
    const row = strip([sized('a', 100), sized('b', 250), sized('c', 100)], 300, {
      overflowMode: 'unplaced',
      step: 10,
    });
    const bounds = row.seam!.bounds!;
    expect(bounds.valueMin).toBe(60);
    const moved = row.drag(bounds.valueMin - bounds.valueNow).layout;
    expect(moved.unplaced).toEqual(['b']);
    expect(moved.placements.get('a')?.w).toBe(60);
  });

  it('limits the roomy trailing seam when shrinking its next pane would admit another', () => {
    const row = strip([sized('a', 100), sized('b', 100), sized('c', 150)], 300, {
      overflowMode: 'unplaced',
      justify: 'end',
    });
    const { valueMax, valueNow } = row.seam!.bounds!;
    expect(valueMax).toBeLessThan(250);
    expect(valueMax).toBeCloseTo(250, 5);

    const moved = row.drag(valueMax - valueNow).layout;
    expect(moved.unplaced).toEqual(['c']);
    expect(moved.affordances[0]?.bounds?.valueNow).toBeCloseTo(valueMax, 8);
    expect(moved.affordances[0]?.bounds?.atMax).toBe(true);
  });

  it('accounts for the part of a centered shrink that removes overflow', () => {
    const row = strip([sized('a', 200), sized('b', 200)], 300, {
      overflowMode: 'scroll',
      justify: 'center',
    });
    const { placements } = row.drag(-120).layout;
    expect(placements.get('a')).toMatchObject({ x: 20, w: 60 });
    expect(placements.get('b')?.w).toBe(200);
  });

  it('keeps shares when preferred-size panes already consume the rest of the row', () => {
    const row = strip(
      [
        preferred('a', 100),
        sized('d', 100),
        ...['b', 'c'].map((id) => ({ id, placement: { share: 0.5 } })),
      ],
      400,
      { overflowMode: 'unplaced', resizeMode: 'neighbor' },
    );
    const { writes, layout } = row.drag(20, 'd');
    expect(writes.find(({ id }) => id === 'b')?.patch).toEqual({ share: { w: 0.4, h: 0.5 } });
    expect([...layout.placements.values()].map(({ w }) => w)).toEqual([100, 120, 80, 100]);
  });

  it('uses the configured toolbar size beside a stored pixel extent', () => {
    const row = strip([sized('a', 100), { id: 'b' }], 400, { fill: false, defaultItemSize: 80 });
    expect([...row.layout.placements.values()].map(({ w }) => w)).toEqual([100, 80]);
  });

  it('keeps reveal hit areas clear of every live seam in a packed cluster', () => {
    const layout = stripStrategy.layout({
      items: [sized('a', 100), sized('b', 4), sized('c', 100)],
      container: { w: 204, h: 80 },
      options: { resizeMode: 'neighbor', overshoot: 'hide' },
      state: undefined,
      hidden: [
        { id: 'first', before: 1 },
        { id: 'second', before: 1 },
        { id: 'third', before: 2 },
      ],
    });
    const handles = layout.affordances.map(({ rect }) => rect).sort((a, b) => a.x - b.x);
    expect(handles).toHaveLength(5);
    expect(
      handles.every(({ x, w }, i) => handles[i + 1] === undefined || x + w <= handles[i + 1]!.x),
    ).toBe(true);
  });
  it('keeps growing a scroll pane after its seam reaches the viewport edge', () => {
    const row = strip([sized('a', 300), sized('b', 100, { minSize: { w: 100, h: 0 } })], 300, {
      overflowMode: 'scroll',
    });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 300, atMax: false });
    expect(row.drag(50).layout.placements.get('a')?.w).toBe(350);
  });

  it('stops a drag when the pane after the seam is already at its minimum', () => {
    const row = strip(
      [sized('a', 100), sized('b', 100), sized('c', 100, { minSize: { w: 100, h: 0 } })],
      300,
    );
    expect(row.layout.affordances[1]?.bounds).toMatchObject({ valueNow: 100, atMax: true });
    expect(row.drag(40, 'b').writes).toEqual([]);
  });

  it('preserves a measured pane that gives up no width during a roomy drag', () => {
    const measured: LayoutItem = {
      id: 'measure',
      natural: { w: 100, h: 50 },
      hints: { minSize: { w: 100, h: 0 }, sizing: { w: 'content' } },
    };
    const row = strip([sized('a', 100), measured, sized('b', 100)], 350);
    const { writes, layout } = row.drag(70);
    expect(writes.map(({ id }) => id)).toEqual(['a', 'b']);
    expect(layout.placements.get('measure')?.w).toBe(100);
    expect(layout.placements.get('b')?.w).toBe(80);
  });

  it('accounts for a fill pane reaching its cap before centering a seam', () => {
    const row = strip([sized('a', 200), { id: 'b', hints: { maxSize: { w: 150, h: 100 } } }], 300, {
      justify: 'center',
    });
    const moved = row.drag(-80).layout;
    expect(moved.placements.get('a')?.w).toBeCloseTo(90, 5);
    expect(moved.affordances[0]!.rect.x + moved.affordances[0]!.rect.w / 2).toBeCloseTo(120, 5);
  });

  it('snaps a stepped overlap drag to the nearest seam position', () => {
    const row = strip(
      ['a', 'b', 'c'].map((id) => sized(id, 100)),
      250,
      { step: 20, overflowMode: 'overlap' },
    );
    const moved = row.drag(147.6 - 175, 'b').layout;
    expect(moved.placements.get('b')?.w).toBe(60);
    expect(moved.affordances[1]!.bounds?.valueNow).toBe(155);
  });

  it('uses the following pane to absorb a full end-aligned overlap seam drag', () => {
    const row = strip([sized('a', 100), sized('b', 100)], 200, {
      justify: 'end',
      overflowMode: 'overlap',
    });
    const moved = row.drag(-20).layout;
    expect([...moved.placements.values()].map(({ w }) => w)).toEqual([80, 120]);
  });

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

  it('preserves the scroll sibling across both single and segmented drags', () => {
    const a = sized('a', 100, { maxSize: { w: 500, h: 200 } });
    const b = sized('b', 100);
    const options = { overflowMode: 'scroll' };
    const row = strip([a, b], 300, options);
    const once = row.drag(150).layout;
    const first = row.drag(100).writes;
    const items = [a, b].map((item) => {
      const write = first.find(({ id }) => id === item.id);
      return write ? withPlacement(item, write.patch) : item;
    });
    expect(once.placements).toEqual(strip(items, 300, options).drag(50).layout.placements);
    expect([...once.placements.values()].map((pane) => pane.w)).toEqual([250, 100]);
  });

  it('keeps the available direction of a full end-aligned seam around a locked pane', () => {
    const a = sized('a', 100);
    const b = { ...sized('b', 100), lock: { resize: true } };
    const c = sized('c', 100);
    const row = strip([a, b, c], 300, { justify: 'end' });
    expect(row.seam).toMatchObject({
      affects: ['a'],
      bounds: { valueNow: 100, valueMax: 100, atMax: true },
    });
    expect(row.drag(20).writes).toEqual([]);
    expect([...row.drag(-20).layout.placements.values()].map((pane) => pane.w)).toEqual([
      80, 100, 120,
    ]);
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

  it('conserves extent when every pane is intentionally below its floor', () => {
    const floor = { minSize: { w: 18, h: 0 } };
    const row = strip([sized('a', 14, floor), sized('b', 14, floor)], 28, { step: 10 });
    expect([...row.layout.placements.values()].map((pane) => pane.w)).toEqual([14, 14]);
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

describe('strip travel and intrinsic sizing', () => {
  it('uses the rendered sliver when reserving a sibling floor', () => {
    const row = strip([sized('a', 100), sized('b', 20, { minSize: { w: 100, h: 0 } })], 200);
    expect(row.seam?.bounds?.valueMax).toBe(180);
    const moved = row.drag(80).layout;
    expect(moved.placements.get('a')?.w).toBe(180);
    expect(moved.placements.get('b')?.w).toBe(20);
  });

  it('opens an explicitly undersized pane by the drag distance', () => {
    const row = strip([sized('a', 20, { minSize: { w: 100, h: 0 } }), sized('b', 100)], 250);
    expect(row.drag(1).layout.placements.get('a')?.w).toBe(21);
    expect(row.drag(-1).writes).toEqual([]);
  });

  it('accounts for shifting gaps while moving a second overlap seam', () => {
    const row = strip([sized('a', 160), sized('b', 160), sized('c', 160)], 300, {
      overflowMode: 'overlap',
    });
    const seam = row.layout.affordances[1]!;
    expect(seam.rect.x + seam.rect.w / 2).toBe(230);
    const moved = row.drag(-20, 'b').layout;
    expect(moved.placements.get('a')?.w).toBe(160);
    expect(moved.placements.get('b')?.w).toBeCloseTo(120, 5);
    expect(moved.affordances[1]!.rect.x + seam.rect.w / 2).toBeCloseTo(210, 5);
  });

  it('fits middle panes by trading gap space before they protrude', () => {
    const row = strip([sized('a', 100), sized('b', 200), sized('c', 30)], 230, {
      overflowMode: 'overlap',
    });
    expect(row.layout.overflow).toBeUndefined();
    expect(row.layout.placements.get('b')!.x).toBeGreaterThanOrEqual(24);
    expect(
      row.layout.placements.get('b')!.x + row.layout.placements.get('b')!.w,
    ).toBeLessThanOrEqual(230);
  });

  it('leaves panes before the dragged pane alone at a full end seam’s stop', () => {
    const row = strip(
      [sized('a', 100), sized('b', 100), sized('c', 100, { maxSize: { w: 110, h: 200 } })],
      300,
      { justify: 'end' },
    );
    expect(row.layout.affordances[1]?.bounds?.valueMin).toBe(190);
    expect([...row.drag(-40, 'b').layout.placements.values()].map((pane) => pane.w)).toEqual([
      100, 90, 110,
    ]);
  });

  it('arms the shrinking pane at its reachable stepped floor', () => {
    const row = strip([sized('a', 100, { minSize: { w: 55, h: 0 } }), sized('b', 100)], 200, {
      resizeMode: 'neighbor',
      overshoot: 'hide',
      step: 10,
    });
    const seam = row.drag(-100).layout.affordances[0];
    expect(seam?.bounds).toMatchObject({ valueNow: 60, valueMin: 60, atMin: true });
    expect(seam?.bury?.atMin).toBe('a');
  });

  it.each([94, 106])(
    'uses the exact %ipx viewport clamp before snapping an oversized pane',
    (w) => {
      const roomy = preferred('a', 200);
      roomy.hints = { ...roomy.hints, minSize: { w: 115, h: 0 } };
      const row = strip([roomy], w, { overflowMode: 'unplaced', step: 10 });
      expect(row.layout.placements.get('a')?.w).toBe(w);
      expect(row.layout.overflow).toBeUndefined();
    },
  );

  it('clamps an oversized first pane even when a negative gap could admit a sibling', () => {
    const row = strip([sized('a', 180), sized('b', 30)], 150, {
      overflowMode: 'unplaced',
      gap: -60,
    });
    expect(row.layout.placements.get('a')?.w).toBe(150);
    expect(row.layout.unplaced).toEqual(['b']);
    expect(row.layout.overflow).toBeUndefined();
  });

  it('renders mixed preferred and explicit panes at the extents used for admission', () => {
    const row = strip([preferred('a', 100), sized('b', 80)], 400, { overflowMode: 'unplaced' });
    expect([...row.layout.placements.values()].map((pane) => pane.w)).toEqual([100, 80]);
  });

  it('rotates the measured content box where that axis is content-sized', () => {
    const row = strip(
      [
        {
          id: 'card',
          natural: { w: 180, h: 40 },
          hints: { sizing: { w: 'content' }, preferredSize: { w: 100, h: 40 }, turn: 45 },
        },
      ],
      300,
      { crossAlign: 'start' },
    );
    const card = row.layout.placements.get('card')!;
    expect(card.w).toBeCloseTo(220 / Math.sqrt(2));
    expect(card.turn?.w).toBeCloseTo(180);
  });

  it('aligns the drawn turn after scaling the main axis', () => {
    const row = strip([sized('a', 100, { preferredSize: { w: 100, h: 200 }, turn: 90 })], 300, {
      crossAlign: 'start',
    });
    expect(row.layout.placements.get('a')).toMatchObject({
      y: 0,
      h: 50,
      turn: { w: 50, h: 100 },
    });
  });

  it('caps the overlap extent at the viewport even with a larger authored maximum', () => {
    const a = sized('a', 100, { maxSize: { w: 500, h: 0 } });
    const row = strip([a, sized('b', 100)], 300, { overflowMode: 'overlap' });
    expect(row.seam?.bounds?.valueMax).toBe(300);
    expect(row.drag(350).layout.placements.get('a')?.w).toBe(300);
  });

  it('does not bury a neighbor whose floor the overlap seam cannot reach', () => {
    const c = sized('c', 30, { minSize: { w: 25, h: 0 } });
    const row = strip([sized('a', 100), sized('b', 200), c], 230, {
      overflowMode: 'overlap',
      resizeMode: 'neighbor',
      overshoot: 'destroy',
    });
    const seam = row.layout.affordances.find(({ childId }) => childId === 'b');
    expect(seam?.bounds).toMatchObject({ valueNow: 230, valueMax: 230 });
    expect(seam?.bury?.atMax).toBeUndefined();
    expect(row.drag(80, 'b').layout.placements.get('c')?.w).toBe(30);
  });

  it('keeps resized share panes proportional beside an untouched capped share', () => {
    const shared = ['a', 'b', 'c', 'd'].map((id) => ({ id, placement: { share: 1 } }));
    const row = strip(
      shared.map((item) =>
        item.id === 'd' ? { ...item, hints: { maxSize: { w: 30, h: 0 } } } : item,
      ),
      330,
      { resizeMode: 'neighbor' },
    );
    expect(row.drag(10).writes).toEqual([
      { id: 'a', patch: { share: { w: 1.1, h: 1 } } },
      { id: 'b', patch: { share: { w: 0.9, h: 1 } } },
    ]);
  });

  it('holds nearer off-step seams in ordinary and trailing redistribution', () => {
    const start = strip([sized('a', 105), sized('b', 100)], 205, { step: 10 });
    const end = strip([sized('a', 100), sized('b', 104)], 300, { step: 10, justify: 'end' });
    expect(start.drag(1).writes).toEqual([]);
    expect(end.drag(1).writes).toEqual([]);
  });

  it('leaves an earlier fill pane in place when centered shrink makes new slack', () => {
    const cap = sized('c', 100, { maxSize: { w: 100, h: 0 } });
    const row = strip([{ id: 'a' }, sized('b', 100), cap], 300, { justify: 'center' });
    const next = row.drag(-20, 'b').layout;
    expect([...next.placements.values()].map(({ w }) => w)).toEqual([100, 60, 100]);
    expect(next.placements.get('b')).toMatchObject({ x: 120, w: 60 });
  });

  it("keeps the locked follower admitted across a shared pane's shrink to zero", () => {
    const b = { ...preferred('b', 150), placement: { share: 1 } };
    const c = { id: 'c', lock: { resize: true }, hints: { minSize: { w: 130, h: 0 } } };
    const row = strip([sized('a', 100), b, c], 400, { overflowMode: 'unplaced', fill: true });
    expect([...row.layout.placements.values()].map(({ w }) => w)).toEqual([100, 150, 150]);
    expect(row.seam?.bounds?.valueMax).toBe(250);
    for (const delta of [20, 100, 150]) {
      const { layout } = row.drag(delta);
      expect(layout.unplaced ?? []).toEqual([]);
      expect(layout.placements.get('a')?.w).toBeCloseTo(100 + delta);
      expect(layout.placements.get('b')?.w).toBeCloseTo(150 - delta);
      expect(layout.placements.get('c')?.w).toBeCloseTo(150);
    }
  });

  it.each([
    [200, 100, -20, 80, 120, 80],
    [300, 100, -150, 50, 250, 50],
    [300, 200, -150, 50, 250, 50],
    [200, 120, -120, 0, 200, 0],
  ])(
    'tracks end-aligned scroll travel across the full row (viewport %s, panes %s)',
    (viewport, size, delta, first, second, position) => {
      const row = strip([sized('a', size), sized('b', size)], viewport, {
        justify: 'end',
        overflowMode: 'scroll',
      });
      expect(row.seam?.bounds?.valueMin).toBe(0);
      const result = row.drag(delta).layout;
      expect([...result.placements.values()].map(({ w }) => w)).toEqual([first, second]);
      expect(result.affordances[0]?.bounds?.valueNow).toBe(position);
    },
  );

  it('stops an overflowing end seam at the anchor when the follower cannot grow', () => {
    const b = sized('b', 120, { maxSize: { w: 120, h: 0 } });
    const row = strip([sized('a', 120), b], 200, { justify: 'end', overflowMode: 'scroll' });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 120, valueMin: 80 });
    const next = row.drag(-120).layout;
    expect([...next.placements.values()].map(({ w }) => w)).toEqual([80, 120]);
    expect(next.affordances[0]?.bounds).toMatchObject({ valueNow: 80, atMin: true });
  });

  it('trades an arrow step with the trailing pane of a full end-aligned scroller', () => {
    const row = strip([sized('a', 100), sized('b', 100)], 200, {
      justify: 'end',
      overflowMode: 'scroll',
    });
    expect(row.seam?.bounds).toMatchObject({ valueNow: 100, valueMin: 0 });
    const { layout } = row.drag(-8);
    expect(layout.placements.get('a')).toMatchObject({ x: 0, w: 92 });
    expect(layout.placements.get('b')).toMatchObject({ x: 92, w: 108 });
    expect(layout.affordances[0]?.bounds?.valueNow).toBe(92);
  });

  it('withholds an item whose negative gap would push it before the leading edge', () => {
    const { layout } = strip([sized('a', 20), sized('b', 200)], 200, {
      gap: -40,
      overflowMode: 'unplaced',
    });
    expect([...layout.placements.keys()]).toEqual(['a']);
    expect(layout.unplaced).toEqual(['b']);
    expect(layout.overflow).toBeUndefined();
  });

  it('admits shared panes without charging their unused preferred extents', () => {
    const a = { ...preferred('a', 300), placement: { share: 0.5 } };
    const b = { id: 'b', placement: { share: 0.5 } };
    const { layout } = strip([a, b], 200, { overflowMode: 'unplaced' });
    expect([...layout.placements.values()].map(({ w }) => w)).toEqual([100, 100]);
    expect(layout.unplaced ?? []).toEqual([]);
  });

  it('omits a configured zero-width pane from headless focus succession', () => {
    expect(
      stripStrategy.shownChildren?.({
        items: [preferred('a', 100), { id: 'b' }],
        state: undefined,
        options: { fill: false, defaultItemSize: 0 },
      }),
    ).toEqual(['a']);
  });

  it('preserves an explicitly zero default when assigning the step remainder', () => {
    const { layout } = strip([sized('a', 24), { id: 'b' }], 200, {
      fill: false,
      defaultItemSize: 0,
      step: 10,
    });
    expect([...layout.placements.values()].map(({ w }) => w)).toEqual([24, 0]);
  });

  it('lets a preferred-size pane carry the remainder before a stored pixel extent', () => {
    const { layout } = strip([preferred('a', 53), sized('b', 50)], 103, {
      overflowMode: 'unplaced',
      step: 10,
    });
    expect([...layout.placements.values()].map(({ w }) => w)).toEqual([53, 50]);
  });

  it('derives a quarter turn from the drawn aspect rather than its reciprocal', () => {
    const { layout } = strip(
      [sized('a', 100, { aspect: 2, turn: 90 })],
      300,
      { crossAlign: 'center' },
      300,
    );
    expect(layout.placements.get('a')).toMatchObject({
      y: 50,
      w: 100,
      h: 200,
      turn: { deg: 90, w: 200, h: 100 },
    });
  });
});

describe('headless focus eligibility', () => {
  const shown = (items: LayoutItem[], options: Record<string, unknown> = {}) =>
    stripStrategy.shownChildren?.({ items, state: undefined, options });

  it('omits a pane with no size beside one that has a preferred size', () => {
    expect(shown([preferred('a', 100), { id: 'b' }])).toEqual(['a']);
    expect(shown([preferred('a', 100), { id: 'b' }], { fill: true })).toEqual(['a', 'b']);
  });

  it('keeps a content-sized pane nothing has measured yet', () => {
    const content: LayoutItem = { id: 'b', hints: { sizing: { w: 'content' } } };
    expect(shown([preferred('a', 100), content])).toEqual(['a', 'b']);
  });

  it('keeps every pane of a row where none states a size', () => {
    expect(shown([{ id: 'a' }, { id: 'b' }])).toEqual(['a', 'b']);
  });
});
