import { describe, expect, it } from 'vitest';
import { createNode } from '../../constructors.js';
import { ContainerHost } from '../../container-host/index.js';
import { createDragLog, undoDrag } from '../../drag-log.js';

import type { LayoutEvent, LayoutItem, Size } from '../../layout-types.js';
import { asNodeId } from '../../node.js';
import { Store } from '../../store/index.js';
import { floatingStrategy } from '../floating.js';

import type { GridConfig } from './config.js';
import { gridGeometry } from './geometry.js';
import { gridStrategy } from './index.js';
import { draggedTracks } from './seams.js';

const frame = { w: 400, h: 200 };
const run = (items: LayoutItem[], options: GridConfig, container: Size = frame) =>
  gridStrategy.layout({ items, options: { ...options }, container, state: undefined });

function drawTrack(
  items: LayoutItem[],
  cfg: GridConfig,
  axis: 'cols' | 'rows',
  point: NonNullable<LayoutEvent['payload']['point']>,
  viewport: Size = frame,
) {
  return draggedTracks(
    gridGeometry(items, viewport, cfg),
    axis,
    0,
    { kind: 'drag', affordanceId: axis === 'cols' ? 'track-x-0' : 'track-y-0', payload: { point } },
    cfg,
  );
}

describe('grid seams and occupied track geometry', () => {
  it.each([
    [[4, 294], 300, 'track-x-0'],
    [[135, { share: 1 }, { share: 4 }], 150, 'track-x-1'],
  ] as const)('omits seams with no writable range for %j', (tracks, w, id) => {
    const items = tracks.map((_, index) => ({ id: String(index) }));
    const cfg = { tracks: { cols: [...tracks] }, resizable: true };
    expect(run(items, cfg, { w, h: 100 }).affordances.find((a) => a.id === id)).toBeUndefined();
  });

  it('reports position bounds when a leading share absorbs pixel resize', () => {
    const items = ['a', 'b', 'c'].map((id) => ({ id }));
    const cfg: GridConfig = {
      tracks: { cols: [{ share: 1 }, 100, 100] },
      resizable: true,
      overflowMode: 'scroll',
    };
    const result = run(items, cfg, { w: 500, h: 100 });
    expect(result.affordances.find((a) => a.id === 'track-x-1')?.bounds).toMatchObject({
      valueNow: 400,
      valueMin: 400,
      atMin: true,
      atMax: false,
    });
  });

  it.each([
    [20, 100],
    [90, 90],
  ])(
    'limits an overlapping pixel track by the furthest moving edge with a %ipx neighbor',
    (neighbor, max) => {
      const items = [{ id: 'a' }, { id: 'b' }];
      const viewport = { w: 100, h: 100 };
      const cfg: GridConfig = { resizable: true, gap: -80, tracks: { cols: [max, neighbor] } };
      const bounds = run(items, cfg, viewport).affordances.find(
        (a) => a.id === 'track-x-0',
      )?.bounds;
      expect(bounds).toMatchObject({ valueMax: max, atMax: true, atMin: false });
      expect(
        draggedTracks(
          gridGeometry(items, viewport, cfg),
          'cols',
          0,
          {
            kind: 'drag',
            affordanceId: 'track-x-0',
            payload: { dx: 0 },
          },
          cfg,
        ),
      ).toBeUndefined();
    },
  );

  it.each([3, 5, 7])('protects an overlapping locked share span starting at %i', (share) => {
    const items: LayoutItem[] = [
      {
        id: 'locked',
        lock: { resize: true },
        placement: { span: { cols: 2 } },
        hints: { minSize: { w: 30, h: 0 } },
      },
    ];
    const cfg: GridConfig = {
      resizable: true,
      overflowMode: 'scroll',
      gap: -50,
      tracks: { cols: [{ share }, { share: 10 - share }] },
    };
    expect(
      run(items, cfg, { w: 50, h: 100 }).affordances.find((a) => a.id === 'track-x-0')?.affects,
    ).toContain('locked');
  });

  it('protects the width of a locked pane when a culled row returns', () => {
    const items: LayoutItem[] = [
      { id: 'first' },
      { id: 'locked', lock: { resize: true } },
      { id: 'returning', hints: { minSize: { w: 200, h: 0 } } },
    ];
    const cfg: GridConfig = {
      cols: 1,
      resizable: true,
      overflowMode: 'unplaced',
      tracks: { rows: [70, 40, 60] },
    };
    const result = run(items, cfg, { w: 100, h: 120 });
    expect(result.placements.has('returning')).toBe(false);
    expect(result.affordances.find((a) => a.id === 'track-y-0')?.affects).toContain('locked');
  });

  it('uses reachable positions for the keyboard range of an overflowing end-aligned seam', () => {
    const items = [{ id: 'a' }, { id: 'b' }];
    const viewport = { w: 150, h: 100 };
    const cfg: GridConfig = {
      resizable: true,
      justify: 'end',
      overflowMode: 'scroll',
      tracks: { cols: [100, 100] },
    };
    const bounds = run(items, cfg, viewport).affordances.find((a) => a.id === 'track-x-0')!.bounds!;
    expect(bounds).toMatchObject({ valueNow: 100, valueMin: 50, valueMax: 150 });
    for (const endpoint of [bounds.valueMin, bounds.valueMax]) {
      const cols = draggedTracks(
        gridGeometry(items, viewport, cfg),
        'cols',
        0,
        {
          kind: 'drag',
          affordanceId: 'track-x-0',
          payload: { dx: endpoint - bounds.valueNow },
        },
        cfg,
      );
      expect(cols).toEqual([endpoint, 100]);
    }
  });

  it('uses occupied width to limit a pixel seam with a trailing empty pixel track', () => {
    const items = [{ id: 'pane' }];
    const viewport = { w: 300, h: 100 };
    const cfg: GridConfig = { resizable: true, tracks: { cols: [100, 400] } };
    const before = run(items, cfg, viewport);
    expect(before.overflow).toBeUndefined();
    expect(before.affordances.find((a) => a.id === 'track-x-0')?.bounds?.valueMax).toBe(300);
    expect(drawTrack(items, cfg, 'cols', { x: 200, y: 0 }, viewport)).toEqual([200, 400]);
  });

  it('omits a share seam when both tracks are at the floor', () => {
    const items = ['a', 'b'].map((id) => ({ id, hints: { minSize: { w: 80, h: 0 } } }));
    const viewport = { w: 160, h: 100 };
    const cfg: GridConfig = {
      resizable: true,
      overflowMode: 'scroll',
      tracks: { cols: [{ share: 1 }, { share: 1 }] },
    };
    expect(run(items, cfg, viewport).affordances.some(({ id }) => id === 'track-x-0')).toBe(false);
  });

  it('excludes shares that stay at their floor throughout a pixel seam’s travel', () => {
    const items = [
      { id: 'pixel' },
      { id: 'floor', hints: { minSize: { w: 100, h: 0 } }, lock: { resize: true } },
      { id: 'share' },
    ];
    const cfg: GridConfig = {
      resizable: true,
      overflowMode: 'scroll',
      tracks: { cols: [100, { share: 1 }, { share: 3 }] },
    };
    expect(
      run(items, cfg, { w: 300, h: 100 }).affordances.find(({ id }) => id === 'track-x-0')?.affects,
    ).toEqual(['pixel', 'share']);
  });

  it('includes a spanning pane when a share seam changes its distributed gap', () => {
    const items = [
      { id: 'wide', placement: { span: { cols: 2 } } },
      { id: 'next' },
      { id: 'edge' },
    ];
    const cfg: GridConfig = {
      resizable: true,
      justify: 'between',
      tracks: { cols: Array.from({ length: 5 }, () => ({ share: 1 })) },
    };
    const seam = run(items, cfg, { w: 500, h: 100 }).affordances.find(
      ({ id }) => id === 'track-x-3',
    );
    expect(seam?.affects).toEqual(['wide', 'edge']);
  });

  it.each([
    { justify: 'center', initial: 250, target: 270 },
    { justify: 'between', initial: 350, target: 330 },
  ] as const)(
    'follows the pointer at the occupied share edge under $justify',
    ({ justify, initial, target }) => {
      const items = [{ id: 'first' }, { id: 'second' }];
      const viewport = { w: 300, h: 100 };
      const cfg: GridConfig = {
        resizable: true,
        justify,
        tracks: { cols: [{ share: 1 }, { share: 1 }, { share: 1 }] },
      };
      const seam = (config: GridConfig) =>
        run(items, config, viewport).affordances.find(({ id }) => id === 'track-x-1');
      expect(seam(cfg)?.rect.x).toBeCloseTo(initial - 2);
      const drag = (config: GridConfig) =>
        draggedTracks(
          gridGeometry(items, viewport, config),
          'cols',
          1,
          { kind: 'drag', affordanceId: 'track-x-1', payload: { point: { x: target, y: 0 } } },
          config,
        );
      const cols = drag(cfg);
      expect(cols).toBeDefined();
      const changed = { ...cfg, tracks: { cols: cols! } };
      expect(seam(changed)?.rect.x).toBeCloseTo(target - 2);
      expect(drag(changed)).toBeUndefined();
    },
  );

  it('grows the pixel column before a rail while keeping the rail extent', () => {
    const items = [{ id: 'open' }, { id: 'rail', collapse: { extent: 20 } }];
    const cfg: GridConfig = { resizable: true, tracks: { cols: [100, 100] } };
    const before = run(items, cfg);
    expect(before.affordances.find((a) => a.id === 'track-x-0')?.affects).toEqual(['open']);

    const cols = drawTrack(items, cfg, 'cols', { x: 140, y: 0 });
    expect(cols).toEqual([140, 100]);
    const after = run(items, { ...cfg, tracks: { cols: cols ?? [] } });
    expect(after.placements.get('open')).toMatchObject({ x: 0, w: 140 });
    expect(after.placements.get('rail')).toMatchObject({ x: 140, w: 20, collapsed: true });
  });

  it.each([60, 100])('reserves the following share floor beside a %spx row', (height) => {
    const items = [{ id: 'top' }, { id: 'bottom', hints: { minSize: { w: 0, h: 80 } } }];
    const cfg: GridConfig = {
      cols: 1,
      resizable: true,
      overflowMode: 'unplaced',
      tracks: { rows: [height, { share: 1 }] },
    };
    const before = run(items, cfg);
    expect(before.affordances.find((a) => a.id === 'track-y-0')?.bounds?.valueMax).toBe(120);

    const rows = drawTrack(items, cfg, 'rows', { x: 0, y: 150 });
    expect(rows).toEqual([120, { share: 1 }]);
    const after = run(items, { ...cfg, tracks: { rows: rows ?? [] } });
    expect(after.placements.get('top')).toMatchObject({ y: 0, h: 120 });
    expect(after.placements.get('bottom')).toMatchObject({ y: 120, h: 80 });
  });

  it.each([100, { share: 1 }])('omits the end-anchored seam before empty tracks of %j', (track) => {
    const items = [{ id: 'pane' }];
    const viewport = { w: 300, h: 200 };
    const cfg: GridConfig = {
      resizable: true,
      justify: 'end',
      tracks: { cols: [track, track, track] },
    };
    expect(run(items, cfg, viewport).affordances.some((a) => a.id === 'track-x-0')).toBe(false);
    expect(drawTrack(items, cfg, 'cols', { x: 280, y: 0 }, viewport)).toBeUndefined();
  });

  it('accounts for a trailing empty share when a centered seam follows the pointer', () => {
    const items = [{ id: 'first' }, { id: 'second' }];
    const viewport = { w: 500, h: 200 };
    const cfg: GridConfig = {
      resizable: true,
      justify: 'center',
      tracks: { cols: [100, { share: 1 }, { share: 1 }] },
    };
    const before = run(items, cfg, viewport).affordances.find((a) => a.id === 'track-x-0');
    expect(before?.rect.x).toBe(198);

    const cols = drawTrack(items, cfg, 'cols', { x: 220, y: 0 }, viewport);
    expect(cols).toEqual([127, { share: 1 }, { share: 1 }]);
    const after = run(items, { ...cfg, tracks: { cols: cols ?? [] } }, viewport);
    expect(after.affordances.find((a) => a.id === 'track-x-0')?.rect.x).toBeCloseTo(218, 0);
  });

  it('protects a resize-locked spanning pane from distributed gap changes', () => {
    const parent = asNodeId('grid');
    const wide = asNodeId('wide');
    const store = new Store();
    store.registerNode(
      createNode({
        id: parent,
        container: {
          strategyId: 'grid',
          config: { resizable: true, justify: 'between', tracks: { cols: [100, 100, 100] } },
        },
      }),
    );
    const small = asNodeId('small');
    store.registerNode(createNode({ id: small, parentId: parent }));
    store.registerNode(createNode({ id: wide, parentId: parent }));
    store.setPlacement(wide, 'span', { cols: 2 });
    store.showNode(small);
    store.showNode(wide);
    const host = new ContainerHost(store, parent, new Map([['grid', gridStrategy]]));
    host.setViewport(frame);

    expect(host.layout().placements.get(wide)?.w).toBe(250);
    expect(host.layout().affordances.find((a) => a.id === 'track-x-0')?.affects).toEqual([
      small,
      wide,
    ]);
    // A 20px track increase moves the seam 15px as the distributed gap shrinks.
    const drag = () =>
      host.dispatchAffordance({ affordanceId: 'track-x-0', kind: 'drag', payload: { dx: 15 } });
    store.setLock(wide, { resize: true });
    expect(host.layout().affordances.some((a) => a.id === 'track-x-0')).toBe(false);
    drag();
    expect(host.layout().placements.get(wide)?.w).toBe(250);
    store.setLock(wide, { resize: false });
    drag();
    expect(host.layout().placements.get(wide)?.w).toBe(240);
    host.destroy();
  });

  it('names the following track when an end-aligned seam changes that track', () => {
    const items = [{ id: 'first' }, { id: 'second' }];
    const viewport = { w: 300, h: 200 };
    const cfg: GridConfig = { resizable: true, justify: 'end', tracks: { cols: [100, 100] } };
    const before = run(items, cfg, viewport);
    expect(before.affordances.find((a) => a.id === 'track-x-0')).toMatchObject({
      name: 'resize column 2',
      affects: ['second'],
      bounds: { valueNow: 200, valueMin: 100, valueMax: 292 },
    });
    expect(drawTrack(items, cfg, 'cols', { x: 220, y: 0 }, viewport)).toEqual([100, 80]);
  });

  it('keeps an overflowing end-aligned seam under the pointer until alignment resumes', () => {
    const items = [{ id: 'first' }, { id: 'second' }];
    const viewport = { w: 150, h: 200 };
    const cfg: GridConfig = { resizable: true, justify: 'end', tracks: { cols: [100, 100] } };
    expect(drawTrack(items, cfg, 'cols', { x: 80, y: 0 }, viewport)).toEqual([80, 100]);
    expect(drawTrack(items, cfg, 'cols', { x: 30, y: 0 }, viewport)).toEqual([50, 100]);
  });
});

