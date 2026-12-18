import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import {
  DuplicateNodeError,
  InvariantViolationError,
  LockedError,
  NodeNotFoundError,
} from './errors.js';
import { asNodeId } from './node.js';
import { deserialize, graft, serialize } from './snapshot/index.js';
import { Store } from './store/index.js';
import { recordEvents } from './test-utils/record-events.js';

/** root `z` → `a` (container, holds `a1`, `a2`) and `b`. */
function buildTree(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      id: asNodeId('z'),
      kind: 'zone',
      container: { strategyId: 'strip', config: { axis: 'x' } },
    }),
  );
  s.registerNode(
    createNode({
      id: asNodeId('a'),
      kind: 'group',
      parentId: asNodeId('z'),
      placement: { size: { w: 300 } },
      container: { strategyId: 'strip', config: { axis: 'y' } },
    }),
  );
  s.registerNode(
    createNode({
      id: asNodeId('a1'),
      kind: 'panel',
      parentId: asNodeId('a'),
      meta: { title: 'one' },
    }),
  );
  s.registerNode(createNode({ id: asNodeId('a2'), kind: 'panel', parentId: asNodeId('a') }));
  s.registerNode(createNode({ id: asNodeId('b'), kind: 'panel', parentId: asNodeId('z') }));
  return s;
}

describe('serialize with { root }', () => {
  it('includes only the named node and its descendants', () => {
    const snap = serialize(buildTree(), { root: asNodeId('a') });
    expect(snap.nodes.map((n) => n.id).sort()).toEqual(['a', 'a1', 'a2']);
    expect(snap.rootIds).toEqual(['a']);
    expect(snap.version).toBe(6);
  });

  it('drops the root membership and records its placement separately', () => {
    const snap = serialize(buildTree(), { root: asNodeId('a') });
    const root = snap.nodes.find((n) => n.id === 'a');
    expect(root?.membership).toBeUndefined();
    expect(snap.rootPlacement).toEqual({ size: { w: 300 } });
  });

  it('copies nested placement for both whole-store and subtree snapshots', () => {
    const s = buildTree();
    const id = asNodeId('a');
    const whole = serialize(s);
    const subtree = serialize(s, { root: id });
    const wholeSize = whole.nodes.find((node) => node.id === id)?.membership?.placement.size as {
      w: number;
    };
    const subtreeSize = subtree.rootPlacement?.size as { w: number };
    wholeSize.w = 400;
    subtreeSize.w = 500;
    expect(s.getPlacement(id)?.size).toEqual({ w: 300 });
  });

  it('keeps descendant membership intact', () => {
    const snap = serialize(buildTree(), { root: asNodeId('a') });
    expect(snap.nodes.find((n) => n.id === 'a1')?.membership?.parentId).toBe('a');
  });

  it('throws when the named root does not exist', () => {
    expect(() => serialize(buildTree(), { root: asNodeId('nope') })).toThrow(NodeNotFoundError);
  });

  it('is unchanged when no root is given', () => {
    const s = buildTree();
    expect(serialize(s)).toEqual(serialize(s, {}));
    expect(serialize(s).nodes).toHaveLength(5);
  });

  it('carries focusedId when the focused node is inside the subtree', () => {
    const s = buildTree();
    s.registerNode(
      createNode({ id: asNodeId('f'), kind: 'panel', parentId: asNodeId('a'), focus: true }),
    );
    s.focusNode(asNodeId('f'));
    expect(serialize(s, { root: asNodeId('a') }).focusedId).toBe('f');
  });

  it('drops focusedId when the focused node is outside the subtree', () => {
    const s = buildTree();
    s.registerNode(
      createNode({ id: asNodeId('g'), kind: 'panel', parentId: asNodeId('z'), focus: true }),
    );
    s.focusNode(asNodeId('g'));
    expect(serialize(s, { root: asNodeId('a') }).focusedId).toBeNull();
  });

  it('opens as a standalone store via deserialize', () => {
    const snap = serialize(buildTree(), { root: asNodeId('a') });
    const standalone = deserialize(snap);
    expect(standalone.getChildren(asNodeId('a')).map((n) => n.id)).toEqual(['a1', 'a2']);
    expect(standalone.getParent(asNodeId('a'))).toBeUndefined();
  });

  it('throws rather than crashing when the subtree root is destroyed', () => {
    const s = buildTree();
    const node = s.truth.getNode(asNodeId('a'));
    node?.lifecycle.send('destroy');
    expect(() => serialize(s, { root: asNodeId('a') })).toThrow(NodeNotFoundError);
  });
});

