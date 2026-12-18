import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import {
  CapabilityMissingError,
  CycleError,
  DuplicateNodeError,
  NodeNotFoundError,
} from './errors.js';
import { asNodeId, type NodeId } from './node.js';
import { Store, type StoreEvents } from './store/index.js';
import { recordEvents } from './test-utils/record-events.js';

function checkReadonlyPlacement(store: Store, id: NodeId): void {
  // @ts-expect-error Placement writes go through Store.patchPlacement.
  store.getPlacement(id).size = { w: 240 };
  const membership = store.truth.getNode(id)?.membership;
  if (membership) {
    // @ts-expect-error Pin changes go through Store.setPinned.
    membership.placement.pinned = true;
  }
}
void checkReadonlyPlacement;

function checkReadonlyRecords(store: Store, id: NodeId): void {
  // @ts-expect-error Metadata writes go through Store.setMeta.
  store.getMeta(id).title = 'Draft';
  // @ts-expect-error Activity writes go through Store.setActivity or Store.patchActivity.
  store.getActivity(id).open = true;
  const publishedMeta = store.published.getNode(id)?.meta;
  if (publishedMeta) {
    // @ts-expect-error Published view records are also read-only.
    publishedMeta.title = 'Draft';
  }
  // @ts-expect-error A placement proposal cannot set a reserved pin.
  store.moveNode(id, id, undefined, { arrivalPlacement: { pinned: true } });
}
void checkReadonlyRecords;

function fresh(): Store {
  return new Store();
}

function id(s: string): NodeId {
  return asNodeId(s);
}