describe('grid seams use the committed track geometry', () => {
  const seamOf = (items: LayoutItem[], cfg: GridConfig, viewport: Size, id: string) =>
    run(items, cfg, viewport).affordances.find((a) => a.id === id);

  it('resizes end-aligned pixel columns with an unused implicit share', () => {
    const items = [{ id: 'left' }, { id: 'right' }];
    const cfg: GridConfig = {
      cols: 3,
      resizable: true,
      justify: 'end',
      tracks: { cols: [100, 100] },
    };
    const viewport = { w: 500, h: 100 };
    expect(seamOf(items, cfg, viewport, 'track-x-0')?.rect.x).toBe(398);
    expect(drawTrack(items, cfg, 'cols', { x: 380, y: 0 }, viewport)).toEqual([100, 120]);
  });

  it('reserves rendered gaps alongside a collapsed spanning rail', () => {
    const items = [
      { id: 'rail', collapse: { extent: 10 }, placement: { span: { rows: 2 } } },
      { id: 'pane' },
    ];
    const cfg: GridConfig = {
      cols: 1,
      gap: 10,
      resizable: true,
      overflowMode: 'unplaced',
      tracks: { rows: [20, 20, 40] },
    };
    const viewport = { w: 100, h: 100 };
    expect(seamOf(items, cfg, viewport, 'track-y-2')?.bounds?.valueMax).toBe(80);
  });

  it('covers the full cross-axis union when the next row starts before the first', () => {
    const items = Array.from({ length: 4 }, (_, i) => ({ id: String(i) }));
    const cfg: GridConfig = {
      gap: -60,
      resizable: true,
      tracks: { cols: [100, 100], rows: [30, 100] },
    };
    expect(seamOf(items, cfg, frame, 'track-x-0')?.rect).toMatchObject({ y: -30, h: 100 });
  });

  it('moves a between-aligned share seam in the keyboard direction', () => {
    const items = [{ id: 'first' }, { id: 'second' }];
    const viewport = { w: 300, h: 100 };
    const cfg: GridConfig = {
      resizable: true,
      justify: 'between',
      tracks: { cols: [{ share: 1 }, { share: 1 }, { share: 1 }] },
    };
    const cols = draggedTracks(
      gridGeometry(items, viewport, cfg),
      'cols',
      1,
      { kind: 'drag', affordanceId: 'track-x-1', payload: { dx: 8 } },
      cfg,
    );
    expect(cols).toBeDefined();
    expect(
      seamOf(items, { ...cfg, tracks: { cols: cols! } }, viewport, 'track-x-1')?.rect.x,
    ).toBeCloseTo(356);
  });

  it('preserves a fractional pixel track when the seam delta is zero', () => {
    const items = [{ id: 'left' }, { id: 'right' }];
    const cfg: GridConfig = { resizable: true, tracks: { cols: [100.5, 100] } };
    expect(
      draggedTracks(
        gridGeometry(items, frame, cfg),
        'cols',
        0,
        { kind: 'drag', affordanceId: 'track-x-0', payload: { dx: 0 } },
        cfg,
      ),
    ).toBeUndefined();
  });

  it.each(['center', 'evenly', 'between'] as const)(
    'moves a pixel seam under %s alignment by its keyboard delta and reaches both bounds',
    (justify) => {
      const items = [{ id: 'left' }, { id: 'middle' }, { id: 'right' }];
      const cfg: GridConfig = { resizable: true, justify, tracks: { cols: [100, 100, 100] } };
      const id = 'track-x-0';
      const seam = seamOf(items, cfg, frame, id)!;
      const { valueMin, valueMax, valueNow } = seam.bounds!;
      expect(valueNow).toBeCloseTo(seam.rect.x + seam.rect.w / 2);
      for (const target of [valueNow + 10, valueMin, valueMax]) {
        const cols = draggedTracks(
          gridGeometry(items, frame, cfg),
          'cols',
          0,
          { kind: 'drag', affordanceId: id, payload: { dx: target - valueNow } },
          cfg,
        );
        const moved = seamOf(items, { ...cfg, tracks: { cols: cols! } }, frame, id)!;
        expect(Math.abs(moved.rect.x + moved.rect.w / 2 - target)).toBeLessThanOrEqual(0.5);
      }
    },
  );

  it('preserves the fractional aria maximum on End', () => {
    const items = [{ id: 'left' }, { id: 'right' }];
    const viewport = { w: 300, h: 100 };
    const cfg: GridConfig = { resizable: true, tracks: { cols: [100, 99.6] } };
    const bounds = seamOf(items, cfg, viewport, 'track-x-0')?.bounds;
    expect(bounds?.valueMax).toBeCloseTo(200.4);
    expect(
      draggedTracks(
        gridGeometry(items, viewport, cfg),
        'cols',
        0,
        {
          kind: 'drag',
          affordanceId: 'track-x-0',
          payload: { dx: bounds!.valueMax - bounds!.valueNow },
        },
        cfg,
      )?.[0],
    ).toBeCloseTo(200.4);
  });

  it('does not leave a negative overlapping row start at the minimum', () => {
    const items = [{ id: 'top' }, { id: 'bottom' }];
    const viewport = { w: 100, h: 100 };
    const cfg: GridConfig = {
      cols: 1,
      gap: -50,
      resizable: true,
      overflowMode: 'unplaced',
      tracks: { rows: [60, 60] },
    };
    expect(seamOf(items, cfg, viewport, 'track-y-0')?.bounds?.valueMin).toBe(50);
    const rows = drawTrack(items, cfg, 'rows', { x: 0, y: -40 }, viewport);
    expect(rows).toEqual([50, 60]);
    expect(run(items, { ...cfg, tracks: { rows: rows! } }, viewport).placements.has('bottom')).toBe(
      true,
    );
  });

  it('inverts the redrawn center seam when a later culled row starts to fit', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const viewport = { w: 100, h: 250 };
    const cfg: GridConfig = {
      cols: 1,
      resizable: true,
      overflowMode: 'unplaced',
      align: 'center',
      tracks: { rows: [100, 100, 100] },
    };
    expect(seamOf(items, cfg, viewport, 'track-y-0')?.rect.y).toBe(123);
    const rows = drawTrack(items, cfg, 'rows', { x: 0, y: 100 }, viewport);
    expect(rows).toBeDefined();
    const redrawn = seamOf(items, { ...cfg, tracks: { rows: rows! } }, viewport, 'track-y-0');
    expect(redrawn?.rect.y).toBe(98.5);
  });

  it('names a locked span that changes when a culled row returns', () => {
    const items = [
      { id: 'locked', lock: { resize: true }, placement: { span: { rows: 2 } } },
      { id: 'neighbor', hints: { minSize: { w: 0, h: 20 } } },
      { id: 'returning', placement: { cell: { col: 0, row: 2 } } },
    ];
    const viewport = { w: 200, h: 100 };
    const cfg: GridConfig = {
      cols: 2,
      resizable: true,
      overflowMode: 'unplaced',
      tracks: { rows: [60, { share: 1 }, 30] },
    };
    expect(run(items, cfg, viewport).placements.has('returning')).toBe(false);
    expect(seamOf(items, cfg, viewport, 'track-y-0')?.affects).toContain('locked');
  });
});

