import { describe, expect, it } from 'vitest';
import { collapse } from './collapse.js';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { projectDeparture } from './drop-departure.js';
import { NoSpaceError, WindeaseError } from './errors.js';
import { desktopStrategy } from './layout/desktop/index.js';
import { floatingStrategy } from './layout/floating.js';
import { gridStrategy } from './layout/grid/index.js';
import { pageStrategy } from './layout/page.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import { warp } from './layout/warp.js';
import { limitHints } from './layout-node-adapter.js';
import type { LayoutStrategy } from './layout-types.js';
import { asNodeId, type NodeId } from './node.js';
import { runStrategyForContainer } from './run-strategy.js';
import { deserialize, serialize } from './snapshot/index.js';
import { screenPoint } from './space.js';
import { assertSplitFits, strictBefore } from './split/fit.js';
import { columnsShortfall, gridShortfall, placementShortfall, rowShortfall } from './split-fit.js';
import { Store } from './store/index.js';
import { floatNode } from './tear.js';
import { FakeClock } from './test-utils/fake-clock.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);

/** zone `z` (strip on x, gap 4) › panels `a`, `b`; `a` has a 100×50 floor. */
function seeded(zoneConfig: Record<string, unknown> = { axis: 'x', gap: 4 }, s = new Store()) {
  s.registerNode(
    createNode({
      kind: 'zone',
      id: id('z'),
      container: { strategyId: 'strip', config: zoneConfig },
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: id('a'),
      parentId: id('z'),
      hints: { minSize: { w: 100, h: 50 } },
    }),
  );
  s.registerNode(createNode({ kind: 'panel', focus: true, id: id('b'), parentId: id('z') }));
  s.showNode(id('a'));
  s.showNode(id('b'));
  return s;
}

const order = (s: Store, parent: NodeId) => s.getContainerView(parent)?.childOrder ?? [];
const catchIt = (fn: () => void): unknown => {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return undefined;
};