describe('Store — register / unregister', () => {
  it('transitions retained lifecycle machines when unregistering a subtree', () => {
    const s = fresh();
    const parent = createNode({
      kind: 'zone',
      id: id('z'),
      container: { strategyId: 'grid', config: {} },
    });
    const child = createNode({ kind: 'panel', id: id('p'), parentId: parent.id });
    s.registerNode(parent);
    s.registerNode(child);
    s.showNode(child.id);
    const childListener = vi.fn();
    child.lifecycle.subscribe(childListener);
    const events = recordEvents(s, 'node.transitioned', 'node.unregistered');

    s.unregisterNode(parent.id);

    expect(parent.lifecycle.state).toBe('destroyed');
    expect(childListener).toHaveBeenCalledExactlyOnceWith('destroyed', 'visible', 'destroy');
    expect(events.of('node.transitioned')).toEqual([
      { id: child.id, machine: 'lifecycle', from: 'visible', to: 'destroyed' },
      { id: parent.id, machine: 'lifecycle', from: 'mounted', to: 'destroyed' },
    ]);
  });

  it('ignores repeated show and hide requests', () => {
    const s = fresh();
    const child = createNode({ kind: 'panel', id: id('p') });
    s.registerNode(child);
    const events = recordEvents(s, 'node.transitioned');
    s.showNode(child.id);
    s.showNode(child.id);
    s.hideNode(child.id);
    s.hideNode(child.id);
    expect(events.of('node.transitioned').map(({ to }) => to)).toEqual(['visible', 'hidden']);
  });

  it('keeps the last focus target when a synchronous listener forwards focus', () => {
    const s = fresh();
    const target = createNode({ kind: 'panel', id: id('target'), focus: true });
    const forwarded = createNode({ kind: 'panel', id: id('forwarded'), focus: true });
    s.registerNode(target);
    s.registerNode(forwarded);
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === target.id && machine === 'focus' && to === 'focused') {
        s.focusNode(forwarded.id);
      }
    });

    s.focusNode(target.id);

    expect(s.truth.focusedId).toBe(forwarded.id);
    expect(target.focus?.state).toBe('blurred');
    expect(forwarded.focus?.state).toBe('focused');
  });

  it('registers a zone as a root node', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(s.rootIds).toEqual(['z']);
    expect(s.getNode(id('z'))?.kind).toBe('zone');
  });

  it('registers a panel under a zone, appending to childOrder', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p1'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p2'),
        parentId: id('z'),
      }),
    );
    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['p1', 'p2']);
  });

  it('throws DuplicateNodeError on re-register', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(() =>
      s.registerNode(
        createNode({
          kind: 'zone',
          container: { strategyId: 'grid', config: {} },
          id: id('z'),
        }),
      ),
    ).toThrow(DuplicateNodeError);
  });

  it('throws NodeNotFoundError when parent does not exist', () => {
    const s = fresh();
    expect(() =>
      s.registerNode(
        createNode({
          kind: 'panel',
          focus: true,
          id: id('p1'),
          parentId: id('missing'),
        }),
      ),
    ).toThrow(NodeNotFoundError);
  });

  it('emits node.registered', () => {
    const s = fresh();
    const cb = vi.fn();
    s.events.on('node.registered', cb);
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(cb).toHaveBeenCalledWith({ id: 'z' });
  });

  it('reports registration before an arrival observer can close the new tab', async () => {
    const s = fresh();
    const parent = id('parent');
    const incoming = id('incoming');
    s.registerNode(
      createNode({ id: parent, container: { strategyId: 'stack', config: { show: 'dropped' } } }),
    );
    s.registerNode(createNode({ id: id('existing'), kind: 'panel', parentId: parent }));
    s.showNode(id('existing'));
    await Promise.resolve();
    const events: string[] = [];
    s.events.on('node.registered', ({ id }) => {
      if (id === incoming) events.push('registered');
    });
    s.events.on('node.unregistered', ({ id }) => {
      if (id === incoming) events.push('unregistered');
    });
    s.events.on('container.configChanged', ({ id }) => {
      const config = s.truth.getNode(parent)?.container?.config;
      if (id === parent && (config as { activeId?: string })?.activeId === incoming) {
        events.push('arrival');
        s.unregisterNode(incoming);
      }
    });

    s.registerNode(createNode({ id: incoming, kind: 'panel', parentId: parent }));

    expect(events).toEqual(['registered', 'arrival', 'unregistered']);
    expect(s.truth.getNode(incoming)).toBeUndefined();
  });

  it('repairs the surviving pins before the removed child emits its destroyed transition', () => {
    const s = fresh();
    const parent = id('parent');
    const removed = id('removed');
    const pinned = id('pinned');
    const free = id('free');
    s.registerNode(
      createNode({
        id: parent,
        container: { strategyId: 'strip', allowsPinning: true, config: {} },
      }),
    );
    for (const id of [removed, pinned, free]) {
      s.registerNode(createNode({ id, kind: 'panel', parentId: parent }));
    }
    s.setPinned(pinned, 1);
    const seen = vi.fn();
    s.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id !== removed || machine !== 'lifecycle' || to !== 'destroyed') return;
      const order = s.truth.getNode(parent)?.container?.childOrder ?? [];
      seen(order.indexOf(pinned), s.getPinnedIndex(pinned));
    });

    s.unregisterNode(removed);

    expect(seen.mock.calls).toEqual([[1, 1]]);
    expect(s.truth.getNode(parent)?.container?.childOrder).toEqual([free, pinned]);
  });

  it('unregisters a leaf and emits node.unregistered', () => {
    const s = fresh();
    const cb = vi.fn();
    s.events.on('node.unregistered', cb);
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    s.unregisterNode(id('p'));
    expect(s.getNode(id('p'))).toBeUndefined();
    expect(s.getContainerView(id('z'))?.childOrder).toEqual([]);
    expect(cb).toHaveBeenCalledWith({ id: 'p' });
  });

  it('cascade-destroys descendants depth-first, leaves first', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('tray'),
        parentId: id('z'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('a'),
        parentId: id('tray'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('b'),
        parentId: id('tray'),
      }),
    );

    const order: string[] = [];
    s.events.on('node.unregistered', (e) => order.push(`unreg:${e.id}`));
    s.events.on('node.cascadeDestroyed', (e) =>
      order.push(`cascade:${e.parentId}:${[...e.descendantIds].join(',')}`),
    );

    s.unregisterNode(id('tray'));

    expect(order).toEqual(['unreg:a', 'unreg:b', 'cascade:tray:a,b', 'unreg:tray']);
    expect(s.getNode(id('a'))).toBeUndefined();
    expect(s.getNode(id('tray'))).toBeUndefined();
    expect(s.getContainerView(id('z'))?.childOrder).toEqual([]);
  });
});

