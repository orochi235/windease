import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { createDragLog, dragResized, undoDrag } from './drag-log.js';
import { HistoryController } from './history.js';
import {
  captureSeam,
  commitBury,
  commitReveal,
  restorableSeam,
  trackBury,
} from './layout/seam-bury.js';
import type { Rect } from './layout-types.js';
import { asNodeId, type NodeHints, type NodeId } from './node.js';
import { deserialize, serialize } from './snapshot/index.js';
import { Store } from './store/index.js';
import { FakeClock } from './test-utils/fake-clock.js';
import {
  arrangeWorkspace,
  canCommitWorkspaceBury,
  canCommitWorkspaceReveal,
  dispatchWorkspaceSeam,
  type WorkspaceInput,
  type WorkspaceSeam,
  workspaceAffordanceClip,
} from './workspace.js';
import { solveSizes } from './workspace-sizes.js';

const SIDE = asNodeId('side');
const MAIN = asNodeId('main');
const DOCK = asNodeId('dock');

const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, z: 0, w, h });

/** Three root zones: `side` beside `main`, `dock` under both. */
function build(hints: Partial<Record<string, NodeHints>> = {}): Store {
  const s = new Store();
  for (const id of [SIDE, MAIN, DOCK]) {
    const h = hints[id];
    s.registerNode(
      createNode({
        kind: 'zone',
        id,
        container: { strategyId: 'strip', config: {} },
        meta: { title: id },
        ...(h ? { hints: h } : {}),
      }),
    );
    s.showNode(id);
  }
  return s;
}

/** side 200 wide, an 8px gap, main 592 wide; dock 100 tall under an 8px gap. */
const RECTS = new Map<NodeId, Rect>([
  [SIDE, rect(0, 0, 200, 400)],
  [MAIN, rect(208, 0, 592, 400)],
  [DOCK, rect(0, 408, 800, 100)],
]);

const SIDE_SEAM: WorkspaceSeam = { before: SIDE, after: MAIN, axis: 'x' };

function input(store: Store, over: Partial<WorkspaceInput> = {}): WorkspaceInput {
  return { store, roots: [SIDE, MAIN, DOCK], seams: [SIDE_SEAM], rects: RECTS, ...over };
}

const drag = (id: string, dx: number, dy = 0) =>
  ({ affordanceId: id, kind: 'drag', payload: { dx, dy } }) as const;