describe('strict split', () => {
  it.each([false, true])('keeps the preferred outer width when wrapping with fill=%s', (fill) => {
    const s = seeded({ axis: 'x', gap: 0, fill });
    s.setHints(id('a'), { preferredSize: { w: 400, h: 0 } });
    const viewport = { w: 500, h: 180 };
    const layout = () => runStrategyForContainer(s, id('z'), viewport, stripStrategy, undefined);
    const before = layout().placements.get(id('a'))!;
    expect(before.w).toBe(400);
    s.split(id('a'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size: before, minSize: { w: 300, h: 0 } },
    });
    const outer = layout().placements.get(id('g'))!;
    expect(outer.w).toBe(400);
    expect(limitHints(s.truth, s.truth.getNode(id('g'))!)?.minSize?.w).toBe(300);
    const { placements } = runStrategyForContainer(s, id('g'), outer, stripStrategy, undefined);
    expect(placements.get(id('a'))?.w).toBe(400);
    expect(placements.get(id('n'))?.w).toBe(400);
  });

  it('refuses when a supplied natural extent would leave the new pane unplaced', () => {
    const s = seeded({ axis: 'y', fill: true });
    s.setHints(id('b'), { sizing: { w: 'content' } });
    const err = catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        groupId: id('g'),
        newIds: [id('n')],
        config: { overflowMode: 'unplaced', gap: 0 },
        strict: {
          size: { w: 200, h: 100 },
          minSize: { w: 60, h: 0 },
          naturalSizes: new Map([[id('b'), { w: 160, h: 40 }]]),
        },
      }),
    );
    expect(err).toBeInstanceOf(NoSpaceError);
    expect(s.truth.getNode(id('g'))).toBeUndefined();
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('fits two floor-sized panes inside a strip that can overlap them', () => {
    const s = seeded({ axis: 'y' });
    const size = { w: 110, h: 100 };
    s.split(id('b'), {
      direction: 'x',
      groupId: id('g'),
      newIds: [id('n')],
      config: { overflowMode: 'overlap', gap: 0 },
      strict: { size, minSize: { w: 60, h: 0 } },
    });
    const { placements, overflow } = runStrategyForContainer(
      s,
      id('g'),
      size,
      stripStrategy,
      undefined,
    );
    expect(placements.get(id('b'))).toMatchObject({ x: 0, w: 60 });
    expect(placements.get(id('n'))).toMatchObject({ x: 50, w: 60 });
    expect(overflow).toBeUndefined();
  });

  it.each([
    { to: 0, gap: 8, width: 100, paneFloor: 100, groupFloor: 0 },
    { to: 50, gap: 0, width: 200, paneFloor: 100, groupFloor: 40 },
  ])('fits a held $to-pixel pane using the same extent and gap as layout', (example) => {
    const { to, gap, width, paneFloor, groupFloor } = example;
    const s = seeded({ axis: 'x', gap }, new Store({ collapsePolicy: collapse({ to }) }));
    s.unregisterNode(id('a'));
    s.ensureContainer(id('b'), 'strip', {});
    s.patchPlacement(id('b'), { size: { w: 0 } });
    s.setHints(id('b'), { minSize: { w: groupFloor, h: 0 } });
    const size = { w: width, h: 100 };
    s.split(id('z'), {
      direction: 'x',
      newIds: [id('n')],
      strict: { size, minSize: { w: paneFloor, h: 0 } },
    });
    const { placements } = runStrategyForContainer(s, id('z'), size, stripStrategy, undefined);
    expect(placements.get(id('b'))?.w).toBe(to);
    expect(placements.get(id('n'))?.w).toBeGreaterThanOrEqual(paneFloor);
  });

  it('fits different column widths after a two-axis split applies the step', () => {
    const s = seeded();
    s.setHints(id('b'), { minSize: { w: 60, h: 0 } });
    const size = { w: 110, h: 100 };
    s.split(id('b'), {
      direction: 'both',
      into: [2, 2],
      groupIds: ['g', 'left', 'right'].map(id),
      newIds: ['n1', 'n2', 'n3'].map(id),
      config: { step: 20 },
      strict: { size, minSize: { w: 40, h: 0 } },
    });
    const { placements } = runStrategyForContainer(s, id('g'), size, stripStrategy, undefined);
    expect(placements.get(id('left'))?.w).toBe(60);
    expect(placements.get(id('right'))?.w).toBe(50);
  });

  it('fits a spanning pane using the space justified between grid tracks', () => {
    const s = seeded();
    s.unregisterNode(id('b'));
    s.setHints(id('a'), { minSize: { w: 100, h: 0 } });
    s.patchPlacement(id('a'), { span: { cols: 2 } });
    const size = { w: 140, h: 100 };
    s.split(id('z'), {
      direction: 'grid',
      into: 2,
      cols: 2,
      newIds: [id('n')],
      config: { cell: { w: 40, h: 40 }, justify: 'between' },
      strict: { size },
    });
    const { placements } = runStrategyForContainer(s, id('z'), size, gridStrategy, undefined);
    expect(placements.get(id('a'))?.w).toBe(140);
    expect(placements.get(id('n'))?.w).toBe(40);
  });

  it('reports the measured column failure when aligned rows already fit', () => {
    const s = seeded();
    s.setHints(id('a'), { minSize: { w: 60, h: 100 } });
    s.patchPlacement(id('a'), { cell: { col: 0, row: 0 }, span: { rows: 2 } });
    s.patchPlacement(id('b'), { cell: { col: 1, row: 0 } });
    const error = catchIt(() =>
      s.split(id('z'), {
        direction: 'grid',
        cols: 2,
        into: 2,
        newIds: [id('n')],
        config: { tracks: { cols: [40, 160] }, cell: { h: 30 }, align: 'between' },
        strict: { size: { w: 200, h: 140 } },
      }),
    );
    expect(error).toMatchObject({ code: 'no-space', axis: 'x', needed: 60, available: 40 });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('fits a grid pane beside a track sized by collapse', () => {
    const s = seeded({ axis: 'x' }, new Store({ collapsePolicy: collapse({ to: 24 }) }));
    s.unregisterNode(id('a'));
    s.ensureContainer(id('b'), 'strip', {});
    const size = { w: 150, h: 100 };
    s.split(id('z'), {
      direction: 'grid',
      into: 2,
      cols: 2,
      newIds: [id('n')],
      strict: { size, minSize: { w: 80, h: 0 } },
    });
    const { placements } = runStrategyForContainer(s, id('z'), size, gridStrategy, undefined);
    expect(placements.get(id('b'))?.w).toBe(24);
    expect(placements.get(id('n'))?.w).toBe(126);
  });

  it('reads live emptiness during lifecycle dwell before reconfiguring a strip', () => {
    const s = seeded(
      { axis: 'x', fill: true, overflowMode: 'scroll' },
      new Store({
        collapsePolicy: collapse(),
        throttle: { dwell: { lifecycle: 100 } },
        clock: new FakeClock(),
      }),
    );
    s.ensureContainer(id('b'), 'strip', {});
    s.moveNode(id('a'), id('b'));
    s.patchPlacement(id('b'), { size: { w: 80 } });
    s.flushNow();
    s.hideNode(id('a'));
    expect(s.getNode(id('a'))?.lifecycle.state).toBe('visible');
    const size = { w: 100, h: 100 };
    s.split(id('z'), {
      direction: 'x',
      newIds: [id('n')],
      strict: { size, minSize: { w: 60, h: 0 } },
    });
    s.flushNow();
    const { placements } = runStrategyForContainer(s, id('z'), size, stripStrategy, undefined);
    expect(placements.get(id('b'))?.w).toBe(0);
    expect(placements.get(id('n'))?.w).toBe(100);
  });

  it.each(['hidden', 'mounted'] as const)('fits a new pane when the wrap target is %s', (state) => {
    const s = seeded({ axis: 'y' });
    if (state === 'hidden') s.hideNode(id('b'));
    else {
      s.unregisterNode(id('b'));
      s.registerNode(createNode({ id: id('b'), parentId: id('z') }));
    }
    s.setHints(id('b'), { minSize: { w: 160, h: 0 } });
    const size = { w: 120, h: 100 };
    s.split(id('b'), {
      direction: 'x',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size, minSize: { w: 80, h: 0 } },
    });
    const { placements } = runStrategyForContainer(s, id('g'), size, stripStrategy, undefined);
    expect(s.truth.getNode(id('b'))?.lifecycle.state).toBe(state);
    expect(placements.has(id('b'))).toBe(false);
    expect(placements.get(id('n'))?.w).toBe(120);
  });

  it('refuses a strict floor that would contradict a hidden pane’s maximum', () => {
    const s = seeded({ axis: 'y' });
    s.hideNode(id('b'));
    s.setHints(id('b'), { maxSize: { w: 100, h: 200 } });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          strict: { size: { w: 300, h: 200 }, minSize: { w: 120, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 120, available: 100 });
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toBeUndefined();
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('splits before a begin listener locks the parent, and refuses the next split', () => {
    const s = seeded({ axis: 'x', gap: 0 });
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'split') s.setLock(id('z'), { arrange: true });
    });
    const strict = { size: { w: 300, h: 100 }, minSize: { w: 50, h: 0 } };
    s.split(id('b'), { direction: 'x', into: 3, newIds: [id('n1'), id('n2')], strict });
    expect(order(s, id('z'))).toEqual([id('a'), id('b'), id('n1'), id('n2')]);
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toEqual({ w: 50, h: 0 });

    expect(
      catchIt(() => s.split(id('b'), { direction: 'x', newIds: [id('n3')], strict })),
    ).toMatchObject({ code: 'locked', axis: 'arrange' });
    expect(s.truth.getNode(id('n3'))).toBeUndefined();
  });

  it('uses the store collapse extent in the strict geometry for an empty pane', () => {
    const s = seeded({ axis: 'y' }, new Store({ collapsePolicy: collapse({ to: 24 }) }));
    s.ensureContainer(id('b'), 'strip', { axis: 'y' });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          strict: { size: { w: 220, h: 100 }, minSize: { w: 80, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 80, available: 24 });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('refuses scroll-strip panes that draw beyond the strict slot', () => {
    const s = seeded({ axis: 'y' });
    s.setHints(id('b'), { preferredSize: { w: 180, h: 20 } });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          config: { overflowMode: 'scroll' },
          strict: { size: { w: 160, h: 100 }, minSize: { w: 60, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 240, available: 160 });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('checks the actual cross-axis size of a retained pane beside new columns', () => {
    const s = seeded({ axis: 'x' });
    s.unregisterNode(id('a'));
    s.setHints(id('b'), { aspect: 4, minSize: { w: 0, h: 60 } });
    expect(
      catchIt(() =>
        s.split(id('z'), {
          direction: 'both',
          into: [2, 2],
          groupIds: [id('unused'), id('left'), id('right')],
          newIds: [id('n1'), id('n2'), id('n3')],
          config: { crossAlign: 'center' },
          strict: { size: { w: 300, h: 150 }, minSize: { w: 20, h: 20 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'y', needed: 60, available: 25 });
    expect(order(s, id('z'))).toEqual([id('b')]);
  });

  it.each([
    { width: 180, fixed: 200, maximum: 100, shown: 100 },
    { width: 200, fixed: 180, maximum: undefined, shown: 120 },
  ])(
    'admits a retained fixed pane that can fit at $shown pixels',
    ({ width, fixed, maximum, shown }) => {
      const s = seeded({ axis: 'x', gap: 0 });
      s.unregisterNode(id('b'));
      s.patchPlacement(id('a'), { size: { w: fixed } });
      s.setHints(id('a'), {
        minSize: { w: 50, h: 0 },
        ...(maximum === undefined ? {} : { maxSize: { w: maximum, h: 100 } }),
      });
      const size = { w: width, h: 100 };
      s.split(id('z'), {
        direction: 'x',
        newIds: [id('n')],
        strict: { size, minSize: { w: 80, h: 0 } },
      });
      const layout = runStrategyForContainer(s, id('z'), size, stripStrategy, undefined);
      expect(layout.placements.get(id('a'))?.w).toBe(shown);
      expect(layout.placements.get(id('n'))?.w).toBe(80);
    },
  );

  it.each(['wrap', 'flatten', 'splitInto'])(
    'refuses a strict %s that would withhold a pane',
    (mode) => {
      const s = seeded({ axis: mode === 'flatten' ? 'x' : 'y', gap: 0, overflowMode: 'unplaced' });
      if (mode !== 'splitInto') s.unregisterNode(id('a'));
      else s.setHints(id('a'), { minSize: { w: 0, h: 0 } });
      s.setHints(id('b'), { preferredSize: { w: 120, h: 20 } });
      const strict = { size: { w: 150, h: 100 }, minSize: { w: 50, h: 0 } };
      const config = { overflowMode: 'unplaced' };
      const error = catchIt(() => {
        if (mode === 'splitInto') {
          s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'x', edge: 'end', strict, config });
        } else {
          s.split(id('b'), { direction: 'x', groupId: id('g'), newIds: [id('n')], strict, config });
        }
      });
      expect(error).toMatchObject({ code: 'no-space', needed: 2, available: 1, unit: 'panes' });
      expect(s.truth.getNode(id('g'))).toBeUndefined();
      expect(s.truth.getNode(id('n'))).toBeUndefined();
      expect(s.truth.getNode(id('b'))?.hints?.minSize).toBeUndefined();
    },
  );

  it('refuses a shaped strip pane that would draw beneath the cross-axis floor', () => {
    const s = seeded({ axis: 'y' });
    s.setHints(id('b'), { aspect: 4 });
    const error = catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        groupId: id('g'),
        newIds: [id('n')],
        config: { crossAlign: 'center' },
        strict: { size: { w: 200, h: 100 }, minSize: { w: 80, h: 60 } },
      }),
    );
    expect(error).toMatchObject({ code: 'no-space', axis: 'y', needed: 60, available: 25 });
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it.each([
    { cols: 1, h: 150 },
    { cols: 2, h: 120 },
  ])(
    'refuses a strict $cols-column grid when the pixel cap drops reserved panes',
    ({ cols, h }) => {
      const s = seeded({ axis: 'x', gap: 0 });
      s.unregisterNode(id('b'));
      s.setHints(id('a'), { minSize: { w: 0, h: 100 } });
      s.patchPlacement(id('a'), { span: { rows: 2 } });
      const error = catchIt(() =>
        s.split(id('z'), {
          direction: 'grid',
          cols,
          into: 2,
          newIds: [id('n')],
          config: { overflowMode: 'unplaced' },
          strict: { size: { w: 200, h } },
        }),
      );
      expect(error).toMatchObject({ code: 'no-space', axis: 'y', needed: 2, unit: 'panes' });
      expect(s.truth.getNode(id('z'))?.container?.strategyId).toBe('strip');
      expect(order(s, id('z'))).toEqual([id('a')]);
    },
  );

  it('removes the filled wrapper when a registration listener unregisters it', () => {
    const s = seeded();
    const rec = recordEvents(s, 'node.cascadeDestroyed');
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered === id('g')) s.unregisterNode(registered);
    });
    s.split(id('b'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size: { w: 100, h: 100 }, minSize: { w: 40, h: 30 } },
    });
    expect(rec.of('node.cascadeDestroyed')).toEqual([
      { parentId: id('g'), descendantIds: [id('b'), id('n')] },
    ]);
    expect(order(s, id('z'))).toEqual([id('a')]);
    for (const gone of ['g', 'b', 'n']) expect(s.truth.getNode(id(gone))).toBeUndefined();
  });

  it('refuses a split whose panes cannot all reach their floors, and changes nothing', () => {
    const s = seeded();
    const before = JSON.stringify([...s.nodes.values()]);
    const err = catchIt(() =>
      s.split(id('a'), {
        direction: 'y',
        groupId: id('g'),
        newIds: [id('n')],
        strict: { size: { w: 200, h: 120 }, minSize: { w: 0, h: 80 } },
      }),
    );
    expect(err).toBeInstanceOf(NoSpaceError);
    expect(err).toBeInstanceOf(WindeaseError);
    expect(err).toMatchObject({
      code: 'no-space',
      id: 'a',
      axis: 'y',
      needed: 160,
      available: 120,
    });
    expect((err as Error).message).toMatch(/no space for new pane/i);
    expect(JSON.stringify([...s.nodes.values()])).toBe(before);
  });

  it('lets through a split that fits', () => {
    const s = seeded();
    s.split(id('a'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size: { w: 200, h: 170 }, minSize: { w: 0, h: 80 } },
    });
    expect(order(s, id('g'))).toEqual([id('a'), id('n')]);
  });

  it("counts the new group's gap and padding", () => {
    const s = seeded();
    const split = (h: number) =>
      catchIt(() =>
        s.split(id('a'), {
          direction: 'y',
          groupId: id('g'),
          newIds: [id('n')],
          config: { gap: 6, padding: 2 },
          strict: { size: { w: 200, h }, minSize: { w: 0, h: 50 } },
        }),
      );
    // 50 + 50 + 6 + 2 × 2 = 110.
    expect(split(109)).toBeInstanceOf(NoSpaceError);
    expect(split(110)).toBeUndefined();
  });

  it("reads the split node's own floor even with no minSize given", () => {
    const s = seeded({ axis: 'y' });
    const err = catchIt(() =>
      s.split(id('a'), {
        direction: 'x',
        groupId: id('g'),
        newIds: [id('n')],
        strict: { size: { w: 90, h: 200 } },
      }),
    );
    expect(err).toMatchObject({ axis: 'x', needed: 100, available: 90 });
  });

  it("refuses when the panes' floors do not fit across the split", () => {
    const s = seeded();
    const err = catchIt(() =>
      s.split(id('a'), {
        direction: 'y',
        groupId: id('g'),
        newIds: [id('n')],
        strict: { size: { w: 80, h: 400 } },
      }),
    );
    expect(err).toMatchObject({ axis: 'x', needed: 100, available: 80 });
  });

  it("uses the parent row's gap when the new pane flattens in beside the node", () => {
    const s = seeded();
    const split = (w: number) =>
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: { w, h: 100 }, minSize: { w: 40, h: 0 } },
        }),
      );
    expect(split(83)).toBeInstanceOf(NoSpaceError);
    expect(split(84)).toBeUndefined();
    expect(order(s, id('z'))).toEqual([id('a'), id('b'), id('n')]);
  });

  it("uses the full row's sizing mode to check a strict flatten's pane floors", () => {
    const s = seeded({ axis: 'x', fill: true, crossAlign: 'center' });
    s.patchPlacement(id('a'), { size: { w: 300 } });
    s.setHints(id('b'), { preferredSize: { w: 180, h: 90 }, aspect: 2 });
    const before = runStrategyForContainer(
      s,
      id('z'),
      { w: 600, h: 200 },
      stripStrategy,
      undefined,
    );
    expect(before.placements.get(id('b'))).toMatchObject({ w: 300, h: 150 });

    const error = catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        newIds: [id('n')],
        strict: { size: { w: 300, h: 150 }, minSize: { w: 40, h: 80 } },
      }),
    );

    expect(error).toMatchObject({ code: 'no-space', axis: 'y', needed: 80, available: 75 });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
    expect(s.truth.getNode(id('n'))).toBeUndefined();
  });

  describe('given the row a flatten joins', () => {
    const flat = { gap: 0, axis: 'x', fill: true };
    const row = { w: 400, h: 100 };
    const rowLayout = (s: Store, size = row) =>
      runStrategyForContainer(s, id('z'), size, stripStrategy, undefined).placements;
    const splitIn = (
      s: Store,
      w: number,
      rowSize?: typeof row,
      size = rowLayout(s).get(id('b'))!,
    ) =>
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size, minSize: { w, h: 0 }, ...(rowSize && { rowSize }) },
        }),
      );

    it('admits a split beside an automatic sibling that gives up the room', () => {
      const s = seeded(flat);
      expect(splitIn(s, 120)).toMatchObject({ code: 'no-space', needed: 240, available: 200 });
      expect(splitIn(s, 120, row)).toBeUndefined();
      expect([...rowLayout(s).values()].map(({ w }) => Math.round(w))).toEqual([133, 133, 133]);
    });

    it('admits a split of a pane sized by a share of the row', () => {
      const s = seeded(flat);
      s.patchPlacement(id('b'), { share: 0.25 });
      expect(rowLayout(s).get(id('b'))!.w).toBe(100);
      expect(splitIn(s, 80)).toMatchObject({ code: 'no-space', needed: 160, available: 100 });
      expect(splitIn(s, 80, row)).toBeUndefined();
      const after = rowLayout(s);
      expect(after.get(id('b'))!.w).toBeGreaterThanOrEqual(80);
      expect(after.get(id('n'))!.w).toBeGreaterThanOrEqual(80);
    });

    it('refuses once the floors of the whole row outgrow it', () => {
      const s = seeded(flat);
      const before = JSON.stringify(serialize(s));
      // `a` keeps its 100px floor.
      expect(splitIn(s, 151, row)).toMatchObject({ code: 'no-space', needed: 402, available: 400 });
      expect(JSON.stringify(serialize(s))).toBe(before);
      expect(splitIn(s, 150, row)).toBeUndefined();
    });

    it('counts the gaps and padding of the row', () => {
      const s = seeded({ ...flat, gap: 10, padding: 5 });
      expect(splitIn(s, 136, row)).toMatchObject({ needed: 402, available: 400 });
      expect(splitIn(s, 135, row)).toBeUndefined();
    });

    it('lets a row that scrolls grow past its edge', () => {
      const s = seeded({ ...flat, overflowMode: 'scroll' });
      expect(splitIn(s, 300, row)).toBeUndefined();
      expect(rowLayout(s).get(id('n'))!.w).toBe(300);
    });

    it('refuses a pane drawn below its floor across the row', () => {
      const s = seeded({ ...flat, crossAlign: 'center' });
      s.setHints(id('b'), { aspect: 2 });
      const strict = { size: { w: 200, h: 100 }, minSize: { w: 0, h: 80 } };
      const split = (rowSize: typeof row) =>
        catchIt(() =>
          s.split(id('b'), { direction: 'x', newIds: [id('n')], strict: { ...strict, rowSize } }),
        );
      expect(split(row)).toMatchObject({ axis: 'y', needed: 80 });
      expect(split({ w: 600, h: 100 })).toBeUndefined();
    });

    it('agrees with the row the split leaves, whatever its panes ask for', () => {
      const placements = [{}, { share: 0.25 }, { share: 0.75 }, { size: { w: 90 } }];
      const hints = [{}, { minSize: { w: 150, h: 0 } }, { preferredSize: { w: 250, h: 0 } }];
      const verdicts = new Set<boolean>();
      for (const config of [flat, { ...flat, fill: false }, { ...flat, gap: 12, step: 20 }])
        for (const a of placements)
          for (const b of placements)
            for (const hint of hints)
              for (const w of [60, 110, 170]) {
                const build = () => {
                  const s = seeded(config);
                  s.setHints(id('a'), hint);
                  s.patchPlacement(id('a'), a);
                  s.patchPlacement(id('b'), b);
                  return s;
                };
                const plain = build();
                plain.split(id('b'), { direction: 'x', newIds: [id('n')] });
                for (const pane of ['b', 'n']) plain.setHints(id(pane), { minSize: { w, h: 0 } });
                const drawn = rowLayout(plain);
                const end = Math.max(...[...drawn.values()].map((rect) => rect.x + rect.w));
                const fits =
                  end <= row.w + 1e-6 &&
                  ['b', 'n'].every((pane) => drawn.get(id(pane))!.w >= w - 1e-6);
                const where = JSON.stringify({ config, a, b, hint, w });
                expect(splitIn(build(), w, row) === undefined, where).toBe(fits);
                verdicts.add(fits);
              }
      expect(verdicts.size).toBe(2);
    });
  });

  it('checks each column of a split in both directions', () => {
    const s = seeded();
    const split = (h: number) =>
      catchIt(() =>
        s.split(id('b'), {
          direction: 'both',
          into: [2, 3],
          groupIds: [id('g'), id('c0'), id('c1')],
          newIds: [id('n1'), id('n2'), id('n3'), id('n4'), id('n5')],
          strict: { size: { w: 400, h }, minSize: { w: 10, h: 30 } },
        }),
      );
    expect(split(89)).toMatchObject({ axis: 'y', needed: 90 });
    expect(split(90)).toBeUndefined();
  });

  it('reports the height a column runs out of, not a width its unequal neighbor does not need', () => {
    const s = seeded({ axis: 'y' });
    s.unregisterNode(id('a'));
    s.setHints(id('b'), { minSize: { w: 180, h: 0 }, sizing: { h: 'content' } });
    const split = (size: { w: number; h: number }) =>
      catchIt(() =>
        s.split(id('b'), {
          direction: 'both',
          into: [2, 2],
          groupIds: ['g', 'c0', 'c1'].map(id),
          newIds: ['n1', 'n2', 'n3'].map(id),
          config: { overflowMode: 'scroll' },
          strict: {
            size,
            minSize: { w: 20, h: 0 },
            naturalSizes: new Map([[id('b'), { w: 180, h: 140 }]]),
          },
        }),
      );
    expect(split({ w: 220, h: 100 })).toMatchObject({ axis: 'y', needed: 140, available: 100 });
    expect(split({ w: 220, h: 140 })).toBeUndefined();
  });

  it('checks a grid split by its cells', () => {
    const s = seeded();
    const err = catchIt(() =>
      s.split(id('b'), {
        direction: 'grid',
        into: 4,
        groupId: id('g'),
        newIds: [id('n1'), id('n2'), id('n3')],
        strict: { size: { w: 150, h: 400 }, minSize: { w: 80, h: 10 } },
      }),
    );
    expect(err).toMatchObject({ axis: 'x', needed: 160, available: 150 });
  });

  it('checks grid options after overrides and counts fixed cell floors', () => {
    const s = seeded();
    const inputs = {
      direction: 'grid' as const,
      into: 4,
      cols: 2,
      groupId: id('g'),
      newIds: ['1', '2', '3'].map(id),
    };
    expect(
      catchIt(() =>
        s.split(id('a'), {
          ...inputs,
          config: { cols: 4, overflowMode: 'scroll' },
          strict: { size: { w: 300, h: 300 } },
        }),
      ),
    ).toMatchObject({ axis: 'x', needed: 400, available: 300 });
    expect(
      catchIt(() =>
        s.split(id('a'), {
          ...inputs,
          config: { cell: { w: 60 } },
          strict: { size: { w: 300, h: 300 } },
        }),
      ),
    ).toMatchObject({ axis: 'x', needed: 100, available: 60 });
  });

  it('uses listed grid tracks instead of the fallback cell width for strict fit', () => {
    const s = seeded();
    s.split(id('a'), {
      direction: 'grid',
      into: 2,
      cols: 2,
      groupId: id('g'),
      newIds: [id('n')],
      config: { cell: { w: 50 }, tracks: { cols: [100, 100] } },
      strict: { size: { w: 200, h: 100 }, minSize: { w: 80, h: 0 } },
    });
    expect(order(s, id('g'))).toEqual([id('a'), id('n')]);
  });

  it('refuses listed grid tracks that run past the strict slot', () => {
    const s = seeded();
    expect(
      catchIt(() =>
        s.split(id('a'), {
          direction: 'grid',
          into: 2,
          cols: 2,
          groupId: id('g'),
          newIds: [id('n')],
          config: { tracks: { cols: [200, 200] } },
          strict: { size: { w: 300, h: 100 }, minSize: { w: 50, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 400, available: 300 });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('admits the requested wrapping axis despite a conflicting config axis', () => {
    const s = seeded();
    s.split(id('b'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      config: { axis: 'x' },
      strict: { size: { w: 100, h: 200 }, minSize: { w: 70, h: 70 } },
    });
    expect(s.getContainerView(id('g'))?.config).toMatchObject({ axis: 'y' });
  });

  it('fits overlapping strips through a negative gap', () => {
    const s = seeded({ axis: 'y' });
    s.split(id('b'), {
      direction: 'x',
      groupId: id('g'),
      newIds: [id('n')],
      config: { gap: -10 },
      strict: { size: { w: 110, h: 100 }, minSize: { w: 60, h: 0 } },
    });
    expect(order(s, id('g'))).toEqual([id('b'), id('n')]);
  });

  it('counts existing visible panes and retained spacing in a root split', () => {
    const s = seeded({ axis: 'x', padding: 10 });
    expect(
      catchIt(() =>
        s.split(id('z'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: { w: 100, h: 100 } },
        }),
      ),
    ).toMatchObject({ axis: 'x', needed: 120, available: 100 });
  });

  it.each(['flatten', 'wrap'])('retains the new pane floor after %s', (mode) => {
    const s = seeded({ axis: mode === 'flatten' ? 'x' : 'y', gap: 0, fill: true });
    s.unregisterNode(id('a'));
    if (mode === 'flatten') s.patchPlacement(id('b'), { size: { w: 200 } });
    else s.setHints(id('b'), { preferredSize: { w: 160, h: 0 } });
    s.split(id('b'), {
      direction: 'x',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size: { w: 200, h: 100 }, minSize: { w: 80, h: 0 } },
    });
    const parent = mode === 'flatten' ? id('z') : id('g');
    const result = runStrategyForContainer(s, parent, { w: 200, h: 100 }, stripStrategy, undefined);
    expect(result.placements.get(id('n'))?.w).toBeGreaterThanOrEqual(80);
  });

  it('fits a spanning retained pane and rejects reservations that exceed grid capacity', () => {
    const s = seeded();
    s.unregisterNode(id('b'));
    s.setHints(id('a'), { minSize: { w: 150, h: 0 } });
    s.patchPlacement(id('a'), { span: { cols: 2 } });
    const common = {
      direction: 'grid' as const,
      cols: 2,
      strict: { size: { w: 200, h: 200 }, minSize: { w: 30, h: 0 } },
    };
    expect(
      catchIt(() =>
        s.split(id('z'), {
          ...common,
          into: 3,
          newIds: [id('n'), id('n2')],
          config: { maxItems: 2 },
        }),
      ),
    ).toMatchObject({ code: 'no-space', unit: 'panes', needed: 3, available: 2 });
    expect(order(s, id('z'))).toEqual([id('a')]);
    s.split(id('z'), { ...common, into: 2, newIds: [id('n')] });
    expect(order(s, id('z'))).toEqual([id('a'), id('n')]);
  });

  it('uses independent spacing for reconfigured columns and budgets retained fixed widths', () => {
    const columns = {
      direction: 'both' as const,
      into: [2, 2] as const,
      groupIds: ['outer', 'c0', 'c1'].map(id),
      newIds: ['n', 'n2', 'n3'].map(id),
    };
    const empty = seeded({ axis: 'x', gap: 20 });
    empty.unregisterNode(id('a'));
    empty.unregisterNode(id('b'));
    empty.split(id('z'), {
      ...columns,
      strict: { size: { w: 200, h: 90 }, minSize: { w: 40, h: 40 } },
    });
    expect(order(empty, id('z'))).toEqual([id('c0'), id('c1')]);

    const retained = seeded({ axis: 'x' });
    retained.unregisterNode(id('b'));
    retained.setHints(id('a'), { minSize: { w: 0, h: 0 } });
    retained.patchPlacement(id('a'), { size: { w: 200 } });
    const minSize = { w: 80, h: 40 };
    expect(
      catchIt(() =>
        retained.split(id('z'), { ...columns, strict: { size: { w: 150, h: 200 }, minSize } }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', available: 150 });
    expect(order(retained, id('z'))).toEqual([id('a')]);
    // The columns hold their panes' floors, so the fixed pane gives way as it would in a flat row.
    const roomy = seeded({ axis: 'x' });
    roomy.unregisterNode(id('b'));
    roomy.patchPlacement(id('a'), { size: { w: 200 } });
    const size = { w: 300, h: 200 };
    roomy.split(id('z'), { ...columns, strict: { size, minSize } });
    const row = runStrategyForContainer(roomy, id('z'), size, stripStrategy, undefined);
    expect([...row.placements.values()].map(({ w }) => w)).toEqual([140, 80, 80]);
    retained.setHints(id('a'), { minSize: { w: 80, h: 0 } });
    retained.patchPlacement(id('a'), { size: { w: 40 } });
    expect(
      catchIt(() =>
        retained.split(id('z'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: { w: 200, h: 100 } },
        }),
      ),
    ).toMatchObject({ axis: 'x', needed: 80, available: 40 });
    expect(order(retained, id('z'))).toEqual([id('a')]);
  });

  it('rejects strip capacity before wrapping or splitting into another pane', () => {
    const s = seeded({ axis: 'y' });
    const strict = { size: { w: 400, h: 100 }, minSize: { w: 80, h: 0 } };
    expect(
      catchIt(() =>
        s.split(id('a'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          config: { maxItems: 1 },
          strict,
        }),
      ),
    ).toMatchObject({ unit: 'panes', needed: 2, available: 1 });
    expect(
      catchIt(() =>
        s.splitInto(id('a'), id('b'), {
          id: id('g'),
          axis: 'x',
          edge: 'end',
          config: { maxItems: 1 },
          strict,
        }),
      ),
    ).toMatchObject({ unit: 'panes', needed: 2, available: 1 });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('applies strict floors to the original pane and both splitInto panes', () => {
    const wrap = seeded({ axis: 'y' });
    const strict = { size: { w: 200, h: 100 }, minSize: { w: 80, h: 0 } };
    wrap.setHints(id('b'), { preferredSize: { w: 40, h: 100 } });
    wrap.split(id('b'), { direction: 'x', groupId: id('g'), newIds: [id('n')], strict });
    const layout = (s: Store) =>
      runStrategyForContainer(s, id('g'), strict.size, stripStrategy, undefined);
    expect(layout(wrap).placements.get(id('b'))?.w).toBeGreaterThanOrEqual(80);

    const into = seeded({ axis: 'y' });
    into.setHints(id('a'), { minSize: { w: 0, h: 0 }, preferredSize: { w: 150, h: 100 } });
    into.splitInto(id('b'), id('a'), { id: id('g'), axis: 'x', edge: 'end', strict });
    for (const pane of [id('a'), id('b')]) {
      expect(into.truth.getNode(pane)?.hints?.minSize?.w).toBe(80);
      expect(layout(into).placements.get(pane)?.w).toBeGreaterThanOrEqual(80);
    }
  });

  it('refuses to tighten a pane’s minimum beyond its existing maximum', () => {
    const s = seeded({ axis: 'y' });
    s.setHints(id('b'), { maxSize: { w: 120, h: 240 } });
    const strict = { size: { w: 500, h: 240 }, minSize: { w: 200, h: 40 } };
    expect(
      catchIt(() =>
        s.split(id('b'), { direction: 'x', groupId: id('g'), newIds: [id('n')], strict }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 200, available: 120 });
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toBeUndefined();
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it.each(['grid', 'y'] as const)(
    'uses the visible pane’s laid-out width in a %s split',
    (direction) => {
      const s = seeded();
      s.setStrategy(id('z'), 'stack');
      s.setHints(id('b'), { maxSize: { w: 80, h: 240 } });
      const size = { w: 120, h: 240 };
      const common = {
        groupId: id('g'),
        newIds: [id('n')],
        strict: { size, minSize: { w: 100, h: 100 } },
      };
      s.split(
        id('b'),
        direction === 'grid'
          ? { ...common, direction, cols: 1, into: 2 }
          : { ...common, direction },
      );
      const layout = runStrategyForContainer(
        s,
        id('g'),
        size,
        direction === 'grid' ? gridStrategy : stripStrategy,
        undefined,
      );
      expect(layout.placements.get(id('b'))?.w).toBe(120);
      expect(layout.placements.get(id('n'))?.w).toBe(120);
    },
  );

  it('holds a turned pane’s requested floor to its slot, not its drawing', () => {
    const s = seeded({ axis: 'y' });
    s.setHints(id('b'), { preferredSize: { w: 60, h: 120 }, turn: 90 });
    const size = { w: 300, h: 140 };
    s.split(id('b'), {
      direction: 'x',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size, minSize: { w: 0, h: 100 } },
    });
    const slot = runStrategyForContainer(s, id('g'), size, stripStrategy, undefined).placements.get(
      id('b'),
    );
    expect(slot?.h).toBeGreaterThanOrEqual(100);
    expect(slot?.turn?.w).toBe(60);
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toEqual({ w: 0, h: 100 });
  });

  it('refuses when cross-axis padding alone exceeds the slot', () => {
    const s = seeded({ axis: 'y' });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          config: { padding: 15 },
          strict: { size: { w: 200, h: 20 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'y', needed: 30, available: 20 });
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it('flattens into a strip whose zoom target has collapsed', () => {
    const s = seeded(
      { axis: 'x', fill: true, zoom: id('b') },
      new Store({ collapsePolicy: collapse({ to: 24 }) }),
    );
    s.ensureContainer(id('b'), 'strip', {});
    s.split(id('a'), {
      direction: 'x',
      newIds: [id('n')],
      strict: { size: { w: 250, h: 100 }, minSize: { w: 80, h: 0 } },
    });
    const { placements } = runStrategyForContainer(
      s,
      id('z'),
      { w: 320, h: 100 },
      stripStrategy,
      undefined,
    );
    expect(placements.get(id('b'))?.w).toBe(24);
    expect(placements.get(id('n'))?.w).toBeGreaterThanOrEqual(80);
  });

  it('refuses to flatten into a strip that is displaying a zoomed pane', () => {
    const s = seeded({ axis: 'x', zoom: id('b') });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: { w: 300, h: 150 }, minSize: { w: 40, h: 40 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 3, available: 1, unit: 'panes' });
    expect(s.truth.getNode(id('n'))).toBeUndefined();
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toBeUndefined();
  });

  it('checks the actual column widths when fill is disabled', () => {
    const s = seeded();
    const split = {
      direction: 'both' as const,
      into: [2, 2] as const,
      groupIds: ['g', 'c0', 'c1'].map(id),
      newIds: ['n1', 'n2', 'n3'].map(id),
      strict: { size: { w: 300, h: 200 }, minSize: { w: 40, h: 40 } },
    };
    const narrow = { ...split, strict: { ...split.strict, size: { w: 60, h: 200 } } };
    expect(catchIt(() => s.split(id('b'), { ...narrow, config: { fill: false } }))).toMatchObject({
      code: 'no-space',
      axis: 'x',
      available: 60,
    });
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
    const floored = seeded();
    floored.split(id('b'), { ...split, config: { fill: false } });
    const { placements } = runStrategyForContainer(
      floored,
      id('g'),
      split.strict.size,
      stripStrategy,
      undefined,
    );
    expect([...placements.values()].map((column) => column.w)).toEqual([40, 40]);
    s.split(id('b'), { ...split, config: { fill: false, defaultItemSize: 80 } });
    const layout = runStrategyForContainer(s, id('g'), split.strict.size, stripStrategy, undefined);
    expect([...layout.placements.values()].map((column) => column.w)).toEqual([80, 80]);
  });

  it('validates the outer group ID before applying the strict floor', () => {
    const s = seeded();
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'both',
          into: [2, 2],
          groupIds: ['', 'c0', 'c1'].map(id),
          newIds: ['n1', 'n2', 'n3'].map(id),
          strict: { size: { w: 300, h: 200 }, minSize: { w: 40, h: 40 } },
        }),
      ),
    ).toMatchObject({ code: 'split-missing-group-id' });
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toBeUndefined();
    expect(order(s, id('z'))).toEqual([id('a'), id('b')]);
  });

  it('lets a move listener split a pane the move left behind', () => {
    const s = seeded();
    const other = id('other');
    s.registerNode(createNode({ id: other, container: { strategyId: 'strip', config: {} } }));
    s.events.on('node.moved', ({ id: moved }) => {
      if (moved !== id('a')) return;
      s.split(id('b'), {
        direction: 'y',
        groupId: id('g'),
        newIds: [id('n')],
        strict: { size: { w: 300, h: 200 }, minSize: { w: 40, h: 40 } },
      });
    });
    s.moveNode(id('a'), other);
    expect(order(s, other)).toEqual([id('a')]);
    expect(order(s, id('z'))).toEqual([id('g')]);
    expect(order(s, id('g'))).toEqual([id('b'), id('n')]);
    expect(s.truth.getNode(id('b'))?.hints?.minSize).toEqual({ w: 40, h: 40 });
  });

  it('checks nothing without strict, as before', () => {
    const s = seeded();
    s.split(id('a'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
    expect(order(s, id('g'))).toEqual([id('a'), id('n')]);
  });

  it('reports a lock ahead of the space it lacks', () => {
    const s = seeded();
    s.setLock(id('z'), { arrange: true });
    const err = catchIt(() =>
      s.split(id('a'), {
        direction: 'y',
        groupId: id('g'),
        newIds: [id('n')],
        strict: { size: { w: 1, h: 1 } },
      }),
    );
    expect(err).not.toBeInstanceOf(NoSpaceError);
  });
});

describe('strict splitInto', () => {
  function extraction(nested: boolean) {
    const s = seeded();
    const target = id('target');
    const parent = nested ? id('nested') : target;
    s.registerNode(
      createNode({
        id: target,
        parentId: id('z'),
        container: { strategyId: 'strip', config: { axis: 'x' } },
      }),
    );
    s.showNode(target);
    if (nested) {
      s.registerNode(
        createNode({
          id: parent,
          parentId: target,
          container: { strategyId: 'strip', config: { axis: 'x' }, autoUnsplit: true },
        }),
      );
      s.showNode(parent);
    }
    s.setHints(id('b'), { minSize: { w: 100, h: 50 } });
    s.moveNode(id('a'), parent);
    s.moveNode(id('b'), parent);
    return { s, target };
  }

  it.each([
    { nested: false, edge: 'start' },
    { nested: false, edge: 'end' },
    { nested: true, edge: 'end' },
  ] as const)('fits a descendant extraction with nested=$nested at $edge', ({ nested, edge }) => {
    const { s, target } = extraction(nested);
    s.splitInto(id('a'), target, {
      id: id('g'),
      axis: 'x',
      edge,
      strict: { size: { w: 220, h: 200 } },
    });

    expect(order(s, target)).toEqual([id('b')]);
    expect(order(s, id('g'))).toEqual(edge === 'start' ? [id('a'), target] : [target, id('a')]);
  });

  it('rolls back a descendant extraction when the remaining floors exceed the slot', () => {
    const { s, target } = extraction(true);
    const before = serialize(s);
    expect(
      catchIt(() =>
        s.splitInto(id('a'), target, {
          id: id('g'),
          axis: 'x',
          edge: 'end',
          strict: { size: { w: 190, h: 200 }, minSize: { w: 95, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', needed: 200 });
    expect(serialize(s)).toEqual(before);
  });

  it('checks the target’s remaining cap before writing the requested floor', () => {
    const { s, target } = extraction(false);
    s.setHints(id('b'), { maxSize: { w: 110, h: 200 } });
    const before = serialize(s);
    expect(
      catchIt(() =>
        s.splitInto(id('a'), target, {
          id: id('g'),
          axis: 'x',
          edge: 'end',
          strict: { size: { w: 400, h: 200 }, minSize: { w: 120, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', id: target, needed: 120, available: 110 });
    expect(serialize(s)).toEqual(before);
  });

  it('refuses before the source leaves a target that would collapse below its floor', () => {
    const s = seeded({ axis: 'y' }, new Store({ collapsePolicy: collapse({ to: 24 }) }));
    s.ensureContainer(id('b'), 'strip', {});
    s.moveNode(id('a'), id('b'));
    const error = catchIt(() =>
      s.splitInto(id('a'), id('b'), {
        id: id('g'),
        axis: 'x',
        edge: 'end',
        strict: { size: { w: 240, h: 100 }, minSize: { w: 80, h: 0 } },
      }),
    );
    expect(error).toMatchObject({ code: 'no-space', axis: 'x', needed: 80, available: 24 });
    expect(order(s, id('b'))).toEqual([id('a')]);
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it("refuses when the two panes' floors do not fit the onto-pane's slot", () => {
    const s = seeded();
    const before = order(s, id('z'));
    const err = catchIt(() =>
      s.splitInto(id('a'), id('b'), {
        id: id('g'),
        axis: 'x',
        edge: 'start',
        strict: { size: { w: 150, h: 100 }, minSize: { w: 60, h: 0 } },
      }),
    );
    expect(err).toMatchObject({ code: 'no-space', id: 'b', axis: 'x', needed: 160 });
    expect(order(s, id('z'))).toEqual(before);
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it('splits when they fit, counting the gap from its config', () => {
    const s = seeded();
    s.splitInto(id('a'), id('b'), {
      id: id('g'),
      axis: 'x',
      edge: 'start',
      config: { gap: 5 },
      strict: { size: { w: 165, h: 100 }, minSize: { w: 60, h: 0 } },
    });
    expect(order(s, id('g'))).toEqual([id('a'), id('b')]);
  });
});

describe('split-fit', () => {
  const none = { gap: 0, padding: 0 };

  it('rowShortfall fits floors that sum exactly to the extent', () => {
    expect(
      rowShortfall(
        { w: 100, h: 10 },
        'x',
        [
          { w: 60, h: 0 },
          { w: 40, h: 0 },
        ],
        none,
      ),
    ).toBe(null);
  });

  it('columnsShortfall reports the widest column set across the row', () => {
    const cols = [[{ w: 50, h: 10 }], [{ w: 70, h: 10 }]];
    expect(columnsShortfall({ w: 110, h: 100 }, cols, none)).toMatchObject({
      axis: 'x',
      needed: 140,
    });
  });

  it('gridShortfall sizes every cell for the largest floor', () => {
    const floors = [
      { w: 10, h: 10 },
      { w: 10, h: 60 },
      { w: 10, h: 10 },
    ];
    expect(gridShortfall({ w: 100, h: 100 }, 2, floors, none)).toMatchObject({
      axis: 'y',
      needed: 120,
    });
  });
});

describe('strict splits with rotated, collapsed, or floating panes', () => {
  it('keeps a measured replacement width beside a fixed sibling until the wrapper is measured', () => {
    const store = seeded({ axis: 'x', fill: true, gap: 0 });
    store.patchPlacement(id('a'), { size: { w: 100 } });
    store.setHints(id('b'), { sizing: { w: 'content' } });
    store.registerNode(createNode({ id: id('fill'), parentId: id('z') }));
    store.showNode(id('fill'));

    store.split(id('b'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      strict: {
        size: { w: 120, h: 300 },
        naturalSizes: new Map([[id('b'), { w: 120, h: 150 }]]),
      },
    });

    const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]));
    try {
      host.setViewport({ w: 500, h: 300 });
      const width = (pane: string) => host.layout().placements.get(id(pane))?.w;
      expect(width('g')).toBe(120);
      expect(width('fill')).toBe(280);
      host.setNaturalSize(id('g'), { w: 140, h: 150 });
      expect(width('g')).toBe(140);
      expect(width('fill')).toBe(260);
    } finally {
      host.destroy();
    }
  });

  it('carries both measured dimensions into a turned replacement slot', () => {
    const s = seeded({ axis: 'x', fill: false, gap: 0 });
    s.setHints(id('b'), { sizing: { w: 'content' }, turn: 90 });
    s.split(id('b'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size: { w: 60, h: 300 }, naturalSizes: new Map([[id('b'), { w: 120, h: 60 }]]) },
    });
    expect(s.truth.getNode(id('g'))?.hints?.preferredSize).toEqual({ w: 60, h: 120 });
    expect(
      runStrategyForContainer(
        s,
        id('z'),
        { w: 500, h: 300 },
        stripStrategy,
        undefined,
      ).placements.get(id('g'))?.w,
    ).toBe(60);
  });

  it.each(['mounted', 'headless'])('keeps a measured turned pane’s slot, %s', (how) => {
    const viewport = { w: 800, h: 400 };
    const natural = new Map([[id('b'), { w: 120, h: 60 }]]);
    for (const strict of [undefined, { size: { w: 60, h: 120 }, naturalSizes: natural }]) {
      const s = seeded({ axis: 'x', fill: false, crossAlign: 'center', gap: 0 });
      s.setHints(id('b'), { sizing: { w: 'content', h: 'content' }, turn: 90 });
      s.patchPlacement(id('b'), { size: { w: 60 } });
      const draw = (sizes?: ReadonlyMap<string, { w: number; h: number }>) =>
        runStrategyForContainer(s, id('z'), viewport, stripStrategy, undefined, undefined, sizes)
          .placements;
      let host: ContainerHost | undefined;
      if (how === 'mounted') {
        host = new ContainerHost(s, id('z'), new Map([['strip', stripStrategy as never]]));
        host.setViewport(viewport);
        host.setNaturalSize(id('b'), natural.get(id('b'))!);
      }
      const before = draw(natural).get(id('b'));
      expect(before).toMatchObject({ w: 60, h: 120 });
      s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')], strict });
      const { x, y, w, h } = before!;
      expect(draw().get(id('g'))).toMatchObject({ x, y, w, h });
      host?.destroy();
    }
  });

  it.each([
    { aspect: 2, minWidth: 0, expected: 100 },
    { aspect: undefined, minWidth: 0, expected: 100 },
    { aspect: undefined, minWidth: 140, expected: 140 },
  ])(
    'keeps the centered turned footprint with aspect $aspect and floor $minWidth',
    ({ aspect, minWidth, expected }) => {
      const s = seeded({ axis: 'x', fill: false, crossAlign: 'center', gap: 0 });
      s.setHints(id('b'), {
        preferredSize: { w: 200, h: 100 },
        minSize: { w: minWidth, h: 0 },
        ...(aspect === undefined ? {} : { aspect }),
        turn: 90,
      });
      const before = runStrategyForContainer(
        s,
        id('z'),
        { w: 500, h: 300 },
        stripStrategy,
        undefined,
      ).placements.get(id('b'))!;
      s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
      const after = runStrategyForContainer(
        s,
        id('z'),
        { w: 500, h: 300 },
        stripStrategy,
        undefined,
      ).placements.get(id('g'));
      expect(before).toMatchObject({ w: expected, h: 200 });
      expect(after).toMatchObject({ w: before.w, h: before.h, y: before.y });
    },
  );

  it.each([
    {
      name: 'an aspect and no box',
      hints: { aspect: 2, turn: 45 },
      placement: { size: { w: 200 } },
      w: 200,
      h: 200,
    },
    {
      name: 'a fixed width past its cap',
      hints: { preferredSize: { w: 50, h: 100 }, maxSize: { w: 100, h: 1000 }, turn: 90 },
      placement: { size: { w: 200 } },
      w: 100,
      h: 50,
    },
    {
      name: 'a share wider than its footprint',
      hints: { preferredSize: { w: 120, h: 60 }, turn: 90 },
      placement: { share: 0.1875 },
      w: 150,
      h: 120,
    },
  ])('keeps the slot of a turned pane with $name', ({ hints, placement, w, h }) => {
    for (const known of ['strict size', 'layout', 'nothing'] as const) {
      const s = seeded({ axis: 'x', fill: true, crossAlign: 'center' });
      s.setHints(id('b'), hints);
      s.patchPlacement(id('b'), placement);
      const rectOf = (pane: string) =>
        runStrategyForContainer(
          s,
          id('z'),
          { w: 800, h: 400 },
          stripStrategy,
          undefined,
        ).placements.get(id(pane));
      // Only a layout tells how wide a share is.
      if (known === 'nothing' && 'share' in placement) continue;
      if (known === 'layout') {
        const drawn = rectOf('b');
        expect(drawn?.w).toBeCloseTo(w);
        expect(drawn?.h).toBeCloseTo(h);
      }
      s.split(id('b'), {
        direction: 'y',
        groupId: id('g'),
        newIds: [id('n')],
        ...(known === 'strict size' ? { strict: { size: { w, h } } } : {}),
      });
      const slot = rectOf('g');
      expect(slot?.w, known).toBeCloseTo(w);
      expect(slot?.h, known).toBeCloseTo(h);
    }
  });

  it.each(['zoomed', 'collapsed'])('keeps the resting shape of a turned pane split %s', (how) => {
    const s = seeded(
      { axis: 'x', fill: true, crossAlign: 'center', ...(how === 'zoomed' ? { zoom: 'b' } : {}) },
      new Store(
        how === 'collapsed'
          ? { collapsePolicy: ({ id: pane }) => (pane === id('b') ? { extent: 300 } : null) }
          : {},
      ),
    );
    if (how === 'collapsed') s.ensureContainer(id('b'), 'strip', {});
    s.setHints(id('b'), { preferredSize: { w: 120, h: 60 }, turn: 90 });
    const viewport = { w: 800, h: 400 };
    runStrategyForContainer(s, id('z'), viewport, stripStrategy, undefined);
    s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
    expect(s.truth.getNode(id('g'))?.hints?.aspect).toBe(0.5);
  });

  it('checks a turned pane’s own floors against its slot', () => {
    const s = seeded({ axis: 'x' });
    s.setHints(id('b'), { preferredSize: { w: 120, h: 60 }, minSize: { w: 120, h: 60 }, turn: 90 });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'y',
          groupId: id('g'),
          newIds: [id('n')],
          strict: { size: { w: 100, h: 300 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 120, available: 100 });
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it('refuses a turned pane whose floor passes its own cap, as for any pane', () => {
    const s = seeded();
    s.setStrategy(id('z'), 'stack');
    s.setHints(id('b'), {
      preferredSize: { w: 120, h: 60 },
      minSize: { w: 120, h: 60 },
      maxSize: { w: 60, h: 200 },
      turn: 90,
    });
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          strict: { size: { w: 200, h: 200 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 120, available: 60 });
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it.each([0, 24])(
    'uses the prospective wrapper description when collapse holds %ipx',
    (extent) => {
      const s = seeded(
        {},
        new Store({
          collapsePolicy: ({ parentId, parent }) =>
            parentId === id('g') &&
            parent?.strategyId === 'strip' &&
            (parent.config as { axis?: string }).axis === 'x'
              ? { extent }
              : null,
        }),
      );
      s.setStrategy(id('z'), 'stack');
      s.ensureContainer(id('b'), 'strip', {});
      const error = catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          strict: { size: { w: 220, h: 100 }, minSize: { w: 80, h: 0 } },
        }),
      );
      expect(error).toMatchObject({ code: 'no-space', axis: 'x', needed: 80, available: extent });
      expect(s.truth.getNode(id('g'))).toBeUndefined();
    },
  );

  it('omits the old grid cap from the strict collapse policy’s prospective config', () => {
    const observed: boolean[] = [];
    const s = seeded(
      {},
      new Store({
        collapsePolicy: ({ parent }) => {
          if (parent?.strategyId === 'grid')
            observed.push(Object.hasOwn(parent.config as object, 'maxRows'));
          return null;
        },
      }),
    );
    s.setStrategy(id('z'), 'grid');
    s.updateContainerConfig(id('z'), { maxRows: 2 });
    s.ensureContainer(id('b'), 'strip', {});
    s.split(id('z'), {
      direction: 'grid',
      cols: 2,
      into: 2,
      newIds: [id('n')],
      config: { maxItems: 3 },
      strict: { size: { w: 200, h: 100 } },
    });
    expect(observed.length).toBeGreaterThan(0);
    expect(observed.every((hasCap) => !hasCap)).toBe(true);
    expect(s.getContainerView(id('z'))?.config).not.toHaveProperty('maxRows');
  });

  it('refuses a strict flatten that the mounted full row would withhold', () => {
    const s = seeded({ axis: 'x', gap: 0, overflowMode: 'unplaced' });
    const root = id('z');
    s.registerNode(createNode({ id: id('c'), parentId: root, placement: { size: { w: 100 } } }));
    s.patchPlacement(id('a'), { size: { w: 100 } });
    s.patchPlacement(id('b'), { size: { w: 100 } });
    s.showNode(id('c'));
    s.setPinned(id('a'));
    const host = new ContainerHost(s, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 200, h: 100 });
    const oldSlot = host.layout().placements.get(id('b'))!;
    expect(oldSlot.w).toBe(100);
    s.hideNode(id('b'));
    s.setPinned(id('c'));
    expect([...host.layout().placements.keys()]).toEqual([id('a'), id('c')]);

    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: oldSlot, minSize: { w: 50, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 1, available: 0, unit: 'panes' });
    expect(s.truth.getNode(id('n'))).toBeUndefined();
    host.destroy();
  });

  it('checks whether promoting a hidden survivor collapses the splitInto target', () => {
    const s = seeded({}, new Store({ collapsePolicy: collapse({ to: 24 }) }));
    s.ensureContainer(id('b'), 'strip', {});
    s.registerNode(
      createNode({
        id: id('nested'),
        parentId: id('b'),
        container: { strategyId: 'strip', config: {}, autoUnsplit: true },
      }),
    );
    s.showNode(id('nested'));
    s.registerNode(createNode({ id: id('source'), parentId: id('nested') }));
    s.registerNode(createNode({ id: id('hidden'), parentId: id('nested') }));
    s.showNode(id('source'));
    s.showNode(id('hidden'));
    s.hideNode(id('hidden'));

    expect(
      catchIt(() =>
        s.splitInto(id('source'), id('b'), {
          id: id('g'),
          axis: 'x',
          edge: 'end',
          strict: { size: { w: 200, h: 100 }, minSize: { w: 80, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'x', needed: 80, available: 24 });
    expect(order(s, id('b'))).toEqual([id('nested')]);
    expect(s.truth.getNode(id('g'))).toBeUndefined();
  });

  it('tests a floated pane at the preferred size that docking restores', () => {
    const s = seeded();
    s.setStrategy(id('z'), 'desktop');
    s.setHints(id('b'), { preferredSize: { w: 250, h: 80 } });
    const strategy = desktopStrategy() as never;
    const host = new ContainerHost(s, id('z'), new Map([['desktop', strategy]]));
    try {
      host.setViewport({ w: 500, h: 400 });
      floatNode(s, strategy, id('b'), id('z'), { at: { x: 30, y: 40 }, size: { w: 120, h: 200 } });
      expect(s.truth.getNode(id('b'))?.hints?.preferredSize?.w).toBe(120);
      expect(() =>
        s.split(id('b'), {
          direction: 'x',
          groupId: id('g'),
          newIds: [id('n')],
          config: { overflowMode: 'unplaced' },
          strict: { size: { w: 120, h: 200 } },
        }),
      ).toThrow(NoSpaceError);
      expect(s.truth.getNode(id('g'))).toBeUndefined();
      expect(s.truth.getNode(id('b'))?.hints?.preferredSize?.w).toBe(120);
    } finally {
      host.destroy();
    }
  });

  it.each(['grid', 'x', 'both'] as const)(
    'admits a retained pane with a held width below its expanded floor in a %s split',
    (direction) => {
      const s = seeded(
        { axis: 'x' },
        new Store({ collapsePolicy: collapse({ to: direction === 'both' ? 0 : 24 }) }),
      );
      s.unregisterNode(id('a'));
      s.ensureContainer(id('b'), 'strip', {});
      s.setHints(id('b'), { minSize: { w: 100, h: 0 } });
      const strict = { size: { w: 150, h: 100 }, minSize: { w: 120, h: 0 } };
      const newIds = [id('n')];
      if (direction === 'grid') s.split(id('z'), { direction, cols: 2, into: 2, newIds, strict });
      else if (direction === 'both')
        s.split(id('z'), {
          direction,
          into: [1, 2],
          groupIds: [id('z'), id('col')],
          newIds,
          strict,
        });
      else s.split(id('z'), { direction, newIds, strict });
      const { placements } = runStrategyForContainer(
        s,
        id('z'),
        strict.size,
        direction === 'grid' ? gridStrategy : stripStrategy,
        undefined,
      );
      expect(placements.get(id('b'))?.w).toBe(direction === 'both' ? 0 : 24);
    },
  );

  it('gives the open column the slot when the original pane is hidden', () => {
    const s = seeded({}, new Store({ collapsePolicy: collapse() }));
    s.hideNode(id('b'));
    const size = { w: 200, h: 100 };
    s.split(id('b'), {
      direction: 'both',
      into: [2, 1],
      groupIds: ['g', 'left', 'right'].map(id),
      newIds: [id('n')],
      strict: { size, minSize: { w: 150, h: 0 } },
    });
    const { placements } = runStrategyForContainer(s, id('g'), size, stripStrategy, undefined);
    expect(placements.get(id('left'))?.w).toBe(0);
    expect(placements.get(id('right'))?.w).toBe(200);
  });
});

describe('a strict split judged by the tree it leaves', () => {
  /** Holds an empty container at 24px once it has a sibling in the live tree. */
  const heldBesideSiblings = () => {
    const s = seeded(
      {},
      new Store({
        collapsePolicy: ({ store, parentId }) =>
          parentId !== undefined &&
          parentId !== id('z') &&
          (store.truth.getNode(parentId)?.container?.childOrder.length ?? 0) > 1
            ? { extent: 24 }
            : null,
      }),
    );
    s.ensureContainer(id('b'), 'strip', {});
    return s;
  };
  const strict = { size: { w: 300, h: 100 }, minSize: { w: 80, h: 0 } };
  const refused = (s: Store, split: () => void) => {
    const before = JSON.stringify(serialize(s));
    expect(catchIt(split)).toMatchObject({ code: 'no-space', needed: 80, available: 24 });
    expect(JSON.stringify(serialize(s))).toBe(before);
  };

  it('asks the collapse policy about the wrapper a split makes', () => {
    const s = heldBesideSiblings();
    s.setStrategy(id('z'), 'stack');
    refused(s, () =>
      s.split(id('b'), { direction: 'x', groupId: id('g'), newIds: [id('n')], strict }),
    );
  });

  it('asks the collapse policy about the wrapper splitInto makes', () => {
    const s = heldBesideSiblings();
    s.setHints(id('a'), { minSize: undefined });
    refused(s, () =>
      s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'x', edge: 'end', strict }),
    );
  });

  it('asks the collapse policy about the column a two-axis split makes', () => {
    const s = heldBesideSiblings();
    const before = JSON.stringify(serialize(s));
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'both',
          into: [2, 2],
          groupIds: ['g', 'left', 'right'].map(id),
          newIds: ['n1', 'n2', 'n3'].map(id),
          strict: { size: { w: 300, h: 200 }, minSize: { w: 0, h: 80 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'y', needed: 80, available: 24 });
    expect(JSON.stringify(serialize(s))).toBe(before);
  });

  it('asks the collapse policy about the row a flatten leaves', () => {
    const s = seeded(
      { axis: 'x' },
      new Store({
        collapsePolicy: ({ getNode, parentId }) =>
          (getNode(parentId!)?.container?.childOrder.length ?? 0) > 2 ? { extent: 24 } : null,
      }),
    );
    s.ensureContainer(id('b'), 'strip', {});
    refused(s, () => s.split(id('b'), { direction: 'x', newIds: [id('n')], strict }));
  });

  it('asks the collapse policy about the children a reconfigured root holds', () => {
    const s = seeded(
      { axis: 'x' },
      new Store({
        collapsePolicy: ({ getNode, parentId }) =>
          (getNode(parentId!)?.container?.childOrder.length ?? 0) > 2 ? { extent: 24 } : null,
      }),
    );
    s.ensureContainer(id('b'), 'strip', {});
    s.setHints(id('b'), { minSize: { w: 150, h: 0 } });
    // Held at 24px, b leaves room for the other two; open, it would not.
    expect(
      catchIt(() =>
        s.split(id('z'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: { w: 220, h: 100 }, minSize: { w: 80, h: 0 } },
        }),
      ),
    ).toBeUndefined();
  });
});

describe('a strict split judged by the limits of the tree it leaves', () => {
  it('lets a held pane reach the requested floor past the cap its hold outranks', () => {
    const split = (extent: number) => {
      const s = seeded(
        { axis: 'y', fill: true },
        new Store({ collapsePolicy: () => ({ extent }) }),
      );
      s.setHints(id('a'), { minSize: undefined });
      s.ensureContainer(id('b'), 'strip', {});
      s.setHints(id('b'), { maxSize: { w: 400, h: 40 } });
      return catchIt(() =>
        s.split(id('b'), {
          direction: 'y',
          newIds: [id('n')],
          strict: { size: { w: 200, h: 300 }, minSize: { w: 0, h: 60 } },
        }),
      );
    };
    expect(split(80)).toBeUndefined();
    expect(split(50)).toMatchObject({ code: 'no-space', axis: 'y', needed: 60, available: 50 });
  });

  it('refuses a group whose own floor grew when the root changed axis', () => {
    // An empty container is held shut until the root is a column.
    const s = seeded(
      { axis: 'x', fill: true },
      new Store({
        collapsePolicy: ({ getNode }) =>
          (getNode(id('z'))?.container?.config as { axis?: string } | undefined)?.axis === 'y'
            ? null
            : { extent: 0 },
      }),
    );
    s.unregisterNode(id('a'));
    s.ensureContainer(id('b'), 'strip', { axis: 'x', fill: true });
    s.registerNode(
      createNode({
        id: id('empty'),
        parentId: id('b'),
        hints: { minSize: { w: 200, h: 0 } },
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.registerNode(
      createNode({ id: id('leaf'), parentId: id('b'), hints: { minSize: { w: 20, h: 0 } } }),
    );
    s.showNode(id('empty'));
    s.showNode(id('leaf'));
    const split = (w: number) =>
      catchIt(() =>
        s.split(id('z'), {
          direction: 'y',
          newIds: [id('n')],
          strict: { size: { w, h: 600 } },
        }),
      );
    expect(split(150)).toMatchObject({ code: 'no-space', axis: 'x', needed: 220, available: 150 });
    expect(split(220)).toBeUndefined();
  });

  it('refuses a hidden target of splitInto whose cap the requested floor passes', () => {
    const s = seeded({ axis: 'y' });
    s.setHints(id('b'), { maxSize: { w: 500, h: 60 } });
    s.hideNode(id('b'));
    const before = JSON.stringify(serialize(s));
    expect(
      catchIt(() =>
        s.splitInto(id('a'), id('b'), {
          id: id('g'),
          axis: 'x',
          edge: 'end',
          strict: { size: { w: 400, h: 200 }, minSize: { w: 100, h: 80 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space', axis: 'y', needed: 80, available: 60 });
    expect(JSON.stringify(serialize(s))).toBe(before);
  });
});

describe('a strict flatten judged by the row its parent draws', () => {
  const split = (
    s: Store,
    target: string,
    rowSize: { w: number; h: number },
    minSize = { w: 0, h: 0 },
    direction: 'x' | 'y' = 'x',
  ) => {
    const before = JSON.stringify(serialize(s));
    const error = catchIt(() =>
      s.split(id(target), {
        direction,
        newIds: [id('n')],
        strict: { size: rowSize, rowSize, minSize },
      }),
    );
    if (error) expect(JSON.stringify(serialize(s))).toBe(before);
    else expect(order(s, id('z'))).toContain(id('n'));
    return error;
  };

  it('refuses a split that pushes a sibling out of an unplaced row', () => {
    const build = () => {
      const s = seeded({ axis: 'x', gap: 0, overflowMode: 'unplaced' });
      s.setHints(id('b'), { minSize: { w: 150, h: 0 } });
      return s;
    };
    const min = { w: 100, h: 0 };
    expect(split(build(), 'a', { w: 300, h: 100 }, min)).toMatchObject({
      code: 'no-space',
      axis: 'x',
      needed: 1,
      available: 0,
      unit: 'panes',
    });
    expect(split(build(), 'a', { w: 350, h: 100 }, min)).toBeUndefined();
    // This row withholds b already.
    expect(split(build(), 'a', { w: 220, h: 100 }, min)).toBeUndefined();
  });

  it('refuses a split that takes a sibling below its floor, unless it was there already', () => {
    const build = () => {
      const s = seeded({ axis: 'x', gap: 0, fill: true, crossAlign: 'center' });
      s.setHints(id('a'), { aspect: 2, minSize: { w: 0, h: 90 } });
      return s;
    };
    expect(split(build(), 'b', { w: 400, h: 100 })).toMatchObject({
      code: 'no-space',
      axis: 'y',
      needed: 90,
    });
    expect(split(build(), 'b', { w: 540, h: 100 })).toBeUndefined();
    expect(split(build(), 'b', { w: 320, h: 100 })).toBeUndefined();
  });

  it('lays the row out with the custom strategy that draws it', () => {
    const toolbar = 100;
    const lanes: LayoutStrategy<void, string> = {
      name: 'lanes',
      arranges: 'row',
      layout: (input) => {
        const { container } = input;
        const { placements } = stripStrategy.layout({
          ...input,
          container: { ...container, w: container.w - toolbar },
        });
        const shifted = [...placements].map(
          ([key, rect]) => [key, { ...rect, x: rect.x + toolbar }] as const,
        );
        return { placements: new Map(shifted), affordances: [] };
      },
    };
    const build = () => {
      const s = seeded(
        { axis: 'x', gap: 0, fill: true },
        new Store({ strategies: new Map([['lanes', lanes as never]]) }),
      );
      s.setStrategy(id('z'), 'lanes');
      return s;
    };
    const min = { w: 120, h: 0 };
    expect(split(build(), 'b', { w: 400, h: 100 }, min)).toMatchObject({
      axis: 'x',
      needed: 440,
      available: 400,
    });
    expect(split(build(), 'b', { w: 440, h: 100 }, min)).toBeUndefined();
  });

  it.each(['top', 'bottom'] as const)('keeps the row clear of a pager bar at the %s', (barSide) => {
    const build = () => {
      const s = seeded(
        { bar: 40, barSide, inner: { axis: 'y', gap: 0, fill: true } },
        new Store({ strategies: new Map([['page', pageStrategy(stripStrategy) as never]]) }),
      );
      s.setStrategy(id('z'), 'page');
      return s;
    };
    const min = { w: 0, h: 80 };
    // a's 50px floor and two of 80px, beside the bar.
    expect(split(build(), 'b', { w: 100, h: 240 }, min, 'y')).toMatchObject({
      axis: 'y',
      needed: 210,
      available: 200,
    });
    expect(split(build(), 'b', { w: 100, h: 250 }, min, 'y')).toBeUndefined();
  });

  it('counts padding that a pager bar would hide', () => {
    const s = seeded(
      { bar: 40, barSide: 'bottom', inner: { axis: 'y', gap: 0, padding: 5, fill: true } },
      new Store({ strategies: new Map([['page', pageStrategy(stripStrategy) as never]]) }),
    );
    s.setStrategy(id('z'), 'page');
    expect(split(s, 'b', { w: 100, h: 257 }, { w: 0, h: 80 }, 'y')).toMatchObject({
      axis: 'y',
      needed: 220,
      available: 217,
    });
  });

  it('refuses a row that crosses its leading edge', () => {
    const s = seeded({ axis: 'x', gap: -160, fill: false, defaultItemSize: 100 });
    s.patchPlacement(id('a'), { size: { w: 200 } });
    s.patchPlacement(id('b'), { size: { w: 200 } });
    expect(split(s, 'a', { w: 500, h: 100 }, { w: 100, h: 0 })).toMatchObject({
      axis: 'x',
      needed: 520,
      available: 500,
    });
  });

  it('refuses a row whose padding alone exceeds it', () => {
    const s = seeded({ axis: 'x', gap: 0, fill: true, padding: 15 });
    s.setHints(id('a'), { minSize: undefined });
    expect(split(s, 'b', { w: 400, h: 20 })).toMatchObject({
      axis: 'y',
      needed: 30,
      available: 20,
    });
  });

  it('holds a container open for the drag its row is drawn under', () => {
    const s = seeded(
      { axis: 'x', gap: 0, fill: true },
      new Store({ collapsePolicy: ({ id, drag }) => ({ extent: drag?.accepts(id) ? 160 : 0 }) }),
    );
    s.ensureContainer(id('a'), 'strip', {});
    const host = new ContainerHost(s, id('z'), new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    host.setDrag({ ids: [], accepts: () => true });
    expect(host.layout().placements.get(id('a'))?.w).toBe(160);
    const min = { w: 100, h: 0 };
    expect(split(s, 'b', { w: 300, h: 100 }, min)).toMatchObject({
      axis: 'x',
      needed: 360,
      available: 300,
    });
    host.setDrag(null);
    expect(split(s, 'b', { w: 300, h: 100 }, min)).toBeUndefined();
    host.destroy();
  });

  it('reads the viewport a headless renderer drew an unplaced row at', () => {
    const s = seeded({ axis: 'x', gap: 0, overflowMode: 'unplaced' });
    s.registerNode(createNode({ id: id('c'), parentId: id('z') }));
    s.showNode(id('c'));
    for (const pane of ['a', 'b', 'c']) s.patchPlacement(id(pane), { size: { w: 100 } });
    s.hideNode(id('b'));
    s.setPinned(id('a'));
    s.setPinned(id('c'));
    runStrategyForContainer(s, id('z'), { w: 200, h: 100 }, stripStrategy, undefined);
    const strict = { size: { w: 100, h: 100 }, minSize: { w: 50, h: 0 } };
    expect(
      catchIt(() => s.split(id('b'), { direction: 'x', newIds: [id('n')], strict })),
    ).toMatchObject({ axis: 'x', needed: 1, available: 0, unit: 'panes' });
  });

  it.each([false, true])('refuses a pane the row leaves out, full row=%s', (fullRow) => {
    const lanes: LayoutStrategy<void, string> = {
      name: 'lanes',
      arranges: 'row',
      layout: (input) =>
        stripStrategy.layout({
          ...input,
          items: input.items.filter((item) => item.placement?.lane !== undefined),
        }),
    };
    const s = seeded(
      { axis: 'x', gap: 0, fill: true },
      new Store({ strategies: new Map([['lanes', lanes as never]]) }),
    );
    s.setStrategy(id('z'), 'lanes');
    s.patchPlacement(id('b'), { lane: 1 });
    const size = { w: 400, h: 100 };
    runStrategyForContainer(s, id('z'), size, lanes, undefined);
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size, ...(fullRow && { rowSize: size }) },
        }),
      ),
    ).toMatchObject({
      needed: 2,
      available: 1,
      unit: 'panes',
    });
  });
});

describe('strict split of a container a host draws', () => {
  const registry = new Map([['strip', stripStrategy as never]]);
  const strict = { size: { w: 300, h: 200 } };
  const hosted = (config: Record<string, unknown>, shown: readonly string[]) => {
    const s = seeded(config);
    const host = new ContainerHost(s, id('z'), registry, {
      includeChild: (node) => shown.includes(node.id),
    });
    host.setViewport({ w: 600, h: 200 });
    return { s, host };
  };

  it('counts only the panes the host includes toward the strip’s capacity', () => {
    const { s, host } = hosted({ axis: 'x', maxItems: 2 }, ['b', 'n']);
    s.split(id('b'), { direction: 'x', newIds: [id('n')], strict });
    expect(order(s, id('z'))).toEqual(['a', 'b', 'n']);
    host.destroy();
  });

  it.each([
    { mode: 'flatten', target: 'b', direction: 'x', needed: 2, available: 1 },
    { mode: 'wrap', target: 'b', direction: 'y', needed: 1, available: 0 },
    { mode: 'reconfigure', target: 'z', direction: 'x', needed: 1, available: 0 },
  ] as const)(
    'refuses a $mode whose new pane the host leaves out',
    ({ target, direction, ...short }) => {
      const { s, host } = hosted({ axis: 'x' }, ['a', 'b']);
      const before = JSON.stringify(serialize(s));
      const error = catchIt(() =>
        s.split(id(target), { direction, groupId: id('g'), newIds: [id('n')], strict }),
      );
      expect(error).toMatchObject({
        code: 'no-space',
        needed: short.needed,
        available: short.available,
        unit: 'panes',
      });
      expect(JSON.stringify(serialize(s))).toBe(before);
      host.destroy();
    },
  );

  it.each([false, true])('draws the strip a split gives a flow root, strict=%s', (checked) => {
    const s = seeded({});
    s.setHints(id('z'), { render: 'flow' });
    const host = new ContainerHost(s, id('z'), registry);
    host.setViewport({ w: 600, h: 200 });
    expect(host.layout().placements.size).toBe(0);
    s.split(id('z'), {
      direction: 'x',
      newIds: [id('n')],
      ...(checked ? { strict: { size: { w: 600, h: 200 } } } : {}),
    });
    expect([...host.layout().placements.keys()]).toEqual(['a', 'b', 'n']);
    host.destroy();
  });
});

describe('strict admission against renderer placements', () => {
  const size = { w: 300, h: 200 };
  const minSize = { w: 100, h: 50 };
  const hostFor = (s: Store, strategy: LayoutStrategy<void, string>) => {
    const host = new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
    host.setViewport(size);
    return host;
  };

  it.each(['split', 'splitInto'] as const)('refuses an omitted replacement in %s', (operation) => {
    const s = seeded({ fill: true });
    const host = hostFor(s, {
      ...stripStrategy,
      layout: (input) =>
        stripStrategy.layout({ ...input, items: input.items.filter(({ id }) => id !== 'g') }),
    });
    expect(host.layout().placements.has(id('b'))).toBe(true);
    const strict = { size, minSize };
    const error = catchIt(() => {
      if (operation === 'split') {
        s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')], strict });
      } else {
        s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'y', edge: 'end', strict });
      }
    });
    expect(error).toMatchObject({ code: 'no-space', unit: 'panes' });
    host.destroy();
  });

  it('allows wrapping an inactive stack tab', () => {
    const s = seeded();
    s.setStrategy(id('z'), 'stack');
    s.updateContainerConfig(id('z'), { activeId: id('a') });
    const host = new ContainerHost(
      s,
      id('z'),
      new Map([
        ['stack', stackStrategy as never],
        ['strip', stripStrategy as never],
      ]),
    );
    host.setViewport(size);
    expect(host.layout().placements.has(id('b'))).toBe(false);
    s.split(id('b'), {
      direction: 'y',
      groupId: id('g'),
      newIds: [id('n')],
      strict: { size, minSize },
    });
    expect(order(s, id('g'))).toEqual(['b', 'n']);
    host.destroy();
  });

  it('uses the registered strip when reconfiguring a root', () => {
    const s = seeded({ fill: true });
    const host = hostFor(s, {
      ...stripStrategy,
      layout: (input) =>
        stripStrategy.layout({ ...input, container: { ...input.container, w: 200 } }),
    });
    expect(
      catchIt(() =>
        s.split(id('z'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size, minSize: { w: 120, h: 0 } },
        }),
      ),
    ).toMatchObject({ code: 'no-space' });
    host.destroy();
  });

  it('uses the registered grid when reconfiguring a root', () => {
    const s = seeded();
    const host = new ContainerHost(
      s,
      id('z'),
      new Map([
        [
          'grid',
          {
            ...gridStrategy,
            layout: (input: Parameters<typeof gridStrategy.layout>[0]) =>
              gridStrategy.layout({ ...input, items: input.items.filter(({ id }) => id !== 'n') }),
          } as never,
        ],
      ]),
    );
    host.setViewport(size);
    expect(() =>
      s.split(id('z'), { direction: 'grid', into: 2, newIds: [id('n')], strict: { size } }),
    ).toThrow(NoSpaceError);
    host.destroy();
  });

  it('uses the root registry inside a new split column', () => {
    const s = seeded({ fill: true });
    const host = hostFor(s, {
      ...stripStrategy,
      layout: (input) =>
        stripStrategy.layout({ ...input, items: input.items.filter(({ id }) => id !== 'n') }),
    });
    expect(() =>
      s.split(id('z'), {
        direction: 'both',
        into: [1, 2],
        groupIds: [id('g'), id('column')],
        newIds: [id('n')],
        strict: { size },
      }),
    ).toThrow(NoSpaceError);
    host.destroy();
  });

  it.each([true, false])('reuses capacity left by a withheld sibling, row size=%s', (sized) => {
    const s = seeded({ axis: 'x', gap: 0, maxItems: 2, overflowMode: 'unplaced' });
    s.setHints(id('b'), { minSize: { w: 250, h: 0 } });
    const host = hostFor(s, stripStrategy);
    s.split(id('a'), {
      direction: 'x',
      newIds: [id('n')],
      strict: { size, minSize, ...(sized && { rowSize: size }) },
    });
    expect(order(s, id('z'))).toEqual(['a', 'n', 'b']);
    host.destroy();
  });
});

describe('strict row retention', () => {
  const rowSize = { w: 400, h: 200 };

  it('retains drawn siblings that a host filter would remove', () => {
    const s = seeded({ fill: true });
    const host = new ContainerHost(s, id('z'), new Map([['strip', stripStrategy as never]]), {
      includeChild: (node) => node.id !== 'a' || order(s, id('z')).length === 2,
    });
    host.setViewport(rowSize);
    expect(host.layout().placements.has(id('a'))).toBe(true);
    expect(
      catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size: rowSize, rowSize },
        }),
      ),
    ).toMatchObject({ code: 'no-space', unit: 'panes' });
    host.destroy();
  });

  it.each(['inset', 'right', 'left'] as const)('ignores a floating palette at %s', (edge) => {
    const floating = floatingStrategy(stripStrategy);
    const strategy = {
      ...floating,
      layout: (input: Parameters<typeof floating.layout>[0]) => {
        const result = floating.layout(input);
        const palette = result.placements.get('a');
        if (edge !== 'left' || !palette) return result;
        // A renderer may let its floating layer extend to the left of the viewport.
        const placements = new Map(result.placements);
        placements.set('a', { ...palette, x: -15 });
        return { ...result, placements, overflow: { w: 0, h: 0, ...result.overflow, left: 15 } };
      },
    };
    const build = () => {
      const s = seeded(
        { axis: 'x', fill: true, padding: 20, gap: 0 },
        new Store({ strategies: new Map([['strip', strategy as never]]) }),
      );
      s.patchPlacement(id('a'), {
        floating: true,
        size: { w: edge === 'right' ? 410 : 100, h: 50 },
      });
      s.setContainerState(id('z'), { at: { a: { x: 0, y: 0, anchor: 'top-right' } } });
      return s;
    };
    const split = (s: Store, w: number) =>
      s.split(id('b'), {
        direction: 'x',
        newIds: [id('n')],
        strict: { size: rowSize, rowSize, minSize: { w, h: 0 } },
      });
    expect(() => split(build(), 100)).not.toThrow();
    expect(() => split(build(), 190)).toThrow(NoSpaceError);
  });
});

describe('grid caps when a split clears an explicit dimension', () => {
  it.each([
    ['cols', 'maxCols', false],
    ['cols', 'maxCols', true],
    ['rows', 'maxRows', false],
    ['rows', 'maxRows', true],
  ] as const)('keeps maxItems after clearing %s with %s, strict=%s', (dimension, cap, checked) => {
    const s = seeded();
    const size = { w: 600, h: 400 };
    s.setStrategy(id('z'), 'grid');
    s.updateContainerConfig(id('z'), { cols: 2, rows: 2, maxCols: 4, maxRows: 4, maxItems: 8 });
    s.split(id('z'), {
      direction: 'grid',
      into: 2,
      newIds: [id('n')],
      config: { [dimension]: undefined },
      ...(checked && { strict: { size } }),
    });
    const config = s.getContainerView(id('z'))?.config;
    expect(config).toMatchObject({ maxItems: 8, [cap === 'maxCols' ? 'maxRows' : 'maxCols']: 4 });
    expect(config).not.toHaveProperty(cap);
    expect(runStrategyForContainer(s, id('z'), size, gridStrategy, undefined).placements.size).toBe(
      3,
    );
  });
});

describe('strict strategy resolution', () => {
  const size = { w: 300, h: 200 };

  it('refuses a root whose host lacks the new strategy', () => {
    const s = seeded();
    s.setStrategy(id('z'), 'grid');
    const host = new ContainerHost(s, id('z'), new Map([['grid', gridStrategy as never]]));
    host.setViewport(size);
    expect(
      catchIt(() => s.split(id('z'), { direction: 'x', newIds: [id('n')], strict: { size } })),
    ).toMatchObject({ code: 'no-space', available: 0, unit: 'panes' });
    host.destroy();
  });

  it.each([stripStrategy, { ...stripStrategy }])(
    'honors the held rail of a collapsed pane',
    (strategy) => {
      const s = seeded(
        { fill: true },
        new Store({ collapsePolicy: ({ id: pane }) => (pane === id('a') ? { extent: 24 } : null) }),
      );
      s.ensureContainer(id('a'), 'strip', {});
      const host = new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
      host.setViewport(size);
      s.split(id('z'), { direction: 'x', newIds: [id('n')], strict: { size } });
      expect(host.layout().placements.get(id('a'))?.w).toBe(24);
      host.destroy();
    },
  );

  it.each([false, true])('lets the drawn row interpret zoom, explicit row size=%s', (wholeRow) => {
    for (const ignoresZoom of [false, true]) {
      const s = seeded({ axis: 'x', fill: true, zoom: id('b') });
      const strategy = {
        ...stripStrategy,
        layout: (input: Parameters<typeof stripStrategy.layout>[0]) =>
          stripStrategy.layout(
            ignoresZoom ? { ...input, options: { ...input.options, zoom: undefined } } : input,
          ),
      };
      const host = new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
      host.setViewport(size);
      const error = catchIt(() =>
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { size, ...(wholeRow && { rowSize: size }) },
        }),
      );
      if (ignoresZoom) expect(error).toBeUndefined();
      else expect(error).toMatchObject({ code: 'no-space', unit: 'panes' });
      host.destroy();
    }
  });

  it.each([false, true])('checks the actual widths in a slot-budget split, capped=%s', (capped) => {
    const s = seeded({ axis: 'x', fill: true });
    const strategy = {
      ...stripStrategy,
      layout: (input: Parameters<typeof stripStrategy.layout>[0]) => {
        const result = stripStrategy.layout(input);
        if (!capped || !result.placements.has(id('n'))) return result;
        const placements = new Map(result.placements);
        for (const pane of [id('b'), id('n')]) {
          placements.set(pane, { ...placements.get(pane)!, w: 15 });
        }
        return { ...result, placements };
      },
    };
    const host = new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
    host.setViewport(size);
    const error = catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        newIds: [id('n')],
        strict: { size: { w: 40, h: 200 }, minSize: { w: 20, h: 0 } },
      }),
    );
    if (capped) expect(error).toMatchObject({ code: 'no-space', needed: 20, available: 15 });
    else expect(error).toBeUndefined();
    host.destroy();
  });
});

it.each(['first', 'second'])('uses the settled capacity of the %s column', (column) => {
  const s = seeded({ axis: 'x', fill: true });
  s.hideNode(id('b'));
  const input = {
    direction: 'both',
    into: [2, 2],
    groupIds: [id('g'), id('first'), id('second')],
    newIds: [id('n1'), id('n2'), id('n3')],
  } as const;
  const strict = { size: { w: 500, h: 500 } };
  const before = strictBefore(s, id('b'), input, 'wrap', strict);
  s.split(id('b'), input);
  // Model a column whose options changed before admission of the finished split.
  s.updateContainerConfig(id(column), { maxItems: 1 });
  const error = catchIt(() => assertSplitFits(s, id('b'), input, 'wrap', strict, before));
  if (column === 'first') expect(error).toBeUndefined();
  else expect(error).toMatchObject({ code: 'no-space', needed: 2, available: 1, unit: 'panes' });
});

it.each([false, true])('wraps beside measured content, handed sizes=%s', (handed) => {
  const s = seeded({ axis: 'x', overflowMode: 'unplaced' });
  s.setHints(id('a'), {
    minSize: { w: 0, h: 0 },
    sizing: { w: 'content' },
    preferredSize: { w: 80, h: 0 },
  });
  s.setHints(id('b'), { sizing: { w: 'content' } });
  const host = new ContainerHost(s, id('z'), new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 100, h: 200 });
  const naturalSizes = new Map([
    [id('a'), { w: 20, h: 200 }],
    [id('b'), { w: 80, h: 200 }],
  ]);
  for (const [pane, natural] of naturalSizes) host.setNaturalSize(pane, natural);
  expect(host.layout().placements.get(id('b'))?.w).toBe(80);
  s.split(id('b'), {
    direction: 'y',
    groupId: id('g'),
    newIds: [id('n')],
    strict: { size: { w: 80, h: 200 }, ...(handed && { naturalSizes }) },
  });
  expect(host.layout().placements.get(id('g'))?.w).toBe(80);
  host.destroy();
});

it.each(['split', 'splitInto', 'non-strict split'] as const)(
  'rolls back %s when a depart hook moves the target',
  (operation) => {
    const s = seeded({ axis: 'x', fill: true });
    s.registerNode(
      createNode({ id: id('elsewhere'), container: { strategyId: 'strip', config: {} } }),
    );
    s.setContainerState(id('z'), {});
    const strategy = {
      ...stripStrategy,
      depart: (leaving: string, state: unknown) => {
        if (leaving === id('b')) s.moveNode(id('b'), id('elsewhere'));
        return state;
      },
    };
    const host = new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
    const strict = { size: { w: 300, h: 300 } };
    const error = catchIt(() => {
      if (operation !== 'splitInto')
        s.split(id('b'), {
          direction: 'y',
          groupId: id('g'),
          newIds: [id('n')],
          ...(operation === 'split' && { strict }),
        });
      else s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'y', edge: 'end', strict });
    });
    expect(error).toMatchObject(
      operation !== 'splitInto'
        ? { code: 'wrap-target-moved' }
        : { code: 'wrap-target-moved', context: { sourceId: 'a', ontoId: 'b', wrapperId: 'g' } },
    );
    expect(order(s, id('z'))).toEqual(['a', 'b']);
    expect(s.truth.getNode(id('g'))).toBeUndefined();
    host.destroy();
  },
);

it.each([
  [80, 180],
  [180, 80],
])('uses the handed nested measurement for a cap, mounted=%i handed=%i', (mounted, handed) => {
  const strategy = {
    ...stripStrategy,
    limits: ({ items }) => ({ max: { w: items[0]?.natural?.w ?? 0 } }),
  } satisfies LayoutStrategy<void, string>;
  const s = seeded();
  s.ensureContainer(id('b'), 'measured', {});
  s.registerNode(
    createNode({ id: id('content'), parentId: id('b'), hints: { sizing: { w: 'content' } } }),
  );
  s.showNode(id('content'));
  const host = new ContainerHost(s, id('b'), new Map([['measured', strategy as never]]));
  host.setNaturalSize(id('content'), { w: mounted, h: 30 });
  s.setStrategy(id('z'), 'stack');
  const error = catchIt(() =>
    s.split(id('b'), {
      direction: 'x',
      groupId: id('g'),
      newIds: [id('n')],
      strict: {
        size: { w: 400, h: 200 },
        minSize: { w: 120, h: 0 },
        naturalSizes: new Map([[id('content'), { w: handed, h: 30 }]]),
      },
    }),
  );
  if (handed > 120) expect(error).toBeUndefined();
  else expect(error).toMatchObject({ code: 'no-space', needed: 120, available: 80 });
  host.destroy();
});

describe('strict split renderer inputs', () => {
  const hostFor = (s: Store, strategy: LayoutStrategy<void, string>) =>
    new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
  const size = { w: 400, h: 300 };
  const strict = { size };
  const columns = {
    direction: 'both',
    into: [2, 2],
    groupIds: [id('g'), id('left'), id('right')],
    newIds: [id('n'), id('n2'), id('n3')],
  } as const;

  it.each(['wrap', 'columns', 'splitInto'])('uses the enclosing registry for %s', (operation) => {
    const s = seeded();
    s.setStrategy(id('z'), 'stack');
    const host = new ContainerHost(s, id('z'), new Map([['stack', stackStrategy as never]]));
    host.setViewport(size);
    const error = catchIt(() => {
      if (operation === 'columns') s.split(id('b'), { ...columns, strict });
      else if (operation === 'wrap')
        s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')], strict });
      else s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'y', edge: 'end', strict });
    });
    expect(error).toMatchObject({ code: 'no-space' });
    host.destroy();
  });

  it('rejects a column hidden by a depart hook', () => {
    const s = seeded();
    s.setContainerState(id('z'), {});
    const host = hostFor(s, {
      ...stripStrategy,
      depart: (leaving, state) => {
        if (leaving === id('b')) s.hideNode(id('left'));
        return state;
      },
    });
    expect(catchIt(() => s.split(id('b'), { ...columns, strict }))).toMatchObject({
      code: 'no-space',
      unit: 'panes',
    });
    host.destroy();
  });

  it('uses handed measurements to allocate columns', () => {
    const strategy = {
      ...stripStrategy,
      limits: ({ items }) => ({ min: { w: items[0]?.natural?.w ?? 0 } }),
    } satisfies LayoutStrategy<void, string>;
    const s = seeded();
    s.ensureContainer(id('b'), 'measured', {});
    s.registerNode(createNode({ id: id('content'), parentId: id('b') }));
    s.showNode(id('content'));
    const host = new ContainerHost(s, id('b'), new Map([['measured', strategy as never]]));
    host.setNaturalSize(id('content'), { w: 200, h: 30 });
    s.split(id('b'), {
      ...columns,
      strict: {
        size: { w: 200, h: 300 },
        minSize: { w: 80, h: 0 },
        naturalSizes: new Map([[id('content'), { w: 80, h: 30 }]]),
      },
    });
    expect(order(s, id('left'))).toEqual(['b', 'n']);
    host.destroy();
  });

  it.each([false, true])('uses the registered gap with a mounted row=%s', (mounted) => {
    const strategy = {
      ...stripStrategy,
      layout: (input) => stripStrategy.layout({ ...input, options: { ...input.options, gap: 0 } }),
    } satisfies LayoutStrategy<void, string>;
    const registry = new Map([['strip', strategy as never]]);
    const s = seeded({ axis: 'x', gap: 20, fill: true }, new Store({ strategies: registry }));
    const host = mounted ? new ContainerHost(s, id('z'), registry) : undefined;
    host?.setViewport(size);
    s.split(id('b'), {
      direction: 'x',
      newIds: [id('n')],
      strict: { size: { w: 100, h: 100 }, minSize: { w: 50, h: 0 } },
    });
    expect(order(s, id('z'))).toEqual(['a', 'b', 'n']);
    host?.destroy();
  });

  it.each(
    ['flatten', 'wrap', 'splitInto'].flatMap((operation) =>
      [false, true].map((reverse) => ({ operation, reverse })),
    ),
  )(
    'uses the view drawing the target for $operation, reverse=$reverse',
    ({ operation, reverse }) => {
      const s = seeded({ axis: 'x', fill: true });
      const registry = new Map([['strip', stripStrategy as never]]);
      const mount = (drawsTarget: boolean) => {
        const host = new ContainerHost(s, id('z'), registry, {
          includeChild: (node) => (drawsTarget ? node.id !== id('a') : node.id === id('a')),
        });
        host.setViewport(size);
        return host;
      };
      const hosts = [mount(!reverse), mount(reverse)];
      if (operation === 'splitInto')
        s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'y', edge: 'end', strict });
      else if (operation === 'wrap')
        s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')], strict });
      else
        s.split(id('b'), {
          direction: 'x',
          newIds: [id('n')],
          strict: { ...strict, rowSize: size },
        });
      expect(s.truth.getNode(id(operation === 'flatten' ? 'n' : 'g'))).toBeDefined();
      for (const host of hosts) host.destroy();
    },
  );

  it.each(['wrap', 'splitInto'])(
    'requires a replacement slot in the target view for %s',
    (operation) => {
      const s = seeded();
      const registry = new Map([['strip', stripStrategy as never]]);
      const target = new ContainerHost(s, id('z'), registry, {
        includeChild: ({ id: pane }) => pane !== id('g'),
      });
      const other = new ContainerHost(s, id('z'), registry, {
        includeChild: ({ id: pane }) => pane === id('a'),
      });
      target.setViewport(size);
      other.setViewport(size);
      expect(
        catchIt(() => {
          if (operation === 'splitInto')
            s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'y', edge: 'end', strict });
          else s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')], strict });
        }),
      ).toMatchObject({ code: 'no-space', unit: 'panes' });
      expect(order(s, id('z'))).toEqual(['a', 'b']);
      target.destroy();
      other.destroy();
    },
  );

  it('asks the registered row to place the new pane without a viewport', () => {
    const strategy = {
      ...stripStrategy,
      layout: (input) =>
        stripStrategy.layout({ ...input, items: input.items.filter(({ id }) => id !== 'n') }),
    } satisfies LayoutStrategy<void, string>;
    const s = seeded({}, new Store({ strategies: new Map([['strip', strategy as never]]) }));
    expect(
      catchIt(() => s.split(id('b'), { direction: 'x', newIds: [id('n')], strict })),
    ).toMatchObject({ code: 'no-space', unit: 'panes' });
  });
});

it('checks the floors in a settled strip even when the isolated split fits', () => {
  const size = { w: 400, h: 200 };
  const s = seeded(
    { axis: 'x', fill: true, crossAlign: 'center' },
    new Store({
      collapsePolicy: ({ id: pane, getNode }) =>
        pane === id('a') ? { extent: getNode(id('n')) ? 300 : 0 } : null,
    }),
  );
  s.ensureContainer(id('a'), 'strip', {});
  s.setHints(id('b'), { aspect: 2 });
  const host = new ContainerHost(s, id('z'), new Map([['strip', stripStrategy as never]]));
  host.setViewport(size);
  expect(host.layout().placements.get(id('b'))?.h).toBe(200);
  expect(
    catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        newIds: [id('n')],
        strict: { size, minSize: { w: 0, h: 80 } },
      }),
    ),
  ).toMatchObject({ code: 'no-space', axis: 'y' });
  host.destroy();
});

