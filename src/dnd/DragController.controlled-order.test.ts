import { describe, expect, it, vi } from 'vitest';
import { applyDrop } from '../drag-engine/commit/apply.js';
import { DragEngine } from '../drag-engine/index.js';
import {
  asNodeId,
  ContainerHost,
  createNode,
  gridStrategy,
  type LayoutStrategy,
  Store,
  stackStrategy,
  storeOrderCommit,
} from '../index.js';
import { applyMove } from '../move.js';
import type { NodeId } from '../node.js';
import { coreOf } from '../store/core.js';
import { DragController } from './DragController.js';

function makeFakeElement(x: number, y: number, w: number, h: number): Element {
  return {
    getBoundingClientRect: () => ({
      left: x,
      top: y,
      right: x + w,
      bottom: y + h,
      width: w,
      height: h,
      x,
      y,
      toJSON: () => ({}),
    }),
    setAttribute() {},
    removeAttribute() {},
    parentElement: null,
  } as unknown as Element;
}

const Z1 = asNodeId('z1');
const Z2 = asNodeId('z2');

/** `z1` holds a, b, c; `z2` is empty. */
function buildStore(): Store {
  const s = new Store();
  for (const z of [Z1, Z2]) {
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'stack', config: {} }, id: z }),
    );
  }
  for (const c of ['a', 'b', 'c']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: asNodeId(c), parentId: Z1 }));
  }
  return s;
}

/** Drag `sourceId` onto `targetId` at `insertIndex` and drop. */
async function dropOnto(
  c: DragController,
  sourceId: string,
  targetId: typeof Z1,
  insertIndex?: number,
): Promise<void> {
  c.tryBegin(asNodeId(sourceId));
  c.registerDropTarget(targetId, makeFakeElement(0, 0, 100, 100), {
    getInsertionIndex: () => insertIndex,
  });
  c.updateHoverByPoint(50, 50);
  await new Promise((r) => setTimeout(r, 20));
  c.drop();
}

const orderOf = (s: Store, id: typeof Z1) => s.getContainerView(id)?.childOrder;