describe('workspace seam visibility', () => {
  it.each(['shown', 'registered'] as const)(
    'restores sibling writes to a root %s mid-gesture',
    (join) => {
      const store = build({
        side: { size: { w: 200 } },
        dock: { size: { w: 200 } },
        main: { minSize: { w: 100, h: 0 } },
      });
      if (join === 'registered') store.unregisterNode(DOCK);
      else store.hideNode(DOCK);
      const initial = input(store, {
        seams: [
          { ...SIDE_SEAM, overshoot: 'hide' },
          { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' },
        ],
        rects: new Map([
          [SIDE, rect(0, 0, 200, 100)],
          [MAIN, rect(200, 0, 200, 100)],
        ]),
      });
      const handle = arrangeWorkspace(initial).affordances[0]!;
      const capture = captureSeam(store, handle);
      const log = join === 'registered' ? createDragLog() : undefined;
      const written = new Set<NodeId>();

      if (join === 'registered')
        store.registerNode(
          createNode({
            id: DOCK,
            kind: 'zone',
            hints: { size: { w: 200 } },
          }),
        );
      store.showNode(DOCK);
      const live = {
        ...initial,
        rects: new Map([
          [SIDE, rect(0, 0, 150, 100)],
          [MAIN, rect(150, 0, 100, 100)],
          [DOCK, rect(250, 0, 150, 100)],
        ]),
      };
      dispatchWorkspaceSeam(live, drag(handle.id, -500), written, undefined, undefined, log);
      expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(150);
      const armed = arrangeWorkspace(live).affordances[0]!;
      const before = log ? restorableSeam(store, armed, capture, [log]) : capture;
      expect(commitBury(store, armed, SIDE, before, undefined, written)).toBe(true);
      expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(200);
    },
  );

  it.each(['x', 'y'] as const)(
    'uses scaled child limits for seam bounds and hide on %s',
    (axis) => {
      const store = build({ side: { size: { w: 240, h: 240 }, minSize: { w: 110, h: 110 } } });
      const child = asNodeId('scaled-child');
      store.registerNode(
        createNode({
          id: child,
          kind: 'panel',
          parentId: SIDE,
          hints: { minSize: { w: 100, h: 100 }, maxSize: { w: 150, h: 150 } },
        }),
      );
      store.showNode(child);
      const workspace = {
        ...input(store, {
          seams: [{ ...SIDE_SEAM, axis, overshoot: 'hide' }],
          rects: new Map([
            [SIDE, rect(0, 0, 240, 240)],
            [MAIN, axis === 'x' ? rect(240, 0, 400, 240) : rect(0, 240, 240, 400)],
          ]),
        }),
        scales: new Map([[SIDE, { scaleX: 2, scaleY: 2 }]]),
      };
      const handle = arrangeWorkspace(workspace).affordances[0]!;
      expect(handle.bounds).toMatchObject({ valueMin: 200, valueMax: 300 });
      dispatchWorkspaceSeam(workspace, drag(handle.id, -200, -200));
      expect(store.truth.getNode(SIDE)?.hints?.size?.[axis === 'x' ? 'w' : 'h']).toBe(200);
      expect(canCommitWorkspaceBury(workspace, handle.id, SIDE)).toBe(true);
    },
  );

  it('keeps a sidebar frozen through the lock on another row it serves', () => {
    const lower = asNodeId('lower');
    const store = build({
      side: { size: { w: 200 } },
      dock: { size: { w: 200 } },
      main: { minSize: { w: 100, h: 0 } },
    });
    store.registerNode(createNode({ id: lower, kind: 'zone' }));
    store.showNode(lower);
    store.setLock(lower, { resize: true });
    const workspace = input(store, {
      roots: [SIDE, MAIN, DOCK, lower],
      seams: [
        SIDE_SEAM,
        { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' },
        { before: lower, after: DOCK, axis: 'x', sizes: 'after' },
      ],
      rects: new Map([
        [SIDE, rect(0, 0, 100, 100)],
        [MAIN, rect(100, 0, 100, 100)],
        [DOCK, rect(200, 0, 200, 200)],
        [lower, rect(0, 100, 200, 100)],
      ]),
    });
    const widths = () => {
      const { roots } = arrangeWorkspace(workspace);
      return [SIDE, DOCK].map((id) => roots.get(id)?.size?.w);
    };
    expect(widths()).toEqual([100, 200]);
    expect(store.withLocksSuspended(widths)).toEqual([100, 200]);
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', -10));
    expect(widths()).toEqual([90, 200]);
    expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(200);
    store.withLocksSuspended(() =>
      dispatchWorkspaceSeam(workspace, drag('workspace-seam-main-dock', 10)),
    );
    expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(190);
  });

  it.each([undefined, 150])(
    'reports the full travel of a narrow after root with a ceiling of %s',
    (ceiling) => {
      const store = build({
        main: { minSize: { w: 300, h: 0 } },
        dock: {
          size: { w: 100 },
          ...(ceiling === undefined ? {} : { maxSize: { w: ceiling, h: 0 } }),
        },
      });
      const workspace = input(store, {
        seams: [
          { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' },
          { before: MAIN, after: SIDE, axis: 'x', sizes: 'after' },
        ],
        rects: new Map([
          [MAIN, rect(0, 0, 300, 100)],
          [DOCK, rect(300, 0, 100, 50)],
          [SIDE, rect(300, 50, 200, 50)],
        ]),
      });
      const handle = () => arrangeWorkspace(workspace).affordances[0]!;
      expect(handle().bounds).toMatchObject({
        valueMin: ceiling === undefined ? 300 : 350,
        valueNow: 400,
        valueMax: 500,
      });
      dispatchWorkspaceSeam(workspace, drag(handle().id, -10));
      expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(110);
      expect(handle().bounds?.valueNow).toBe(390);
    },
  );

  it.each([
    ['x', 'before'],
    ['x', 'after'],
    ['y', 'before'],
    ['y', 'after'],
  ] as const)('anchors a stacked %s seam to the %s root as it grows', (axis, sizes) => {
    const store = build();
    const box = (along: number, cross: number, size: number, depth: number) =>
      axis === 'x' ? rect(along, cross, size, depth) : rect(cross, along, depth, size);
    const seam = (id: NodeId): WorkspaceSeam =>
      sizes === 'before'
        ? { before: id, after: MAIN, axis, sizes }
        : { before: MAIN, after: id, axis, sizes };
    const origin = sizes === 'before' ? 0 : 308;
    const rects = new Map([
      [MAIN, box(sizes === 'before' ? 208 : 0, 0, 300, 100)],
      [SIDE, box(origin, 50, 200, 50)],
      [DOCK, box(sizes === 'before' ? 0 : 408, 0, 100, 50)],
    ]);
    const workspace = input(store, { seams: [seam(DOCK), seam(SIDE)], rects, clips: rects });
    const position = () => arrangeWorkspace(workspace).affordances[0]?.rect[axis];
    const start = position()!;
    expect(start + 2).toBe(sizes === 'before' ? 104 : 404);
    rects.set(DOCK, box(sizes === 'before' ? 0 : 388, 0, 120, 50));
    expect(position()).toBe(start + (sizes === 'before' ? 20 : -20));
  });

  it.each([false, true])(
    'holds sizes across a spanning sidebar only when it is saved (%s)',
    (saved) => {
      const lower = asNodeId('lower');
      const lowerSide = asNodeId('lower-side');
      const store = build({
        side: { size: { w: 100 } },
        ...(saved ? { dock: { size: { w: 100 } } } : {}),
      });
      store.registerNode(createNode({ id: lower, hints: { minSize: { w: 200, h: 0 } } }));
      store.registerNode(createNode({ id: lowerSide, hints: { size: { w: 200 } } }));
      store.showNode(lower);
      store.showNode(lowerSide);
      const workspace = input(store, {
        roots: [SIDE, MAIN, DOCK, lower, lowerSide],
        seams: [
          { before: DOCK, after: MAIN, axis: 'x' },
          { before: DOCK, after: lower, axis: 'x' },
          { before: MAIN, after: SIDE, axis: 'x', sizes: 'after' },
          { before: lower, after: lowerSide, axis: 'x', sizes: 'after' },
        ],
        rects: new Map([
          [DOCK, rect(0, 0, 100, 200)],
          [MAIN, rect(100, 0, 200, 100)],
          [SIDE, rect(300, 0, 100, 100)],
          [lower, rect(100, 100, 200, 100)],
          [lowerSide, rect(300, 100, 100, 100)],
        ]),
      });
      const handle = arrangeWorkspace(workspace).affordances.find(
        ({ childId }) => childId === SIDE,
      )!;
      const drawn = arrangeWorkspace(workspace).roots.get(lowerSide)?.size?.w;
      const log = createDragLog();
      dispatchWorkspaceSeam(workspace, drag(handle.id, 10), undefined, undefined, undefined, log);
      const width = () => store.truth.getNode(lowerSide)?.hints?.size?.w;
      expect(width()).toBe(saved ? drawn : 200);
      expect(undoDrag(store, undefined, log)).toBe(true);
      expect(width()).toBe(200);
    },
  );

  it('names every measured flexible pane served by a shared sidebar', () => {
    const store = build();
    const workspace = input(store, {
      seams: [SIDE_SEAM, { before: SIDE, after: DOCK, axis: 'x' }],
      rects: new Map([
        [SIDE, rect(0, 0, 100, 200)],
        [MAIN, rect(100, 0, 300, 100)],
        [DOCK, rect(100, 100, 300, 100)],
      ]),
    });
    const handles = arrangeWorkspace(workspace).affordances;
    for (const handle of handles)
      expect(new Set(handle.affects)).toEqual(new Set([SIDE, MAIN, DOCK]));
    const accepted = vi.fn(() => true);
    dispatchWorkspaceSeam(workspace, drag(handles[0]!.id, 30), undefined, accepted);
    expect(accepted).toHaveBeenCalledWith(expect.objectContaining({ affects: [SIDE, MAIN, DOCK] }));
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(130);
  });

  it('keeps a CSS-sized stacked root in the budget across measurements and drags', () => {
    const fixed = asNodeId('fixed');
    const member = (id: NodeId, measured: number) => ({
      id,
      measured,
      outside: 0,
      along: 0,
      after: false,
      start: 0,
      end: 100,
    });
    const saved = new Map([
      [SIDE, { size: 200, savedAtZero: false, min: 0, max: 300, locked: false }],
      [DOCK, { size: 200, savedAtZero: false, min: 0, max: 300, locked: false }],
    ]);
    let left = 200;
    let right = 200;
    for (let pass = 0; pass < 4; pass++) {
      if (pass === 3) saved.get(SIDE)!.size = 150;
      const drawn = solveSizes(
        [
          {
            flexible: MAIN,
            axis: 'x',
            total: 500,
            least: 0,
            most: 300,
            columns: [[member(SIDE, left), member(fixed, 200)], [member(DOCK, right)]],
          },
        ],
        saved,
      );
      left = drawn.get(SIDE)!;
      right = drawn.get(DOCK)!;
      expect([left, right]).toEqual([pass === 3 ? 150 : 200, 100]);
    }
  });

  it.each(['x', 'y'] as const)(
    'closes a held seam when either facing edge clips away on %s',
    (axis) => {
      const box = (start: number, length: number) =>
        axis === 'x' ? rect(start, 0, length, 70) : rect(0, start, 70, length);
      const store = build();
      const workspace = input(store, {
        seams: [{ ...SIDE_SEAM, axis, overshoot: 'hide' }],
        rects: new Map([
          [SIDE, box(0, 100)],
          [MAIN, box(140, 100)],
        ]),
      });
      const handle = arrangeWorkspace(workspace).affordances[0]!;
      for (const clips of [
        new Map([
          [SIDE, box(105, 100)],
          [MAIN, box(110, 130)],
        ]),
        new Map([
          [SIDE, box(0, 200)],
          [MAIN, box(100, 35)],
        ]),
      ]) {
        const clipped = { ...workspace, clips };
        expect(arrangeWorkspace(clipped).affordances).toEqual([]);
        expect(canCommitWorkspaceBury(clipped, handle.id, SIDE)).toBe(false);
        dispatchWorkspaceSeam(clipped, drag(handle.id, 10, 10));
        expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
      }
    },
  );

  it('keeps a seam usable where two root clips meet edge to edge', () => {
    const rects = new Map([
      [SIDE, rect(0, 0, 200, 400)],
      [MAIN, rect(200, 10, 600, 300)],
    ]);
    const workspace = input(build(), { rects, clips: rects });
    expect(arrangeWorkspace(workspace).affordances[0]?.rect).toEqual(rect(198, 10, 4, 300));
  });

  it('keeps the handle over an exposed gap even when the nearby frame clips overlap', () => {
    const workspace = input(build(), {
      rects: new Map([
        [SIDE, rect(0, 0, 100, 70)],
        [MAIN, rect(120, 0, 100, 70)],
      ]),
      clips: new Map([
        [SIDE, rect(0, 0, 130, 70)],
        [MAIN, rect(120, 10, 100, 60)],
      ]),
    });
    expect(arrangeWorkspace(workspace).affordances[0]?.rect).toEqual(rect(108, 10, 4, 60));
  });

  it('stops drawing a root whose registered lifecycle was destroyed', () => {
    const store = build();
    store.truth.getNode(SIDE)?.lifecycle.send('destroy');
    const layout = arrangeWorkspace(input(store, { zoom: SIDE }));
    expect(layout.roots.get(SIDE)?.state).toBe('hidden');
    expect(layout.roots.get(MAIN)?.state).toBe('placed');
    expect(layout.affordances).toEqual([]);
  });

  it('clips a visible seam but rejects a fully clipped drag and armed hide', () => {
    const store = build({ side: { minSize: { w: 200, h: 0 }, size: { w: 200 } } });
    const seam = { ...SIDE_SEAM, overshoot: 'hide' } as const;
    const initial = input(store, { seams: [seam] });
    const handle = arrangeWorkspace(initial).affordances[0]!;
    expect(canCommitWorkspaceBury(initial, handle.id, SIDE)).toBe(true);
    const partial = {
      ...initial,
      clips: new Map([
        [SIDE, rect(0, 50, 800, 250)],
        [MAIN, rect(0, 100, 800, 250)],
      ]),
    };
    expect(arrangeWorkspace(partial).affordances[0]?.rect).toMatchObject({ y: 100, h: 200 });
    const clipped = { ...initial, clips: new Map([[SIDE, rect(0, 0, 120, 400)]]) };
    expect(arrangeWorkspace(clipped).affordances).toEqual([]);
    expect(canCommitWorkspaceBury(clipped, handle.id, SIDE)).toBe(false);
    const permits = vi.fn(() => true);
    dispatchWorkspaceSeam(clipped, drag(handle.id, 50), undefined, permits);
    expect(permits).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(200);

    dispatchWorkspaceSeam(partial, drag(handle.id, 50), undefined, permits);
    expect(permits).toHaveBeenLastCalledWith(
      expect.objectContaining({ rect: expect.objectContaining({ y: 100, h: 200 }) }),
    );
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(250);
  });

  it('does not produce a seam until both roots are shown', () => {
    const store = build();
    store.registerNode(createNode({ id: asNodeId('pending'), kind: 'panel' }));
    const pending = asNodeId('pending');
    const workspace = input(store, {
      roots: [SIDE, pending],
      seams: [{ before: SIDE, after: pending, axis: 'x' }],
      rects: new Map([...RECTS, [pending, RECTS.get(MAIN)!]]),
    });
    expect(arrangeWorkspace(workspace).affordances).toEqual([]);
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-pending', 30));
    expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
    store.showNode(pending);
    expect(arrangeWorkspace(workspace).affordances).toHaveLength(1);
  });

  it('reveals an unlocked root beside an unrelated locked hidden root', () => {
    const store = build();
    store.hideNode(MAIN);
    store.hideNode(DOCK);
    store.setLock(DOCK, { resize: true });
    const seam = { ...SIDE_SEAM, overshoot: 'hide' } as const;
    const sibling = { ...seam, after: DOCK };
    const workspace = input(store, { seams: [seam, sibling] });
    expect(arrangeWorkspace(workspace).affordances.map((a) => a.reveal?.id)).toEqual([MAIN]);
    expect(canCommitWorkspaceReveal(workspace, seam, MAIN)).toBe(true);
    expect(canCommitWorkspaceReveal(workspace, sibling, DOCK)).toBe(false);
  });
});

describe('a workspace seam beside a root with lock.resize', () => {
  it('shares sizing limits and locks across seams on one root axis', () => {
    const store = build({
      side: { size: { w: 350 } },
      main: { minSize: { w: 350, h: 0 } },
      dock: { minSize: { w: 150, h: 0 } },
    });
    const rects = new Map([
      [SIDE, rect(0, 0, 200, 400)],
      [MAIN, rect(200, 0, 400, 200)],
      [DOCK, rect(200, 200, 400, 200)],
    ]);
    const seams = [SIDE_SEAM, { before: SIDE, after: DOCK, axis: 'x' }] as const;
    const row = input(store, { rects, seams });
    expect(arrangeWorkspace(row).roots.get(SIDE)?.size).toEqual({ w: 250 });
    expect(arrangeWorkspace(row).affordances.map((aff) => aff.bounds?.valueMax)).toEqual([
      250, 250,
    ]);
    expect(arrangeWorkspace({ ...row, seams: [...seams].reverse() }).roots.get(SIDE)?.size).toEqual(
      {
        w: 250,
      },
    );
    store.setLock(MAIN, { resize: true });
    expect(arrangeWorkspace(row).affordances).toEqual([]);
    dispatchWorkspaceSeam(row, drag('workspace-seam-side-dock', -50));
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 350 });
    store.hideNode(MAIN);
    expect(arrangeWorkspace(row).roots.get(SIDE)).toEqual({ state: 'placed', size: { w: 350 } });
    expect(arrangeWorkspace(row).affordances.map((aff) => aff.id)).toEqual([
      'workspace-seam-side-dock',
    ]);
    dispatchWorkspaceSeam(row, drag('workspace-seam-side-dock', -50));
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 300 });
  });

  it.each([SIDE, MAIN])('is not drawn when %s is locked', (locked) => {
    const s = build();
    s.setLock(locked, { resize: true });
    expect(arrangeWorkspace(input(s)).affordances).toEqual([]);
  });

  it('refuses a drag from a renderer that kept the handle', () => {
    const s = build();
    s.setLock(MAIN, { resize: true });
    dispatchWorkspaceSeam(input(s), drag('workspace-seam-side-main', 40));
    expect(s.getNode(SIDE)?.hints?.size).toBeUndefined();
  });

  it('still holds the size the seam was dragged to before the lock', () => {
    const s = build();
    dispatchWorkspaceSeam(input(s), drag('workspace-seam-side-main', 40));
    s.setLock(SIDE, { resize: true });
    expect(arrangeWorkspace(input(s)).roots.get(SIDE)?.size).toEqual({ w: 240 });
  });

  it('holds a constrained size and reads the published lock during a throttle window', () => {
    const store = new Store({ throttle: { notifyMs: 50 }, clock: new FakeClock() });
    store.registerNode(createNode({ kind: 'zone', id: SIDE, hints: { size: { w: 600 } } }));
    store.registerNode(
      createNode({ kind: 'zone', id: MAIN, hints: { minSize: { w: 400, h: 0 } } }),
    );
    store.showNode(SIDE);
    store.showNode(MAIN);
    store.flushNow();

    store.setLock(MAIN, { resize: true });
    expect(arrangeWorkspace(input(store)).affordances).toHaveLength(1);
    store.flushNow();
    const published = arrangeWorkspace(input(store));
    expect(published.affordances).toEqual([]);
    expect(published.roots.get(SIDE)?.size).toEqual({ w: 392 });
  });

  it('is what lock: true means on a root', () => {
    const s = build();
    s.setLock(SIDE, true);
    expect(s.isLocked(SIDE, 'resize')).toBe(true);
  });
});