describe('graft validation', () => {
  it('rejects a colliding id and leaves the store completely untouched', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    const rec = recordEvents(s, 'node.registered', 'node.unregistered', 'node.reordered');

    expect(() => graft(s, snap, asNodeId('z'))).toThrow(DuplicateNodeError);

    expect(rec.log).toHaveLength(0);
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['a', 'b']);
    rec.stop();
  });

  it('grafts the whole subtree before a begin observer tries to claim a child ID', () => {
    const store = buildTree();
    const root = asNodeId('a');
    const child = asNodeId('a2');
    const snap = serialize(store, { root });
    store.unregisterNode(root);
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'graft') store.registerNode(createNode({ id: child }));
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    graft(store, snap, asNodeId('z'));

    expect(logged).toHaveBeenCalledExactlyOnceWith(
      '[windease] event listener threw',
      expect.any(DuplicateNodeError),
    );
    logged.mockRestore();
    expect(store.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'a']);
    expect(store.getChildren(root).map((n) => n.id)).toEqual(['a1', 'a2']);
    expect(store.rootIds).toEqual(['z']);
  });

  it.each(['accept', 'arrange'] as const)(
    'finishes a graft whose begin listener sets the %s lock, and refuses the next',
    (axis) => {
      const store = buildTree();
      const root = asNodeId('a');
      const host = asNodeId('z');
      const snap = serialize(store, { root });
      store.unregisterNode(root);
      const other = new Store();
      other.registerNode(createNode({ id: asNodeId('next') }));
      store.events.on('transaction.begin', ({ label }) => {
        if (label === 'graft') store.setLock(host, { [axis]: true });
      });

      graft(store, snap, host, { at: 0 });
      expect(() => graft(store, serialize(other), host, { at: 0 })).toThrow(LockedError);

      expect(store.getChildren(host).map((n) => n.id)).toEqual(['a', 'b']);
      expect(store.getChildren(root).map((n) => n.id)).toEqual(['a1', 'a2']);
    },
  );

  it('throws when the target parent does not exist', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    expect(() => graft(s, snap, asNodeId('nope'))).toThrow(NodeNotFoundError);
  });

  it('throws when the target parent has no container', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    expect(() => graft(s, snap, asNodeId('b'))).toThrow(InvariantViolationError);
  });

  it('throws when the snapshot has more than one root', () => {
    const s = buildTree();
    const two = new Store();
    two.registerNode(
      createNode({ id: asNodeId('r1'), container: { strategyId: 'strip', config: {} } }),
    );
    two.registerNode(createNode({ id: asNodeId('r2') }));
    const snap = serialize(two);
    expect(snap.rootIds).toEqual(['r1', 'r2']);

    expect(() => graft(s, snap, asNodeId('z'))).toThrow(InvariantViolationError);
  });

  it('refuses an accept-locked parent, and force overrides', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    s.setLock(asNodeId('z'), { accept: true });

    expect(() => graft(s, snap, asNodeId('z'))).toThrow(LockedError);
    expect(graft(s, snap, asNodeId('z'), { force: true })).toBe('a');
  });

  it('refuses an indexed graft into an arrange-locked parent, mutating nothing', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    const before = s.getNode(asNodeId('z'))?.container?.childOrder.map(String);
    s.setLock(asNodeId('z'), { arrange: true });

    // The rejection has to be a pre-pass because transact does not undo registrations.
    expect(() => graft(s, snap, asNodeId('z'), { at: 0 })).toThrow(LockedError);
    expect(s.truth.getNode(asNodeId('a'))).toBeUndefined();
    expect(s.getNode(asNodeId('z'))?.container?.childOrder.map(String)).toEqual(before);
    expect(graft(s, snap, asNodeId('z'), { at: 0, force: true })).toBe('a');
  });

  it('checks the arrange lock before an appended graft would restore a pin', () => {
    const store = buildTree();
    const root = asNodeId('b');
    const parent = asNodeId('z');
    store.setPinned(root);
    const snapshot = serialize(store, { root });
    store.unregisterNode(root);
    store.setLock(parent, { arrange: true });
    const before = serialize(store);
    expect(() => graft(store, snapshot, parent)).toThrow(LockedError);
    expect(serialize(store)).toEqual(before);
    expect(graft(store, snapshot, parent, { force: true })).toBe(root);
    expect(store.getPinnedIndex(root)).toBe(1);
  });

  it('does not retake a graft’s pin when its destination stops allowing pins during registration', () => {
    const store = buildTree();
    const root = asNodeId('b');
    const parent = asNodeId('z');
    store.setPinned(root);
    const snapshot = serialize(store, { root });
    store.unregisterNode(root);
    store.events.on('node.registered', ({ id }) => {
      if (id === root) store.setAllowsPinning(parent, false);
    });
    expect(graft(store, snapshot, parent)).toBe(root);
    expect(store.truth.getNode(root)?.membership?.parentId).toBe(parent);
    expect(store.getPinnedIndex(root)).toBeNull();
  });

  it('grafts a move-locked root into an explicit order index without losing its cell', () => {
    const s = buildTree();
    const id = asNodeId('a');
    const parent = asNodeId('z');
    s.setStrategy(parent, 'grid');
    s.patchPlacement(id, { cell: { col: 2, row: 1 } });
    s.setLock(id, { move: true });
    const snap = serialize(s, { root: id });
    s.unregisterNode(id);
    expect(graft(s, snap, parent, { at: 0 })).toBe(id);
    expect(s.getContainerView(parent)?.childOrder).toEqual([id, 'b']);
    expect(s.getPlacement(id)?.cell).toEqual({ col: 2, row: 1 });
    expect(s.isLocked(id, 'move')).toBe(true);
  });

  it('appends into an arrange-locked parent, which only accept governs', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    s.setLock(asNodeId('z'), { arrange: true });
    expect(graft(s, snap, asNodeId('z'))).toBe('a');
  });

  it('rejects a deep colliding id without partially grafting', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    // Re-take 'a2' only, so the collision is on a non-root node the walk
    // would reach after 'a' and 'a1' had already registered.
    s.registerNode(createNode({ id: asNodeId('a2'), kind: 'panel', parentId: asNodeId('z') }));

    const rec = recordEvents(s, 'node.registered', 'node.reordered');
    expect(() => graft(s, snap, asNodeId('z'))).toThrow(DuplicateNodeError);

    expect(rec.log).toHaveLength(0);
    expect(s.getNode(asNodeId('a'))).toBeUndefined();
    expect(s.getNode(asNodeId('a1'))).toBeUndefined();
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'a2']);
    rec.stop();
  });
});