describe('Store — moveNode', () => {
  function buildTwoZones(): Store {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z1'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z2'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p1'),
        parentId: id('z1'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p2'),
        parentId: id('z1'),
      }),
    );
    return s;
  }

  it('moves a panel between zones with atomic transit transitions', () => {
    const s = buildTwoZones();
    const transitions: string[] = [];
    s.events.on('node.transitioned', (e) => {
      if (e.machine === 'transit') transitions.push(`${e.from}→${e.to}`);
    });
    s.moveNode(id('p1'), id('z2'));
    expect(transitions).toEqual(['idle→releasing', 'releasing→claiming', 'claiming→idle']);
    expect(s.getContainerView(id('z1'))?.childOrder).toEqual(['p2']);
    expect(s.getContainerView(id('z2'))?.childOrder).toEqual(['p1']);
    expect(s.getNode(id('p1'))?.membership?.parentId).toBe('z2');
  });

  it('carries placement into the new parent', () => {
    const s = buildTwoZones();
    s.patchPlacement(id('p1'), { size: { w: 300 }, mine: 'kept' });
    s.moveNode(id('p1'), id('z2'));
    expect(s.getNode(id('p1'))?.membership?.placement).toEqual({
      size: { w: 300 },
      mine: 'kept',
    });
  });

  it('emits node.moved with from/to parents and indices', () => {
    const s = buildTwoZones();
    const cb = vi.fn();
    s.events.on('node.moved', cb);
    s.moveNode(id('p1'), id('z2'), 0);
    expect(cb).toHaveBeenCalledWith({
      id: 'p1',
      fromParentId: 'z1',
      toParentId: 'z2',
      fromIndex: 0,
      toIndex: 0,
    });
  });

  it('honors `at` insertion index', () => {
    const s = buildTwoZones();
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p3'),
        parentId: id('z2'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p4'),
        parentId: id('z2'),
      }),
    );
    s.moveNode(id('p1'), id('z2'), 1);
    expect(s.getContainerView(id('z2'))?.childOrder).toEqual(['p3', 'p1', 'p4']);
  });

  it('throws CycleError on self-move', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    expect(() => s.moveNode(id('p'), id('p'))).toThrow(CycleError);
  });

  it('throws CycleError on moving under a descendant', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('a'),
        parentId: id('z'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('b'),
        parentId: id('a'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    expect(() => s.moveNode(id('a'), id('b'))).toThrow(CycleError);
  });

  it('throws NodeNotFoundError on missing target parent', () => {
    const s = buildTwoZones();
    expect(() => s.moveNode(id('p1'), id('missing'))).toThrow(NodeNotFoundError);
  });

  it('replaces involved Node refs (record replacement)', () => {
    const s = buildTwoZones();
    const beforeP1 = s.getNode(id('p1'));
    const beforeZ1 = s.getNode(id('z1'));
    const beforeZ2 = s.getNode(id('z2'));
    s.moveNode(id('p1'), id('z2'));
    expect(s.getNode(id('p1'))).not.toBe(beforeP1);
    expect(s.getNode(id('z1'))).not.toBe(beforeZ1);
    expect(s.getNode(id('z2'))).not.toBe(beforeZ2);
  });
});

describe('Store — reorder + pinned slots', () => {
  it.each(['reorderInParent', 'moveNode', 'moveNodes'] as const)(
    '%s returns the pane to automatic grid placement even in the same slot',
    (operation) => {
      const s = fresh();
      const z = id('grid');
      const a = id('a');
      s.registerNode(createNode({ id: z, container: { strategyId: 'grid', config: {} } }));
      s.registerNode(createNode({ id: a, parentId: z, placement: { cell: { col: 2, row: 0 } } }));
      if (operation === 'reorderInParent') s.reorderInParent(a, 0, { clearCell: true });
      else if (operation === 'moveNode') s.moveNode(a, z, 0, { clearCell: true });
      else s.moveNodes([a], z, 0, { clearCell: true });
      expect(s.truth.getNode(a)?.membership?.placement?.cell).toBeUndefined();
      expect(s.getContainerView(z)?.childOrder).toEqual([a]);
    },
  );

  it('replaces an array config instead of merging it like a record', () => {
    const s = fresh();
    const z = id('array-config');
    s.registerNode(
      createNode({ id: z, container: { strategyId: 'custom', config: [100, 150, 200] } }),
    );
    s.updateContainerConfig(z, [120, 180]);
    expect(s.getContainerView(z)?.config).toEqual([120, 180]);
  });

  it('reorderInParent emits node.reordered with from/to indices', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('a'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('b'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('c'),
        parentId: id('z'),
      }),
    );
    const cb = vi.fn();
    s.events.on('node.reordered', cb);
    s.reorderInParent(id('c'), 0);
    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['c', 'a', 'b']);
    expect(cb).toHaveBeenCalledWith({
      parentId: 'z',
      id: 'c',
      fromIndex: 2,
      toIndex: 0,
    });
  });

  it('a pinned child holds its slot against a third-party reorder', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('a'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('b'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('c'),
        parentId: id('z'),
      }),
    );
    s.setPinned(id('a'), 0);
    // Try to put c before a — a holds index 0, so c lands after it.
    s.reorderInParent(id('c'), 0);
    const ids = s.getContainerView(id('z'))?.childOrder ?? [];
    expect(ids[0]).toBe('a');
  });
});