describe('arrangeWorkspace — seams', () => {
  it('ignores a locked or hidden neighbor outside the workspace', () => {
    const store = build({ side: { size: { w: 250 } } });
    const detached: WorkspaceSeam = { before: SIDE, after: DOCK, axis: 'x', overshoot: 'hide' };
    const workspace = input(store, {
      roots: [SIDE, MAIN],
      seams: [SIDE_SEAM, detached],
      rects: new Map([...RECTS].filter(([id]) => id !== DOCK)),
    });
    store.setLock(DOCK, { resize: true });
    expect(arrangeWorkspace(workspace).affordances.map((aff) => aff.id)).toEqual([
      'workspace-seam-side-main',
    ]);

    store.setLock(DOCK, false);
    store.hideNode(DOCK);
    const { affordances, roots } = arrangeWorkspace(workspace);
    expect(affordances.map((aff) => aff.id)).toEqual(['workspace-seam-side-main']);
    expect(roots.get(SIDE)).toEqual({ state: 'placed', size: { w: 250 } });
    expect(canCommitWorkspaceReveal(workspace, detached, DOCK)).toBe(false);
  });

  it('holds a saved size within the root ceiling before either endpoint is measured', () => {
    const store = build({ side: { size: { w: 500 }, maxSize: { w: 300, h: 500 } } });
    const unmeasured = input(store, { rects: new Map() });
    expect(arrangeWorkspace(unmeasured).roots.get(SIDE)?.size).toEqual({ w: 300 });
  });

  it('refuses the armed hide as soon as the live seam receives a resize lock', () => {
    const store = new Store({ throttle: { notifyMs: 50 }, clock: new FakeClock() });
    for (const id of [SIDE, MAIN]) {
      store.registerNode(createNode({ kind: 'zone', id }));
      store.showNode(id);
    }
    store.flushNow();
    const workspace = input(store, { seams: [{ ...SIDE_SEAM, overshoot: 'hide' }] });
    const aff = arrangeWorkspace(workspace).affordances[0]!;
    dispatchWorkspaceSeam(workspace, drag(aff.id, 1_000));
    expect(aff.bury?.atMax).toBe(MAIN);
    expect(canCommitWorkspaceBury(workspace, aff.id, MAIN)).toBe(true);

    store.setLock(MAIN, { resize: true });
    expect(arrangeWorkspace(workspace).affordances[0]?.bury?.atMax).toBe(MAIN);
    expect(canCommitWorkspaceBury(workspace, aff.id, MAIN)).toBe(false);
  });

  it('puts a seam in the gap between two roots, over the extent they share', () => {
    const { affordances } = arrangeWorkspace(input(build()));
    expect(affordances).toHaveLength(1);
    const seam = affordances[0]!;
    expect(seam.id).toBe('workspace-seam-side-main');
    expect(seam.kind).toBe('resize-x');
    expect(seam.rect).toEqual({ x: 202, y: 0, z: 0, w: 4, h: 400 });
    expect(seam.affects).toEqual([SIDE, MAIN]);
    expect(seam.childId).toBe(SIDE);
  });

  it('uses different handles for different pairs with the same dashed spelling', () => {
    const store = new Store();
    const roots = ['left', 'main-top', 'left-main', 'top'].map(asNodeId);
    for (const id of roots) {
      store.registerNode(createNode({ kind: 'zone', id }));
      store.showNode(id);
    }
    const [first, second, third, fourth] = roots as [NodeId, NodeId, NodeId, NodeId];
    const seams: WorkspaceSeam[] = [
      { before: first, after: second, axis: 'x' },
      { before: third, after: fourth, axis: 'x' },
    ];
    const rects = new Map(
      roots.map((id, i) => [id, rect((i % 2) * 108, Math.floor(i / 2) * 120, 100, 100)]),
    );
    const workspace = input(store, { roots, seams, rects });
    const handles = arrangeWorkspace(workspace).affordances;
    expect(handles).toHaveLength(2);
    expect(handles[0]?.id).not.toBe(handles[1]?.id);
    dispatchWorkspaceSeam(workspace, drag(handles[1]!.id, 20));
    expect(store.getNode(third)?.hints?.size?.w).toBe(120);
    expect(store.getNode(first)?.hints?.size).toBeUndefined();
  });

  it('runs a y seam across the width the two roots share', () => {
    const { affordances } = arrangeWorkspace(
      input(build(), { seams: [{ before: MAIN, after: DOCK, axis: 'y', sizes: 'after' }] }),
    );
    expect(affordances[0]!.kind).toBe('resize-y');
    expect(affordances[0]!.rect).toEqual({ x: 208, y: 402, z: 0, w: 592, h: 4 });
    expect(affordances[0]!.childId).toBe(DOCK);
  });

  it('reports the range both roots allow, as the seam position', () => {
    const store = build({
      side: { minSize: { w: 120, h: 0 }, maxSize: { w: 500, h: 0 } },
      main: { minSize: { w: 300, h: 0 } },
    });
    const bounds = arrangeWorkspace(input(store)).affordances[0]!.bounds!;
    expect(bounds).toEqual({
      orientation: 'horizontal',
      valueNow: 200,
      valueMin: 120,
      // 792 of extent between them, less main's 300 floor, under side's 500 cap.
      valueMax: 492,
      atMin: false,
      atMax: false,
    });
  });

  it('measures a seam that sizes the root after it from the same end', () => {
    const store = build({ dock: { minSize: { w: 0, h: 60 } } });
    const bounds = arrangeWorkspace(
      input(store, { seams: [{ before: MAIN, after: DOCK, axis: 'y', sizes: 'after' }] }),
    ).affordances[0]!.bounds!;
    expect(bounds.valueNow).toBe(400);
    expect(bounds.valueMax).toBe(440);
  });

  it('draws no seam between roots that share no extent', () => {
    const { affordances } = arrangeWorkspace(
      input(build(), { seams: [{ before: SIDE, after: DOCK, axis: 'x' }] }),
    );
    expect(affordances).toEqual([]);
  });

  it('draws no seam for a root nothing has measured', () => {
    const rects = new Map(RECTS);
    rects.delete(MAIN);
    expect(arrangeWorkspace(input(build(), { rects })).affordances).toEqual([]);
  });
});

it('uses a stable shared center budget for saved pane sizes and seam ranges', () => {
  const store = build({ main: { minSize: { w: 200, h: 0 } } });
  const seams: WorkspaceSeam[] = [
    SIDE_SEAM,
    { before: MAIN, after: DOCK, axis: 'x', sizes: 'after', overshoot: 'hide' },
  ];
  const row = (left: number, center: number, right: number) =>
    new Map([
      [SIDE, rect(0, 0, left, 100)],
      [MAIN, rect(left, 0, center, 100)],
      [DOCK, rect(left + center, 0, right, 100)],
    ]);
  const first = input(store, { seams, rects: row(200, 400, 200) });
  store.setHints(SIDE, { size: { w: 350 } });
  const right = arrangeWorkspace(first).affordances.find(({ childId }) => childId === DOCK);
  expect(right?.bounds).toMatchObject({ valueNow: 250, valueMin: 200 });

  store.setHints(DOCK, { size: { w: 350 } });
  for (const workspace of [
    first,
    { ...first, seams: [...seams].reverse() },
    { ...first, rects: row(300, 200, 300) },
  ]) {
    const { roots } = arrangeWorkspace(workspace);
    expect(roots.get(SIDE)?.size?.w).toBe(300);
    expect(roots.get(DOCK)?.size?.w).toBe(300);
    expect(roots.get(MAIN)?.size).toBeUndefined();
  }
  expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(350);
  expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(350);
});