it.each(['between', 'end'] as const)(
  'keeps an outer pixel seam that can scroll under %s alignment',
  (justify) => {
    const items = [{ id: 'a' }, { id: 'b' }];
    const cfg: GridConfig = {
      resizable: true,
      justify,
      overflowMode: 'scroll',
      tracks: { cols: [100, 100] },
    };
    const result = run(items, cfg, { w: 250, h: 100 });
    expect(result.affordances.find(({ id }) => id === 'track-x-1')?.bounds?.valueMax).toBe(350);
  },
);

it('lets a pixel grow when an occupied share floors before an empty track', () => {
  const items = [{ id: 'a' }, { id: 'b', hints: { minSize: { w: 20, h: 0 } } }];
  const cfg: GridConfig = {
    resizable: true,
    overflowMode: 'unplaced',
    tracks: { cols: [20, { share: 1 }, 60] },
  };
  expect(
    run(items, cfg, { w: 100, h: 100 }).affordances.find(({ id }) => id === 'track-x-0')?.bounds
      ?.valueMax,
  ).toBe(80);
});

it('lets an end-aligned track grow past an overlapping predecessor', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const cfg: GridConfig = {
    resizable: true,
    justify: 'end',
    gap: -50,
    tracks: { cols: [100, 20] },
  };
  expect(drawTrack(items, cfg, 'cols', { x: 75, y: 0 }, { w: 120, h: 100 })).toEqual([100, 70]);
});