describe('graft validates the whole snapshot before registering any of it', () => {
  it('rejects a child listed twice without partially grafting', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    const a = snap.nodes.find((n) => n.id === 'a');
    (a?.container as { childOrder: string[] }).childOrder = ['a1', 'a1', 'a2'];

    expect(() => graft(s, snap, asNodeId('z'))).toThrow(DuplicateNodeError);
    expect(s.getNode(asNodeId('a'))).toBeUndefined();
    expect(s.getNode(asNodeId('a1'))).toBeUndefined();
  });

  it('rejects a node the root does not reach instead of dropping it', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    snap.nodes.push({ id: 'stray', kind: 'panel', lifecycle: 'mounted' });

    expect(() => graft(s, snap, asNodeId('z'))).toThrow(InvariantViolationError);
    expect(s.getNode(asNodeId('a'))).toBeUndefined();
  });
});

describe('graft attaches', () => {
  it('round-trips a subtree back under the same parent', () => {
    const s = buildTree();
    const before = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b']);

    const id = graft(s, before, asNodeId('z'));

    expect(id).toBe('a');
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'a']);
    expect(s.getChildren(asNodeId('a')).map((n) => n.id)).toEqual(['a1', 'a2']);
    expect(s.getMeta(asNodeId('a1'))).toEqual({ title: 'one' });
    expect(serialize(s, { root: asNodeId('a') })).toEqual(before);
  });

  it('restores the root placement it was serialized with', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    graft(s, snap, asNodeId('z'));
    expect(s.getPlacement(asNodeId('a'))).toEqual({ size: { w: 300 } });
  });

  it('grafts into a different parent, and into a second store', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));

    const fresh = new Store();
    fresh.registerNode(
      createNode({ id: asNodeId('host'), container: { strategyId: 'grid', config: {} } }),
    );
    expect(graft(fresh, snap, asNodeId('host'))).toBe('a');
    expect(fresh.getChildren(asNodeId('host')).map((n) => n.id)).toEqual(['a']);
    expect(fresh.getChildren(asNodeId('a')).map((n) => n.id)).toEqual(['a1', 'a2']);
  });

  it('is a single transaction', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    const rec = recordEvents(s, 'transaction.begin', 'transaction.end', 'node.registered');

    graft(s, snap, asNodeId('z'));

    expect(rec.of('transaction.begin')).toHaveLength(1);
    expect(rec.of('transaction.end')).toHaveLength(1);
    expect(rec.of('node.registered')).toHaveLength(3);
    expect(rec.log[0]?.name).toBe('transaction.begin');
    expect(rec.log.at(-1)?.name).toBe('transaction.end');
    rec.stop();
  });

  it('grafts a leaf root that has no container', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('b') });
    expect(snap.nodes).toHaveLength(1);
    s.unregisterNode(asNodeId('b'));

    expect(graft(s, snap, asNodeId('a'))).toBe('b');
    expect(s.getChildren(asNodeId('a')).map((n) => n.id)).toEqual(['a1', 'a2', 'b']);
  });
});