describe('roots sharing one flexible root', () => {
  const SEAMS: WorkspaceSeam[] = [
    SIDE_SEAM,
    { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' },
  ];
  const row = (left: number, center: number, right: number) =>
    new Map([
      [SIDE, rect(0, 0, left, 100)],
      [MAIN, rect(left, 0, center, 100)],
      [DOCK, rect(left + center, 0, right, 100)],
    ]);
  const widths = (workspace: WorkspaceInput) => {
    const { roots } = arrangeWorkspace(workspace);
    return [roots.get(SIDE)?.size?.w, roots.get(DOCK)?.size?.w];
  };

  it('splits what the center’s ceiling leaves over between them once', () => {
    const store = build({
      main: { maxSize: { w: 400, h: 100 } },
      side: { size: { w: 100 } },
      dock: { size: { w: 100 } },
    });
    const first = input(store, { seams: SEAMS, rects: row(200, 400, 200) });
    for (const workspace of [
      first,
      { ...first, seams: [...SEAMS].reverse() },
      { ...first, rects: row(100, 600, 100) },
    ]) {
      expect(widths(workspace)).toEqual([200, 200]);
    }
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(100);

    store.setHints(SIDE, { maxSize: { w: 150, h: 100 } });
    expect(widths(first)).toEqual([150, 250]);
  });

  it('lets a seam move while the center has room under its ceiling', () => {
    const store = build({
      main: { maxSize: { w: 450, h: 100 } },
      side: { size: { w: 100 } },
      dock: { size: { w: 100 } },
    });
    const stale = input(store, { seams: SEAMS, rects: row(250, 300, 250) });
    expect(widths(stale)).toEqual([175, 175]);
    expect(widths({ ...stale, rects: row(175, 450, 175) })).toEqual([175, 175]);

    store.setHints(SIDE, { size: { w: 250 } });
    store.setHints(DOCK, { size: { w: 250 } });
    dispatchWorkspaceSeam(stale, drag('workspace-seam-side-main', -50));
    dispatchWorkspaceSeam(stale, drag('workspace-seam-main-dock', 50));
    expect(widths(stale)).toEqual([200, 200]);
    dispatchWorkspaceSeam(stale, drag('workspace-seam-side-main', -100));
    expect(widths(stale)).toEqual([150, 200]);
  });

  it('holds the other sidebar still while a drag moves one that is scaled down', () => {
    const scaled = () =>
      build({
        main: { minSize: { w: 100, h: 0 } },
        side: { size: { w: 200 } },
        dock: { size: { w: 200, h: 90 } },
      });
    const seams = [{ ...SIDE_SEAM, overshoot: 'hide' as const }, SEAMS[1]!];
    const store = scaled();
    const workspace = input(store, { seams, rects: row(150, 100, 150) });
    expect(widths(workspace)).toEqual([150, 150]);
    const seam = arrangeWorkspace(workspace).affordances[0]!;
    const before = captureSeam(store, seam);
    const ends: unknown[] = [];
    store.events.on('transaction.end', (event) => ends.push(event));
    const written = new Set<NodeId>();
    dispatchWorkspaceSeam(workspace, drag(seam.id, -10), written);
    expect(widths(workspace)).toEqual([140, 150]);
    expect(store.truth.getNode(DOCK)?.hints?.size).toEqual({ w: 150, h: 90 });
    expect([...written].sort()).toEqual([DOCK, SIDE]);
    expect(ends).toHaveLength(1);

    // Hiding the pane gives both back what the gesture found.
    dispatchWorkspaceSeam(workspace, drag(seam.id, -500), written);
    const armed = arrangeWorkspace(workspace).affordances[0]!;
    expect(commitBury(store, armed, SIDE, before, undefined, written)).toBe(true);
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 200 });
    expect(store.truth.getNode(DOCK)?.hints?.size).toEqual({ w: 200, h: 90 });

    const locked = scaled();
    locked.setLock(DOCK, { resize: true });
    dispatchWorkspaceSeam(input(locked, { seams, rects: row(150, 100, 150) }), drag(seam.id, -10));
    expect(locked.truth.getNode(SIDE)?.hints?.size?.w).toBe(90);
    expect(locked.truth.getNode(DOCK)?.hints?.size?.w).toBe(200);
  });

  /** Both seam orders, against boxes measured before and after the sizes settled. */
  const settled = (store: Store, seams: WorkspaceSeam[], stale: Map<NodeId, Rect>, fresh = stale) =>
    [stale, fresh].flatMap((rects) =>
      [seams, [...seams].reverse()].map((order) =>
        input(store, { roots: [...rects.keys()], seams: order, rects }),
      ),
    );
  const widthOf = (workspace: WorkspaceInput) => {
    const { roots } = arrangeWorkspace(workspace);
    return (...ids: NodeId[]) => ids.map((id) => roots.get(id)?.size?.w);
  };

  it('holds a resize-locked sidebar at its saved size while the other can make room', () => {
    for (const i of [0, 1, 2, 3]) {
      const store = build({
        main: { minSize: { w: 100, h: 0 } },
        side: { size: { w: 200 } },
        dock: { size: { w: 200 } },
      });
      store.setLock(DOCK, { resize: true });
      const workspace = settled(store, SEAMS, row(150, 100, 150), row(100, 100, 200))[i]!;
      expect(widths(workspace)).toEqual([100, 200]);
      expect(store.withLocksSuspended(() => widths(workspace))).toEqual([100, 200]);
      dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', -10));
      expect(widths(workspace)).toEqual([90, 200]);
      expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(200);

      // Nothing is left to give but the locked one.
      store.setHints(MAIN, { minSize: { w: 250, h: 0 } });
      expect(widths(workspace)).toEqual([0, 150]);
    }
  });

  it('holds the other sidebar still while a drag moves one the ceiling widened', () => {
    for (const i of [0, 1, 2, 3]) {
      const store = build({
        main: { maxSize: { w: 450, h: 100 } },
        side: { size: { w: 100 } },
        dock: { size: { w: 100 } },
      });
      const workspace = settled(store, SEAMS, row(100, 600, 100), row(175, 450, 175))[i]!;
      const written = new Set<NodeId>();
      dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', 10), written);
      expect(widths(workspace)).toEqual([185, 175]);
      expect([...written].sort()).toEqual([DOCK, SIDE]);

      // A size over its own ceiling is not the sharing's doing.
      store.setHints(DOCK, { size: { w: 300 }, maxSize: { w: 200, h: 100 } });
      dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', 10));
      expect(widths(workspace)).toEqual([195, 200]);
      expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(300);
    }
  });

  it('gives a sidebar saved at nothing what the other has no room for', () => {
    const store = build({
      main: { maxSize: { w: 400, h: 100 } },
      side: { size: { w: 100 }, maxSize: { w: 150, h: 100 } },
      dock: { size: { w: 0 }, maxSize: { w: 300, h: 100 } },
    });
    for (const workspace of settled(store, SEAMS, row(100, 700, 0), row(150, 400, 250))) {
      expect(widths(workspace)).toEqual([150, 250]);
      const ranges = arrangeWorkspace(workspace).affordances.map(({ childId, bounds }) => [
        childId,
        bounds?.valueMin,
        bounds?.valueNow,
        bounds?.valueMax,
      ]);
      expect(ranges).toHaveLength(2);
      expect(ranges).toContainEqual([SIDE, 150, 150, 150]);
      expect(ranges).toContainEqual([DOCK, 350, 400, 400]);
    }
  });

  describe('with a sidebar beside two of them', () => {
    const LOW = asNodeId('low');
    const LOW_DOCK = asNodeId('low-dock');
    const TALL: WorkspaceSeam[] = [
      ...SEAMS,
      { before: SIDE, after: LOW, axis: 'x' },
      { before: LOW, after: LOW_DOCK, axis: 'x', sizes: 'after' },
    ];
    const tall = (hints: Partial<Record<string, NodeHints>>) => {
      const store = build(hints);
      for (const id of [LOW, LOW_DOCK]) {
        const own = hints[id];
        store.registerNode(
          createNode({
            kind: 'zone',
            id,
            container: { strategyId: 'strip', config: {} },
            ...(own ? { hints: own } : {}),
          }),
        );
        store.showNode(id);
      }
      return store;
    };
    const rows = (side: number, top: [number, number], low: [number, number?]) =>
      new Map([
        [SIDE, rect(0, 0, side, 200)],
        [MAIN, rect(side, 0, top[0], 100)],
        [DOCK, rect(side + top[0], 0, top[1], 100)],
        [LOW, rect(side, 100, low[0], 100)],
        ...(low[1] === undefined
          ? []
          : [[LOW_DOCK, rect(side + low[0], 100, low[1], 100)] as const]),
      ]);

    it('counts it at the width its other seam leaves it', () => {
      const store = tall({
        side: { size: { w: 100 } },
        main: { maxSize: { w: 100, h: 200 } },
        dock: { size: { w: 100 } },
        low: { minSize: { w: 200, h: 0 } },
      });
      const seams = TALL.slice(0, 3);
      for (const workspace of settled(
        store,
        seams,
        rows(100, [200, 100], [200]),
        rows(100, [100, 200], [200]),
      )) {
        expect(widthOf(workspace)(SIDE, DOCK)).toEqual([100, 200]);
      }
    });

    it.each([
      {
        name: 'raises two sidebars evenly by trading room in the row one shares',
        locked: false,
        expected: [150, 150, 50],
      },
      {
        name: 'raises only the sidebar whose rows all have room beside a locked one',
        locked: true,
        expected: [100, 200, 100],
      },
    ])('$name', ({ locked, expected }) => {
      const store = tall({
        side: { size: { w: 100 } },
        main: { maxSize: { w: 200, h: 200 } },
        dock: { size: { w: 100 } },
        low: { minSize: { w: 300, h: 0 } },
        'low-dock': { size: { w: 100 } },
      });
      if (locked) store.setLock(LOW_DOCK, { resize: true });
      for (const workspace of settled(
        store,
        TALL,
        rows(100, [300, 100], [300, 100]),
        rows(expected[0]!, [200, expected[1]!], [300, expected[2]!]),
      )) {
        expect(widthOf(workspace)(SIDE, DOCK, LOW_DOCK)).toEqual(expected);
        for (const { bounds } of arrangeWorkspace(workspace).affordances) {
          expect(bounds!.valueMin).toBeLessThanOrEqual(bounds!.valueNow!);
          expect(bounds!.valueMax).toBeGreaterThanOrEqual(bounds!.valueNow!);
        }
      }
    });

    it('raises none further than the row that needs it most', () => {
      const store = tall({
        side: { size: { w: 100 } },
        main: { maxSize: { w: 200, h: 200 } },
        dock: { size: { w: 100 } },
        low: { maxSize: { w: 100, h: 200 } },
        'low-dock': { size: { w: 100 } },
      });
      for (const workspace of settled(store, TALL, rows(100, [300, 100], [300, 100]))) {
        expect(widthOf(workspace)(SIDE, DOCK, LOW_DOCK)).toEqual([200, 100, 200]);
      }
    });

    it('keeps every row still while a drag in one makes room in the other', () => {
      for (const i of [0, 1]) {
        const store = tall({
          side: { size: { w: 200 } },
          main: { minSize: { w: 200, h: 0 } },
          dock: { size: { w: 200 } },
          low: { minSize: { w: 200, h: 0 } },
          'low-dock': { size: { w: 200 } },
        });
        const workspace = settled(store, TALL, rows(150, [200, 150], [200, 150]))[i]!;
        expect(widthOf(workspace)(SIDE, DOCK, LOW_DOCK)).toEqual([150, 150, 150]);
        dispatchWorkspaceSeam(workspace, drag('workspace-seam-main-dock', 30));
        expect(widthOf(workspace)(SIDE, DOCK, LOW_DOCK)).toEqual([150, 120, 150]);
      }
    });
  });

  it('charges roots stacked on one side for the widest of them', () => {
    const LOW = asNodeId('low');
    const store = build({ main: { minSize: { w: 200, h: 0 } }, side: { size: { w: 200 } } });
    store.registerNode(
      createNode({
        kind: 'zone',
        id: LOW,
        container: { strategyId: 'strip', config: {} },
        hints: { size: { w: 200 } },
      }),
    );
    store.showNode(LOW);
    const stacked = input(store, {
      roots: [SIDE, LOW, MAIN],
      seams: [SIDE_SEAM, { before: LOW, after: MAIN, axis: 'x' }],
      rects: new Map([
        [SIDE, rect(0, 0, 100, 50)],
        [LOW, rect(0, 50, 100, 50)],
        [MAIN, rect(100, 0, 300, 100)],
      ]),
    });
    const { roots, affordances } = arrangeWorkspace(stacked);
    expect(roots.get(SIDE)?.size?.w).toBe(200);
    expect(roots.get(LOW)?.size?.w).toBe(200);
    expect(affordances.map(({ bounds }) => bounds?.valueMax)).toEqual([200, 200]);

    // Roots on the other side still add.
    store.setHints(DOCK, { size: { w: 200 } });
    const both = arrangeWorkspace({
      ...stacked,
      roots: [SIDE, LOW, MAIN, DOCK],
      seams: [...stacked.seams, SEAMS[1]!],
      rects: new Map([...stacked.rects, [DOCK, rect(400, 0, 100, 100)]]),
    }).roots;
    expect([SIDE, LOW, DOCK].map((id) => both.get(id)?.size?.w)).toEqual([150, 150, 150]);
  });
});