it('prevents a shrinking track from worsening leading overflow', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const cfg: GridConfig = { resizable: true, gap: -150, tracks: { cols: [100, 100] } };
  expect(drawTrack(items, cfg, 'cols', { x: 0, y: 0 }, { w: 150, h: 100 })).toBeUndefined();
});

it.each([
  [0, undefined],
  [4, [8, 100]],
  [20, [20, 100]],
] as const)(
  'keeps changes to a zero-width pixel track at the drag minimum for dx %i',
  (dx, expected) => {
    const items = [{ id: 'a' }, { id: 'b' }];
    const cfg: GridConfig = { resizable: true, tracks: { cols: [0, 100] } };
    expect(
      draggedTracks(
        gridGeometry(items, frame, cfg),
        'cols',
        0,
        { kind: 'drag', affordanceId: 'track-x-0', payload: { dx } },
        cfg,
      ),
    ).toEqual(expected);
  },
);

it('includes a locked span covering the resized track even when its endpoint widths match', () => {
  const items: LayoutItem[] = [
    { id: 'locked', lock: { resize: true }, placement: { span: { cols: 3 } } },
  ];
  const cfg: GridConfig = {
    resizable: true,
    gap: -60,
    tracks: { cols: [50, 112, 50] },
  };
  expect(
    run(items, cfg, { w: 102, h: 100 }).affordances.find(({ id }) => id === 'track-x-1')?.affects,
  ).toContain('locked');
});

