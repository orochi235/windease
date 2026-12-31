import { describe, expect, it } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import {
  asNodeId,
  CycleError,
  deserialize,
  HistoryController,
  LockedError,
  type NodeId,
  type SerializedStore,
  Store,
  serialize,
} from './index.js';
import { stackStrategy } from './layout/stack.js';
import { recordEvents } from './test-utils/record-events.js';

const id = (s: string) => asNodeId(s);
const order = (s: Store, parent: NodeId) => s.getContainerView(parent)?.childOrder ?? [];

/** Two sibling zones under a root, `src` holding `a b c d` and `dst` holding `x y`. */
function seeded(): Store {
  const s = new Store();
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('r') }),
  );
  for (const z of ['src', 'dst']) {
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id(z),
        parentId: id('r'),
      }),
    );
  }
  for (const p of ['a', 'b', 'c', 'd']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id('src') }));
    s.showNode(id(p));
  }
  for (const p of ['x', 'y']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(p), parentId: id('dst') }));
    s.showNode(id(p));
  }
  return s;
}

describe('Store — moveNodes', () => {
  it.each(['reorder', 'move', 'batch reorder', 'batch move'] as const)(
    'reports a released cell and an arrival patch as one placement change on %s',
    (operation) => {
      const s = seeded();
      const cell = { col: 1, row: 0 };
      s.patchPlacement(id('a'), { cell });
      const rec = recordEvents(s, 'node.placementChanged');
      const opts = { arrivalPlacement: { span: { cols: 2 } } };

      if (operation === 'reorder') s.reorderInParent(id('a'), 2, opts);
      else if (operation === 'move') s.moveNode(id('a'), id('dst'), 0, opts);
      else s.moveNodes([id('a')], id(operation === 'batch move' ? 'dst' : 'src'), 2, opts);

      expect(rec.of('node.placementChanged')).toEqual([
        {
          id: id('a'),
          changes: {
            cell: { from: cell, to: undefined },
            span: { from: undefined, to: { cols: 2 } },
          },
        },
      ]);
    },
  );

  it.each(['single', 'batch'] as const)(
    'repairs source pins before observers of a %s move can reorder the source',
    (mode) => {
      const s = seeded();
      const source = id('src');
      s.setPinned(id('c'), 2);
      s.setPinned(id('d'), 3);
      s.events.on('node.moved', () => s.reorderInParent(id('b'), 2));

      if (mode === 'single') s.moveNode(id('a'), id('dst'));
      else s.moveNodes([id('a')], id('dst'));

      expect(order(s, source)).toEqual(['b', 'c', 'd']);
      expect(s.getPinnedIndex(id('c'))).toBe(1);
      expect(s.getPinnedIndex(id('d'))).toBe(2);
    },
  );

  it.each(['single', 'batch'] as const)(
    'emits idle to the transit machine only after a %s move arrives',
    (mode) => {
      const store = new Store();
      const left = asNodeId('left');
      const right = asNodeId('right');
      const id = asNodeId('child');
      for (const root of [left, right]) {
        store.registerNode(
          createNode({ id: root, container: { strategyId: 'strip', config: {} } }),
        );
      }
      const node = createNode({ id, parentId: left });
      store.registerNode(node);
      const observed: string[] = [];
      node.membership?.transit.subscribe((state) => {
        observed.push(state);
        if (state === 'idle') observed.push(store.getParent(id)?.id ?? 'missing');
      });
      if (mode === 'single') store.moveNode(id, right);
      else store.moveNodes([id], right);
      expect(observed).toEqual(['releasing', 'claiming', 'idle', right]);
    },
  );

  it.each(['moveNode', 'moveNodes'] as const)(
    'finishes an accepted %s when a transit observer starts a resize lock',
    (method) => {
      const store = new Store();
      const source = asNodeId('source');
      const target = asNodeId('target');
      const id = asNodeId('pane');
      for (const parent of [source, target]) {
        store.registerNode(
          createNode({ id: parent, container: { strategyId: 'strip', config: {} } }),
        );
      }
      const node = createNode({ id, parentId: source });
      store.registerNode(node);
      const moved: unknown[] = [];
      store.events.on('node.moved', (event) => moved.push(event));
      node.membership?.transit.subscribe((state) => {
        if (state === 'releasing') store.setLock(id, { resize: true });
      });
      const size = { w: 200, h: 60 };
      const options = { arrivalPlacement: { size } };
      if (method === 'moveNode') store.moveNode(id, target, 0, options);
      else store.moveNodes([id], target, 0, options);
      expect(store.truth.getNode(id)?.membership?.transit.state).toBe('idle');
      expect(store.truth.getNode(id)?.membership).toMatchObject({
        parentId: target,
        placement: { size },
      });
      expect(store.isLocked(id, 'resize')).toBe(true);
      expect(moved).toHaveLength(1);
    },
  );

  it.each(['single', 'batch'] as const)('rejects a %s move into a destroyed parent', (mode) => {
    const s = seeded();
    const child = id('a');
    const destination = id('dst');
    s.truth.getNode(destination)!.lifecycle.send('destroy');
    const move = () =>
      mode === 'single' ? s.moveNode(child, destination) : s.moveNodes([child], destination);

    expect(move).toThrow('target dst is destroyed');
    expect(s.truth.getParent(child)?.id).toBe(id('src'));
    expect(order(s, id('src'))).toEqual(['a', 'b', 'c', 'd']);
    expect(s.truth.getNode(child)?.membership?.transit.state).toBe('idle');
  });

  it('rejects a reorder, a pin and a new child order under a destroyed parent', () => {
    const s = seeded();
    const src = id('src');
    s.patchPlacement(id('a'), { cell: { col: 0, row: 0 } });
    s.truth.getNode(src)!.lifecycle.send('destroy');

    expect(() => s.reorderInParent(id('a'), 2, { clearCell: true })).toThrow(
      'target src is destroyed',
    );
    expect(() => s.setChildOrder(src, ['d', 'c', 'b', 'a'].map(id))).toThrow(
      'target src is destroyed',
    );
    expect(() => s.setPinned(id('a'))).toThrow('target src is destroyed');
    expect(order(s, src)).toEqual(['a', 'b', 'c', 'd']);
    expect(s.truth.getPlacement(id('a'))).toEqual({ cell: { col: 0, row: 0 } });
  });

  it.each(['single', 'batch'] as const)(
    'finishes a %s move before a release listener destroys its target',
    (mode) => {
      const s = seeded();
      const source = id('src');
      const target = id('dst');
      const a = id('a');
      const moving = mode === 'single' ? [a] : [a, id('b')];
      const targetMachine = s.truth.getNode(target)!.lifecycle;
      s.truth.getNode(a)!.membership!.transit.subscribe((to) => {
        if (to === 'releasing') targetMachine.send('destroy');
      });
      const rec = recordEvents(s, 'node.moved');

      if (mode === 'single') s.moveNode(a, target);
      else s.moveNodes(moving, target);

      expect(targetMachine.state).toBe('destroyed');
      expect(order(s, source)).toEqual(['a', 'b', 'c', 'd'].slice(moving.length));
      expect(order(s, target)).toEqual(['x', 'y', ...moving]);
      for (const id of moving) {
        expect(s.truth.getParent(id)?.id).toBe(target);
        expect(s.truth.getNode(id)?.membership?.transit.state).toBe('idle');
      }
      expect(rec.of('node.moved').map(({ id }) => id)).toEqual(moving);
      rec.stop();
    },
  );

  it('keeps a move and its listener’s removal of the emptied source in one history step', () => {
    const s = seeded();
    const source = id('src');
    const destination = id('dst');
    const moving = id('a');
    for (const other of ['b', 'c', 'd']) s.unregisterNode(id(other));
    const before = serialize(s);
    const history = new HistoryController<SerializedStore>();
    history.push(before);
    s.events.on('transaction.begin', () => history.beginTransaction());
    s.events.on('transaction.end', () => history.endTransaction(serialize(s)));
    s.events.on('node.moved', () => history.push(serialize(s)));
    s.events.on('node.unregistered', () => history.push(serialize(s)));
    s.events.on('node.moved', ({ id }) => {
      if (id === moving) s.unregisterNode(source);
    });

    s.moveNode(moving, destination);

    expect(s.truth.getNode(source)).toBeUndefined();
    expect(deserialize(history.undo()!).truth.getParent(moving)?.id).toBe(source);
    expect(history.undo()).toBeUndefined();
  });

  it.each(['single', 'batch'] as const)(
    'falls back from the visible source tab even when a %s arrival immediately hides',
    (mode) => {
      const s = seeded();
      const source = id('src');
      const destination = id('dst');
      const a = id('a');
      const b = id('b');
      s.setStrategy(source, 'stack');
      s.updateContainerConfig(source, { fallback: 'next' });
      s.setPinned(b, 1);
      s.events.on('node.moved', ({ id }) => {
        if (id === a) s.hideNode(a);
      });

      if (mode === 'single') s.moveNode(a, destination);
      else s.moveNodes([a], destination);

      expect(order(s, source)).toEqual(['c', 'b', 'd']);
      expect(s.truth.getNode(a)?.lifecycle.state).toBe('hidden');
      expect(s.getContainerView(source)?.config).toMatchObject({ activeId: b });
    },
  );

  it.each(['single', 'batch'] as const)(
    'retains a selection reasserted by a %s arrival listener',
    (mode) => {
      const s = seeded();
      const destination = id('dst');
      const arrival = id('a');
      const selected = id('y');
      s.setStrategy(destination, 'stack');
      s.updateContainerConfig(destination, { show: 'dropped', activeId: selected });
      s.events.on('node.moved', ({ id }) => {
        if (id === arrival) s.setActiveChild(destination, selected);
      });

      if (mode === 'single') s.moveNode(arrival, destination);
      else s.moveNodes([arrival], destination);

      expect(s.truth.getParent(arrival)?.id).toBe(destination);
      expect(s.getContainerView(destination)?.config).toMatchObject({ activeId: selected });
    },
  );

  it.each(['inactive', 'active'] as const)(
    'preserves the selected tab when replacing an %s stack slot through promotion',
    (mode) => {
      const s = seeded();
      const stack = id('r');
      const group = id('src');
      const selected = mode === 'active' ? group : id('dst');
      const remaining = id('a');
      const to = id('outer');
      s.registerNode(createNode({ id: to, container: { strategyId: 'strip', config: {} } }));
      s.setStrategy(stack, 'stack');
      s.updateContainerConfig(stack, { show: 'dropped', activeId: selected });
      for (const moving of ['c', 'd']) s.unregisterNode(id(moving));
      s.setAutoUnsplit(group, true);

      s.moveNodes([id('b')], to);

      expect(s.truth.getNode(group)).toBeUndefined();
      expect(s.truth.getParent(remaining)?.id).toBe(stack);
      expect(order(s, stack)).toEqual([remaining, id('dst')]);
      expect(s.getContainerView(stack)?.config).toMatchObject({
        activeId: mode === 'active' ? remaining : selected,
      });
    },
  );

  it.each(['single', 'batch'] as const)(
    'selects a fallback for a stack registered under an alias after a %s move',
    (mode) => {
      const s = seeded();
      const source = id('src');
      const destination = id('dst');
      const a = id('a');
      const b = id('b');
      s.setStrategy(source, 'tabs');
      s.updateContainerConfig(source, { fallback: 'next' });
      const h = new ContainerHost(s, source, new Map([['tabs', stackStrategy as never]]));
      h.setViewport({ w: 300, h: 200 });
      expect([...h.layout().placements.keys()]).toEqual([a]);

      if (mode === 'single') s.moveNode(a, destination);
      else s.moveNodes([a], destination);

      expect(s.getContainerView(source)?.config).toMatchObject({ activeId: b });
      s.reorderInParent(id('c'), 0);
      expect([...h.layout().placements.keys()]).toEqual([b]);
      h.destroy();
    },
  );

  it('keeps a stack selection while its container temporarily uses a strip', () => {
    const s = seeded();
    const destination = id('dst');
    const selected = id('y');
    s.setStrategy(destination, 'stack');
    s.updateContainerConfig(destination, { show: 'dropped', activeId: selected });
    s.setStrategy(destination, 'strip');

    s.moveNode(id('a'), destination);
    s.moveNodes([id('b')], destination);
    s.setStrategy(destination, 'stack');

    expect(s.getContainerView(destination)?.config).toMatchObject({ activeId: selected });
  });

  it.each(['single', 'batch'] as const)(
    'preserves a cell assigned during the claiming transition of a %s move',
    (mode) => {
      const s = seeded();
      const child = id('a');
      const destination = id('dst');
      const assignedCell = { col: 1, row: 0 };
      s.patchPlacement(child, { cell: { col: 5, row: 1 } });
      let claimingParent: NodeId | undefined;
      s.events.on('node.transitioned', ({ id, machine, to }) => {
        if (id === child && machine === 'transit' && to === 'claiming') {
          claimingParent = s.truth.getParent(child)?.id;
          s.patchPlacement(child, { cell: assignedCell });
        }
      });

      if (mode === 'single') s.moveNode(child, destination);
      else s.moveNodes([child, id('b')], destination);

      expect(claimingParent).toBe(destination);
      expect(s.getPlacement(child).cell).toEqual(assignedCell);
    },
  );

  it('reports the whole batch reorder, then the order a listener sets', () => {
    const s = seeded();
    const src = id('src');
    const a = id('a');
    const b = id('b');
    const events: string[] = [];
    s.events.on('node.reordered', ({ id, fromIndex, toIndex }) => {
      events.push(`${id}: ${fromIndex} → ${toIndex}`);
      if (id === a && fromIndex === 0) s.setChildOrder(src, ['c', 'd', 'b', 'a'].map(asNodeId));
    });

    s.moveNodes([a, b], src, 2);

    expect(order(s, src)).toEqual(['c', 'd', 'b', 'a']);
    expect(events).toEqual(['a: 0 → 2', 'b: 1 → 3', 'b: 3 → 2', 'a: 2 → 3']);
  });

  it.each(['hidden', 'destroyed'] as const)(
    'ends on the previously selected tab when the only arrival is %s',
    (state) => {
      const s = seeded();
      const destination = id('dst');
      const first = id('a');
      s.setStrategy(destination, 'stack');
      s.updateContainerConfig(destination, { show: 'dropped', fallback: 'prev', activeId: 'y' });
      if (state === 'hidden') s.hideNode(first);
      else
        s.events.on('node.moved', ({ id }) => {
          if (id === first) s.truth.getNode(first)?.lifecycle.send('destroy');
        });

      s.moveNodes([first], destination);

      expect(s.truth.getNode(first)?.lifecycle.state).toBe(state);
      expect(s.truth.getNode(destination)?.container?.config).toMatchObject({ activeId: 'y' });
    },
  );

  it('selects a later visible batch arrival after a hidden one', () => {
    const s = seeded();
    const destination = id('dst');
    const first = id('a');
    const second = id('b');
    s.setStrategy(destination, 'stack');
    s.updateContainerConfig(destination, { show: 'dropped', activeId: 'y' });
    s.hideNode(first);

    s.moveNodes([first, second], destination);

    expect(s.truth.getNode(first)?.lifecycle.state).toBe('hidden');
    expect(s.truth.getNode(destination)?.container?.config).toMatchObject({ activeId: second });
  });

  it.each(['single', 'batch'] as const)(
    'stages both source and destination pins before notifying a %s move',
    (mode) => {
      const s = seeded();
      const source = id('src');
      const destination = id('dst');
      const moving = id('a');
      const sibling = id('d');
      s.setAllowsPinning(source, true);
      s.setAllowsPinning(destination, true);
      s.setPinned(moving, 0);
      s.setPinned(sibling, 3);
      const reported: Array<number | null> = [];
      s.events.on('node.moved', ({ id }) => {
        if (id === moving) reported.push(s.getPinnedIndex(sibling));
      });

      if (mode === 'single') s.moveNode(moving, destination, 1);
      else s.moveNodes([moving], destination, 1);

      expect(reported).toEqual([2]);
      expect(s.getPinnedIndex(moving)).toBe(1);
      expect(s.getPinnedIndex(sibling)).toBe(2);
    },
  );

  it('finishes a pinned reorder when an observer starts a resize lock', () => {
    const store = new Store();
    const parent = asNodeId('parent');
    const pinned = asNodeId('pinned');
    store.registerNode(
      createNode({
        id: parent,
        container: { strategyId: 'strip', config: {}, allowsPinning: true },
      }),
    );
    store.registerNode(createNode({ id: pinned, parentId: parent }));
    store.registerNode(createNode({ id: asNodeId('other'), parentId: parent }));
    store.setPinned(pinned, 0);
    const reordered: unknown[] = [];
    store.events.on('node.reordered', (event) => reordered.push(event));
    store.events.on('node.reordered', ({ id }) => {
      if (id === pinned) store.setLock(id, { resize: true });
    });
    const size = { w: 190, h: 60 };
    store.reorderInParent(pinned, 1, { arrivalPlacement: { size } });
    expect(store.getPinnedIndex(pinned)).toBe(1);
    expect(store.getPlacement(pinned)?.size).toEqual(size);
    expect(reordered).toHaveLength(1);
  });

  it('applies arrival placement to every node before reporting arrivals and reorders', () => {
    const s = seeded();
    const a = id('a');
    const x = id('x');
    const dst = id('dst');
    const cell = { col: 2, row: 0 };
    const observed: unknown[][] = [];
    const read = () =>
      observed.push([a, x].map((node) => s.truth.getNode(node)?.membership?.placement.cell));
    s.events.on('node.moved', read);
    s.events.on('node.reordered', read);

    s.moveNodes([a, x], dst, 0, { arrivalPlacement: { cell } });

    expect(observed).toEqual([
      [cell, cell],
      [cell, cell],
    ]);
    expect(order(s, dst)).toEqual([a, x, id('y')]);
  });

  it('checks all arrival placement locks before opening the transaction', () => {
    const s = seeded();
    s.setLock(id('b'), { resize: true });
    const rec = recordEvents(s, 'transaction.begin');
    expect(() =>
      s.moveNodes([id('a'), id('b')], id('dst'), 0, { arrivalPlacement: { size: { w: 200 } } }),
    ).toThrow(LockedError);
    expect(rec.of('transaction.begin')).toEqual([]);
    expect(order(s, id('src'))).toEqual([id('a'), id('b'), id('c'), id('d')]);
    rec.stop();
  });

  it('lands the whole set together at the insertion point', () => {
    const s = seeded();
    s.moveNodes([id('a'), id('b')], id('dst'), 1);
    expect(order(s, id('dst'))).toEqual([id('x'), id('a'), id('b'), id('y')]);
    expect(order(s, id('src'))).toEqual([id('c'), id('d')]);
  });

  it('arrives in source order when every node comes from one parent', () => {
    const s = seeded();
    s.moveNodes([id('c'), id('a')], id('dst'));
    expect(order(s, id('dst'))).toEqual([id('x'), id('y'), id('a'), id('c')]);
  });

  it('arrives in the order given when the nodes come from several parents', () => {
    const s = seeded();
    s.moveNodes([id('y'), id('a')], id('src'), 0);
    expect(order(s, id('src'))).toEqual([id('y'), id('a'), id('b'), id('c'), id('d')]);
  });

  it('drops repeated ids', () => {
    const s = seeded();
    s.moveNodes([id('a'), id('a'), id('b')], id('dst'));
    expect(order(s, id('dst'))).toEqual([id('x'), id('y'), id('a'), id('b')]);
  });

  it('drops a node whose ancestor is also in the set', () => {
    const s = seeded();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id('g'),
        parentId: id('src'),
      }),
    );
    s.moveNode(id('d'), id('g'));
    const rec = recordEvents(s, 'node.moved');
    s.moveNodes([id('g'), id('d')], id('dst'));
    expect(order(s, id('dst'))).toEqual([id('x'), id('y'), id('g')]);
    expect(order(s, id('g'))).toEqual([id('d')]);
    expect(rec.of('node.moved').map((e) => e.id)).toEqual([id('g')]);
    rec.stop();
  });

  it('validates the whole set before moving anything', () => {
    const s = seeded();
    s.setLock(id('c'), { move: true });
    expect(() => s.moveNodes([id('a'), id('b'), id('c')], id('dst'))).toThrow(LockedError);
    expect(order(s, id('src'))).toEqual([id('a'), id('b'), id('c'), id('d')]);
    expect(order(s, id('dst'))).toEqual([id('x'), id('y')]);
  });

  it("refuses a move into a node's own descendant", () => {
    const s = seeded();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: id('g'),
        parentId: id('src'),
      }),
    );
    expect(() => s.moveNodes([id('src')], id('g'))).toThrow(CycleError);
  });

  it('coalesces the source once, after the last node has landed', () => {
    const s = seeded();
    s.setAutoUnsplit(id('src'), true);
    s.moveNodes([id('a'), id('b'), id('c')], id('dst'));
    // `src` was left holding one child, so it dissolved and lifted `d` to the root.
    expect(s.getNode(id('src'))).toBeUndefined();
    expect(order(s, id('r'))).toEqual([id('d'), id('dst')]);
    expect(order(s, id('dst'))).toEqual([id('x'), id('y'), id('a'), id('b'), id('c')]);
  });

  it('does not dissolve a source the batch empties down to one and then refills', () => {
    const s = seeded();
    s.setAutoUnsplit(id('src'), true);
    s.moveNodes([id('a'), id('b')], id('dst'));
    expect(s.getNode(id('src'))).toBeDefined();
    expect(order(s, id('src'))).toEqual([id('c'), id('d')]);
  });

  it('keeps the run contiguous next to a pin', () => {
    const s = seeded();
    s.setPinned(id('x'), 0);
    s.moveNodes([id('a'), id('b')], id('dst'), 0);
    expect(order(s, id('dst'))).toEqual([id('x'), id('a'), id('b'), id('y')]);
  });

  it('repositions a same-parent member instead of moving it', () => {
    const s = seeded();
    const rec = recordEvents(s, 'node.moved', 'node.reordered', 'node.transitioned');
    s.moveNodes([id('d')], id('src'), 0);
    expect(order(s, id('src'))).toEqual([id('d'), id('a'), id('b'), id('c')]);
    expect(rec.of('node.moved')).toEqual([]);
    expect(rec.of('node.reordered')).toEqual([
      { parentId: id('src'), id: id('d'), fromIndex: 3, toIndex: 0 },
    ]);
    expect(rec.of('node.transitioned').filter((e) => e.machine === 'transit')).toEqual([]);
    rec.stop();
  });

  it('brackets the batch in one transaction', () => {
    const s = seeded();
    const rec = recordEvents(s, 'transaction.begin', 'transaction.end');
    s.moveNodes([id('a'), id('b'), id('c')], id('dst'));
    expect(rec.of('transaction.begin')).toEqual([{ label: 'moveNodes' }]);
    expect(rec.of('transaction.end')).toEqual([{ label: 'moveNodes' }]);
    rec.stop();
  });

  it('reports each moved node with the index it actually landed on', () => {
    const s = seeded();
    const rec = recordEvents(s, 'node.moved');
    s.moveNodes([id('a'), id('b')], id('dst'), 1);
    expect(rec.of('node.moved')).toEqual([
      {
        id: id('a'),
        fromParentId: id('src'),
        toParentId: id('dst'),
        fromIndex: 0,
        toIndex: 1,
      },
      {
        id: id('b'),
        fromParentId: id('src'),
        toParentId: id('dst'),
        fromIndex: 1,
        toIndex: 2,
      },
    ]);
    rec.stop();
  });

  it('carries placement across the move, as moveNode does', () => {
    const s = seeded();
    s.setPlacement(id('a'), 'size', 300);
    s.moveNodes([id('a')], id('dst'));
    expect(s.getNode(id('a'))?.membership?.placement).toMatchObject({ size: 300 });
  });

  it('leaves the focused node focused and remembered up its new chain', () => {
    const s = seeded();
    s.focusNode(id('a'));
    s.moveNodes([id('a'), id('b')], id('dst'));
    expect(s.focusedId).toBe(id('a'));
    expect(s.getNode(id('dst'))?.container?.lastFocusedId).toBe(id('a'));
    expect(s.getNode(id('src'))?.container?.lastFocusedId).toBeUndefined();
  });

  it('does nothing when the set is empty', () => {
    const s = seeded();
    const rec = recordEvents(s, 'transaction.begin');
    s.moveNodes([], id('dst'));
    s.moveNodes([], id('closed'));
    expect(order(s, id('dst'))).toEqual([id('x'), id('y')]);
    expect(rec.of('transaction.begin')).toEqual([]);
    rec.stop();
  });
});