describe('dispatchWorkspaceSeam', () => {
  it.each([
    { after: false, margin: 80, dockWidth: 150, victim: DOCK, width: 200 },
    { after: true, margin: 80, dockWidth: 150, victim: DOCK, width: 200 },
    { after: false, margin: 20, dockWidth: 180, victim: SIDE, width: 180 },
    { after: true, margin: 20, dockWidth: 180, victim: SIDE, width: 180 },
  ])(
    'budgets a $margin px margin when resizing $victim (sizes after: $after)',
    ({ after, margin, dockWidth, victim, width }) => {
      const store = build({
        side: { size: { w: 100 } },
        dock: { size: { w: dockWidth } },
        main: { minSize: { w: 200, h: 0 } },
      });
      const seams: WorkspaceSeam[] = [SIDE, DOCK].map((id) =>
        after
          ? { before: MAIN, after: id, axis: 'x', sizes: 'after' }
          : { before: id, after: MAIN, axis: 'x' },
      );
      const workspace = input(store, {
        seams,
        outside: new Map([[SIDE, after ? { left: margin } : { right: margin }]]),
        rects: new Map([
          [SIDE, rect(after ? 300 : 0, 0, 100, 100)],
          [DOCK, rect(after ? 400 - dockWidth : 0, 100, dockWidth, 100)],
          [MAIN, rect(after ? 0 : 180, 0, 220, 200)],
        ]),
      });
      const handle = arrangeWorkspace(workspace).affordances[victim === SIDE ? 0 : 1]!;
      dispatchWorkspaceSeam(workspace, drag(handle.id, after ? -100 : 100));
      expect(store.truth.getNode(victim)?.hints?.size?.w).toBe(width);
    },
  );

  it('restores a seam after a resize listener drains the next drag sample', () => {
    const store = build({ side: { size: { w: 100 } } });
    const workspace = input(store, {
      rects: new Map([
        [SIDE, rect(0, 0, 100, 100)],
        [MAIN, rect(100, 0, 400, 100)],
      ]),
    });
    const log = createDragLog();
    const write = (dx: number) =>
      dispatchWorkspaceSeam(
        workspace,
        drag('workspace-seam-side-main', dx),
        undefined,
        undefined,
        undefined,
        log,
      );
    let next = true;
    store.events.on('node.hintsChanged', () => {
      if (!next) return;
      next = false;
      write(10);
    });
    const size = () => store.truth.getNode(SIDE)?.hints?.size?.w;
    const history = new HistoryController<number | undefined>();
    history.push(size());
    store.subscribe(() => history.push(size()));
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(size()));
    history.beginTransaction();
    write(20);
    history.endTransaction(size());
    expect(size()).toBe(130);
    expect(history.undo()).toBe(100);
    expect(history.canUndo()).toBe(false);
    expect(undoDrag(store, undefined, log)).toBe(true);
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(100);
  });

  it.each([false, true])('discards rolled-back workspace drag writes (nested: %s)', (nested) => {
    const store = build({ side: { size: { w: 200 } } });
    const log = createDragLog();
    const written = new Set<NodeId>();
    const dispatch = () => {
      dispatchWorkspaceSeam(
        input(store),
        drag('workspace-seam-side-main', 20),
        written,
        undefined,
        undefined,
        log,
      );
      expect(written.has(SIDE)).toBe(true);
      throw new Error('rollback');
    };
    const verifyRollback = () => {
      expect(() => store.transact(dispatch)).toThrow('rollback');
      expect(written.size).toBe(0);
    };
    if (nested) store.transact(verifyRollback);
    else verifyRollback();
    store.setHints(SIDE, { size: { w: 220 } });
    expect(undoDrag(store, undefined, log)).toBe(true);
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(220);
  });

  it.each([false, true])(
    'keeps the same proportional split when an independent row joins (reverse: %s)',
    (reverse) => {
      const store = build({
        side: { size: { w: 100 } },
        main: { maxSize: { w: 200, h: 0 } },
        dock: { size: { w: 100 } },
      });
      const extra = asNodeId('extra');
      const center = asNodeId('center');
      for (const [id, hints] of [
        [extra, { size: { w: 0 } }],
        [center, { maxSize: { w: 350, h: 0 } }],
      ] as const) {
        store.registerNode(createNode({ id, hints }));
        store.showNode(id);
      }
      const seams = [SIDE_SEAM, { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' }] as const;
      const both = [...seams, { before: extra, after: center, axis: 'x' } as const];
      const workspace = input(store, {
        roots: [SIDE, MAIN, DOCK, extra, center],
        rects: new Map([
          [SIDE, rect(0, 0, 100, 100)],
          [MAIN, rect(100, 0, 300, 100)],
          [DOCK, rect(400, 0, 100, 100)],
          [extra, rect(0, 100, 0, 100)],
          [center, rect(0, 100, 400, 100)],
        ]),
      });
      const widths = (seams: readonly WorkspaceSeam[]) => {
        const { roots } = arrangeWorkspace({ ...workspace, seams });
        return [roots.get(SIDE)?.size?.w, roots.get(DOCK)?.size?.w];
      };
      expect(widths(seams)).toEqual([150, 150]);
      expect(widths(reverse ? both.reverse() : both)).toEqual([150, 150]);
    },
  );

  it.each([false, true])(
    'grows roots saved above zero before using a zero-saved root (shared: %s)',
    (shared) => {
      const store = build({
        side: { size: { w: 0 }, minSize: { w: 100, h: 0 } },
        main: { maxSize: { w: 200, h: 0 } },
        dock: { size: { w: 100 }, maxSize: { w: 300, h: 0 } },
      });
      const lower = asNodeId('lower');
      if (shared) {
        store.registerNode(createNode({ id: lower, hints: { maxSize: { w: 200, h: 0 } } }));
        store.showNode(lower);
      }
      const workspace = input(store, {
        roots: [SIDE, MAIN, DOCK, lower],
        seams: [
          SIDE_SEAM,
          { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' },
          ...(shared
            ? [
                { before: SIDE, after: lower, axis: 'x' } as const,
                { before: lower, after: DOCK, axis: 'x', sizes: 'after' } as const,
              ]
            : []),
        ],
        rects: new Map([
          [SIDE, rect(0, 0, 100, 200)],
          [MAIN, rect(100, 0, 300, 100)],
          [DOCK, rect(400, 0, 100, 200)],
          [lower, rect(100, 100, 300, 100)],
        ]),
      });
      const { roots } = arrangeWorkspace(workspace);
      expect(roots.get(SIDE)?.size?.w).toBe(100);
      expect(roots.get(DOCK)?.size?.w).toBe(200);
    },
  );

  it.each(['x', 'y'] as const)('matches stacked tracks by margin boxes on %s', (axis) => {
    const key = axis === 'x' ? 'w' : 'h';
    const box = (at: number, across: number, extent: number, cross: number) =>
      axis === 'x' ? rect(at, across, extent, cross) : rect(across, at, cross, extent);
    const leading = axis === 'x' ? 'left' : 'top';
    const trailing = axis === 'x' ? 'right' : 'bottom';
    const seams = [SIDE, DOCK].map((after) => ({
      before: MAIN,
      after,
      axis,
      sizes: 'after' as const,
    }));
    for (const [position, max] of [
      [276, 0],
      [300, 100],
      [400, 100],
    ] as const) {
      const store = build({
        main: { minSize: { w: axis === 'x' ? 300 : 0, h: axis === 'y' ? 300 : 0 } },
        side: { size: { [key]: 0 } },
      });
      const workspace = input(store, {
        seams,
        rects: new Map([
          [MAIN, box(0, 0, 300, 200)],
          [SIDE, box(position, 0, 0, 100)],
          [DOCK, box(300, 100, 100, 100)],
        ]),
      });
      const handle = arrangeWorkspace(workspace).affordances[0]!;
      dispatchWorkspaceSeam(workspace, drag(handle.id, -100, -100));
      expect(store.truth.getNode(SIDE)?.hints?.size?.[key]).toBe(max);
    }

    for (const content of [0, 50]) {
      const store = build({
        main: { maxSize: { w: axis === 'x' ? 250 : 500, h: axis === 'y' ? 250 : 500 } },
        side: { size: { [key]: content } },
        dock: { size: { [key]: 50 } },
      });
      const workspace = input(store, {
        seams,
        rects: new Map([
          [MAIN, box(0, 0, 300, 200)],
          [SIDE, box(450 - content, 0, content, 100)],
          [DOCK, box(300, 100, 50, 100)],
        ]),
        outside: new Map([
          [SIDE, { [leading]: 150 - content }],
          [DOCK, { [trailing]: 100 }],
        ]),
      });
      expect(arrangeWorkspace(workspace).roots.get(DOCK)?.size?.[key]).toBe(100);
    }
  });

  it.each(['x', 'y'] as const)(
    'charges staggered tracks separately when sizing after on %s',
    (axis) => {
      const key = axis === 'x' ? 'w' : 'h';
      const box = (at: number, across: number, extent: number, cross: number) =>
        axis === 'x' ? rect(at, across, extent, cross) : rect(across, at, cross, extent);
      const store = build({
        main: { minSize: { w: axis === 'x' ? 300 : 0, h: axis === 'y' ? 300 : 0 } },
        side: { size: { [key]: 80 } },
        dock: { size: { [key]: 120 } },
      });
      const workspace = input(store, {
        seams: [SIDE, DOCK].map((after) => ({ before: MAIN, after, axis, sizes: 'after' })),
        rects: new Map([
          [MAIN, box(0, 0, 300, 200)],
          [SIDE, box(300, 0, 80, 100)],
          [DOCK, box(380, 100, 120, 100)],
        ]),
      });
      for (const handle of arrangeWorkspace(workspace).affordances)
        dispatchWorkspaceSeam(workspace, drag(handle.id, -40, -40));
      expect(store.truth.getNode(SIDE)?.hints?.size?.[key]).toBe(80);
      expect(store.truth.getNode(DOCK)?.hints?.size?.[key]).toBe(120);
    },
  );

  it.each([false, true])(
    'keeps the floor-safe pinned seam and its hide action (reverse: %s)',
    (reverse) => {
      const store = build({
        side: { size: { w: 200 } },
        main: { maxSize: { w: 250, h: 0 } },
        dock: { minSize: { w: 270, h: 0 } },
      });
      const lower = { ...SIDE_SEAM, after: DOCK, overshoot: 'hide' } as const;
      const workspace = input(store, {
        seams: reverse ? [lower, SIDE_SEAM] : [SIDE_SEAM, lower],
        rects: new Map([
          [SIDE, rect(0, 0, 200, 200)],
          [MAIN, rect(200, 0, 200, 100)],
          [DOCK, rect(200, 100, 200, 100)],
        ]),
      });
      const handles = arrangeWorkspace(workspace).affordances;
      expect(handles).toHaveLength(2);
      const handle = handles.find(({ id }) => id === 'workspace-seam-side-dock')!;
      expect(handle.bury?.atMax).toBe(DOCK);
      expect(canCommitWorkspaceBury(workspace, handle.id, DOCK)).toBe(true);
      dispatchWorkspaceSeam(workspace, drag(handle.id, -30));
      expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(200);
      expect(arrangeWorkspace(workspace).roots.get(SIDE)?.size?.w).toBe(130);
    },
  );

  it.each(['overshoot', 'target'])(
    'uses the first declaration when a duplicate changes the %s',
    (change) => {
      const store = build({ side: { size: { w: 200 }, minSize: { w: 100, h: 0 } } });
      const first: WorkspaceSeam =
        change === 'target' ? { ...SIDE_SEAM, overshoot: 'hide' } : SIDE_SEAM;
      const duplicate: WorkspaceSeam =
        change === 'target' ? { ...first, sizes: 'after' } : { ...first, overshoot: 'hide' };
      const workspace = input(store, { seams: [first, duplicate] });
      const handles = arrangeWorkspace(workspace).affordances;
      expect(handles).toHaveLength(1);
      const id = handles[0]!.id;
      dispatchWorkspaceSeam(workspace, drag(id, -500));
      expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(100);
      expect(store.truth.getNode(MAIN)?.hints?.size?.w).toBeUndefined();
      expect(arrangeWorkspace(workspace).affordances[0]?.bury?.atMin).toBe(
        change === 'target' ? SIDE : undefined,
      );
      expect(canCommitWorkspaceBury(workspace, id, SIDE)).toBe(change === 'target');
      store.hideNode(SIDE);
      expect(arrangeWorkspace(workspace).affordances).toHaveLength(change === 'target' ? 1 : 0);
      expect(canCommitWorkspaceReveal(workspace, first, SIDE)).toBe(change === 'target');
      expect(canCommitWorkspaceReveal(workspace, duplicate, SIDE)).toBe(false);
    },
  );

  it('keeps filling after the hidden neighbor unregisters', () => {
    const store = build({ side: { size: { w: 260 } } });
    const neighbor = store.truth.getNode(MAIN)!;
    const workspace = input(store);
    store.hideNode(MAIN);
    expect(arrangeWorkspace(workspace).roots.get(SIDE)?.fill).toEqual({ w: true });
    store.unregisterNode(MAIN);
    expect(arrangeWorkspace(workspace).roots.get(SIDE)?.fill).toEqual({ w: true });
    store.registerNode(createNode({ id: neighbor.id }));
    store.showNode(MAIN);
    expect(arrangeWorkspace(workspace).roots.get(SIDE)).toEqual({
      state: 'placed',
      size: { w: 260 },
    });
  });

  it.each([false, true])(
    'checks every row lock when revealing a shared sidebar (reverse: %s)',
    (reverse) => {
      const store = build({ side: { size: { w: 100 } } });
      const upper = { ...SIDE_SEAM, overshoot: 'hide' as const };
      const lower = { ...upper, after: DOCK };
      const workspace = input(store, {
        seams: reverse ? [lower, upper] : [upper, lower],
        rects: new Map([
          [MAIN, rect(0, 0, 400, 100)],
          [DOCK, rect(0, 100, 400, 100)],
        ]),
      });
      store.hideNode(SIDE);
      expect(arrangeWorkspace(workspace).affordances).toHaveLength(1);
      for (const locked of [MAIN, DOCK]) {
        store.setLock(locked, { resize: true });
        expect(arrangeWorkspace(workspace).affordances).toHaveLength(0);
        expect(canCommitWorkspaceReveal(workspace, locked === MAIN ? lower : upper, SIDE)).toBe(
          false,
        );
        store.setLock(locked, {});
      }
    },
  );

  it('releases a held sidebar on cancel even if it acquired a resize lock', () => {
    const store = build({
      main: { minSize: { w: 100, h: 0 } },
      side: { size: { w: 200 } },
      dock: { size: { w: 200 } },
    });
    const workspace = input(store, {
      seams: [SIDE_SEAM, { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' }],
      rects: new Map([
        [SIDE, rect(0, 0, 150, 100)],
        [MAIN, rect(150, 0, 100, 100)],
        [DOCK, rect(250, 0, 150, 100)],
      ]),
    });
    const log = createDragLog();
    dispatchWorkspaceSeam(
      workspace,
      drag('workspace-seam-side-main', -20),
      undefined,
      undefined,
      undefined,
      log,
    );
    expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(150);
    store.setLock(DOCK, { resize: true });
    expect(undoDrag(store, undefined, log)).toBe(true);
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(200);
    expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(200);
  });

  it.each(['target', 'axis'])('refuses a write when the guard changes the seam %s', (change) => {
    const store = build();
    const seams = [SIDE_SEAM];
    const workspace = input(store, {
      seams,
      rects: new Map([
        [SIDE, rect(0, 0, 200, 200)],
        [MAIN, rect(200, 0, 200, 200)],
      ]),
    });
    if (change === 'axis') workspace.rects = new Map(RECTS);
    const written = new Set<NodeId>();
    const handle = arrangeWorkspace(workspace).affordances[0];
    dispatchWorkspaceSeam(
      workspace,
      drag(handle?.id ?? 'workspace-seam-side-main', 30, 30),
      written,
      (live) => {
        expect(live).toBeDefined();
        seams[0] = { ...SIDE_SEAM, sizes: 'after' };
        if (change === 'axis') {
          seams[0] = { ...SIDE_SEAM, axis: 'y' };
          workspace.rects = new Map([
            [SIDE, rect(0, 0, 200, 200)],
            [MAIN, rect(0, 200, 200, 200)],
          ]);
        }
        return true;
      },
    );
    expect(written.size).toBe(0);
  });

  it('leaves one flexible center’s minimum available across two unmeasured sidebar writes', () => {
    const store = build({ main: { minSize: { w: 200, h: 0 } } });
    const workspace = input(store, {
      seams: [SIDE_SEAM, { before: MAIN, after: DOCK, axis: 'x', sizes: 'after' }],
      rects: new Map([
        [SIDE, rect(0, 0, 200, 100)],
        [MAIN, rect(200, 0, 400, 100)],
        [DOCK, rect(600, 0, 200, 100)],
      ]),
    });
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', 150));
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-main-dock', -150));
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', 50));
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(350);
    expect(store.truth.getNode(DOCK)?.hints?.size?.w).toBe(250);
  });

  it.each([0, 30])('acknowledges a workspace resize only after settlement (%s)', (dx) => {
    const store = build();
    const workspace = input(store);
    const notify = vi.fn();
    const log = createDragLog();
    const dispatch = () =>
      dispatchWorkspaceSeam(
        workspace,
        drag('workspace-seam-side-main', dx),
        undefined,
        undefined,
        notify,
        log,
      );
    expect(() =>
      store.transact(() => {
        dispatch();
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    expect(notify).not.toHaveBeenCalled();
    expect(log[dragResized].size).toBe(0);
    store.transact(() => {
      dispatch();
      expect(notify).not.toHaveBeenCalled();
    });
    expect(notify).toHaveBeenCalledOnce();
    expect([...log[dragResized]]).toEqual(dx ? [SIDE] : []);
  });

  it('honors a resize lock acquired during the dispatch guard', () => {
    const store = build();
    const written = new Set<NodeId>();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 30), written, () => {
      store.setLock(MAIN, { resize: true });
      return true;
    });
    expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
    expect(written.size).toBe(0);
  });

  it('honors a zero ceiling on the sized pane', () => {
    const store = build({ side: { maxSize: { w: 0, h: 0 } } });
    const workspace = input(store);
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', -20));
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 0 });
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', 20));
    expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 0 });
  });

  it.each([
    [{ main: { minSize: { w: 642, h: 0 } } }, 1, 150],
    [{ side: { minSize: { w: 250, h: 0 } } }, -1, 250],
  ])(
    'holds when the measured pane is past its limit and the drag moves away',
    (hints, delta, boundary) => {
      const store = build(hints);
      const workspace = input(store);
      dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', delta));
      expect(store.truth.getNode(SIDE)?.hints?.size).toBeUndefined();
      dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', -delta));
      expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: boundary });
    },
  );

  it('writes the dragged size to the root the seam sizes', () => {
    const store = build();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 240 });
    expect(store.getNode(MAIN)?.hints?.size).toBeUndefined();
  });

  it('accumulates across moves made before anything is measured again', () => {
    const store = build();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(280);
  });

  it("accumulates inside a throttled store's publish window", () => {
    const store = new Store({ throttle: { notifyMs: 16 } });
    for (const id of [SIDE, MAIN]) {
      store.registerNode(
        createNode({ kind: 'zone', id, container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(id);
    }
    store.flushNow();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(280);
  });

  it('stops at the floor of the root it sizes', () => {
    const store = build({ side: { minSize: { w: 120, h: 0 } } });
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', -500));
    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(120);
  });

  it('stops at the floor of the root across the seam', () => {
    const store = build({ main: { minSize: { w: 300, h: 0 } } });
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 900));
    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(492);
  });

  it('ignores stale measurements when either root has been removed', () => {
    const store = build();
    store.unregisterNode(SIDE);
    expect(arrangeWorkspace(input(store)).affordances).toEqual([]);
    expect(() =>
      dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40)),
    ).not.toThrow();
    expect(store.getNode(MAIN)?.hints?.size).toBeUndefined();
  });

  it('does not write a size when the two measured roots cannot fit their floors', () => {
    const store = build({ side: { minSize: { w: 120, h: 0 } } });
    const rects = new Map([
      [SIDE, rect(0, 0, 60, 100)],
      [MAIN, rect(68, 0, 40, 100)],
    ]);
    const workspace = input(store, { rects, seams: [{ ...SIDE_SEAM, sizes: 'after' }] });
    expect(arrangeWorkspace(workspace).affordances).toEqual([]);
    dispatchWorkspaceSeam(workspace, drag('workspace-seam-side-main', 40));
    expect(store.getNode(MAIN)?.hints?.size).toBeUndefined();
  });

  it('sizes the root after the seam when told to, against the drag', () => {
    const store = build();
    const seams: WorkspaceSeam[] = [{ before: MAIN, after: DOCK, axis: 'y', sizes: 'after' }];
    dispatchWorkspaceSeam(input(store, { seams }), drag('workspace-seam-main-dock', 0, -30));
    expect(store.getNode(DOCK)?.hints?.size).toEqual({ h: 130 });
  });

  it('keeps the other axis of a size it already holds', () => {
    const store = build({ side: { size: { w: 200, h: 320 } } });
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 10));
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 210, h: 320 });
  });

  it('ignores a NaN delta and an affordance it does not own', () => {
    const store = build();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', Number.NaN));
    dispatchWorkspaceSeam(input(store), drag('gutter-0', 40));
    expect(store.getNode(SIDE)?.hints?.size).toBeUndefined();
  });

  it('writes nothing while a root is zoomed', () => {
    const store = build();
    dispatchWorkspaceSeam(input(store, { zoom: MAIN }), drag('workspace-seam-side-main', 40));
    expect(store.getNode(SIDE)?.hints?.size).toBeUndefined();
  });
});