it('lets a registered grid interpret collapse with its own track configuration', () => {
  const strategy = {
    ...gridStrategy,
    layout: (input) =>
      gridStrategy.layout({ ...input, options: { ...input.options, maxRows: undefined } }),
  } satisfies typeof gridStrategy;
  const s = seeded(
    {},
    new Store({ collapsePolicy: ({ id: pane }) => (pane === id('a') ? { extent: 24 } : null) }),
  );
  s.ensureContainer(id('a'), 'strip', {});
  const host = new ContainerHost(s, id('z'), new Map([['grid', strategy as never]]));
  s.split(id('z'), {
    direction: 'grid',
    into: 2,
    newIds: [id('n')],
    cols: 3,
    config: { maxItems: 3, maxRows: 1 },
    strict: { size: { w: 400, h: 200 } },
  });
  expect(order(s, id('z'))).toEqual(['a', 'b', 'n']);
  host.destroy();
});

it.each(
  (['split', 'splitInto', 'stackNodes'] as const).flatMap((operation) =>
    [false, true].map((pinned) => ({ operation, pinned })),
  ),
)(
  'preserves a new pin set by a depart hook in $operation, inherited=$pinned',
  ({ operation, pinned }) => {
    const s = seeded();
    if (pinned) s.setPinned(id('b'), 1);
    s.setContainerState(id('z'), {});
    const strategy = {
      ...stripStrategy,
      depart: (leaving: string, state: unknown) => {
        if (leaving === 'b') s.setPinned(id('b'), 0);
        return state;
      },
    };
    const host = new ContainerHost(s, id('z'), new Map([['strip', strategy as never]]));
    if (operation === 'split')
      s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
    else if (operation === 'splitInto')
      s.splitInto(id('a'), id('b'), { id: id('g'), axis: 'y', edge: 'end' });
    else s.stackNodes(id('a'), id('b'), { id: id('g') });
    expect(s.truth.getPlacement(id('b')).pinned).toBe(true);
    expect(s.getPinnedIndex(id('g')) !== null).toBe(pinned);
    host.destroy();
  },
);