describe('Store — placement / meta', () => {
  it('patchPlacement merges and undefined deletes; emits batched changes', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
        placement: { a: 1 },
      }),
    );
    const cb = vi.fn();
    s.events.on('node.placementChanged', cb);
    s.patchPlacement(id('p'), { a: 2, b: 3 });
    expect(s.getPlacement(id('p'))).toEqual({ a: 2, b: 3 });
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]?.[0].changes).toEqual({
      a: { from: 1, to: 2 },
      b: { from: undefined, to: 3 },
    });
    s.patchPlacement(id('p'), { a: undefined });
    expect(s.getPlacement(id('p'))).toEqual({ b: 3 });
  });

  it('patchPlacement throws when membership is missing', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(() => s.patchPlacement(id('z'), { a: 1 })).toThrow(CapabilityMissingError);
  });

  it('setMeta merges and undefined deletes', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
        meta: { title: 'x' },
      }),
    );
    s.setMeta(id('z'), { title: 'y', desc: 'd' });
    expect(s.getMeta(id('z'))).toEqual({ title: 'y', desc: 'd' });
  });
});

describe('Store — container config', () => {
  it('merge-patches object configs; emits configChanged', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 2, rows: 3 } },
        id: id('z'),
      }),
    );
    const cb = vi.fn();
    s.events.on('container.configChanged', cb);
    s.updateContainerConfig(id('z'), { cols: 4 });
    expect(s.getContainerView(id('z'))?.config).toEqual({ cols: 4, rows: 3 });
    expect(cb).toHaveBeenCalled();
  });

  it('stays quiet when a patch merges to the values already held', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 2, rows: 3 } },
        id: id('z'),
      }),
    );
    const cb = vi.fn();
    s.events.on('container.configChanged', cb);
    // A host recomputing its config on every resize hands over a fresh object
    // each time; only the values decide whether anything changed.
    s.updateContainerConfig(id('z'), { cols: 2 });
    s.updateContainerConfig(id('z'), { cols: 2, rows: 3 });
    expect(cb).not.toHaveBeenCalled();
  });

  it('still publishes when a delete is the only change', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 2, rows: 3 } },
        id: id('z'),
      }),
    );
    const cb = vi.fn();
    s.events.on('container.configChanged', cb);
    s.updateContainerConfig(id('z'), { rows: undefined });
    expect(s.getContainerView(id('z'))?.config).toEqual({ cols: 2 });
    expect(cb).toHaveBeenCalled();
  });

  it('setAllowsPinning false clears held pins', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    s.setPinned(id('p'), 0);
    s.setAllowsPinning(id('z'), false);
    expect(s.getPlacement(id('p'))).toEqual({});
    expect(s.getPinnedIndex(id('p'))).toBeNull();
  });
});

describe('Store — ensureContainer', () => {
  it('emits container.added when a node gains a container', () => {
    const s = fresh();
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('p') }));
    const rec = recordEvents(s, 'container.added');
    s.ensureContainer(id('p'), 'strip', { axis: 'x', fill: true });
    expect(rec.of('container.added')).toEqual([{ id: id('p'), strategyId: 'strip' }]);
    expect(s.getNode(id('p'))?.container?.strategyId).toBe('strip');
    rec.stop();
  });

  it('is silent when the node already has a container', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: { cols: 2 } },
        id: id('z'),
      }),
    );
    const rec = recordEvents(s, 'container.added');
    s.ensureContainer(id('z'), 'strip', { axis: 'x' });
    expect(rec.of('container.added')).toEqual([]);
    expect(s.getNode(id('z'))?.container?.strategyId).toBe('grid');
    rec.stop();
  });
});