describe('arrangeWorkspace — sizes', () => {
  it('hands back the axis a seam sizes, and no other', () => {
    const store = build({ side: { size: { w: 260, h: 320 } } });
    const { roots } = arrangeWorkspace(input(store));
    expect(roots.get(SIDE)).toEqual({ state: 'placed', size: { w: 260 } });
    expect(roots.get(MAIN)).toEqual({ state: 'placed' });
  });

  it('holds a stored size to the room there is, without rewriting it', () => {
    const store = build({
      side: { size: { w: 700 } },
      main: { minSize: { w: 300, h: 0 } },
    });
    const layout = arrangeWorkspace(input(store));
    expect(layout.roots.get(SIDE)?.size).toEqual({ w: 492 });
    expect(layout.affordances[0]!.bounds!.atMax).toBe(true);
    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(700);
  });

  it('keeps a root dragged down to nothing at nothing', () => {
    const store = build();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', -500));
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 0 });
    expect(arrangeWorkspace(input(store)).roots.get(SIDE)?.size).toEqual({ w: 0 });
  });

  it('ignores a size that is not a finite number', () => {
    const store = build({ side: { size: { w: Number.NaN } } });
    expect(arrangeWorkspace(input(store)).roots.get(SIDE)).toEqual({ state: 'placed' });
  });

  it('round-trips a dragged size through a snapshot', () => {
    const store = build();
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    const restored = deserialize(JSON.parse(JSON.stringify(serialize(store))));
    expect(arrangeWorkspace(input(restored)).roots.get(SIDE)?.size).toEqual({ w: 240 });
  });
});