it.each([false, true])('rehomes a pane moved into a dissolving group, locked=%s', (locked) => {
  const s = seeded();
  s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
  s.registerNode(createNode({ id: id('other'), container: { strategyId: 'strip', config: {} } }));
  s.registerNode(
    createNode({ id: id('incoming'), parentId: id('other'), lock: { destroy: locked } }),
  );
  s.showNode(id('incoming'));
  s.setContainerState(id('g'), {});
  const strategy = {
    ...stripStrategy,
    depart: (_leaving: string, state: unknown) => {
      if (s.truth.getNode(id('incoming'))?.membership?.parentId === id('other'))
        s.moveNode(id('incoming'), id('g'));
      return state;
    },
  };
  const host = new ContainerHost(s, id('g'), new Map([['strip', strategy as never]]));
  s.unsplit(id('g'));
  expect(order(s, id('z'))).toEqual(['a', 'b', 'n', 'incoming']);
  host.destroy();
});

it.each([
  ['prev', 'a'],
  ['next', 'c'],
])('uses the original group slot for %s fallback', (fallback, active) => {
  const s = seeded();
  s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
  s.registerNode(createNode({ id: id('c'), parentId: id('z') }));
  s.showNode(id('c'));
  s.setStrategy(id('z'), 'stack');
  s.updateContainerConfig(id('z'), { activeId: id('g'), fallback });
  s.unsplit(id('g'));
  expect(order(s, id('z'))).toEqual(['a', 'b', 'n', 'c']);
  expect(s.truth.getNode(id('z'))?.container?.config).toMatchObject({ activeId: active });
});