describe('Store — removeContainer', () => {
  it('rejects a nonempty container and removes only the capability once empty', () => {
    const s = fresh();
    const parentId = id('tray');
    const childId = id('child');
    s.registerNode(createNode({ kind: 'panel', focus: true, id: parentId }));
    s.ensureContainer(parentId, 'strip', {});
    s.registerNode(createNode({ kind: 'panel', id: childId, parentId }));
    const rec = recordEvents(s, 'container.removed');
    expect(() => s.removeContainer(parentId)).toThrow(/still has children/);
    expect(s.getContainerView(parentId)?.childOrder).toEqual([childId]);
    expect(rec.of('container.removed')).toEqual([]);

    s.unregisterNode(childId);
    s.removeContainer(parentId);
    s.removeContainer(parentId);
    expect(s.getNode(parentId)?.container).toBeUndefined();
    expect(s.getNode(parentId)?.focus).toBeDefined();
    expect(rec.of('container.removed')).toEqual([{ id: parentId, strategyId: 'strip' }]);
    rec.stop();
  });
});

describe('Store — lifecycle', () => {
  it('show / hide transition lifecycle FSM', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    expect(s.getNode(id('p'))?.lifecycle.state).toBe('mounted');
    s.showNode(id('p'));
    expect(s.getNode(id('p'))?.lifecycle.state).toBe('visible');
    s.hideNode(id('p'));
    expect(s.getNode(id('p'))?.lifecycle.state).toBe('hidden');
  });
});

describe('Store — focus', () => {
  it('focusNode blurs previous before focusing new', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('a'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('b'),
        parentId: id('z'),
      }),
    );
    const events: StoreEvents['node.transitioned'][] = [];
    s.events.on('node.transitioned', (e) => {
      if (e.machine === 'focus') events.push(e);
    });
    s.focusNode(id('a'));
    s.focusNode(id('b'));
    expect(events.map((e) => `${e.id}:${e.from}→${e.to}`)).toEqual([
      'a:blurred→focused',
      'a:focused→blurred',
      'b:blurred→focused',
    ]);
    expect(s.focusedId).toBe('b');
  });

  it('focusNode on a node without focus capability throws', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(() => s.focusNode(id('z'))).toThrow(CapabilityMissingError);
  });

  it('unregistering the focused node clears focusedId', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    s.focusNode(id('p'));
    s.unregisterNode(id('p'));
    expect(s.focusedId).toBeNull();
  });
});

describe('Store — selectors', () => {
  it('getChildren returns nodes in childOrder order', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('a'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('b'),
        parentId: id('z'),
      }),
    );
    expect(s.getChildren(id('z')).map((n) => n.id)).toEqual(['a', 'b']);
  });

  it('getParent returns the parent node', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    expect(s.getParent(id('p'))?.id).toBe('z');
  });

  it('getAncestors returns root-to-self chain', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('tray'),
        parentId: id('z'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('leaf'),
        parentId: id('tray'),
      }),
    );
    expect(s.getAncestors(id('leaf')).map((n) => n.id)).toEqual(['z', 'tray', 'leaf']);
  });

  it('getRoot returns the root zone a node sits under, itself for a root', () => {
    const s = fresh();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: id('z') }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        id: id('tray'),
        parentId: id('z'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: id('leaf'), parentId: id('tray') }));
    expect(s.getRoot(id('leaf'))?.id).toBe('z');
    expect(s.getRoot(id('z'))?.id).toBe('z');
    expect(s.getRoot(id('missing'))).toBeUndefined();
  });

  it('getRoot follows a node moved to another root', () => {
    const s = fresh();
    for (const z of ['main', 'side']) {
      s.registerNode(
        createNode({ kind: 'zone', container: { strategyId: 'grid', config: {} }, id: id(z) }),
      );
    }
    s.registerNode(createNode({ kind: 'panel', id: id('p'), parentId: id('side') }));
    s.moveNode(id('p'), id('main'));
    expect(s.getRoot(id('p'))?.id).toBe('main');
  });

  it('isContainer / isMember / canFocus', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: id('g'),
        parentId: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    expect(s.isContainer(id('z'))).toBe(true);
    expect(s.isContainer(id('g'))).toBe(true);
    expect(s.isContainer(id('p'))).toBe(false);
    expect(s.isMember(id('z'))).toBe(false);
    expect(s.isMember(id('g'))).toBe(true);
    expect(s.isMember(id('p'))).toBe(true);
    expect(s.canFocus(id('p'))).toBe(true);
    expect(s.canFocus(id('g'))).toBe(false);
    expect(s.canFocus(id('z'))).toBe(false);
  });

  it('canFocus answers capability, not whether the node is focused', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('p'), parentId: id('z') }));
    s.showNode(id('p'));
    expect(s.focusedId).toBeNull();
    expect(s.canFocus(id('p'))).toBe(true);
    s.focusNode(id('p'));
    expect(s.canFocus(id('p'))).toBe(true);
  });
});