describe('arrangeWorkspace — hiding a root', () => {
  const HIDE: WorkspaceSeam = { ...SIDE_SEAM, overshoot: 'hide' };

  it('declares no bury unless the seam asks for one', () => {
    expect(arrangeWorkspace(input(build())).affordances[0]!.bury).toBeUndefined();
  });

  it('names the root at each end of the range as what an overshoot hides', () => {
    const { affordances } = arrangeWorkspace(input(build(), { seams: [HIDE] }));
    expect(affordances[0]!.bury).toEqual({
      atMin: SIDE,
      atMax: MAIN,
      threshold: 24,
      action: 'hide',
    });
  });

  it('leaves a hide-locked root out of the bury', () => {
    const store = build();
    store.setLock(MAIN, { hide: true });
    const { affordances } = arrangeWorkspace(input(store, { seams: [HIDE] }));
    expect(affordances[0]!.bury).toEqual({ atMin: SIDE, threshold: 24, action: 'hide' });
  });

  it('does not bury a root at the opposite root’s ceiling', () => {
    const store = build({
      side: { maxSize: { w: 220, h: 0 } },
      main: { minSize: { w: 80, h: 0 } },
    });
    const affordance = arrangeWorkspace(input(store, { seams: [HIDE] })).affordances[0];
    expect(affordance?.bounds?.valueMax).toBe(220);
    expect(affordance?.bury?.atMax).toBeUndefined();
  });

  it('offers what suspended locks allow a drag, and withdraws it after', () => {
    const store = build();
    store.setLock(MAIN, { resize: true, hide: true });
    const workspace = input(store, { seams: [HIDE] });
    const offered = () => arrangeWorkspace(workspace).affordances;
    const width = () => store.truth.getNode(SIDE)?.hints?.size?.w;
    expect(offered()).toEqual([]);
    store.withLocksSuspended(() => {
      const seam = offered()[0]!;
      expect(seam.bury).toMatchObject({ atMin: SIDE, atMax: MAIN });
      dispatchWorkspaceSeam(workspace, drag(seam.id, 10));
    });
    expect(width()).toBe(210);
    expect(offered()).toEqual([]);

    store.hideNode(SIDE);
    expect(offered()).toEqual([]);
    store.withLocksSuspended(() => expect(offered()[0]?.reveal?.id).toBe(SIDE));
    expect(offered()).toEqual([]);
  });

  it('keeps a reveal handle off the edge of a resize-locked root', () => {
    const store = build();
    store.hideNode(SIDE);
    store.setLock(MAIN, { resize: true });
    expect(arrangeWorkspace(input(store, { seams: [HIDE] })).affordances).toEqual([]);
  });

  it('rejects a stale reveal when another seam sizing the same root becomes locked', () => {
    const store = build();
    store.hideNode(MAIN);
    const workspace = input(store, {
      seams: [HIDE, { before: SIDE, after: DOCK, axis: 'x' }],
      rects: new Map([...RECTS, [DOCK, rect(208, 200, 592, 200)]]),
    });
    expect(canCommitWorkspaceReveal(workspace, HIDE, MAIN)).toBe(true);
    store.setLock(DOCK, { resize: true });
    expect(canCommitWorkspaceReveal(workspace, HIDE, MAIN)).toBe(false);
  });

  it('can reveal beside a locked neighbor that no longer shares the resized axis', () => {
    const store = build();
    store.hideNode(MAIN);
    store.setLock(DOCK, { resize: true });
    const workspace = input(store, {
      seams: [HIDE, { before: SIDE, after: DOCK, axis: 'x' }],
    });

    expect(arrangeWorkspace(workspace).affordances[0]?.reveal?.id).toBe(MAIN);
    expect(canCommitWorkspaceReveal(workspace, HIDE, MAIN)).toBe(true);
  });

  it('uses the next reveal anchor when a clip hides the first handle', () => {
    const store = build();
    store.hideNode(SIDE);
    const dockSeam = { ...HIDE, after: DOCK };
    const workspace = input(store, {
      seams: [HIDE, dockSeam],
      rects: new Map([
        [MAIN, rect(0, 0, 800, 200)],
        [DOCK, rect(0, 208, 800, 192)],
      ]),
      clips: new Map([[MAIN, rect(0, 0, 0, 200)]]),
    });
    const handles = arrangeWorkspace(workspace).affordances;
    expect(handles).toHaveLength(1);
    expect(handles[0]).toMatchObject({ meta: dockSeam, reveal: { id: SIDE } });
    expect(canCommitWorkspaceReveal(workspace, HIDE, SIDE)).toBe(false);
    expect(canCommitWorkspaceReveal(workspace, dockSeam, SIDE)).toBe(true);
  });

  it.each([false, true])(
    'can reopen a zero-width pane after remeasurement with clips=%s',
    (withClips) => {
      const store = build({ side: { minSize: { w: 0, h: 0 }, size: { w: 0 } } });
      const rects = new Map([
        [SIDE, rect(0, 0, 0, 400)],
        [MAIN, rect(0, 0, 800, 400)],
      ]);
      const workspace = input(store, {
        seams: [HIDE],
        rects,
        ...(withClips ? { clips: rects } : {}),
      });

      const handle = arrangeWorkspace(workspace).affordances[0]!;
      expect(handle.id).toBe('workspace-seam-side-main');
      if (withClips) expect(workspaceAffordanceClip(workspace, HIDE)?.w).toBe(800);
      expect(canCommitWorkspaceBury(workspace, handle.id, SIDE)).toBe(true);
      dispatchWorkspaceSeam(workspace, drag(handle.id, 45));
      expect(store.truth.getNode(SIDE)?.hints?.size).toEqual({ w: 45 });
    },
  );

  it.each(['x', 'y'] as const)('splits an edge between the hidden roots it opens on %s', (axis) => {
    const turned = (x: number, y: number, w: number, h: number) =>
      axis === 'x' ? rect(x, y, w, h) : rect(y, x, h, w);
    const store = build();
    const seams = [SIDE, DOCK].map(
      (before): WorkspaceSeam => ({ before, after: MAIN, axis, overshoot: 'hide' }),
    );
    // `main` is cut to its middle 300 of 400.
    const workspace = input(store, {
      seams,
      rects: new Map([
        [SIDE, turned(0, 0, 200, 200)],
        [DOCK, turned(0, 200, 200, 200)],
        [MAIN, turned(200, 0, 600, 400)],
      ]),
      clips: new Map([[MAIN, turned(200, 50, 600, 300)]]),
    });
    const handles = () =>
      arrangeWorkspace(workspace).affordances.flatMap(({ reveal, rect }) =>
        reveal ? [[reveal.id, rect]] : [],
      );
    store.hideNode(SIDE);
    expect(handles()).toEqual([[SIDE, turned(200, 50, 4, 300)]]);

    store.hideNode(DOCK);
    expect(handles()).toEqual([
      [SIDE, turned(200, 50, 4, 150)],
      [DOCK, turned(200, 200, 4, 150)],
    ]);
    // A padded hit area is cut to the same slice.
    expect(workspaceAffordanceClip(workspace, seams[0]!, SIDE)).toMatchObject(
      axis === 'x' ? { y: 50, h: 150 } : { x: 50, w: 150 },
    );
    expect(workspaceAffordanceClip(workspace, seams[1]!, DOCK)).toMatchObject(
      axis === 'x' ? { y: 200, h: 150 } : { x: 200, w: 150 },
    );
    expect(canCommitWorkspaceReveal(workspace, seams[0]!, SIDE)).toBe(true);
    expect(canCommitWorkspaceReveal(workspace, seams[1]!, DOCK)).toBe(true);

    store.showNode(SIDE);
    expect(handles()).toEqual([[DOCK, turned(200, 50, 4, 300)]]);
    store.hideNode(SIDE);
    store.setLock(SIDE, { resize: true });
    expect(handles()).toEqual([[DOCK, turned(200, 50, 4, 300)]]);
  });

  it('gives no share of an edge to a root that opens from another', () => {
    const store = build();
    store.hideNode(SIDE);
    store.hideNode(DOCK);
    const elsewhere = asNodeId('elsewhere');
    store.registerNode(createNode({ kind: 'zone', id: elsewhere }));
    store.showNode(elsewhere);
    const opens = (before: NodeId, after: NodeId): WorkspaceSeam => ({
      before,
      after,
      axis: 'x',
      overshoot: 'hide',
    });
    const workspace = input(store, {
      roots: [SIDE, DOCK, MAIN, elsewhere],
      seams: [opens(DOCK, elsewhere), opens(DOCK, MAIN), opens(SIDE, MAIN)],
      rects: new Map([
        [MAIN, rect(200, 0, 600, 400)],
        [elsewhere, rect(200, 408, 600, 100)],
      ]),
    });
    const { affordances } = arrangeWorkspace(workspace);
    expect(affordances.map(({ reveal, rect }) => [reveal?.id, rect.y, rect.h])).toEqual([
      [DOCK, 408, 100],
      [SIDE, 0, 400],
    ]);
  });

  it('keeps an oversized reveal handle inside the anchor rail', () => {
    const store = build();
    store.hideNode(MAIN);
    const layout = arrangeWorkspace(
      input(store, {
        seams: [HIDE],
        rects: new Map([[SIDE, rect(25, 0, 12, 90)]]),
        seamSize: 20,
      }),
    );
    expect(layout.affordances[0]?.rect).toEqual(rect(25, 0, 12, 90));
  });

  it('rejects a stale reveal after its visible anchor goes into a hidden dwell', () => {
    const store = new Store({ throttle: { dwell: { lifecycle: 50 } }, clock: new FakeClock() });
    for (const id of [SIDE, MAIN]) {
      store.registerNode(createNode({ kind: 'zone', id }));
      store.showNode(id);
    }
    store.hideNode(MAIN);
    store.flushNow();
    const workspace = input(store, { seams: [HIDE] });
    expect(canCommitWorkspaceReveal(workspace, HIDE, MAIN)).toBe(true);
    store.hideNode(SIDE);
    expect(store.getNode(SIDE)?.lifecycle.state).toBe('visible');
    expect(canCommitWorkspaceReveal(workspace, HIDE, MAIN)).toBe(false);
  });

  it('reports a hidden root and swaps its seam for a handle on its neighbor', () => {
    const store = build();
    store.hideNode(SIDE);
    const rects = new Map<NodeId, Rect>([
      [MAIN, rect(0, 0, 800, 400)],
      [DOCK, rect(0, 408, 800, 100)],
    ]);
    const layout = arrangeWorkspace(input(store, { seams: [HIDE], rects }));
    expect(layout.roots.get(SIDE)).toEqual({ state: 'hidden' });
    expect(layout.affordances).toHaveLength(1);
    const handle = layout.affordances[0]!;
    expect(handle.id).toBe('workspace-reveal-side');
    expect(handle.rect).toEqual({ x: 0, y: 0, z: 0, w: 4, h: 400 });
    expect(handle.reveal).toEqual({ id: SIDE, threshold: 24, direction: 1 });
  });

  it.each(['x', 'y'] as const)('drops the held reveal when its anchor clips away on %s', (axis) => {
    const store = build();
    store.hideNode(SIDE);
    const seam = { ...HIDE, axis };
    const rects = new Map<NodeId, Rect>([[MAIN, rect(10, 10, 100, 100)]]);
    const workspace = input(store, { seams: [seam], rects });
    expect(canCommitWorkspaceReveal(workspace, seam, SIDE)).toBe(true);

    rects.set(MAIN, rect(10, 10, axis === 'x' ? 0 : 100, axis === 'y' ? 0 : 100));
    expect(arrangeWorkspace(workspace).affordances).toEqual([]);
    expect(canCommitWorkspaceReveal(workspace, seam, SIDE)).toBe(false);
  });

  it('opens a root hidden after its neighbor back from the far edge', () => {
    const store = build();
    store.hideNode(DOCK);
    const rects = new Map<NodeId, Rect>([[MAIN, rect(208, 0, 592, 508)]]);
    const seams: WorkspaceSeam[] = [
      { before: MAIN, after: DOCK, axis: 'y', sizes: 'after', overshoot: 'hide' },
    ];
    const handle = arrangeWorkspace(input(store, { seams, rects })).affordances[0]!;
    expect(handle.rect).toEqual({ x: 208, y: 504, z: 0, w: 592, h: 4 });
    expect(handle.reveal?.direction).toBe(-1);
  });

  it('offers no handle for a hidden root whose seam does not hide', () => {
    const store = build();
    store.hideNode(SIDE);
    expect(arrangeWorkspace(input(store)).affordances).toEqual([]);
  });

  it.each(['before', 'after'] as const)('arms a hide at a fixed %s workspace extent', (sizes) => {
    const store = build({
      side: { minSize: { w: 200, h: 0 }, maxSize: { w: 200, h: 0 } },
      main: { minSize: { w: 100, h: 0 } },
    });
    const after = sizes === 'after';
    const rects = new Map([
      [SIDE, rect(after ? 600 : 0, 0, 200, 100)],
      [MAIN, rect(after ? 0 : 200, 0, 600, 100)],
    ]);
    const seam = after ? { ...HIDE, before: MAIN, after: SIDE, sizes } : HIDE;
    const workspace = input(store, { rects, seams: [seam] });
    const handle = () => arrangeWorkspace(workspace).affordances[0]!;
    expect(handle().bounds).toMatchObject({ atMin: true, atMax: true });
    const delta = after ? 30 : -30;
    expect(
      trackBury({
        bury: handle().bury!,
        ...handle().bounds!,
        delta,
        overshoot: 0,
        canDestroy: () => true,
      }),
    ).toMatchObject({ armed: true, candidateId: SIDE });
    expect(canCommitWorkspaceBury(workspace, handle().id, SIDE)).toBe(true);

    rects.set(MAIN, rect(after ? 0 : 200, 0, 100, 100));
    if (after) rects.set(SIDE, rect(100, 0, 200, 100));
    expect(handle().bury).toBeUndefined();
    store.setLock(MAIN, { hide: true });
    expect(handle().bury).toBeUndefined();
    expect(canCommitWorkspaceBury(workspace, handle().id, SIDE)).toBe(false);
  });

  it('a committed hide puts back the size the gesture found', () => {
    const store = build({ side: { size: { w: 240 }, minSize: { w: 120, h: 0 } } });
    const seam = arrangeWorkspace(input(store, { seams: [HIDE] })).affordances[0]!;
    const before = captureSeam(store, seam);
    dispatchWorkspaceSeam(input(store, { seams: [HIDE] }), drag(seam.id, -500));
    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(120);
    store.setHints(SIDE, { size: { w: 120, h: 95 } });
    commitBury(store, seam, SIDE, before);
    expect(store.getNode(SIDE)?.lifecycle.state).toBe('hidden');
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 240, h: 95 });
  });

  it('refuses an armed hide after a live size change moves the root off its floor', () => {
    const store = build({ side: { size: { w: 240 }, minSize: { w: 120, h: 0 } } });
    const workspace = input(store, { seams: [HIDE] });
    const seam = arrangeWorkspace(workspace).affordances[0]!;
    dispatchWorkspaceSeam(workspace, drag(seam.id, -500));
    expect(canCommitWorkspaceBury(workspace, seam.id, SIDE)).toBe(true);

    store.setHints(SIDE, { size: { w: 200 } });
    expect(canCommitWorkspaceBury(workspace, seam.id, SIDE)).toBe(false);
  });

  it('a committed hide clears a size the gesture was first to write', () => {
    const store = build();
    const seam = arrangeWorkspace(input(store, { seams: [HIDE] })).affordances[0]!;
    const before = captureSeam(store, seam);
    dispatchWorkspaceSeam(input(store, { seams: [HIDE] }), drag(seam.id, -500));
    commitBury(store, seam, SIDE, before);
    expect(store.getNode(SIDE)?.hints?.size).toBeUndefined();
  });

  it('a committed reveal shows the root again', () => {
    const store = build();
    store.hideNode(SIDE);
    const rects = new Map<NodeId, Rect>([[MAIN, rect(0, 0, 800, 400)]]);
    const handle = arrangeWorkspace(input(store, { seams: [HIDE], rects })).affordances[0]!;
    commitReveal(store, handle);
    expect(store.getNode(SIDE)?.lifecycle.state).toBe('visible');
  });
});