it.each([
  ['x', 'size'],
  ['x', 'share'],
  ['y', 'size'],
  ['y', 'share'],
] as const)('keeps a turned footprint on %s beside a sibling with %s', (axis, mode) => {
  const key = axis === 'x' ? 'w' : 'h';
  const s = seeded({ axis, gap: 0 });
  s.patchPlacement(id('a'), { [mode]: { [key]: 100 } });
  s.setHints(id('b'), { turn: 90, preferredSize: { w: 120, h: 60 } });
  const draw = () =>
    runStrategyForContainer(s, id('z'), { w: 500, h: 500 }, stripStrategy, undefined);
  const before = draw().placements.get(id('b'))![key];
  s.split(id('b'), { direction: axis === 'x' ? 'y' : 'x', groupId: id('g'), newIds: [id('n')] });
  expect(draw().placements.get(id('g'))?.[key]).toBe(before);
  s.unsplit(id('g'));
  expect(s.truth.getPlacement(id('b'))?.size).toBeUndefined();
});

it.each([
  ['left', 'x'],
  ['top', 'y'],
] as const)('counts reported %s spill when placements themselves fit', (edge, axis) => {
  const items = [{ id: 'a' }];
  const size = { w: 100, h: 100 };
  const layout = {
    placements: new Map([['a', { ...size, x: 0, y: 0, z: 0 }]]),
    overflow: { w: 0, h: 0, [edge]: 24 },
  };
  expect(placementShortfall(items, layout, size, axis)).toEqual({
    axis,
    needed: 124,
    available: 100,
  });
});