describe('Store — subscribe', () => {
  it('fires subscribers on microtask after mutation', async () => {
    const s = fresh();
    const cb = vi.fn();
    s.subscribe(cb);
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(cb).not.toHaveBeenCalled(); // batched to microtask
    await Promise.resolve();
    expect(cb).toHaveBeenCalled();
  });

  it('reports an async subscriber rejection and continues notifying', async () => {
    const store = fresh();
    const error = new Error('save failed');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const second = vi.fn();
    try {
      store.subscribe(async () => {
        await Promise.resolve();
        throw error;
      });
      store.subscribe(second);
      store.registerNode(createNode({ id: id('saved') }));
      await vi.waitFor(() => {
        expect(second).toHaveBeenCalledOnce();
        expect(log).toHaveBeenCalledWith('[windease] store subscriber threw', error);
      });
    } finally {
      log.mockRestore();
    }
  });

  it('works detached from the store, as useSyncExternalStore passes it', async () => {
    const s = fresh();
    const cb = vi.fn();
    const { subscribe } = s;
    const unsubscribe = subscribe(cb);
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    await Promise.resolve();
    expect(cb).toHaveBeenCalled();

    cb.mockClear();
    unsubscribe();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z2'),
      }),
    );
    await Promise.resolve();
    expect(cb).not.toHaveBeenCalled();
  });
});

describe('Store — activity', () => {
  it('getActivity returns {} when unset', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    expect(s.getActivity(id('z'))).toEqual({});
  });

  it('setActivity replaces the entire bag and emits a single event', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.patchActivity(id('z'), { busy: true, count: 1 });
    const cb = vi.fn();
    s.events.on('node.activityChanged', cb);
    s.setActivity(id('z'), { lastAt: 1000 });
    expect(s.getActivity(id('z'))).toEqual({ lastAt: 1000 });
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]?.[0]).toEqual({
      id: id('z'),
      changes: {
        busy: { from: true, to: undefined },
        count: { from: 1, to: undefined },
        lastAt: { from: undefined, to: 1000 },
      },
    });
  });

  it('setActivity({}) clears the bag', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.patchActivity(id('z'), { busy: true });
    s.setActivity(id('z'), {});
    expect(s.getActivity(id('z'))).toEqual({});
    expect(s.getNode(id('z'))?.activity).toBeUndefined();
  });

  it('patchActivity merges; undefined keys delete', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    const cb = vi.fn();
    s.events.on('node.activityChanged', cb);
    s.patchActivity(id('z'), { busy: true, count: 1 });
    expect(s.getActivity(id('z'))).toEqual({ busy: true, count: 1 });
    expect(cb).toHaveBeenCalledTimes(1);
    expect(cb.mock.calls[0]?.[0].changes).toEqual({
      busy: { from: undefined, to: true },
      count: { from: undefined, to: 1 },
    });
    s.patchActivity(id('z'), { busy: undefined });
    expect(s.getActivity(id('z'))).toEqual({ count: 1 });
    expect(cb).toHaveBeenCalledTimes(2);
    expect(cb.mock.calls[1]?.[0].changes).toEqual({
      busy: { from: true, to: undefined },
    });
  });

  it('no-op patches do not emit', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.patchActivity(id('z'), { busy: true });
    const cb = vi.fn();
    s.events.on('node.activityChanged', cb);
    s.patchActivity(id('z'), { busy: true });
    expect(cb).not.toHaveBeenCalled();
  });

  it('no-op setActivity (same keys + values) does not emit', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.setActivity(id('z'), { busy: true });
    const cb = vi.fn();
    s.events.on('node.activityChanged', cb);
    s.setActivity(id('z'), { busy: true });
    expect(cb).not.toHaveBeenCalled();
  });

  it('produces a fresh Node reference on change', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    const before = s.getNode(id('z'));
    s.patchActivity(id('z'), { busy: true });
    const after = s.getNode(id('z'));
    expect(after).not.toBe(before);
  });

  it('throws NodeNotFoundError when node is missing', () => {
    const s = fresh();
    expect(() => s.setActivity(id('missing'), { x: 1 })).toThrow(NodeNotFoundError);
    expect(() => s.patchActivity(id('missing'), { x: 1 })).toThrow(NodeNotFoundError);
  });

  it('getActivity on a missing node returns {}', () => {
    const s = fresh();
    expect(s.getActivity(id('missing'))).toEqual({});
  });
});