describe('controlled child order', () => {
  it('runs a store-writing commit in the hover trial, and the preview shows what it wrote', () => {
    const s = buildStore();
    for (const id of [Z1, 'a', 'b', 'c']) s.showNode(asNodeId(id));
    const engine = new DragEngine(s);
    // Reverses the order the drop proposed, so the preview can tell who wrote it.
    const commit = vi.fn((order: NodeId[]) => s.setChildOrder(Z1, [...order].reverse()));
    engine.registerOrderControl(Z1, storeOrderCommit(commit));
    engine.addDropTarget(Z1, {
      bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
    });
    engine.tryBegin(asNodeId('c'));
    engine.updateHoverByPoint(50, 50);

    expect(commit).toHaveBeenCalled();
    expect(engine.previewOutcome?.reader.getNode(Z1)?.container?.childOrder).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(engine.state()?.hover).toMatchObject({ insertIndex: 2, insertOrder: ['b', 'a', 'c'] });
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
    engine.drop();
    expect(orderOf(s, Z1)).toEqual(['b', 'a', 'c']);
  });

  it('refreshes external order inputs on registration and on release', () => {
    const s = buildStore();
    for (const id of [Z1, 'a', 'b', 'c']) s.showNode(asNodeId(id));
    const engine = new DragEngine(s);
    const notify = vi.fn();
    engine.subscribe(notify);
    let reversed = true;
    const commit = storeOrderCommit((order) =>
      s.setChildOrder(Z1, reversed ? [...order].reverse() : order),
    );
    const off = engine.registerOrderControl(Z1, commit);
    engine.addDropTarget(Z1, {
      bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
    });
    expect(engine.tryBegin(asNodeId('c'))).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.previewOutcome?.reader.getNode(Z1)?.container?.childOrder).toEqual([
      'b',
      'a',
      'c',
    ]);

    reversed = false;
    notify.mockClear();
    engine.registerOrderControl(Z1, commit);
    off();
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledOnce();
    expect(engine.previewOutcome?.reader.getNode(Z1)?.container?.childOrder).toEqual([
      'c',
      'a',
      'b',
    ]);

    reversed = true;
    engine.drop();
    expect(orderOf(s, Z1)).toEqual(['b', 'a', 'c']);
  });

  it('asks the target about the order a store-writing commit leaves', () => {
    const s = buildStore();
    for (const id of [Z1, 'a', 'b', 'c']) s.showNode(asNodeId(id));
    const engine = new DragEngine(s);
    let reversed = true;
    engine.registerOrderControl(
      Z1,
      storeOrderCommit((order) => s.setChildOrder(Z1, reversed ? [...order].reverse() : order)),
    );
    engine.addDropTarget(Z1, {
      bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
      acceptPolicy: ({ items }) => items[0]?.id === 'c',
    });
    const drag = () => {
      engine.tryBegin(asNodeId('c'));
      engine.updateHoverByPoint(50, 50);
      return engine.state()?.hover?.accepted;
    };
    expect(drag()).toBe(false);
    engine.drop();
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
    reversed = false;
    expect(drag()).toBe(true);
    // The commit starts writing another order between the hover and the release.
    reversed = true;
    engine.drop();
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
    expect(engine.state()).toBeNull();
  });

  it.each([
    ['proposed', 'c', false],
    ['committed', 'b', true],
  ] as const)(
    'asks a policy about the committed order, not the proposed one (%s)',
    (_, first, accepted) => {
      const s = buildStore();
      const engine = new DragEngine(s);
      const commit = vi.fn((order: NodeId[]) => s.setChildOrder(Z1, [...order].reverse()));
      engine.registerOrderControl(Z1, storeOrderCommit(commit));
      engine.addDropTarget(Z1, {
        bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
        getDropIntent: () => ({ kind: 'insert', index: 0 }),
        acceptPolicy: ({ items }) => items[0]?.id === first,
      });
      for (const id of ['a', 'b', 'c']) s.showNode(asNodeId(id));
      engine.tryBegin(asNodeId('c'));
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(accepted);
      engine.drop();
      expect(orderOf(s, Z1)).toEqual(accepted ? ['b', 'a', 'c'] : ['a', 'b', 'c']);
    },
  );

  it('refuses a cross-parent transfer when its store-writing owner leaves it in place', () => {
    const s = buildStore();
    const engine = new DragEngine(s);
    const moved = asNodeId('b');
    engine.registerOrderControl(
      Z2,
      storeOrderCommit(() => {}),
    );
    engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
    expect(engine.tryBegin(moved)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(false);
    engine.drop({ x: 50, y: 50 });
    expect(s.truth.getParent(moved)?.id).toBe(Z1);
  });

  it('rolls back a mixed transfer cancelled by its store owner on the final write', () => {
    const s = buildStore();
    const engine = new DragEngine(s);
    const from = vi.fn();
    const moved = asNodeId('b');
    engine.registerOrderControl(Z1, from);
    engine.registerOrderControl(
      Z2,
      storeOrderCommit(() => {
        s.moveNode(moved, Z2);
        if (!coreOf(s).trial) engine.cancel();
      }),
    );
    engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
    expect(engine.tryBegin(moved)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    engine.drop();
    expect(s.truth.getParent(moved)?.id).toBe(Z1);
    expect(from).not.toHaveBeenCalled();
  });

  it('previews what a store-writing destination commits beside a source its host orders', () => {
    const s = buildStore();
    for (const id of ['x', 'y']) s.registerNode(createNode({ id: asNodeId(id), parentId: Z2 }));
    const engine = new DragEngine(s);
    const moved = asNodeId('b');
    const from = vi.fn();
    const to = vi.fn((order: NodeId[]) => {
      s.moveNode(moved, Z2);
      s.setChildOrder(Z2, order.reverse());
      [...order].reverse().forEach((id, col) => {
        s.patchPlacement(id, { cell: { col, row: 0 } });
      });
    });
    engine.registerOrderControl(Z1, from);
    engine.registerOrderControl(Z2, storeOrderCommit(to));
    engine.addDropTarget(Z2, {
      bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
    });
    engine.tryBegin(moved);
    engine.updateHoverByPoint(50, 50);
    expect(from).not.toHaveBeenCalled();

    const cells = (tree: Pick<Store, 'getNode'>) =>
      tree
        .getNode(Z2)
        ?.container?.childOrder.map((id) => [id, tree.getNode(id)?.membership?.placement.cell]);
    const preview = engine.previewOutcome;
    const shown = preview && cells(preview.reader);
    engine.drop();
    expect(from).toHaveBeenCalledExactlyOnceWith(
      ['a', 'c'],
      expect.objectContaining({ toOrder: ['y', 'x', 'b'], cell: { col: 0, row: 0 } }),
    );
    expect(to).toHaveBeenLastCalledWith(
      ['y', 'x', 'b'],
      expect.objectContaining({ toOrder: ['b', 'x', 'y'], insertIndex: 0 }),
    );
    expect(shown).toEqual(cells(s.truth));
    expect(shown?.map(([id]) => id)).toEqual(['y', 'x', 'b']);
  });

  it('previews the bare move when a store-writing commit leaves the pane for its host to move', () => {
    const s = buildStore();
    const engine = new DragEngine(s);
    const from = vi.fn(() => s.setContainerState(Z1, { left: true }));
    const to = vi.fn();
    engine.registerOrderControl(Z1, storeOrderCommit(from));
    engine.registerOrderControl(Z2, to);
    const acceptPolicy = () =>
      (s.truth.getContainerState(Z1) as { left?: boolean } | undefined)?.left === true;
    engine.addDropTarget(Z2, {
      bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
      acceptPolicy,
    });
    engine.tryBegin(asNodeId('b'));
    engine.updateHoverByPoint(50, 50);
    expect(engine.previewOutcome?.reader.getNode(Z2)?.container?.childOrder).toEqual(['b']);
    expect(to).not.toHaveBeenCalled();
    from.mockClear();
    engine.drop();
    expect(to).toHaveBeenCalledTimes(1);
    expect(s.getContainerState(Z1)).toEqual({ left: true });
  });

  it.each(['unchanged', 'color', 'cell'])(
    'settles the source order after a %s placement update',
    (edit) => {
      const s = buildStore();
      const overflow = asNodeId('overflow');
      const moved = asNodeId('b');
      s.registerNode(createNode({ id: overflow, container: { strategyId: 'strip', config: {} } }));
      const engine = new DragEngine(s);
      const source = vi.fn();
      engine.registerOrderControl(Z1, source);
      engine.registerOrderControl(
        Z2,
        storeOrderCommit(() => s.moveNode(moved, overflow)),
      );
      engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
      engine.tryBegin(moved);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(true);
      s.events.on('node.moved', ({ id }) => {
        if (id !== moved) return;
        if (edit === 'color') s.patchPlacement(id, { color: 'blue' });
        if (edit === 'cell') s.patchPlacement(id, { cell: { col: 1, row: 2 } });
      });
      engine.drop();
      expect(s.getParent(moved)?.id).toBe(overflow);
      if (edit === 'cell') {
        expect(source).not.toHaveBeenCalled();
        return;
      }
      expect(source).toHaveBeenCalledWith(
        expect.any(Array),
        expect.objectContaining({
          fromParentId: Z1,
          toParentId: overflow,
          toOrder: [moved],
          insertIndex: 0,
        }),
      );
    },
  );

  it.each([false, true])(
    'checks an intermediate host order after a second redirect (%s)',
    (reorder) => {
      const store = buildStore();
      const moved = asNodeId('b');
      const bare = asNodeId('bare');
      const overflow = asNodeId('overflow');
      for (const id of [bare, overflow]) {
        store.registerNode(createNode({ id, container: { strategyId: 'strip', config: {} } }));
      }
      const first = asNodeId('bare-first');
      const second = asNodeId('bare-second');
      for (const id of [first, second]) store.registerNode(createNode({ id, parentId: bare }));
      const routing: typeof stackStrategy = {
        ...stackStrategy,
        land: ({ store: landing }) => {
          landing.moveNode(moved, bare);
        },
      };
      const host = new ContainerHost(store, Z2, new Map([['stack', routing]]));
      try {
        const engine = new DragEngine(store);
        const untouched = vi.fn();
        const source = vi.fn();
        engine.registerOrderControl(bare, untouched);
        engine.registerOrderControl(Z1, source);
        engine.registerOrderControl(
          Z2,
          storeOrderCommit(() => {
            if (reorder) store.reorderInParent(second, 0);
            store.moveNode(moved, overflow);
          }),
        );
        engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
        engine.tryBegin(moved);
        engine.updateHoverByPoint(50, 50);
        if (reorder) expect(engine.state()?.hover?.accepted).toBe(false);
        engine.drop({ x: 50, y: 50 });
        expect(store.truth.getNode(bare)?.container?.childOrder).toEqual([first, second]);
        expect(untouched).not.toHaveBeenCalled();
        if (reorder) {
          expect(store.getParent(moved)?.id).toBe(Z1);
          expect(source).not.toHaveBeenCalled();
          return;
        }

        expect(store.getParent(moved)?.id).toBe(overflow);
        expect(source).toHaveBeenCalledExactlyOnceWith(
          [asNodeId('a'), asNodeId('c')],
          expect.objectContaining({ toParentId: overflow }),
        );
      } finally {
        host.destroy();
      }
    },
  );

  it.each(['unregister', 'mixed unregister', 'unrelated', 'live', 'store live'] as const)(
    'refuses a controlled callback that changes the transfer (%s)',
    (mode) => {
      const s = buildStore();
      const unrelated = asNodeId('unrelated');
      const resident = asNodeId('resident');
      const moved = asNodeId('b');
      s.registerNode(createNode({ id: unrelated, container: { strategyId: 'strip', config: {} } }));
      s.registerNode(createNode({ id: resident, parentId: unrelated }));
      const engine = new DragEngine(s);
      const hostOwner = vi.fn();
      const destinationOwner = storeOrderCommit(() => {
        if (mode === 'unregister' || mode === 'mixed unregister') s.unregisterNode(moved);
        else {
          s.moveNode(moved, Z2);
          if (mode === 'unrelated') s.moveNode(resident, Z2);
          if ((mode === 'live' || mode === 'store live') && !coreOf(s).trial)
            s.patchPlacement(moved, { reject: true });
        }
      });
      engine.registerOrderControl(unrelated, hostOwner);
      if (mode === 'live' || mode === 'mixed unregister')
        engine.registerOrderControl(Z1, hostOwner);
      engine.registerOrderControl(Z2, destinationOwner);
      engine.addDropTarget(Z2, {
        bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
        acceptPolicy: () => !s.getPlacement(moved).reject,
      });
      expect(engine.tryBegin(moved)).toBe(true);
      engine.updateHoverByPoint(50, 50);
      expect(engine.state()?.hover?.accepted).toBe(mode === 'live' || mode === 'store live');
      engine.drop();
      expect(s.truth.getParent(moved)?.id).toBe(Z1);
      expect(s.truth.getParent(resident)?.id).toBe(unrelated);
      expect(hostOwner).not.toHaveBeenCalled();
    },
  );

  it('refuses a store-owned keyboard move that withholds the focused tab', () => {
    const s = buildStore();
    const moved = asNodeId('b');
    const active = asNodeId('active');
    s.registerNode(createNode({ id: active, parentId: Z2 }));
    for (const id of [Z1, Z2, moved, active]) s.showNode(id);
    s.updateContainerConfig(Z1, { activeId: moved });
    s.updateContainerConfig(Z2, { show: 'dropped', activeId: active });
    s.focusNode(moved);
    expect(s.truth.focusedId).toBe(moved);
    const owner = storeOrderCommit(() => {
      s.moveNode(moved, Z2);
      s.updateContainerConfig(Z2, { activeId: active });
    });
    applyMove(
      s,
      { kind: 'reparent', id: moved, fromParentId: Z1, parentId: Z2, at: 1 },
      {
        strategies: new Map([['stack', stackStrategy as never]]),
        orderControlFor: (id) => (id === Z2 ? owner : undefined),
      },
    );
    expect(s.truth.getParent(moved)?.id).toBe(Z1);
    expect(s.truth.focusedId).toBe(moved);
  });

  it('lets the host own the active tab during a controlled insert', () => {
    const s = buildStore();
    const moved = asNodeId('b');
    const active = asNodeId('active');
    s.registerNode(createNode({ id: active, parentId: Z2 }));
    s.updateContainerConfig(Z2, { show: 'dropped', activeId: active });
    const canAccept = vi.fn(() => true);
    const engine = new DragEngine(s, { getStrategy: () => ({ ...stackStrategy, canAccept }) });
    engine.registerOrderControl(Z2, vi.fn());
    engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
    expect(engine.tryBegin(moved)).toBe(true);
    engine.updateHoverByPoint(50, 50);
    expect(engine.previewOutcome?.reader.getNode(Z2)?.container?.config).toMatchObject({
      activeId: active,
    });
    expect(canAccept).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ activeId: active }),
      expect.any(Object),
    );
    engine.cancel();

    const keyboard = buildStore();
    keyboard.registerNode(createNode({ id: active, parentId: Z2 }));
    for (const id of [Z1, Z2, moved, active]) keyboard.showNode(id);
    keyboard.updateContainerConfig(Z1, { activeId: moved });
    keyboard.updateContainerConfig(Z2, { show: 'dropped', activeId: active });
    applyMove(keyboard, { kind: 'reparent', id: moved, fromParentId: Z1, parentId: Z2, at: 1 });
    expect(keyboard.truth.getParent(moved)?.id).toBe(Z2);
    expect(keyboard.truth.getNode(Z2)?.container?.config).toMatchObject({ activeId: moved });
  });

  it('publishes a changed order preview at a stationary pointer', () => {
    const s = buildStore();
    const engine = new DragEngine(s);
    const notify = vi.fn();
    engine.subscribe(notify);
    engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
    const moved = asNodeId('b');
    engine.tryBegin(moved);
    engine.updateHoverByPoint(50, 50);
    expect(engine.state()?.hover?.accepted).toBe(true);
    notify.mockClear();
    const repack = () => {
      s.moveNode(moved, Z2);
      s.patchPlacement(moved, { cell: { col: 1, row: 2 } });
    };
    const off = engine.registerOrderControl(
      Z2,
      storeOrderCommit(() => repack()),
    );
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledOnce();
    const equivalent = engine.registerOrderControl(
      Z2,
      storeOrderCommit(() => repack()),
    );
    off();
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledOnce();
    equivalent();
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('publishes a controlled preview when only the pane hints change', () => {
    const s = buildStore();
    const engine = new DragEngine(s);
    const notify = vi.fn();
    engine.subscribe(notify);
    engine.addDropTarget(Z2, { bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) });
    const moved = asNodeId('b');
    const owner = (minW: number) =>
      storeOrderCommit(() => {
        s.moveNode(moved, Z2);
        s.setHints(moved, { preferredSize: { w: minW, h: 50 } });
      });
    engine.registerOrderControl(Z2, owner(10));
    engine.tryBegin(moved);
    engine.updateHoverByPoint(50, 50);
    notify.mockClear();
    engine.registerOrderControl(Z2, owner(20));
    engine.sampleFrame();
    expect(notify).toHaveBeenCalledOnce();
  });

  it('keeps a commit that is not declared out of the hover trial', () => {
    const s = buildStore();
    const engine = new DragEngine(s);
    const commit = vi.fn();
    engine.registerOrderControl(Z1, commit);
    engine.addDropTarget(Z1, {
      bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
      getDropIntent: () => ({ kind: 'insert', index: 0 }),
    });
    engine.tryBegin(asNodeId('c'));
    engine.updateHoverByPoint(50, 50);

    expect(commit).not.toHaveBeenCalled();
    engine.drop();
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it('hands the host the order a reorder would have produced', async () => {
    const s = buildStore();
    const c = new DragController(s);
    const commit = vi.fn();
    c.registerOrderControl(Z1, commit);

    await dropOnto(c, 'c', Z1, 0);

    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]?.[0]).toEqual(['c', 'a', 'b']);
    expect(commit.mock.calls[0]?.[1]).toEqual({
      movedId: 'c',
      fromParentId: Z1,
      toParentId: Z1,
      insertIndex: 0,
    });
  });

  it('does not write the store, so the host is the only writer', async () => {
    const s = buildStore();
    const c = new DragController(s);
    c.registerOrderControl(Z1, () => {});

    await dropOnto(c, 'c', Z1, 0);

    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
  });

  it('asks the host to release a fixed cell without writing the store', async () => {
    const s = buildStore();
    const moved = asNodeId('c');
    const cell = { col: 1, row: 1 };
    s.patchPlacement(moved, { cell });
    const c = new DragController(s);
    const commit = vi.fn();
    c.registerOrderControl(Z1, commit);
    await dropOnto(c, moved, Z1, 0);
    expect(commit).toHaveBeenCalledExactlyOnceWith(['c', 'a', 'b'], {
      movedId: moved,
      fromParentId: Z1,
      toParentId: Z1,
      insertIndex: 0,
      clearsCell: true,
    });
    expect(s.getPlacement(moved).cell).toEqual(cell);
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
  });

  it('still commits normally for an uncontrolled parent', async () => {
    const s = buildStore();
    const c = new DragController(s);

    await dropOnto(c, 'c', Z1, 0);

    expect(orderOf(s, Z1)).toEqual(['c', 'a', 'b']);
  });

  it('resolves a pinned prefix the way the store would', async () => {
    // A controlled parent that disagreed with an uncontrolled one about pins
    // would make the pinned prefix depend on who owns order, which it must not.
    const controlled = buildStore();
    controlled.setPinned(asNodeId('a'), 0);
    const cc = new DragController(controlled);
    let handed: string[] = [];
    cc.registerOrderControl(Z1, (next) => {
      handed = next as unknown as string[];
    });
    await dropOnto(cc, 'c', Z1, 0);

    const uncontrolled = buildStore();
    uncontrolled.setPinned(asNodeId('a'), 0);
    await dropOnto(new DragController(uncontrolled), 'c', Z1, 0);

    expect(handed).toEqual(orderOf(uncontrolled, Z1));
  });

  it('notifies both sides of a cross-parent drop and writes neither', async () => {
    const s = buildStore();
    const c = new DragController(s);
    const from = vi.fn();
    const to = vi.fn();
    c.registerOrderControl(Z1, from);
    c.registerOrderControl(Z2, to);

    await dropOnto(c, 'b', Z2, 0);

    expect(to.mock.calls[0]?.[0]).toEqual(['b']);
    expect(from.mock.calls[0]?.[0]).toEqual(['a', 'c']);
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
    expect(orderOf(s, Z2)).toEqual([]);
  });

  it.each(['commit', 'rollback', 'savepoint rollback', 'changed order'])(
    'delivers a controlled cell proposal only if its transaction and baseline stand (%s)',
    (outcome) => {
      const store = buildStore();
      const engine = new DragEngine(store);
      const moved = asNodeId('b');
      const owner = vi.fn();
      const ended = vi.fn();
      engine.subscribe((state) => {
        if (state === null) ended(owner.mock.calls.length);
      });
      engine.registerOrderControl(Z2, owner);
      engine.addDropTarget(Z2, {
        bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
        getDropIntent: () => ({ kind: 'cell', cell: { col: 1, row: 2 } }),
      });
      engine.tryBegin(moved);

      const release = () => {
        engine.drop({ x: 50, y: 50 });
        expect(engine.state()?.hover?.accepted).toBe(true);
        expect(owner).not.toHaveBeenCalled();
      };
      const rollback = new Error('rollback');
      const transact = () =>
        store.transact(() => {
          if (outcome === 'savepoint rollback') {
            expect(() =>
              store.transact(() => {
                release();
                throw rollback;
              }),
            ).toThrow(rollback);
            return;
          }
          release();
          if (outcome === 'rollback') throw rollback;
          if (outcome === 'changed order') store.moveNode(asNodeId('a'), Z2);
        });
      if (outcome === 'rollback') expect(transact).toThrow(rollback);
      else transact();

      expect(ended).toHaveBeenCalledExactlyOnceWith(outcome === 'commit' ? 1 : 0);
      if (outcome === 'commit') {
        expect(owner).toHaveBeenCalledExactlyOnceWith(
          [moved],
          expect.objectContaining({
            cell: { col: 1, row: 2 },
          }),
        );
      } else {
        expect(owner).not.toHaveBeenCalled();
      }
    },
  );

  it('rolls back destination writes when a controlled transfer callback throws', async () => {
    const s = buildStore();
    const c = new DragController(s);
    const moved = asNodeId('b');
    const from = vi.fn();
    c.registerOrderControl(Z1, from);
    c.registerOrderControl(Z2, () => {
      s.moveNode(moved, Z2);
      throw new Error('refused controlled drop');
    });

    await dropOnto(c, moved, Z2, 0);

    expect(from).not.toHaveBeenCalled();
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
    expect(orderOf(s, Z2)).toEqual([]);
  });

  it('publishes destination and source callback writes together', async () => {
    const s = buildStore();
    const c = new DragController(s);
    const moved = asNodeId('b');
    let observed: unknown;
    s.events.on('node.moved', ({ id }) => {
      if (id === moved) observed = s.getContainerState(Z1);
    });
    c.registerOrderControl(Z1, () => s.setContainerState(Z1, { departed: moved }));
    c.registerOrderControl(Z2, () => s.moveNode(moved, Z2));

    await dropOnto(c, moved, Z2, 0);

    expect(observed).toEqual({ departed: moved });
  });

  it('suppresses the write when only the source side is controlled', async () => {
    // Committing the move here and asking the host to commit it too would
    // apply one gesture twice; the uncontrolled counterpart is the host's.
    const s = buildStore();
    const c = new DragController(s);
    const from = vi.fn();
    c.registerOrderControl(Z1, from);

    await dropOnto(c, 'b', Z2, 0);

    expect(from).toHaveBeenCalledTimes(1);
    expect(orderOf(s, Z1)).toEqual(['a', 'b', 'c']);
    expect(orderOf(s, Z2)).toEqual([]);
  });

  it.each([
    [0, ['b', 'first', 'last']],
    [2, ['first', 'last', 'b']],
  ] as const)('reports the source-only drop destination at seam %s', async (seam, expected) => {
    const s = buildStore();
    for (const id of ['first', 'last']) {
      s.registerNode(createNode({ id: asNodeId(id), parentId: Z2 }));
      s.showNode(asNodeId(id));
    }
    const c = new DragController(s);
    const from = vi.fn();
    c.registerOrderControl(Z1, from);

    await dropOnto(c, 'b', Z2, seam);

    expect(from).toHaveBeenCalledExactlyOnceWith(['a', 'c'], {
      movedId: 'b',
      fromParentId: Z1,
      toParentId: Z2,
      insertIndex: seam,
      toOrder: expected,
    });
    expect(orderOf(s, Z2)).toEqual(['first', 'last']);
  });

  it('goes back to writing the store once the control is unregistered', async () => {
    const s = buildStore();
    const c = new DragController(s);
    const off = c.registerOrderControl(Z1, () => {});
    off();

    await dropOnto(c, 'c', Z1, 0);

    expect(orderOf(s, Z1)).toEqual(['c', 'a', 'b']);
  });

  it('leaves a direct store call alone — that is the host acting on itself', () => {
    const s = buildStore();
    const c = new DragController(s);
    c.registerOrderControl(Z1, () => {
      throw new Error('must not intercept an imperative reorder');
    });
    s.reorderInParent(asNodeId('c'), 0);
    expect(orderOf(s, Z1)).toEqual(['c', 'a', 'b']);
  });
});