it('reaches a row seam position before a hidden row comes back into view', () => {
  const items = [{ id: 'a' }, { id: 'b' }];
  const cfg: GridConfig = {
    cols: 1,
    resizable: true,
    gap: 40,
    overflowMode: 'unplaced',
    tracks: { rows: [50, 50] },
  };
  expect(drawTrack(items, cfg, 'rows', { x: 0, y: 22 }, { w: 100, h: 110 })).toEqual([22, 50]);
});

it.each([false, true])('preserves an opaque grid config during drag (wrapped: %s)', (wrapped) => {
  class Options {
    #gap = 10;
    get gap() {
      return this.#gap;
    }
    resizable = true;
    tracks = { cols: [100, 100] };
  }
  const store = new Store();
  const parent = asNodeId('opaque-grid');
  const options = new Options();
  const config = wrapped ? { inner: options } : options;
  store.registerNode(createNode({ id: parent, container: { strategyId: 'grid', config } }));
  for (const name of ['a', 'b']) {
    const id = asNodeId(name);
    store.registerNode(createNode({ id, parentId: parent }));
    store.showNode(id);
  }
  const strategy = wrapped ? floatingStrategy(gridStrategy) : gridStrategy;
  const host = new ContainerHost(store, parent, new Map([['grid', strategy]]));
  host.setViewport(frame);
  const log = createDragLog();
  host.dispatchAffordance(
    { affordanceId: 'track-x-0', kind: 'drag', payload: { dx: 15 } },
    undefined,
    undefined,
    undefined,
    undefined,
    log,
  );
  const current = () => store.truth.getContainerView(parent)?.config;
  const changed = current();
  expect(wrapped ? (changed as { inner: unknown }).inner : changed).toMatchObject({
    gap: 10,
    resizable: true,
    tracks: { cols: [115, 100] },
  });
  undoDrag(store, parent, log);
  expect(current()).toBe(config);
  host.destroy();
});
