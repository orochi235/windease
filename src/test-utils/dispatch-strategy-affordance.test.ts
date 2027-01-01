import { expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { InvariantViolationError } from '../errors.js';
import { APPLY_ATOMIC_PLACEMENT, REQUIRES_UNLOCKED_MOVE } from '../layout/placement-proposal.js';
import { type Pass, warp } from '../layout/warp.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId } from '../node.js';
import { Store } from '../store/index.js';
import { dispatchStrategyAffordance } from './dispatch-strategy-affordance.js';

function fixture() {
  const store = new Store();
  const root = asNodeId('root');
  const left = asNodeId('left');
  const right = asNodeId('right');
  store.registerNode(createNode({ id: root, container: { strategyId: 'fixture', config: {} } }));
  for (const id of [left, right]) {
    store.registerNode(createNode({ id, parentId: root, placement: { size: { w: 100 } } }));
  }
  const dispatch = (
    dispatchAffordance: NonNullable<LayoutStrategy<void>['dispatchAffordance']>,
    { affects, pass }: { affects?: string[]; pass?: Pass } = {},
  ) => {
    const strategy: LayoutStrategy<void> = {
      name: 'fixture',
      layout: () => ({
        placements: new Map([
          [left, { x: 0, y: 0, z: 0, w: 100, h: 50 }],
          [right, { x: 100, y: 0, z: 0, w: 100, h: 50 }],
        ]),
        affordances: [affordance],
      }),
      dispatchAffordance,
    };
    const affordance = {
      id: 'resize',
      kind: 'resize-x',
      rect: { x: 100, y: 0, z: 0, w: 4, h: 50 },
      ...(affects ? { affects } : {}),
    } as const;
    const rendered = pass ? warp(strategy, [pass]) : strategy;
    dispatchStrategyAffordance(rendered, {
      event: { affordanceId: 'resize', kind: 'drag', payload: { dx: 20, dy: 0 } },
      affordance,
      parentId: root,
      store,
      container: { w: 200, h: 50 },
      items: [{ id: left }, { id: right }],
      options: {},
    });
  };
  const seam = () => [
    { id: left, patch: { size: { w: 120 } } },
    { id: right, patch: { size: { w: 80 } } },
  ];
  return { store, root, left, right, dispatch, seam };
}

it.each(['real', 'spy'] as const)('dispatches with initialized state on a %s store', (kind) => {
  const { store, root } = fixture();
  const seed = { offset: 100 };
  const initialState = vi.fn(() => seed);
  const layout = vi.fn<LayoutStrategy<typeof seed>['layout']>(() => ({
    placements: new Map(),
    affordances: [],
  }));
  const dispatchAffordance = vi.fn<NonNullable<LayoutStrategy<typeof seed>['dispatchAffordance']>>(
    () => [],
  );
  const strategy = { name: 'fixture', initialState, layout, dispatchAffordance };
  dispatchStrategyAffordance(strategy, {
    event: { affordanceId: 'resize', kind: 'drag', payload: { dx: 20, dy: 0 } },
    affordance: { id: 'resize', kind: 'resize-x', rect: { x: 0, y: 0, z: 0, w: 4, h: 50 } },
    parentId: root,
    store: kind === 'real' ? store : ({ patchPlacement: vi.fn() } as unknown as Store),
    container: { w: 200, h: 50 },
    items: [],
    options: {},
  });
  expect(dispatchAffordance.mock.calls[0]?.[0].state).toBe(seed);
  expect(initialState).toHaveBeenCalledTimes(1);
  if (kind === 'real') expect(layout.mock.calls[0]?.[0].state).toBe(seed);
});

it('leaves both panes untouched when a direct seam patch is locked', () => {
  const { store, left, right, dispatch, seam } = fixture();
  store.setLock(right, { resize: true });

  expect(() => dispatch(seam)).not.toThrow();

  expect(store.getPlacement(left)).toEqual({ size: { w: 100 } });
  expect(store.getPlacement(right)).toEqual({ size: { w: 100 } });
});

it('rejects a paired resize when either proposal no longer belongs to the parent', () => {
  const { store, left, right, dispatch, seam } = fixture();
  const elsewhere = asNodeId('elsewhere');
  store.registerNode(
    createNode({ id: elsewhere, container: { strategyId: 'fixture', config: {} } }),
  );
  store.moveNode(left, elsewhere);
  store.setLock(left, { resize: true });

  dispatch(seam);

  expect(store.getPlacement(left)).toEqual({ size: { w: 100 } });
  expect(store.getPlacement(right)).toEqual({ size: { w: 100 } });
});

it('respects the move lock on position-only proposals', () => {
  const { store, left, dispatch } = fixture();
  store.setLock(left, { move: true });

  dispatch(() =>
    Object.assign([{ id: left, patch: { x: 5, y: 10 } }], {
      [REQUIRES_UNLOCKED_MOVE]: left,
    }),
  );

  expect(store.getPlacement(left)).toEqual({ size: { w: 100 } });
});

it('keeps both validated seam writes when the first placement observer locks the second pane', () => {
  const { store, left, right, dispatch, seam } = fixture();
  let observed: unknown;
  store.events.on('node.placementChanged', ({ id }) => {
    if (id !== left) return;
    observed = store.getPlacement(right);
    store.setLock(right, { resize: true });
  });

  dispatch(seam);

  expect(store.getPlacement(left)).toEqual({ size: { w: 120 } });
  expect(store.getPlacement(right)).toEqual({ size: { w: 80 } });
  expect(store.isLocked(right, 'resize')).toBe(true);
  expect(observed).toEqual({ size: { w: 80 } });
});

it('publishes one placement change per pane for proposals in the same dispatch', () => {
  const { store, left, dispatch } = fixture();
  const observed: unknown[] = [];
  store.events.on('node.placementChanged', ({ id }) => observed.push(store.getPlacement(id)));

  dispatch(() => [
    { id: left, patch: { size: { w: 120 }, x: 5 } },
    { id: left, patch: { x: 10 } },
  ]);

  expect(observed).toEqual([{ size: { w: 120 }, x: 10 }]);
});

it('applies the remaining holds after a reorder observer removes a pane', () => {
  const { store, root, left, right, dispatch, seam } = fixture();
  store.events.on('node.reordered', () => {
    if (store.truth.getNode(left)) store.unregisterNode(left);
  });

  dispatch(() =>
    Object.assign(seam(), {
      [APPLY_ATOMIC_PLACEMENT]: (write: () => void) => {
        store.setChildOrder(root, [right, left]);
        write();
      },
    }),
  );

  expect(store.truth.getNode(left)).toBeUndefined();
  expect(store.getPlacement(right)).toEqual({ size: { w: 80 } });
});

it('does not apply geometry collected from a pane replaced inside an atomic write', () => {
  const { store, root, left, right, dispatch, seam } = fixture();
  store.events.on('node.reordered', () => {
    store.unregisterNode(left);
    store.registerNode(createNode({ id: left, parentId: root, placement: { size: { w: 240 } } }));
  });

  dispatch(() =>
    Object.assign(seam(), {
      [APPLY_ATOMIC_PLACEMENT]: (write: () => void) => {
        store.setChildOrder(root, [right, left]);
        write();
      },
    }),
  );

  expect(store.getPlacement(left)).toEqual({ size: { w: 240 } });
  expect(store.getPlacement(right)).toEqual({ size: { w: 80 } });
});

it('refuses before calling the strategy under the parent arrange lock', () => {
  const { store, root, left, dispatch, seam } = fixture();
  store.setLock(root, { arrange: true });
  const hook = vi.fn(seam);
  dispatch(hook);
  expect(hook).not.toHaveBeenCalled();
  expect(store.getPlacement(left).size).toEqual({ w: 100 });
});

it('rolls back config when a proposed resize is refused outside the affects list', () => {
  const { store, root, right, dispatch, seam } = fixture();
  store.setLock(right, { resize: true });
  const listener = vi.fn();
  store.events.on('container.configChanged', listener);

  expect(() =>
    dispatch(({ store: live, parentId }) => {
      live.updateContainerConfig(parentId, { gap: 10 });
      return seam();
    }),
  ).not.toThrow();

  expect(store.getContainerView(root)?.config).toEqual({});
  expect(listener).not.toHaveBeenCalled();
});

it('rolls back a dispatch config write if a later placement fails', () => {
  const { store, root, left, dispatch } = fixture();
  const listener = vi.fn();
  store.events.on('container.configChanged', listener);
  expect(() =>
    dispatch(({ store: live, parentId }) => {
      live.updateContainerConfig(parentId, { gap: 10 });
      const untyped: Record<string, unknown> = { pinned: 0 };
      return [{ id: left, patch: untyped }];
    }),
  ).toThrow(InvariantViolationError);
  expect(store.getContainerView(root)?.config).toEqual({});
  expect(store.getPlacement(left).size).toEqual({ w: 100 });
  expect(listener).not.toHaveBeenCalled();
});

it('applies a size hold to a locked pane when it preserves rendered geometry', () => {
  const { store, left, right, dispatch } = fixture();
  store.patchPlacement(right, { size: undefined });
  store.setLock(right, { resize: true });
  dispatch(() => [
    { id: left, patch: { size: { w: 120 } } },
    { id: right, patch: { size: { w: 100 } } },
  ]);
  expect(store.getPlacement(left).size).toEqual({ w: 120 });
  expect(store.getPlacement(right).size).toEqual({ w: 100 });
});

it('blocks the seam before a hook can change tracks affecting a resize-locked pane', () => {
  const { store, right, root, dispatch } = fixture();
  store.setLock(right, { resize: true });
  const hook = vi.fn(() => store.updateContainerConfig(root, { gap: 10 }));
  dispatch(hook, { affects: [right] });
  expect(hook).not.toHaveBeenCalled();
  expect(store.getContainerView(root)?.config).toEqual({});
});

it('checks the parent arrange lock again after the hook returns', () => {
  const { store, root, dispatch, seam, left, right } = fixture();
  dispatch(() => {
    store.setLock(root, { arrange: true });
    return seam();
  });
  expect(store.isLocked(root, 'arrange')).toBe(false);
  expect(store.getPlacement(left).size).toEqual({ w: 100 });
  expect(store.getPlacement(right).size).toEqual({ w: 100 });
});

it('checks a locked size hold against the strategy geometry before warp', () => {
  const { store, right, dispatch } = fixture();
  store.patchPlacement(right, { size: undefined });
  store.setLock(right, { resize: true });
  dispatch(() => [{ id: right, patch: { size: { w: 100 } } }], {
    pass: {
      name: 'widen',
      moves: true,
      invert: ({ x, y }) => ({ x: x / 2, y }),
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
  });
  expect(store.getPlacement(right).size).toEqual({ w: 100 });
});

it('drops the patches of a strategy the hook replaced', () => {
  const { store, root, left, right, dispatch, seam } = fixture();
  dispatch(() => {
    store.setStrategy(root, 'grid');
    return seam();
  });
  expect(store.truth.getNode(root)?.container?.strategyId).toBe('grid');
  expect(store.getPlacement(left).size).toEqual({ w: 100 });
  expect(store.getPlacement(right).size).toEqual({ w: 100 });
});

it('drops patches laid out for an order the hook changed', () => {
  const { store, root, left, right, dispatch, seam } = fixture();
  dispatch(() => {
    store.setChildOrder(root, [right, left]);
    return seam();
  });
  expect(store.getPlacement(left).size).toEqual({ w: 100 });
  expect(store.getPlacement(right).size).toEqual({ w: 100 });
});

it('applies the patches of a hook that also writes its config', () => {
  const { store, root, left, right, dispatch, seam } = fixture();
  dispatch(() => {
    store.updateContainerConfig(root, { gap: 10 });
    return seam();
  });
  expect(store.getContainerView(root)?.config).toEqual({ gap: 10 });
  expect(store.getPlacement(left).size).toEqual({ w: 120 });
  expect(store.getPlacement(right).size).toEqual({ w: 80 });
});

it('applies a size hold to a pane the hook itself locks', () => {
  const { store, left, right, dispatch } = fixture();
  store.patchPlacement(right, { size: undefined });
  dispatch(() => {
    store.setLock(right, { resize: true });
    return [
      { id: left, patch: { size: { w: 120 } } },
      { id: right, patch: { size: { w: 100 } } },
    ];
  });
  expect(store.getPlacement(left).size).toEqual({ w: 120 });
  expect(store.getPlacement(right).size).toEqual({ w: 100 });
});