it('routes a release to an order owner installed by its readiness check', () => {
  const store = buildStore();
  const moved = asNodeId('a');
  const owner = vi.fn();
  let ready = false;

  const accepted = applyDrop(
    {
      store,
      getStrategy: undefined,
      newStackConfig: undefined,
      orderControlFor: (id) => (ready && id === Z2 ? owner : undefined),
    },
    { kind: 'insert', draggingId: moved, targetId: Z2, index: 0, clearCell: true },
    {
      ready: () => {
        ready = true;
        return true;
      },
      admits: () => true,
    },
  );

  expect(accepted).toBe(true);
  expect(owner).toHaveBeenCalledExactlyOnceWith(
    [moved],
    expect.objectContaining({ movedId: moved }),
  );
  expect(store.truth.getParent(moved)?.id).toBe(Z1);
});

it('hands an insert’s order owner the cell the destination strategy assigned on landing', () => {
  const store = new Store();
  store.registerNode(createNode({ id: Z1, container: { strategyId: 'strip', config: {} } }));
  store.registerNode(createNode({ id: Z2, container: { strategyId: 'cells', config: {} } }));
  const moved = asNodeId('a');
  store.registerNode(createNode({ id: moved, parentId: Z1 }));
  store.showNode(moved);
  const cell = { col: 1, row: 2 };
  const cells: LayoutStrategy<unknown, string, unknown> = {
    ...(gridStrategy as LayoutStrategy<unknown, string, unknown>),
    canAccept: (items) => items.every(({ placement }) => placement?.cell !== undefined),
    land: ({ ids, state, store: landing }) => {
      for (const id of ids) landing.patchPlacement(id, { cell });
      return state;
    },
  };
  const host = new ContainerHost(store, Z2, new Map([['cells', cells]]));
  const owner = vi.fn();
  const engine = new DragEngine(store);
  engine.addDropTarget(Z2, {
    bounds: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
    getInsertionIndex: () => 0,
  });
  engine.registerOrderControl(Z2, owner);
  engine.tryBegin(moved);
  engine.drop({ x: 50, y: 50 });
  expect(owner).toHaveBeenCalledExactlyOnceWith([moved], expect.objectContaining({ cell }));
  expect(store.truth.getParent(moved)?.id).toBe(Z1);
  host.destroy();
});