describe('graft at an index', () => {
  it('inserts at the requested index', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    s.registerNode(createNode({ id: asNodeId('c'), kind: 'panel', parentId: asNodeId('z') }));
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'c']);

    graft(s, snap, asNodeId('z'), { at: 1 });

    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'a', 'c']);
  });

  it('leaves the order of a different parent chosen by a registration observer', () => {
    const store = buildTree();
    const root = asNodeId('a');
    const host = asNodeId('z');
    const destination = asNodeId('other');
    const existing = asNodeId('existing');
    const snap = serialize(store, { root });
    store.unregisterNode(root);
    store.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    store.registerNode(createNode({ id: existing, parentId: destination }));
    store.setLock(destination, { arrange: true });
    store.events.on('node.registered', ({ id }) => {
      if (id === root) store.moveNode(root, destination);
    });

    expect(graft(store, snap, host, { at: 0 })).toBe(root);
    expect(store.truth.getNode(destination)?.container?.childOrder).toEqual([existing, root]);
    expect(store.truth.getNode(root)?.container?.childOrder).toEqual(['a1', 'a2']);
    expect(store.truth.getNode(host)?.container?.childOrder).toEqual(['b']);
  });

  it.each([false, true])(
    'stops grafting when a registration observer removes the root (replacement %s)',
    (replace) => {
      const store = buildTree();
      const root = asNodeId('a');
      const host = asNodeId('z');
      const snap = serialize(store, { root });
      store.unregisterNode(root);
      let rejected = false;
      store.events.on('node.registered', ({ id }) => {
        if (id !== root || rejected) return;
        rejected = true;
        store.unregisterNode(root);
        if (replace) {
          store.registerNode(
            createNode({
              id: root,
              parentId: host,
              container: { strategyId: 'strip', config: {} },
            }),
          );
        }
      });

      expect(graft(store, snap, host, { at: 0 })).toBe(root);
      expect(store.truth.getNode(asNodeId('a1'))).toBeUndefined();
      expect(store.truth.getNode(asNodeId('a2'))).toBeUndefined();
      expect(store.truth.getNode(host)?.container?.childOrder).toEqual(
        replace ? ['b', 'a'] : ['b'],
      );
    },
  );

  it('lands after a pinned head when asked for index 0', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    s.setPinned(asNodeId('b'), 0);

    graft(s, snap, asNodeId('z'), { at: 0 });

    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'a']);
  });

  it('realigns a carried pin to the slot the root lands in', () => {
    const s = buildTree();
    s.setPinned(asNodeId('a'), 0);
    const snap = serialize(s, { root: asNodeId('a') });
    expect(snap.rootPlacement?.pinned).toBe(true);
    s.unregisterNode(asNodeId('a'));
    s.registerNode(createNode({ id: asNodeId('c'), kind: 'panel', parentId: asNodeId('z') }));

    graft(s, snap, asNodeId('z'));

    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'c', 'a']);
    expect(s.getPinnedIndex(asNodeId('a'))).toBe(2);
    // The stale pin at 0 would have held that slot against this move.
    s.reorderInParent(asNodeId('c'), 0);
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['c', 'b', 'a']);
  });

  it('drops a carried pin in a parent that disallows pinning', () => {
    const s = buildTree();
    s.setPinned(asNodeId('a'), 0);
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));
    s.setAllowsPinning(asNodeId('z'), false);

    graft(s, snap, asNodeId('z'));

    expect(s.getPinnedIndex(asNodeId('a'))).toBeNull();
  });

  it('clamps an index past the end to an append', () => {
    const s = buildTree();
    const snap = serialize(s, { root: asNodeId('a') });
    s.unregisterNode(asNodeId('a'));

    graft(s, snap, asNodeId('z'), { at: 99 });

    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['b', 'a']);
  });
});