describe('Store — integration', () => {
  it('builds and rearranges a 3-level tree', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('tray'),
        parentId: id('z'),
        container: { strategyId: 'stack', config: {} },
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('leaf1'),
        parentId: id('tray'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('leaf2'),
        parentId: id('tray'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('other'),
        parentId: id('z'),
      }),
    );

    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['tray', 'other']);
    expect(s.getContainerView(id('tray'))?.childOrder).toEqual(['leaf1', 'leaf2']);

    // Move leaf1 out of tray into z
    s.moveNode(id('leaf1'), id('z'));
    expect(s.getContainerView(id('tray'))?.childOrder).toEqual(['leaf2']);
    expect(s.getContainerView(id('z'))?.childOrder).toContain('leaf1');
    expect(s.getNode(id('leaf1'))?.membership?.parentId).toBe('z');
  });
});

describe('Store — container state (side-channel)', () => {
  it('round-trips state via get/setContainerState', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: id('z'),
      }),
    );
    expect(s.getContainerState(id('z'))).toBeUndefined();
    s.setContainerState(id('z'), { ratio: 0.7 });
    expect(s.getContainerState(id('z'))).toEqual({ ratio: 0.7 });
  });

  it('emits container.stateChanged on write', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: id('z'),
      }),
    );
    const spy = vi.fn();
    s.events.on('container.stateChanged', spy);
    s.setContainerState(id('z'), { ratio: 0.4 });
    expect(spy).toHaveBeenCalledWith({ id: 'z', from: undefined, to: { ratio: 0.4 } });
  });

  it('skips emit + notify when state reference is unchanged', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: id('z'),
      }),
    );
    const state = { ratio: 0.5 };
    s.setContainerState(id('z'), state);
    const spy = vi.fn();
    s.events.on('container.stateChanged', spy);
    s.setContainerState(id('z'), state);
    expect(spy).not.toHaveBeenCalled();
  });

  it('throws CapabilityMissingError for nodes without container', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: id('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: id('p'),
        parentId: id('z'),
      }),
    );
    expect(() => s.setContainerState(id('p'), { ratio: 0.5 })).toThrow(CapabilityMissingError);
  });

  it('clears state when the container is unregistered', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: id('z'),
      }),
    );
    s.setContainerState(id('z'), { ratio: 0.7 });
    s.unregisterNode(id('z'));
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: id('z'),
      }),
    );
    expect(s.getContainerState(id('z'))).toBeUndefined();
  });

  it('stores state on node.container.state (so snapshot picks it up)', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: id('z'),
      }),
    );
    s.setContainerState(id('z'), { ratio: 0.3 });
    expect(s.getNode(id('z'))?.container?.state).toEqual({ ratio: 0.3 });
  });
});

describe('Store — accept / dragOut locks', () => {
  it('setLock({ accept: true }) locks drop-acceptance and emits node.lockChanged', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: id('z'),
      }),
    );
    const spy = vi.fn();
    s.events.on('node.lockChanged', spy);
    s.setLock(id('z'), { accept: true });
    expect(s.isLocked(id('z'), 'accept')).toBe(true);
    expect(spy).toHaveBeenCalledWith({ id: 'z', from: {}, to: { accept: true } });
  });

  it('setLock({ dragOut: true }) locks drag-out and emits node.lockChanged', () => {
    const s = fresh();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: id('z'),
      }),
    );
    const spy = vi.fn();
    s.events.on('node.lockChanged', spy);
    s.setLock(id('z'), { dragOut: true });
    expect(s.isLocked(id('z'), 'dragOut')).toBe(true);
    expect(spy).toHaveBeenCalledWith({ id: 'z', from: {}, to: { dragOut: true } });
  });
});