it('accepts layout coordinate literals for headless pointers', () => {
  const s = seeded();
  const draw = (pointer: Parameters<typeof runStrategyForContainer>[7]) =>
    runStrategyForContainer(
      s,
      id('z'),
      { w: 100, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      undefined,
      pointer,
    );
  expect(draw({ x: 20, y: 20 }).placements.size).toBe(2);
  const checkScreenPoint = () => {
    // @ts-expect-error Screen coordinates must be converted before they reach the layout.
    draw(screenPoint({ clientX: 20, clientY: 20 }));
  };
  void checkScreenPoint;
});

it.each([false, true])('keeps a turned slot under Warp with strict fit %s', (checkFit) => {
  const warped = warp(stripStrategy, [
    {
      name: 'stretch-x',
      moves: true,
      invert: (point) => ({ x: point.x / 2, y: point.y }),
      apply: (result) => ({
        ...result,
        placements: new Map(
          [...result.placements].map(([id, rect]) => [
            id,
            { ...rect, x: rect.x * 2, w: rect.w * 2 },
          ]),
        ),
      }),
    },
  ]);
  const store = seeded(
    { axis: 'x', crossAlign: 'center', gap: 0 },
    new Store({
      strategies: new Map([
        ['warped', warped as never],
        ['strip', stripStrategy as never],
      ]),
    }),
  );
  store.setStrategy(id('z'), 'warped');
  store.setHints(id('b'), { turn: 90, preferredSize: { w: 120, h: 60 } });
  store.patchPlacement(id('b'), { size: { w: 100 } });
  const viewport = { w: 500, h: 300 };
  const draw = () =>
    runStrategyForContainer(store, id('z'), viewport, warped, undefined).placements;
  const before = draw().get(id('b'))!;
  expect(before).toMatchObject({ w: 200, h: 120 });
  store.split(id('b'), {
    direction: 'y',
    groupId: id('g'),
    newIds: [id('n')],
    ...(checkFit && { strict: { size: { w: before.w, h: before.h } } }),
  });
  expect(draw().get(id('g'))).toMatchObject({ w: before.w, h: before.h });
});

it('keeps the footprint of a turned pane split on an inactive assigned page', () => {
  const page = pageStrategy(stripStrategy);
  const store = seeded(
    {},
    new Store({
      strategies: new Map([
        ['page', page as never],
        ['strip', stripStrategy as never],
      ]),
    }),
  );
  store.setStrategy(id('z'), 'page');
  store.updateContainerConfig(id('z'), { pages: 2, inner: { fill: false } });
  store.patchPlacement(id('b'), { page: 1 });
  store.setHints(id('b'), { turn: 90, preferredSize: { w: 120, h: 60 } });
  const draw = (index: number) =>
    runStrategyForContainer(store, id('z'), { w: 500, h: 300 }, page, {
      page: index,
      inner: undefined,
    }).placements;
  expect(draw(1).get(id('b'))?.w).toBe(60);
  expect(draw(0).has(id('b'))).toBe(false);
  store.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
  expect(draw(1).get(id('g'))?.w).toBe(60);
});

it('keeps the cross extent of an undrawn turned container with a derived floor', () => {
  const store = seeded({ axis: 'x', crossAlign: 'center', gap: 0 });
  store.ensureContainer(id('b'), 'strip', { axis: 'x', gap: 0 });
  store.setHints(id('b'), { turn: 0, preferredSize: { w: 100, h: 100 } });
  const nested = id('nested');
  store.registerNode(
    createNode({
      id: nested,
      parentId: id('b'),
      hints: { minSize: { w: 180, h: 0 } },
    }),
  );
  store.showNode(nested);
  store.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
  const layout = runStrategyForContainer(
    store,
    id('z'),
    { w: 500, h: 300 },
    stripStrategy,
    undefined,
  );
  expect(layout.placements.get(id('g'))).toMatchObject({ w: 180, h: 100 });
});

it('holds a measured copy of strip to the original slot budget', () => {
  const registry = new Map([['strip', { ...stripStrategy } as never]]);
  const s = seeded({ axis: 'x', fill: true }, new Store({ strategies: registry }));
  const host = new ContainerHost(s, id('z'), registry);
  host.setViewport({ w: 400, h: 100 });
  expect(
    catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        newIds: [id('new')],
        strict: { size: { w: 200, h: 100 }, minSize: { w: 120, h: 0 } },
      }),
    ),
  ).toMatchObject({ code: 'no-space', axis: 'x' });
  host.destroy();
});