describe('graft and focus', () => {
  it('does not steal focus from the node that has it', () => {
    const s = buildTree();
    s.registerNode(
      createNode({ id: asNodeId('f'), kind: 'panel', parentId: asNodeId('a'), focus: true }),
    );
    s.focusNode(asNodeId('f'));
    const snap = serialize(s, { root: asNodeId('a') });
    expect(snap.focusedId).toBe('f');

    s.unregisterNode(asNodeId('a'));
    s.registerNode(
      createNode({ id: asNodeId('keeper'), kind: 'panel', parentId: asNodeId('z'), focus: true }),
    );
    s.focusNode(asNodeId('keeper'));

    graft(s, snap, asNodeId('z'));

    expect(s.focusedId).toBe('keeper');
    expect(s.getNode(asNodeId('f'))?.focus?.state).toBe('blurred');
  });

  it('does not claim focus even when the store has none', () => {
    const s = buildTree();
    s.registerNode(
      createNode({ id: asNodeId('f'), kind: 'panel', parentId: asNodeId('a'), focus: true }),
    );
    s.focusNode(asNodeId('f'));
    const snap = serialize(s, { root: asNodeId('a') });

    s.unregisterNode(asNodeId('a'));
    s.blurAll();
    expect(s.focusedId).toBeNull();

    graft(s, snap, asNodeId('z'));

    expect(s.focusedId).toBeNull();
  });
});

describe('graft migrates legacy snapshots', () => {
  it('accepts a v3 subtree snapshot and folds its lock fields', () => {
    const legacy = {
      version: 3,
      rootIds: ['old'],
      focusedId: null,
      nodes: [
        {
          id: 'old',
          kind: 'group',
          lifecycle: 'visible',
          container: {
            strategyId: 'strip',
            config: { axis: 'y' },
            childOrder: ['old1'],
            allowsPinning: true,
            allowsDrop: false,
          },
        },
        {
          id: 'old1',
          kind: 'panel',
          lifecycle: 'visible',
          membership: { parentId: 'old', placement: { locked: true } },
        },
      ],
    };

    const s = buildTree();
    const id = graft(s, legacy, asNodeId('z'));

    expect(id).toBe('old');
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['a', 'b', 'old']);
    expect(s.isLocked(asNodeId('old'), 'accept')).toBe(true);
    expect(s.isLocked(asNodeId('old1'), 'move')).toBe(true);
    expect(s.getPlacement(asNodeId('old1')).locked).toBeUndefined();
  });

  it('folds a legacy lock out of rootPlacement', () => {
    const legacy = {
      version: 3,
      rootIds: ['old'],
      focusedId: null,
      rootPlacement: { locked: true, size: { w: 120 } },
      nodes: [{ id: 'old', kind: 'panel', lifecycle: 'visible' }],
    };

    const s = buildTree();
    graft(s, legacy, asNodeId('z'));

    expect(s.isLocked(asNodeId('old'), 'move')).toBe(true);
    expect(s.getPlacement(asNodeId('old')).locked).toBeUndefined();
    expect(s.getPlacement(asNodeId('old')).size).toEqual({ w: 120 });
  });

  it('drops an explicitly unlocked v3 root placement key when grafting', () => {
    const store = buildTree();
    const snap = {
      version: 3,
      rootIds: ['legacy'],
      nodes: [{ id: 'legacy', kind: 'panel', lifecycle: 'visible' }],
      rootPlacement: { locked: false, size: { w: 120 } },
    };
    const id = graft(store, snap, asNodeId('z'));
    expect(store.getLock(id)).toEqual({});
    expect(store.getPlacement(id)).toEqual({ size: { w: 120 } });
    expect(snap.rootPlacement.locked).toBe(false);
  });

  it('ignores legacy placement locks on a restored standalone root', () => {
    const id = asNodeId('old');
    const legacy = {
      version: 3,
      rootIds: [id],
      focusedId: null,
      rootPlacement: { locked: true, size: { w: 120 } },
      nodes: [{ id, lifecycle: 'visible', lock: { hide: true } }],
    };
    const store = deserialize(legacy);
    expect(store.getLock(id)).toEqual({ hide: true });
    expect(store.truth.getNode(id)?.membership).toBeUndefined();
    expect(legacy.rootPlacement).toEqual({ locked: true, size: { w: 120 } });
  });
});

describe('README subtree example', () => {
  it('runs as documented', () => {
    const store = buildTree();
    const workspaceId = asNodeId('a');
    const dockId = asNodeId('z');

    const saved = serialize(store, { root: workspaceId });
    store.unregisterNode(workspaceId);
    graft(store, saved, dockId, { at: 0 });

    expect(store.getChildren(dockId).map((n) => n.id)).toContain('a');
  });
});