describe('arrangeWorkspace — a sized root whose neighbor is hidden', () => {
  const sizedSide = () => {
    const store = build();
    store.setHints(SIDE, { size: { w: 260 } });
    return store;
  };

  it('releases the stored size and says the root has the room to itself', () => {
    const store = sizedSide();
    store.hideNode(MAIN);
    const rects = new Map<NodeId, Rect>([[SIDE, rect(0, 0, 260, 400)]]);
    expect(arrangeWorkspace(input(store, { rects })).roots.get(SIDE)).toEqual({
      state: 'placed',
      fill: { w: true },
    });
  });

  it('keeps a survivor filled after its hidden neighbor is destroyed', () => {
    const store = sizedSide();
    store.hideNode(MAIN);
    const rects = new Map<NodeId, Rect>([[SIDE, rect(0, 0, 260, 400)]]);
    const workspace = input(store, { rects });
    store.truth.getNode(MAIN)?.lifecycle.send('destroy');
    expect(arrangeWorkspace(workspace).roots.get(MAIN)?.state).toBe('hidden');
    expect(arrangeWorkspace(workspace).roots.get(SIDE)).toEqual({
      state: 'placed',
      fill: { w: true },
    });
  });

  it('leaves the stored size in the store for when the neighbor is shown', () => {
    const store = sizedSide();
    store.hideNode(MAIN);
    arrangeWorkspace(input(store));
    expect(store.getNode(SIDE)?.hints?.size).toEqual({ w: 260 });
    store.showNode(MAIN);
    expect(arrangeWorkspace(input(store)).roots.get(SIDE)).toEqual({
      state: 'placed',
      size: { w: 260 },
    });
  });

  it('keeps the size on an axis another seam still sizes', () => {
    const store = build();
    store.setHints(DOCK, { size: { w: 300, h: 140 } });
    store.hideNode(SIDE);
    const seams: WorkspaceSeam[] = [
      { before: SIDE, after: DOCK, axis: 'x', sizes: 'after' },
      { before: MAIN, after: DOCK, axis: 'y', sizes: 'after' },
    ];
    expect(arrangeWorkspace(input(store, { seams })).roots.get(DOCK)).toEqual({
      state: 'placed',
      size: { h: 140 },
      fill: { w: true },
    });
  });

  it.each([true, false])('fills when the other seam has no measured overlap (%s)', (flip) => {
    const store = build();
    store.setHints(MAIN, { size: { w: 300 } });
    store.hideNode(SIDE);
    const seams: WorkspaceSeam[] = [
      { ...SIDE_SEAM, sizes: 'after' },
      { before: MAIN, after: DOCK, axis: 'x' },
    ];
    if (flip) seams.reverse();
    expect(arrangeWorkspace(input(store, { seams })).roots.get(MAIN)).toEqual({
      state: 'placed',
      fill: { w: true },
    });
  });

  it('holds the stored size when one neighbor is hidden and another awaits measurement', () => {
    const store = sizedSide();
    store.hideNode(MAIN);
    const seams = [SIDE_SEAM, { before: SIDE, after: DOCK, axis: 'x' }] as const;
    const rects = new Map<NodeId, Rect>([[SIDE, rect(0, 0, 260, 400)]]);
    const layout = arrangeWorkspace(input(store, { rects, seams }));
    expect(layout.roots.get(SIDE)).toEqual({ state: 'placed', size: { w: 260 } });
    expect(layout.affordances).toEqual([]);
  });

  it.each([80, 0])('keeps its floor when the adjacent root has %ipx of visible width', (width) => {
    const store = build({
      [SIDE]: { size: { w: 240 }, minSize: { w: 200, h: 0 } },
      [MAIN]: { minSize: { w: 200, h: 0 } },
    });
    const rects = new Map([
      [SIDE, rect(0, 0, 240, 400)],
      [MAIN, rect(240, 0, width, 400)],
    ]);
    const layout = arrangeWorkspace(input(store, { rects, seams: [SIDE_SEAM] }));
    expect(layout.affordances).toEqual([]);
    expect(layout.roots.get(SIDE)?.size?.w).toBe(200);
    expect(store.truth.getNode(SIDE)?.hints?.size?.w).toBe(240);
  });

  it('leaves the remaining seam draggable when a locked root no longer overlaps it', () => {
    const store = build();
    store.setLock(DOCK, { resize: true });
    const seams = [SIDE_SEAM, { before: SIDE, after: DOCK, axis: 'x' }] as const;
    const ctx = input(store, { seams });
    const [seam] = arrangeWorkspace(ctx).affordances;
    expect(seam).toBeDefined();
    dispatchWorkspaceSeam(ctx, { kind: 'drag', affordanceId: seam!.id, payload: { dx: 30 } });
    expect(store.getNode(SIDE)?.hints?.size?.w).toBe(230);
  });

  it('keeps the stored size while the neighbor is only unmeasured', () => {
    const rects = new Map<NodeId, Rect>([[SIDE, rect(0, 0, 260, 400)]]);
    expect(arrangeWorkspace(input(sizedSide(), { rects })).roots.get(SIDE)?.size).toEqual({
      w: 260,
    });
  });
});

describe('arrangeWorkspace — a zoom stored on the root', () => {
  it('zooms the root whose hints.zoom is set, with no zoom passed', () => {
    const store = build({ [MAIN]: { zoom: true } });
    const layout = arrangeWorkspace(input(store));
    expect(layout.roots.get(MAIN)?.state).toBe('zoomed');
    expect(layout.roots.get(SIDE)?.state).toBe('withheld');
  });

  it('survives a snapshot', () => {
    const store = build();
    store.setHints(MAIN, { zoom: true });
    const restored = deserialize(serialize(store));
    expect(arrangeWorkspace(input(restored)).roots.get(MAIN)?.state).toBe('zoomed');
  });

  it('gives way to a zoom passed in, null included', () => {
    const store = build({ [MAIN]: { zoom: true } });
    expect(arrangeWorkspace(input(store, { zoom: SIDE })).roots.get(SIDE)?.state).toBe('zoomed');
    expect(arrangeWorkspace(input(store, { zoom: null })).roots.get(MAIN)?.state).toBe('placed');
  });

  it('takes the first root in order when two ask', () => {
    const store = build({ [MAIN]: { zoom: true }, [DOCK]: { zoom: true } });
    expect(arrangeWorkspace(input(store)).roots.get(MAIN)?.state).toBe('zoomed');
  });

  it('skips a hidden root that asks, for the next one that does', () => {
    const store = build({ [MAIN]: { zoom: true }, [DOCK]: { zoom: true } });
    store.hideNode(MAIN);
    expect(arrangeWorkspace(input(store)).roots.get(DOCK)?.state).toBe('zoomed');
  });

  it('stops a seam drag like a passed zoom does', () => {
    const store = build({ [MAIN]: { zoom: true } });
    dispatchWorkspaceSeam(input(store), drag('workspace-seam-side-main', 40));
    expect(store.getNode(SIDE)?.hints?.size).toBeUndefined();
  });
});

describe('arrangeWorkspace — zoom', () => {
  it('fills the workspace with one root and withholds the rest', () => {
    const layout = arrangeWorkspace(input(build(), { zoom: MAIN }));
    expect(layout.roots.get(MAIN)).toEqual({ state: 'zoomed' });
    expect(layout.roots.get(SIDE)).toEqual({ state: 'withheld' });
    expect(layout.roots.get(DOCK)).toEqual({ state: 'withheld' });
    expect(layout.affordances).toEqual([]);
  });

  it('leaves a hidden root hidden under a zoom', () => {
    const store = build();
    store.hideNode(DOCK);
    expect(arrangeWorkspace(input(store, { zoom: MAIN })).roots.get(DOCK)).toEqual({
      state: 'hidden',
    });
  });

  it('ignores a zoom naming a hidden root or one outside the workspace', () => {
    const store = build();
    store.hideNode(MAIN);
    expect(arrangeWorkspace(input(store, { zoom: MAIN })).roots.get(SIDE)?.state).toBe('placed');
    expect(
      arrangeWorkspace(input(build(), { zoom: asNodeId('nobody') })).roots.get(SIDE)?.state,
    ).toBe('placed');
  });
});