it.each([
  ['page', pageStrategy(stripStrategy), { bar: 30 }],
  ['floating', floatingStrategy(stripStrategy), {}],
] as const)('shares the supplied slot inside a %s wrapper', (name, strategy, config) => {
  const s = seeded(
    { ...config, inner: { axis: 'x', fill: true, padding: 20 } },
    new Store({ strategies: new Map([[name, strategy as never]]) }),
  );
  s.setStrategy(id('z'), name);
  s.split(id('b'), {
    direction: 'x',
    newIds: [id('new')],
    strict: { size: { w: 100, h: 80 }, minSize: { w: 50, h: 60 } },
  });
  expect(order(s, id('z'))).toEqual(['a', 'b', 'new']);
});

it('protects the floors of siblings when the row size comes from the renderer', () => {
  const s = seeded({ axis: 'x', crossAlign: 'center', fill: true });
  s.setHints(id('a'), { aspect: 2, minSize: { w: 0, h: 80 } });
  const host = new ContainerHost(s, id('z'), new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 400, h: 100 });
  expect(
    catchIt(() =>
      s.split(id('b'), {
        direction: 'x',
        newIds: [id('new')],
        strict: { size: { w: 200, h: 100 }, minSize: { w: 100, h: 0 } },
      }),
    ),
  ).toMatchObject({ code: 'no-space', axis: 'y' });
  host.destroy();
});

it.each([false, true])(
  'projects the survivor’s actual split slot (extent edited: %s)',
  (edited) => {
    const s = seeded({ axis: 'x', fill: false, gap: 0 });
    s.patchPlacement(id('a'), { size: { w: 100 } });
    s.setHints(id('b'), { preferredSize: { w: 160, h: 80 }, turn: 90 });
    s.split(id('b'), { direction: 'y', groupId: id('g'), newIds: [id('n')] });
    expect(s.getPlacement(id('g')).size).toBeUndefined();
    expect(s.truth.getNode(id('g'))?.hints?.preferredSize?.w).toBe(80);
    if (edited) s.patchPlacement(id('g'), { size: { w: 80 } });
    s.showNode(id('n'));
    s.setAutoUnsplit(id('g'), true);
    s.setHints(id('b'), { turn: 0 });

    const restored = new Store();
    deserialize(restored, JSON.parse(JSON.stringify(serialize(s))));
    const projected = projectDeparture(restored.truth, id('n')).replacement?.survivor;
    restored.unregisterNode(id('n'));
    const live = restored.getPlacement(id('b'));
    expect(live.size).toEqual(edited ? { w: 80 } : undefined);
    expect(projected?.membership?.placement).toEqual(live);
  },
);
