import { describe, expect, it, vi } from 'vitest';
import { createNode } from './constructors.js';
import { ContainerHost } from './container-host/index.js';
import { DragEngine } from './drag-engine/index.js';
import { DuplicateNodeError, InvariantViolationError, WindeaseError } from './errors.js';
import { bindAnnouncer } from './focus/announcer.js';
import { HistoryController } from './history.js';
import { REGISTER_SNAPSHOT_NODE } from './internal-snapshot-registration.js';
import { stackStrategy } from './layout/stack.js';
import { stripStrategy } from './layout/strip/index.js';
import { limitHints } from './layout-node-adapter.js';
import { asNodeId, type NodeHints } from './node.js';
import {
  deserialize,
  graft,
  type SerializedNode,
  type SerializedStore,
  serialize,
} from './snapshot/index.js';
import { coreOf } from './store/core.js';
import { Store } from './store/index.js';
import type { TruthNodeMap } from './store/write.js';

function buildSampleStore(): Store {
  const s = new Store();
  s.registerNode(
    createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: { axis: 'y' } },
      id: asNodeId('z'),
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p1'),
      parentId: asNodeId('z'),
      meta: { title: 'one' },
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('p2'),
      parentId: asNodeId('z'),
      container: { strategyId: 'stack', config: {} },
    }),
  );
  s.registerNode(
    createNode({
      kind: 'panel',
      focus: true,
      id: asNodeId('leaf'),
      parentId: asNodeId('p2'),
    }),
  );
  s.setPinned(asNodeId('p1'));
  return s;
}

describe('serialize / deserialize — v4 round-trip', () => {
  it('omits retained destroyed roots and their descendants', () => {
    const store = buildSampleStore();
    const root = asNodeId('z');
    store.truth.getNode(root)?.lifecycle.send('destroy');
    const snapshot = serialize(store);
    expect(snapshot.rootIds).toEqual([]);
    expect(snapshot.nodes).toEqual([]);
    expect(deserialize(snapshot).truth.rootIds).toEqual([]);
  });

  it('omits destroyed child links from full and scoped snapshots', () => {
    const store = buildSampleStore();
    const root = asNodeId('z');
    store.truth.getNode(asNodeId('p2'))?.lifecycle.send('destroy');
    for (const snapshot of [serialize(store), serialize(store, { root })]) {
      expect(snapshot.nodes.map(({ id }) => id)).toEqual(['z', 'p1']);
      expect(snapshot.nodes[0]?.container?.childOrder).toEqual(['p1']);
      expect(deserialize(snapshot).truth.getNode(root)?.container?.childOrder).toEqual(['p1']);
    }
  });

  it('saves the pin at its persisted slot after omitting a destroyed sibling', () => {
    const store = buildSampleStore();
    const root = asNodeId('z');
    const pinned = asNodeId('p2');
    store.setPinned(pinned, 1);
    store.truth.getNode(asNodeId('p1'))?.lifecycle.send('destroy');
    for (const snapshot of [serialize(store), serialize(store, { root })]) {
      expect(snapshot.nodes[0]?.container?.childOrder).toEqual(['p2']);
      expect(snapshot.nodes.find((node) => node.id === pinned)?.membership?.placement.pinned).toBe(
        true,
      );
      expect(deserialize(snapshot).getPinnedIndex(pinned)).toBe(0);
    }
    expect(store.getPinnedIndex(pinned)).toBe(1);
  });

  it('records an in-place workspace load as a single history step', async () => {
    const store = new Store();
    const incoming = new Store();
    for (const id of ['first', 'second']) store.registerNode(createNode({ id: asNodeId(id) }));
    incoming.registerNode(createNode({ id: asNodeId('loaded') }));
    store.flushNow();
    const history = new HistoryController<SerializedStore>({
      equals: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    });
    history.push(serialize(store));
    store.subscribe(() => history.push(serialize(store)));
    store.events.on('transaction.begin', () => history.beginTransaction());
    store.events.on('transaction.end', () => history.endTransaction(serialize(store)));

    deserialize(store, serialize(incoming));
    await Promise.resolve();
    expect(history.current()?.rootIds).toEqual(['loaded']);
    expect(history.undo()?.rootIds).toEqual(['first', 'second']);
    expect(history.canUndo()).toBe(false);
    expect(history.redo()?.rootIds).toEqual(['loaded']);
  });

  it('uses stable root and child order rather than node registration order', () => {
    const store = new Store();
    for (const id of ['left', 'right']) {
      store.registerNode(
        createNode({ id: asNodeId(id), container: { strategyId: 'strip', config: {} } }),
      );
    }
    store.registerNode(createNode({ id: asNodeId('child'), parentId: asNodeId('left') }));
    const snapshot = serialize(store);
    expect(snapshot.nodes.map(({ id }) => id)).toEqual(['left', 'child', 'right']);
    expect(JSON.stringify(serialize(deserialize(snapshot)))).toBe(JSON.stringify(snapshot));
  });

  it.each(['removes', 'replaces'])(
    'finishes loading other roots when a registration listener %s a snapshot parent',
    (action) => {
      const target = new Store();
      const parent = asNodeId('parent');
      const original = asNodeId('original');
      const replacement = createNode({
        id: parent,
        container: { strategyId: 'strip', config: {} },
      });
      target.registerNode(createNode({ id: original }));
      const snap: SerializedStore = {
        version: 6,
        rootIds: [parent, 'other'],
        focusedId: null,
        nodes: [
          {
            id: parent,
            lifecycle: 'visible',
            container: {
              strategyId: 'strip',
              config: {},
              childOrder: ['child'],
              allowsPinning: true,
            },
          },
          { id: 'child', lifecycle: 'visible', membership: { parentId: parent, placement: {} } },
          { id: 'other', lifecycle: 'visible' },
        ],
      };
      let handled = false;
      target.events.on('node.registered', ({ id }) => {
        if (id !== parent || handled) return;
        handled = true;
        target.unregisterNode(parent);
        if (action === 'replaces') target.registerNode(replacement);
      });

      deserialize(target, snap);

      expect(target.getNode(original)).toBeUndefined();
      expect(target.getNode(asNodeId('child'))).toBeUndefined();
      expect(target.getNode(asNodeId('other'))?.lifecycle.state).toBe('visible');
      if (action === 'removes') expect(target.getNode(parent)).toBeUndefined();
      if (action === 'replaces') expect(target.getNode(parent)?.container?.childOrder).toEqual([]);
    },
  );

  it.each([
    ['hydrate', 'claims one of its IDs'],
    ['hydrate', 'removes its root container'],
    ['graft', 'claims one of its IDs'],
    ['graft', 'removes its root container'],
  ] as const)(
    '%s loads a whole saved subtree before a registration listener %s',
    (operation, action) => {
      const source = buildSampleStore();
      const root = asNodeId('z');
      const target = new Store();
      const destination = asNodeId('destination');
      if (operation === 'graft')
        target.registerNode(
          createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
        );
      const claims = action === 'claims one of its IDs';
      const claimant = createNode({ id: asNodeId('p2'), parentId: root, meta: { listener: true } });
      target.events.on('node.registered', ({ id }) => {
        if (id !== root) return;
        if (claims) target.registerNode(claimant);
        else target.removeContainer(root);
      });
      const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

      if (operation === 'graft') graft(target, serialize(source, { root }), destination);
      else deserialize(target, serialize(source));

      expect(logged).toHaveBeenCalledExactlyOnceWith(
        '[windease] event listener threw',
        expect.any(claims ? DuplicateNodeError : InvariantViolationError),
      );
      logged.mockRestore();
      expect(serialize(target, { root }).nodes).toEqual(serialize(source, { root }).nodes);
    },
  );

  it('repairs missing root and child links in both legacy and released v5 snapshots', () => {
    const source = buildSampleStore();
    const snapshot = { ...serialize(source), version: 5 };
    snapshot.rootIds.push('missing-root');
    snapshot.focusedId = 'missing-child';
    snapshot.nodes.find(({ id }) => id === 'z')?.container?.childOrder.push('missing-child');

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const legacy = deserialize({ ...snapshot, version: 4 });
      expect(warn).not.toHaveBeenCalled();

      const restored = deserialize(snapshot);
      for (const store of [legacy, restored]) {
        expect(store.truth.rootIds).toEqual(['z']);
        expect(store.truth.getNode(asNodeId('z'))?.container?.childOrder).toEqual(['p1', 'p2']);
        expect(store.truth.focusedId).toBeNull();
      }
      expect(warn).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('missing-child, missing-root'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('drops the saved descendants of a root omitted by a legacy serializer', () => {
    const snapshot = serialize(buildSampleStore());
    snapshot.rootIds.push('survivor');
    snapshot.nodes.push({ id: 'survivor', lifecycle: 'visible' });
    snapshot.nodes = snapshot.nodes.filter(({ id }) => id !== 'z');
    snapshot.focusedId = 'p1';

    const restored = deserialize({ ...snapshot, version: 4 });
    expect([...restored.truth.nodes.keys()]).toEqual(['survivor']);
    expect(restored.truth.focusedId).toBeNull();
  });

  it.each([4, 5])('prunes consecutive omitted containers in a v%s snapshot', (version) => {
    const input = {
      version,
      rootIds: ['z'],
      focusedId: 'lost',
      nodes: [
        {
          id: 'z',
          lifecycle: 'visible',
          container: {
            strategyId: 'strip',
            config: {},
            childOrder: ['missingOuter', 'live'],
          },
        },
        {
          id: 'lost',
          lifecycle: 'visible',
          membership: { parentId: 'missingInner', placement: {} },
        },
        { id: 'live', lifecycle: 'visible', membership: { parentId: 'z', placement: {} } },
      ],
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const restored = deserialize(input);
      expect([...restored.truth.nodes.keys()]).toEqual(['z', 'live']);
      expect(restored.truth.focusedId).toBeNull();
      const target = new Store();
      const host = asNodeId('host');
      target.registerNode(createNode({ id: host, container: { strategyId: 'strip', config: {} } }));
      const grafted = graft(target, input, host);
      expect(target.truth.getNode(asNodeId('lost'))).toBeUndefined();
      expect(target.truth.getNode(asNodeId('live'))?.membership?.parentId).toBe(grafted);
    } finally {
      warn.mockRestore();
    }
  });

  it('selects a grafted tab after its saved children are registered', () => {
    const target = buildSampleStore();
    const root = asNodeId('z');
    const source = new Store();
    const incoming = asNodeId('incoming');
    source.registerNode(
      createNode({ id: incoming, container: { strategyId: 'strip', config: {} } }),
    );
    const nested = asNodeId('nested');
    source.registerNode(createNode({ id: nested, parentId: incoming }));
    source.showNode(incoming);
    source.showNode(nested);

    const host = new ContainerHost(target, root, new Map([['stack', stackStrategy as never]]), {
      includeChild: (node) => !node.container || node.container.childOrder.length > 0,
    });
    target.updateContainerConfig(root, { show: 'dropped' });
    target.showNode(asNodeId('p1'));
    target.setActiveChild(root, asNodeId('p1'));

    graft(target, serialize(source, { root: incoming }), root);
    expect(target.getContainerView(root)?.config).toMatchObject({ activeId: incoming });
    host.destroy();
  });

  it.each(['mounted', 'reselected', 'hidden'])(
    'respects first-show selection for a %s grafted tab',
    (kind) => {
      const target = buildSampleStore();
      const root = asNodeId('z');
      const first = asNodeId('p1');
      const second = asNodeId('p2');
      const incoming = asNodeId('incoming');
      const source = new Store();
      source.registerNode(createNode({ id: incoming }));
      if (kind === 'hidden') {
        source.showNode(incoming);
        source.hideNode(incoming);
      }
      const host = new ContainerHost(target, root, new Map([['stack', stackStrategy as never]]), {
        includeChild: (node) => node.lifecycle.state === 'visible',
      });
      target.updateContainerConfig(root, { show: 'dropped' });
      target.showNode(first);
      target.showNode(second);
      target.setActiveChild(root, first);
      graft(target, serialize(source, { root: incoming }), root);
      expect(target.getContainerView(root)?.config).toMatchObject({ activeId: first });
      if (kind === 'reselected') target.setActiveChild(root, second);
      target.showNode(incoming);
      expect(target.getContainerView(root)?.config).toMatchObject({
        activeId: kind === 'mounted' ? incoming : kind === 'reselected' ? second : first,
      });
      host.destroy();
    },
  );

  it('preserves the active tab selected by a hydration observer', () => {
    const source = buildSampleStore();
    const root = asNodeId('z');
    const first = asNodeId('p1');
    source.updateContainerConfig(root, { show: 'dropped' });
    const target = new Store();
    target.events.on('node.registered', ({ id }) => {
      if (id === first) target.setActiveChild(root, first);
    });

    deserialize(target, serialize(source));

    expect(target.getContainerView(root)?.config).toMatchObject({ activeId: first });
  });

  it('preserves observer focus when the saved focused node has been replaced', () => {
    const source = buildSampleStore();
    const root = asNodeId('z');
    const first = asNodeId('p1');
    const savedFocus = asNodeId('p2');
    source.focusNode(savedFocus);
    const target = new Store();
    const replacement = createNode({ id: savedFocus, parentId: root, focus: true });
    let handled = false;
    target.events.on('node.registered', ({ id }) => {
      if (id !== savedFocus || handled) return;
      handled = true;
      target.unregisterNode(id);
      target.registerNode(replacement);
      target.focusNode(first);
    });

    deserialize(target, serialize(source));

    expect(target.truth.focusedId).toBe(first);
  });

  // Building and replacing 11,000 nodes can pass the default timeout under fleet contention.
  it('hydrates a deeply nested snapshot without using the call stack as traversal state', () => {
    const depth = 11_000;
    const nodes: SerializedNode[] = Array.from({ length: depth }, (_, index) => ({
      id: String(index),
      lifecycle: 'visible',
      ...(index === 0 ? {} : { membership: { parentId: String(index - 1), placement: {} } }),
      ...(index < depth - 1
        ? {
            container: {
              strategyId: 'strip',
              config: {},
              childOrder: [String(index + 1)],
              allowsPinning: true,
            },
          }
        : {}),
    }));
    const restored = deserialize({ version: 5, rootIds: ['0'], focusedId: null, nodes });
    expect(restored.truth.nodes.size).toBe(depth);
    expect(restored.truth.getNode(asNodeId(String(depth - 1)))?.membership?.parentId).toBe(
      String(depth - 2),
    );
    deserialize(restored, { version: 5, rootIds: [], focusedId: null, nodes: [] });
    expect(restored.truth.nodes.size).toBe(0);
  }, 30_000);

  it('hydrates child-first records for an admitted extra root in place', () => {
    const root = 'extra';
    const child = 'child';
    const target = buildSampleStore();
    const snapshot: SerializedStore = {
      version: 6,
      focusedId: null,
      rootIds: ['listed'],
      nodes: [
        { id: child, lifecycle: 'mounted', membership: { parentId: root, placement: {} } },
        { id: 'listed', lifecycle: 'mounted' },
        {
          id: root,
          lifecycle: 'mounted',
          container: { strategyId: 'strip', config: {}, childOrder: [child], allowsPinning: true },
        },
      ],
    };
    deserialize(target, snapshot);
    expect(target.truth.rootIds).toEqual(['listed', root]);
    expect(target.truth.getNode(asNodeId('z'))).toBeUndefined();
    expect(target.truth.getNode(asNodeId(child))?.membership?.parentId).toBe(root);
  });

  it('captures copies of nested node data, config and strategy state', () => {
    const store = new Store();
    const root = asNodeId('root');
    const child = asNodeId('child');
    store.registerNode(
      createNode({ id: root, container: { strategyId: 'strip', config: { options: { gap: 4 } } } }),
    );
    store.registerNode(
      createNode({
        id: child,
        parentId: root,
        placement: { size: { w: 80 } },
        meta: { info: { text: 'original' } },
        hints: { minSize: { w: 20, h: 10 } },
      }),
    );
    store.patchActivity(child, { nested: { status: 'idle' } });
    store.setContainerState(root, { pair: { split: 0.5 } });
    const snap = serialize(store);
    const [savedRoot, savedChild] = snap.nodes;
    (savedRoot!.container!.config as { options: { gap: number } }).options.gap = 12;
    (savedRoot!.container!.state as { pair: { split: number } }).pair.split = 0.25;
    (savedChild!.meta!.info as { text: string }).text = 'edited';
    (savedChild!.activity!.nested as { status: string }).status = 'busy';
    savedChild!.hints!.minSize!.w = 9;
    (savedChild!.membership!.placement.size as { w: number }).w = 42;
    expect(store.getContainerView(root)?.config).toEqual({ options: { gap: 4 } });
    expect(store.getContainerState(root)).toEqual({ pair: { split: 0.5 } });
    expect(store.truth.getNode(child)?.meta?.info).toEqual({ text: 'original' });
    expect(store.truth.getNode(child)?.activity?.nested).toEqual({ status: 'idle' });
    expect(store.truth.getNode(child)?.hints?.minSize?.w).toBe(20);
    expect(store.truth.getNode(child)?.membership?.placement.size).toEqual({ w: 80 });
  });

  it('preserves tree structure and capabilities', () => {
    const original = buildSampleStore();
    const snap = serialize(original);
    expect(snap.version).toBe(6);
    expect(snap.rootIds).toEqual(['z']);
    const restored = deserialize(snap);
    expect(restored.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2']);
    expect(restored.getContainerView(asNodeId('p2'))?.childOrder).toEqual(['leaf']);
    expect(restored.getNode(asNodeId('p1'))?.meta).toEqual({ title: 'one' });
    expect(restored.getNode(asNodeId('p1'))?.membership?.placement).toEqual({ pinned: true });
  });

  it('round-trips focus', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    s.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    s.focusNode(asNodeId('p'));
    const snap = serialize(s);
    expect(snap.focusedId).toBe('p');
    const restored = deserialize(snap);
    expect(restored.focusedId).toBe('p');
    expect(restored.getNode(asNodeId('p'))?.focus?.state).toBe('focused');
  });

  it('round-trips focus on an empty-string ID', () => {
    const store = new Store();
    const id = asNodeId('');
    store.registerNode(createNode({ id, focus: true }));
    store.showNode(id);
    store.focusNode(id);
    const restored = deserialize(serialize(store));
    expect(restored.truth.focusedId).toBe('');
    expect(restored.truth.getNode(id)?.focus?.state).toBe('focused');
  });

  it.each([
    { second: 'blurred', active: 'editor', code: 'conflicting-focus' },
    { second: 'focused', active: '', code: 'multi-focus' },
  ] as const)('rejects $code before replacing a live store', ({ second, active, code }) => {
    const target = buildSampleStore();
    const before = serialize(target);
    const snapshot: SerializedStore = {
      version: 6,
      rootIds: ['', 'editor'],
      focusedId: active,
      nodes: [
        { id: '', lifecycle: 'visible', focus: { state: 'focused' } },
        { id: 'editor', lifecycle: 'visible', focus: { state: second } },
      ],
    };
    expect(() => deserialize(target, snapshot)).toThrow(expect.objectContaining({ code }));
    expect(serialize(target)).toEqual(before);
  });

  it("restores focus without raising, keeping a raise: 'focus' container's order", () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'desktop', config: { raise: 'focus' } },
        id: asNodeId('z'),
      }),
    );
    for (const p of ['a', 'b']) {
      s.registerNode(
        createNode({ kind: 'panel', focus: true, id: asNodeId(p), parentId: asNodeId('z') }),
      );
    }
    s.focusNode(asNodeId('a'));
    s.reorderInParent(asNodeId('a'), 0);
    const restored = deserialize(serialize(s));
    expect(restored.focusedId).toBe('a');
    expect(restored.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b']);
  });

  it('round-trips container state (e.g. a resize ratio)', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'split', config: {} },
        id: asNodeId('z'),
      }),
    );
    s.setContainerState(asNodeId('z'), { ratio: 0.7 });
    const snap = serialize(s);
    const zoneSnap = snap.nodes.find((n) => n.id === 'z');
    expect(zoneSnap?.container?.state).toEqual({ ratio: 0.7 });
    const restored = deserialize(snap);
    expect(restored.getContainerState(asNodeId('z'))).toEqual({ ratio: 0.7 });
  });
});

describe('deserialize — version validation', () => {
  it('throws on missing version', () => {
    expect(() => deserialize({})).toThrow(WindeaseError);
  });
  it('throws on unknown version', () => {
    expect(() => deserialize({ version: 99, nodes: [], rootIds: [], focusedId: null })).toThrow(
      WindeaseError,
    );
  });
});

describe('deserialize — broken snapshot', () => {
  it('throws on orphan child', () => {
    const broken: SerializedStore = {
      version: 6,
      nodes: [
        {
          id: 'p',
          kind: 'panel',
          lifecycle: 'mounted',
          membership: { parentId: 'missing', placement: {} },
          focus: { state: 'blurred' },
        },
      ],
      rootIds: [],
      focusedId: null,
    };
    expect(() => deserialize(broken)).toThrow(/parentId missing/);
  });
});

describe('deserialize — a link to a node the snapshot lacks', () => {
  const live = () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'strip', config: {} },
        id: asNodeId('z'),
      }),
    );
    for (const p of ['a', 'b', 'c']) {
      s.registerNode(createNode({ kind: 'panel', id: asNodeId(p), parentId: asNodeId('z') }));
    }
    return s;
  };

  it('renumbers held slots when a released v5 snapshot omitted a destroyed child', () => {
    const target = live();
    const root = asNodeId('z');
    const pinned = asNodeId('b');
    target.setPinned(pinned, 1);
    const snap = { ...serialize(target), version: 5 };
    snap.nodes.find(({ id }) => id === pinned)!.membership!.placement.pinned = 1;
    snap.nodes = snap.nodes.filter(({ id }) => id !== 'a');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const restored = deserialize(snap);
      deserialize(target, snap);
      for (const store of [restored, target]) {
        expect(store.getContainerView(root)?.childOrder).toEqual(['b', 'c']);
        expect(store.getPinnedIndex(pinned)).toBe(0);
      }
      expect(warn.mock.calls).toEqual([
        [expect.stringContaining('descendants: a')],
        [expect.stringContaining('descendants: a')],
      ]);
      expect(snap.nodes.find(({ id }) => id === pinned)?.membership?.placement.pinned).toBe(1);
    } finally {
      warn.mockRestore();
    }
  });

  it('drops a listed missing root and surviving descendants', () => {
    const snap = { ...serialize(live()), version: 5 };
    snap.nodes = snap.nodes.filter(({ id }) => id !== 'z');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const restored = deserialize(snap);
      expect(restored.truth.rootIds).toEqual([]);
      expect(restored.truth.nodes.size).toBe(0);
      expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('a, b, c, z'));
    } finally {
      warn.mockRestore();
    }
  });

  it('grafts a released v5 subtree with a missing child link', () => {
    const root = asNodeId('z');
    const snapshot = { ...serialize(live(), { root }), version: 5 };
    snapshot.nodes = snapshot.nodes.filter(({ id }) => id !== 'a');
    const target = new Store();
    const destination = asNodeId('destination');
    target.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      expect(graft(target, snapshot, destination)).toBe(root);
      expect(target.getContainerView(root)?.childOrder).toEqual(['b', 'c']);
      expect(warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('descendants: a'));
    } finally {
      warn.mockRestore();
    }
  });
});

describe('deserialize — back-compat for legacy childIds key', () => {
  it('accepts container.childIds (old shape) as childOrder', () => {
    // Snapshot written by a 0.3.x build, where containers still used `childIds`.
    const legacy = {
      version: 2,
      nodes: [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childIds: ['p1', 'p2'],
            allowsPinning: false,
          },
        },
        {
          id: 'p1',
          kind: 'panel',
          lifecycle: 'mounted',
          slot: { parentId: 'z', placement: {} },
          focus: { state: 'blurred' },
        },
        {
          id: 'p2',
          kind: 'panel',
          lifecycle: 'mounted',
          slot: { parentId: 'z', placement: {} },
          focus: { state: 'blurred' },
        },
      ],
      rootIds: ['z'],
      focusedId: null,
    };
    const restored = deserialize(legacy);
    expect(restored.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2']);
  });
});

describe('deserialize — back-compat for legacy v2 slot key', () => {
  // v2 named the parent-membership capability `slot`. Snapshots persisted by
  // 0.8.0 and earlier must still hydrate.
  const v2Snapshot = {
    version: 2,
    nodes: [
      {
        id: 'z',
        kind: 'zone',
        lifecycle: 'mounted',
        container: {
          strategyId: 'stack',
          config: {},
          childOrder: ['p'],
          allowsPinning: true,
        },
      },
      {
        id: 'p',
        kind: 'panel',
        lifecycle: 'mounted',
        slot: { parentId: 'z', placement: { pinned: true, size: { h: 120 } } },
        focus: { state: 'blurred' },
      },
    ],
    rootIds: ['z'],
    focusedId: null,
  };

  it('hydrates a v2 slot into membership, keeping its pin', () => {
    const restored = deserialize(structuredClone(v2Snapshot));
    const p = restored.getNode(asNodeId('p'));
    expect(p?.membership?.parentId).toBe('z');
    expect(p?.membership?.placement).toEqual({ pinned: true, size: { h: 120 } });
    expect(restored.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p']);
  });

  it('re-serializes a hydrated v2 snapshot as v6 with membership', () => {
    const reserialized = serialize(deserialize(structuredClone(v2Snapshot)));
    expect(reserialized.version).toBe(6);
    const p = reserialized.nodes.find((n) => n.id === 'p');
    expect(p?.membership?.parentId).toBe('z');
    expect(p).not.toHaveProperty('slot');
  });
});

describe('deserialize — rejects v1 snapshots', () => {
  it('throws on version: 1', () => {
    expect(() => deserialize({ version: 1, zones: [], windows: [] })).toThrow(/version: 1/);
  });
});

describe('snapshot v3 — activity', () => {
  it('round-trips activity verbatim', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    store.patchActivity(asNodeId('p'), { busy: true, lastAt: 1234 });
    const snap = serialize(store);
    const pSerialized = snap.nodes.find((n) => n.id === 'p')!;
    expect(pSerialized.activity).toEqual({ busy: true, lastAt: 1234 });

    const hydrated = deserialize(snap);
    expect(hydrated.getActivity(asNodeId('p'))).toEqual({ busy: true, lastAt: 1234 });
  });

  it('omits activity from snapshot when empty', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    const snap = serialize(store);
    expect(snap.nodes.find((n) => n.id === 'p')!.activity).toBeUndefined();
  });

  it('omits activity after setActivity({}) clears it', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'grid', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    store.patchActivity(asNodeId('p'), { busy: true });
    store.setActivity(asNodeId('p'), {});
    const snap = serialize(store);
    expect(snap.nodes.find((n) => n.id === 'p')!.activity).toBeUndefined();
  });
});

describe('serialize — groups + recursion', () => {
  it('serializes a group inside a zone', () => {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    const groupNode = createNode({
      kind: 'zone',
      container: { strategyId: 'stack', config: { axis: 'x' } },
      id: asNodeId('g'),
      parentId: asNodeId('z'),
    });
    groupNode.kind = 'group';
    s.registerNode(groupNode);
    const snap = serialize(s);
    const group = snap.nodes.find((n) => n.id === 'g');
    expect(group?.kind).toBe('group');
    expect(group?.container?.strategyId).toBe('stack');
    expect(group?.membership?.parentId).toBe('z');
    expect(group?.focus).toBeUndefined();
    const restored = deserialize(snap);
    expect(restored.getNode(asNodeId('g'))?.container).toBeDefined();
    expect(restored.getNode(asNodeId('g'))?.focus).toBeUndefined();
  });
});

describe('snapshot — placement.size and hints.maxSize', () => {
  it('round-trips placement.size on a membership', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
        placement: { size: { h: 180 } },
      }),
    );
    const snap = serialize(store);
    const restored = deserialize(snap);
    const placement = restored.getNode(asNodeId('a'))?.membership?.placement as {
      size: { h: number };
    };
    expect(placement.size).toEqual({ h: 180 });
  });

  it('round-trips hints.maxSize', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('a'),
        parentId: asNodeId('z'),
        hints: { minSize: { w: 10, h: 10 }, maxSize: { w: 400, h: 400 } },
      }),
    );
    const snap = serialize(store);
    const restored = deserialize(snap);
    expect(restored.getNode(asNodeId('a'))?.hints?.maxSize).toEqual({ w: 400, h: 400 });
  });

  it('round-trips every hint through JSON, and types them on SerializedNode', () => {
    const hints: NodeHints = {
      minSize: { w: 10, h: 10 },
      maxSize: { w: 400, h: 400 },
      preferredSize: { w: 200, h: 100 },
      aspect: 1.5,
      turn: 30,
      sizing: { w: 'content' },
      render: 'flow',
    };
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
        hints,
      }),
    );
    const snap: SerializedStore = JSON.parse(JSON.stringify(serialize(store)));
    const serialized: NodeHints | undefined = snap.nodes.find((n) => n.id === 'z')?.hints;
    expect(serialized).toEqual(hints);
    expect(deserialize(snap).getNode(asNodeId('z'))?.hints).toEqual(hints);
  });
});

describe('snapshot v4 — lock round-trip', () => {
  it('round-trips a single-axis lock', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    store.setLock(asNodeId('p'), { destroy: true });
    const snap = serialize(store);
    expect(snap.nodes.find((n) => n.id === 'p')?.lock).toEqual({ destroy: true });
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('p'))).toEqual({ destroy: true });
  });

  it('round-trips lock(true) resolved to all supported axes', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    store.setLock(asNodeId('p'), true);
    const snap = serialize(store);
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('p'))).toEqual({
      move: true,
      resize: true,
      destroy: true,
      arrange: true,
    });
  });

  it('omits lock and pinned from a node that has neither', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p'),
        parentId: asNodeId('z'),
      }),
    );
    const snap = serialize(store);
    const pSnap = snap.nodes.find((n) => n.id === 'p');
    expect(pSnap?.lock).toBeUndefined();
    expect(pSnap?.membership?.placement).not.toHaveProperty('pinned');
  });
});

describe('snapshot v4 — pinned round-trip', () => {
  it('round-trips a held index', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p1'),
        parentId: asNodeId('z'),
      }),
    );
    store.registerNode(
      createNode({
        kind: 'panel',
        focus: true,
        id: asNodeId('p2'),
        parentId: asNodeId('z'),
      }),
    );
    store.setPinned(asNodeId('p1'), 0);
    const snap = serialize(store);
    expect(snap.version).toBe(6);
    const restored = deserialize(snap);
    expect(restored.getPinnedIndex(asNodeId('p1'))).toBe(0);
  });
});

describe('deserialize — v3 migration to v4', () => {
  function v3Fixture(nodes: unknown[], rootIds: string[]): unknown {
    return { version: 3, nodes, rootIds, focusedId: null };
  }

  it('migrates container.allowsDrop: false to lock.accept', () => {
    const snap = v3Fixture(
      [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childOrder: [],
            allowsPinning: true,
            allowsDrop: false,
          },
        },
      ],
      ['z'],
    );
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('z'))).toEqual({ accept: true });
  });

  it('migrates container.allowsDragOut: false to lock.dragOut', () => {
    const snap = v3Fixture(
      [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childOrder: [],
            allowsPinning: true,
            allowsDragOut: false,
          },
        },
      ],
      ['z'],
    );
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('z'))).toEqual({ dragOut: true });
  });

  it('produces no lock when allowsDrop/allowsDragOut are true or absent', () => {
    const snap = v3Fixture(
      [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childOrder: [],
            allowsPinning: true,
            allowsDrop: true,
            allowsDragOut: true,
          },
        },
      ],
      ['z'],
    );
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('z'))).toEqual({});
  });

  it.each([true, false])('migrates and drops placement.locked: %s', (locked) => {
    const snap = v3Fixture(
      [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childOrder: ['p'],
            allowsPinning: true,
          },
        },
        {
          id: 'p',
          kind: 'panel',
          lifecycle: 'mounted',
          membership: { parentId: 'z', placement: { locked } },
          focus: { state: 'blurred' },
        },
      ],
      ['z'],
    );
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('p'))).toEqual(
      locked ? { move: true, resize: true, destroy: true } : {},
    );
    expect(restored.getPlacement(asNodeId('p'))).not.toHaveProperty('locked');
  });

  it('keeps a boolean placement.pinned without promoting the node', () => {
    const snap = v3Fixture(
      [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childOrder: ['p1', 'p2'],
            allowsPinning: true,
          },
        },
        {
          id: 'p1',
          kind: 'panel',
          lifecycle: 'mounted',
          membership: { parentId: 'z', placement: {} },
          focus: { state: 'blurred' },
        },
        {
          id: 'p2',
          kind: 'panel',
          lifecycle: 'mounted',
          membership: { parentId: 'z', placement: { pinned: true } },
          focus: { state: 'blurred' },
        },
      ],
      ['z'],
    );
    const restored = deserialize(snap);
    // p2 held index 1 — its position in the v3 childOrder, not promoted to 0.
    expect(restored.getPinnedIndex(asNodeId('p2'))).toBe(1);
    expect(restored.getContainerView(asNodeId('z'))?.childOrder).toEqual(['p1', 'p2']);
  });

  it('does not mutate the caller-supplied v3 snapshot object', () => {
    const original = v3Fixture(
      [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: {
            strategyId: 'stack',
            config: {},
            childOrder: ['p'],
            allowsPinning: true,
            allowsDrop: false,
          },
        },
        {
          id: 'p',
          kind: 'panel',
          lifecycle: 'mounted',
          membership: { parentId: 'z', placement: { locked: true, pinned: true } },
          focus: { state: 'blurred' },
        },
      ],
      ['z'],
    );
    const snapshot = structuredClone(original);
    deserialize(original);
    expect(original).toEqual(snapshot);
  });

  it('a v2 snapshot still deserializes without throwing', () => {
    const v2 = {
      version: 2,
      nodes: [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: { strategyId: 'stack', config: {}, childOrder: ['p'], allowsPinning: true },
        },
        {
          id: 'p',
          kind: 'panel',
          lifecycle: 'mounted',
          slot: { parentId: 'z', placement: {} },
          focus: { state: 'blurred' },
        },
      ],
      rootIds: ['z'],
      focusedId: null,
    };
    expect(() => deserialize(v2)).not.toThrow();
  });
});

describe('deserialize — capability filtering on lock (defense against malformed snapshots)', () => {
  it('drops an axis a container-only node does not support', () => {
    const snap: SerializedStore = {
      version: 6,
      nodes: [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'mounted',
          container: { strategyId: 'stack', config: {}, childOrder: [], allowsPinning: true },
          // Malformed: 'move' requires membership, which this node lacks.
          lock: { move: true, accept: true },
        },
      ],
      rootIds: ['z'],
      focusedId: null,
    };
    const restored = deserialize(snap);
    expect(restored.getLock(asNodeId('z'))).toEqual({ accept: true });
  });
});

describe('in-place restoration of focus', () => {
  function focusedStore(extraRoot: boolean) {
    const active = asNodeId('active');
    const alternative = asNodeId('alternative');
    const successorPolicy = vi.fn(() => alternative);
    const store = new Store({ successorPolicy });
    const roots = extraRoot ? ['first', 'second'] : ['first'];
    for (const root of roots) {
      store.registerNode(
        createNode({ id: asNodeId(root), container: { strategyId: 'strip', config: {} } }),
      );
      store.showNode(asNodeId(root));
    }
    for (const [id, root] of [
      [active, roots[0]!],
      [alternative, roots.at(-1)!],
    ] as const) {
      store.registerNode(createNode({ id, parentId: asNodeId(root), focus: true }));
      store.showNode(id);
    }
    store.focusNode(active);
    return { store, active, successorPolicy };
  }

  it.each([false, true])(
    'restores the saved pane without succession or announcements (two roots %s)',
    (extraRoot) => {
      const { store, active, successorPolicy } = focusedStore(extraRoot);
      const announce = vi.fn();
      const unbind = bindAnnouncer(store, { present: () => {}, announce });
      const successor = vi.fn();
      store.events.on('focus.successor', successor);
      try {
        deserialize(store, serialize(store));
        expect(store.truth.focusedId).toBe(active);
        expect(store.truth.getNode(active)?.focus?.state).toBe('focused');
        expect(successorPolicy).not.toHaveBeenCalled();
        expect(successor).not.toHaveBeenCalled();
        expect(announce).not.toHaveBeenCalled();
      } finally {
        unbind();
      }
    },
  );

  it('brings the original focus back when an in-flight restore fails', () => {
    const { store, active, successorPolicy } = focusedStore(true);
    const snapshot = serialize(store);
    const successor = vi.fn();
    store.events.on('focus.successor', successor);
    const original = store[REGISTER_SNAPSHOT_NODE].bind(store);
    const register = vi
      .spyOn(store, REGISTER_SNAPSHOT_NODE)
      .mockImplementation((node, activate, deferOrder) => {
        if (node.id === active) throw new Error('restore failed');
        return original(node, activate, deferOrder);
      });
    try {
      expect(() => deserialize(store, snapshot)).toThrow('restore failed');
      expect(store.truth.focusedId).toBe(active);
      expect(store.truth.getNode(active)?.focus?.state).toBe('focused');
      expect(successorPolicy).not.toHaveBeenCalled();
      expect(successor).not.toHaveBeenCalled();
    } finally {
      register.mockRestore();
    }
  });
});

describe('deserialize — in-place teardown', () => {
  it.each(['removes a root', 'adds a root'])(
    'finishes replacing the tree when a departure hook %s',
    (action) => {
      const store = buildSampleStore();
      const root = asNodeId('z');
      const other = asNodeId('other');
      store.registerNode(createNode({ id: other }));
      store.setContainerState(root, {});
      const depart = vi.fn((_id, state: unknown) => {
        if (action === 'removes a root') {
          if (store.truth.getNode(other)) store.unregisterNode(other);
        } else if (store.truth.getNode(other) && !store.truth.getNode(asNodeId('added'))) {
          store.registerNode(createNode({ id: asNodeId('added') }));
        }
        return state;
      });
      const host = new ContainerHost(
        store,
        root,
        new Map([['stack', { ...stackStrategy, depart } as never]]),
      );
      const replacement = asNodeId('replacement');
      deserialize(store, {
        version: 6,
        rootIds: [replacement],
        focusedId: null,
        nodes: [{ id: replacement, lifecycle: 'visible' }],
      });
      expect(depart).toHaveBeenCalled();
      expect([...store.truth.nodes.keys()]).toEqual([replacement]);
      host.destroy();
    },
  );
});

it('installs a wide restored child order with one append write', () => {
  const store = new Store();
  const parent = asNodeId('wide');
  const childOrder = Array.from({ length: 100 }, (_, i) => asNodeId(`child-${i}`));
  const nodes = coreOf(store).nodes as TruthNodeMap;
  const writes = vi.spyOn(nodes, 'set');
  try {
    deserialize(store, {
      version: 6,
      rootIds: [parent],
      focusedId: null,
      nodes: [
        {
          id: parent,
          lifecycle: 'visible',
          container: { strategyId: 'strip', config: {}, childOrder, allowsPinning: true },
        },
        ...childOrder.map((id) => ({
          id,
          lifecycle: 'visible',
          membership: { parentId: parent, placement: {} },
        })),
      ],
    });
    const orderWrites = writes.mock.calls.filter(([id]) => id === parent);
    expect(orderWrites.map(([, node]) => node.container?.childOrder.length)).toEqual([0, 100]);
    expect(store.truth.getNode(parent)?.container?.childOrder).toEqual(childOrder);
  } finally {
    writes.mockRestore();
  }
});

describe('deserialize — in-place restore with a destroy-locked root', () => {
  it('does not throw when the target store has a destroy-locked root', () => {
    const store = new Store();
    store.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    store.setLock(asNodeId('z'), { destroy: true });
    const snap = serialize(store);
    expect(() => deserialize(store, snap)).not.toThrow();
    expect(store.getNode(asNodeId('z'))).toBeDefined();
  });
});

describe('deserialize — in-place restore validates before discarding the store', () => {
  /** A store holding root `z` with child `a`, the state a bad restore must leave alone. */
  function original(): Store {
    const s = new Store();
    s.registerNode(
      createNode({
        kind: 'zone',
        container: { strategyId: 'stack', config: {} },
        id: asNodeId('z'),
      }),
    );
    s.registerNode(createNode({ kind: 'panel', id: asNodeId('a'), parentId: asNodeId('z') }));
    return s;
  }

  /** Root `y` holding `b`; each case below corrupts one link. */
  function incoming(): SerializedStore {
    return {
      version: 6,
      nodes: [
        {
          id: 'y',
          kind: 'zone',
          lifecycle: 'mounted',
          container: { strategyId: 'stack', config: {}, childOrder: ['b'], allowsPinning: true },
        },
        {
          id: 'b',
          kind: 'panel',
          lifecycle: 'mounted',
          membership: { parentId: 'y', placement: {} },
        },
      ],
      rootIds: ['y'],
      focusedId: null,
    };
  }

  function expectUntouched(s: Store): void {
    expect(s.rootIds).toEqual(['z']);
    expect(s.getChildren(asNodeId('z')).map((n) => n.id)).toEqual(['a']);
    expect(s.getNode(asNodeId('y'))).toBeUndefined();
    expect(s.getNode(asNodeId('b'))).toBeUndefined();
  }

  const cases: [string, (snap: SerializedStore) => void, new (...a: never[]) => Error][] = [
    [
      'a parent listing a child twice',
      (snap) => {
        (snap.nodes[0]?.container as { childOrder: string[] }).childOrder = ['b', 'b'];
      },
      DuplicateNodeError,
    ],
    [
      'two nodes sharing an id',
      (snap) => {
        snap.nodes.push({ ...(snap.nodes[1] as SerializedStore['nodes'][number]) });
      },
      DuplicateNodeError,
    ],
    [
      'a root listed twice',
      (snap) => {
        snap.rootIds = ['y', 'y'];
      },
      DuplicateNodeError,
    ],
    [
      'a parent listing a child that names another parent',
      (snap) => {
        snap.nodes.push({
          id: 'x',
          kind: 'zone',
          lifecycle: 'mounted',
          container: { strategyId: 'stack', config: {}, childOrder: ['b'], allowsPinning: true },
        });
        snap.rootIds.push('x');
      },
      InvariantViolationError,
    ],
    [
      'a parent listing a root',
      (snap) => {
        (snap.nodes[0]?.container as { childOrder: string[] }).childOrder = ['b', 'y'];
      },
      InvariantViolationError,
    ],
    [
      'a root that has a membership',
      (snap) => {
        snap.rootIds = ['y', 'b'];
      },
      InvariantViolationError,
    ],
    [
      'a membership cycle no root reaches',
      (snap) => {
        snap.nodes.push(
          {
            id: 'c1',
            kind: 'group',
            lifecycle: 'mounted',
            membership: { parentId: 'c2', placement: {} },
            container: { strategyId: 'stack', config: {}, childOrder: ['c2'], allowsPinning: true },
          },
          {
            id: 'c2',
            kind: 'group',
            lifecycle: 'mounted',
            membership: { parentId: 'c1', placement: {} },
            container: { strategyId: 'stack', config: {}, childOrder: ['c1'], allowsPinning: true },
          },
        );
      },
      InvariantViolationError,
    ],
  ];

  for (const [name, corrupt, errorType] of cases) {
    it(`rejects ${name} and leaves the store as it was`, () => {
      const s = original();
      const snap = incoming();
      corrupt(snap);
      expect(() => deserialize(s, snap)).toThrow(errorType);
      expectUntouched(s);
    });
  }

  it.each(['missing-child', 'missing-root'])('rejects a v6 %s before writing', (code) => {
    const snap = incoming();
    if (code === 'missing-child') snap.nodes.pop();
    else snap.rootIds = ['missing'];
    for (const operation of [
      deserialize,
      (store: Store, input: unknown) => graft(store, input, asNodeId('z')),
    ]) {
      const store = original();
      expect(() => operation(store, snap)).toThrow(expect.objectContaining({ code }));
      expectUntouched(store);
    }
  });

  it('still restores the uncorrupted snapshot', () => {
    const s = original();
    deserialize(s, incoming());
    expect(s.rootIds).toEqual(['y']);
    expect(s.getChildren(asNodeId('y')).map((n) => n.id)).toEqual(['b']);
  });
});

describe('v4 → v5 split migration', () => {
  function v4WithSplit() {
    return {
      version: 4,
      rootIds: ['z'],
      focusedId: null,
      nodes: [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'visible',
          container: {
            strategyId: 'split',
            config: { gutterSize: 4 },
            childOrder: ['a', 'b', 'c'],
            allowsPinning: true,
            state: {
              kind: 'split',
              direction: 'horizontal',
              ratio: 0.5,
              a: { kind: 'leaf', id: 'a' },
              b: {
                kind: 'split',
                direction: 'vertical',
                ratio: 0.5,
                a: { kind: 'leaf', id: 'b' },
                b: { kind: 'leaf', id: 'c' },
              },
            },
          },
        },
        {
          id: 'a',
          kind: 'panel',
          lifecycle: 'visible',
          membership: { parentId: 'z', placement: {} },
          focus: 'blurred',
        },
        {
          id: 'b',
          kind: 'panel',
          lifecycle: 'visible',
          membership: { parentId: 'z', placement: {} },
          focus: 'blurred',
        },
        {
          id: 'c',
          kind: 'panel',
          lifecycle: 'visible',
          membership: { parentId: 'z', placement: {} },
          focus: 'blurred',
        },
      ],
    };
  }

  it('rejects a split order that still lists a child moved to another container', () => {
    const snap = v4WithSplit();
    const container = snap.nodes[0]!.container!;
    container.childOrder.push('other');
    const nodes = [
      ...snap.nodes,
      {
        ...snap.nodes[0]!,
        id: 'other',
        membership: { parentId: 'z', placement: {} },
        container: { ...container, strategyId: 'strip', childOrder: ['c'] },
      },
    ];
    snap.nodes[3]!.membership!.parentId = 'other';
    const target = new Store();
    const destination = asNodeId('destination');
    target.registerNode(
      createNode({ id: destination, container: { strategyId: 'strip', config: {} } }),
    );
    const before = serialize(target);
    for (const operation of [
      deserialize,
      (store: Store, input: unknown) => graft(store, input, destination),
    ]) {
      expect(() => operation(target, { ...snap, nodes })).toThrow(
        expect.objectContaining({ code: 'broken-bidi-link' }),
      );
      expect(serialize(target)).toEqual(before);
    }
  });

  it.each(['horizontal', 'vertical', 'recursive'])(
    'lays out v2 %s split strategies',
    (scenario) => {
      const legacy = v4WithSplit();
      const [root, ...children] = legacy.nodes;
      const binary = scenario !== 'recursive';
      const vertical = scenario === 'vertical';
      const { childOrder, ...container } = root!.container!;
      const snap = {
        ...legacy,
        version: 2,
        nodes: [
          {
            ...root,
            container: {
              ...container,
              strategyId: binary ? 'binarySplit' : 'recursiveSplit',
              config: {
                direction: scenario === 'horizontal' ? 'horizontal' : 'vertical',
                gutterSize: 0,
              },
              state: binary ? { ratio: 0.7 } : container.state,
              childIds: binary ? childOrder.slice(0, 2) : childOrder,
            },
          },
          ...children.slice(0, binary ? 2 : 3).map(({ membership, ...child }) => ({
            ...child,
            slot: { parentId: membership!.parentId, placement: { size: { w: 90, h: 90 } } },
          })),
        ],
      };
      const store = deserialize(snap);
      const host = new ContainerHost(
        store,
        asNodeId('z'),
        new Map([['strip', stripStrategy as never]]),
      );
      host.setViewport({ w: 600, h: 600 });
      expect(host.layout().placements.get(asNodeId('a'))?.[vertical ? 'h' : 'w']).toBe(300);
      expect(store.getPlacement(asNodeId('a')).size).toEqual(vertical ? { w: 90 } : { h: 90 });
      if (!binary)
        expect(store.truth.getNode(asNodeId('z:s1'))?.container?.childOrder).toEqual(['b', 'c']);
      host.destroy();
    },
  );

  it.each(['visible', 'hidden', 'unsized'])(
    'preserves legacy stack heights with a %s size hint',
    (scenario) => {
      const snap = v4WithSplit();
      const container = snap.nodes[0]!.container!;
      container.strategyId = 'stack';
      container.childOrder = ['a', 'b'];
      snap.nodes.pop();
      Object.assign(container.config, { fill: false, defaultItemSize: 80, gap: 0 });
      if (scenario !== 'unsized')
        Object.assign(snap.nodes[1]!.membership!.placement, { size: { h: 100 } });
      if (scenario === 'hidden') snap.nodes[1]!.lifecycle = 'hidden';

      const store = deserialize(snap);
      const host = new ContainerHost(
        store,
        asNodeId('z'),
        new Map([['strip', stripStrategy as never]]),
      );
      host.setViewport({ w: 500, h: 500 });
      expect(host.layout().placements.get(asNodeId('b'))?.h).toBe(
        scenario === 'visible' ? 400 : 80,
      );
      if (scenario === 'hidden') {
        store.showNode(asNodeId('a'));
        expect(host.layout().placements.get(asNodeId('b'))?.h).toBe(400);
      }
      if (scenario === 'visible') {
        store.hideNode(asNodeId('a'));
        expect(host.layout().placements.get(asNodeId('b'))?.h).toBe(80);
      }
      host.destroy();
    },
  );

  it('keeps a direct split leaf pinned behind an omitted sibling', () => {
    const snap = v4WithSplit();
    const container = snap.nodes[0]!.container!;
    container.childOrder = ['hidden', 'a', 'b'];
    Object.assign(container.state, { b: { kind: 'leaf', id: 'b' } });
    Object.assign(snap.nodes[1]!.membership!.placement, { pinned: 1 });
    Object.assign(snap.nodes[3]!, { id: 'hidden', lifecycle: 'hidden' });
    const store = deserialize(snap);
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['hidden', 'a', 'b']);
    expect(store.getPinnedIndex(asNodeId('a'))).toBe(1);
  });

  it.each([
    'saved horizontal',
    'absent horizontal',
    'saved vertical',
    'strict horizontal',
    'strict vertical',
  ])('fills the split axis for a single pane with %s state', (scenario) => {
    const snap = v4WithSplit();
    const container = snap.nodes[0]!.container!;
    const vertical = scenario.endsWith('vertical');
    const strict = scenario.startsWith('strict');
    container.childOrder = strict ? ['a', 'b'] : ['a'];
    snap.nodes.length = strict ? 3 : 2;
    if (strict) {
      Object.assign(container.config, { recursive: false });
      snap.nodes[2]!.lifecycle = 'hidden';
    }
    Object.assign(container.config, { direction: vertical ? 'vertical' : 'horizontal' });
    Object.assign(container, {
      state: strict || scenario === 'absent horizontal' ? undefined : { kind: 'leaf', id: 'a' },
    });
    Object.assign(snap.nodes[1]!.membership!.placement, { size: { w: 180, h: 180 } });
    const store = deserialize(snap);
    const pane = asNodeId('a');
    const host = new ContainerHost(
      store,
      asNodeId('z'),
      new Map([['strip', stripStrategy as never]]),
    );
    host.setViewport({ w: 600, h: 600 });
    expect(host.layout().placements.get(pane)?.[vertical ? 'h' : 'w']).toBe(600);
    expect(store.getPlacement(pane).size).toEqual(vertical ? { w: 180 } : { h: 180 });
    if (strict) {
      const sibling = asNodeId('b');
      store.showNode(sibling);
      expect(host.layout().placements.has(sibling)).toBe(true);
    }
    host.destroy();
  });

  it.each(['mounted', 'null', 'shown', 'destroyed', 'moved'])(
    'keeps the recursive split when a legacy snapshot is %s',
    (scenario) => {
      const snap = v4WithSplit();
      const container = snap.nodes[0]!.container!;
      if (scenario === 'mounted' || scenario === 'null') {
        Object.assign(container, { state: scenario === 'mounted' ? undefined : null });
        if (scenario === 'mounted') {
          for (const pane of snap.nodes.slice(1)) pane.lifecycle = 'mounted';
        }
      } else if (scenario === 'shown') {
        container.childOrder.push('d');
        snap.nodes.push({ ...snap.nodes[3]!, id: 'd' });
      } else {
        const branch = container.state.b;
        Object.assign(container.state, {
          b: {
            kind: 'split',
            direction: 'vertical',
            ratio: 0.5,
            a: branch,
            b: { kind: 'leaf', id: 'd' },
          },
        });
        if (scenario === 'destroyed') container.childOrder.push('d');
        else {
          snap.rootIds.push('other');
          snap.nodes.push(
            {
              id: 'other',
              kind: 'zone',
              lifecycle: 'visible',
              container: { ...container, strategyId: 'strip', childOrder: ['d'] },
            },
            {
              id: 'd',
              kind: 'panel',
              lifecycle: 'visible',
              focus: 'blurred',
              membership: { parentId: 'other', placement: {} },
            },
          );
        }
      }

      const store = deserialize(snap);
      expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(
        scenario === 'shown' ? ['a', 'z:s1', 'd'] : ['a', 'z:s1'],
      );
      expect(store.getContainerView(asNodeId('z:s1'))?.childOrder).toEqual(['b', 'c']);
      if (scenario === 'moved') expect(store.getParent(asNodeId('d'))?.id).toBe('other');
    },
  );

  it('turns the split root into a strip and drops the state', () => {
    const store = deserialize(v4WithSplit() as never);

    const z = store.getNode(asNodeId('z'));
    expect(z?.container?.strategyId).toBe('strip');
    expect(z?.container?.config).toMatchObject({ axis: 'x', fill: true, gap: 4 });
    expect(store.getContainerState(asNodeId('z'))).toBeUndefined();
  });

  it('rebuilds the nested split as a real group', () => {
    const store = deserialize(v4WithSplit() as never);

    const top = store.getContainerView(asNodeId('z'))?.childOrder ?? [];
    expect(top).toHaveLength(2);
    expect(top[0]).toBe('a');

    const inner = store.getNode(top[1] as never);
    expect(inner?.container?.strategyId).toBe('strip');
    expect(inner?.container?.config).toMatchObject({ axis: 'y', gap: 4 });
    expect(store.getContainerView(top[1] as never)?.childOrder).toEqual(['b', 'c']);
  });

  it('protects the outer seam when a migrated group contains a resize-locked pane', () => {
    const snapshot = v4WithSplit();
    const store = deserialize({
      ...snapshot,
      nodes: snapshot.nodes.map((node) =>
        node.id === 'b' ? { ...node, lock: { resize: true } } : node,
      ),
    } as never);

    const children = store.getContainerView(asNodeId('z'))?.childOrder ?? [];
    expect(store.getNode(children[1]!)?.lock).toBeUndefined();
    const host = new ContainerHost(
      store,
      asNodeId('z'),
      new Map([['strip', stripStrategy as never]]),
    );
    host.setViewport({ w: 800, h: 400 });
    const resize = () => host.layout().affordances.find(({ id }) => id === 'resize-x-a');
    expect(resize()?.affects).toEqual(['a']);
    expect(resize()?.bounds?.atMax).toBe(true);
    store.setLock(asNodeId('b'), {});
    expect(resize()?.bounds?.atMax).toBe(false);
    host.destroy();
  });

  it('keeps nested pane width floors and caps at the migrated outer seam', () => {
    const snapshot = v4WithSplit();
    const store = deserialize({
      ...snapshot,
      nodes: snapshot.nodes.map((node) =>
        node.id === 'b' || node.id === 'c'
          ? { ...node, hints: { minSize: { w: 200, h: 20 }, maxSize: { w: 280, h: 200 } } }
          : node,
      ),
    });
    const root = asNodeId('z');
    const nested = asNodeId('z:s1');
    expect(store.truth.getNode(nested)?.hints).toBeUndefined();
    expect(limitHints(store.truth, store.truth.getNode(nested)!)).toMatchObject({
      minSize: { w: 200, h: 44 },
      maxSize: { w: 280, h: 404 },
    });
    const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 800, h: 160 });
    const shrink = host.layout().affordances.find((aff) => aff.id === 'resize-x-a')!;
    host.dispatchAffordance({ affordanceId: shrink.id, kind: 'drag', payload: { dx: 500 } });
    expect(host.layout().placements.get(nested)?.w).toBe(200);
    for (const pane of ['b', 'c']) {
      store.setHints(asNodeId(pane), { minSize: { w: 50, h: 20 } });
    }
    host.dispatchAffordance({ affordanceId: shrink.id, kind: 'drag', payload: { dx: 500 } });
    expect(host.layout().placements.get(nested)?.w).toBe(50);
    host.destroy();
  });

  it('keeps synthetic nested seams under the legacy arrangement lock', () => {
    const snapshot = v4WithSplit();
    const store = deserialize({
      ...snapshot,
      nodes: snapshot.nodes.map((node) =>
        node.id === 'z' ? { ...node, lock: { arrange: true } } : node,
      ),
    });
    const nested = asNodeId('z:s1');
    expect(store.getLock(nested)).toEqual({ arrange: true });
    const host = new ContainerHost(store, nested, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 200, h: 200 });
    host.dispatchAffordance({ affordanceId: 'resize-y-b', kind: 'drag', payload: { dy: 30 } });
    expect(store.getPlacement(asNodeId('b')).size).toBeUndefined();
    host.destroy();
  });

  it('keeps every original leaf, none orphaned', () => {
    const store = deserialize(v4WithSplit() as never);

    for (const id of ['a', 'b', 'c']) {
      expect(store.getNode(asNodeId(id))).toBeDefined();
      expect(store.getParent(asNodeId(id))).toBeDefined();
    }
  });

  it('retains nested topology when the initialized split omitted a hidden child', () => {
    const snap = v4WithSplit();
    snap.nodes[0]!.container!.childOrder.push('hidden');
    snap.nodes.push({
      id: 'hidden',
      kind: 'panel',
      lifecycle: 'hidden',
      membership: { parentId: 'z', placement: {} },
      focus: 'blurred',
    });
    const store = deserialize(snap);
    const root = asNodeId('z');
    const hidden = asNodeId('hidden');
    expect(store.getContainerView(root)?.childOrder).toEqual(['a', 'z:s1', hidden]);
    expect(store.getContainerView(asNodeId('z:s1'))?.childOrder).toEqual(['b', 'c']);
    expect(store.truth.getNode(hidden)?.lifecycle.state).toBe('hidden');
    store.showNode(hidden);
    expect(store.truth.getNode(hidden)?.lifecycle.state).toBe('visible');
  });

  it('keeps the held slot of a pinned child omitted from the saved split tree', () => {
    const snap = v4WithSplit();
    const container = snap.nodes[0]!.container!;
    container.allowsPinning = true;
    container.childOrder.unshift('hidden');
    snap.nodes.push({
      id: 'hidden',
      kind: 'panel',
      lifecycle: 'hidden',
      membership: { parentId: 'z', placement: { pinned: 0 } },
      focus: 'blurred',
    });
    const store = deserialize(snap);
    const hidden = asNodeId('hidden');
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual([hidden, 'a', 'z:s1']);
    expect(store.getPinnedIndex(hidden)).toBe(0);
  });

  it.each(['initialized', 'default', 'hidden-first'] as const)(
    'preserves active explicit-size precedence for a %s legacy split',
    (kind) => {
      const snap = v4WithSplit();
      const container = snap.nodes[0]!.container!;
      container.childOrder = ['a', 'b'];
      Object.assign(container.state, { b: { kind: 'leaf', id: 'b' } });
      snap.nodes = snap.nodes.filter(({ id }) => id !== 'c');
      if (kind === 'default') Object.assign(container, { state: undefined });
      if (kind === 'hidden-first') snap.nodes[1]!.lifecycle = 'hidden';
      for (const pane of snap.nodes.slice(1))
        Object.assign(pane.membership!.placement, { size: { w: 240, h: 80 } });
      const store = deserialize(snap);
      const root = asNodeId('z');
      const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
      host.setViewport({ w: 800, h: 100 });
      if (kind === 'hidden-first') {
        expect(host.layout().placements.get(asNodeId('a'))).toBeUndefined();
        expect(host.layout().placements.get(asNodeId('b'))?.w).toBe(240);
        expect(store.getPlacement(asNodeId('b')).size).toEqual({ w: 240, h: 80 });
      } else {
        expect(host.layout().placements.get(asNodeId('a'))?.w).toBe(240);
        expect(host.layout().placements.get(asNodeId('b'))?.w).toBe(556);
        expect(store.getPlacement(asNodeId('b')).size).toEqual({ h: 80 });
      }
      host.destroy();
    },
  );

  it('retains a strict legacy split’s cap on incoming panes', () => {
    const snapshot = v4WithSplit();
    const container = snapshot.nodes[0]!.container!;
    container.childOrder = ['a', 'b'];
    snapshot.nodes = snapshot.nodes.filter(({ id }) => id !== 'c');
    Object.assign(container.state, { b: { kind: 'leaf', id: 'b' } });
    Object.assign(container.config, { recursive: false });
    const migrated = deserialize(snapshot).getContainerView(asNodeId('z'))!;
    const options = migrated.config as Record<string, unknown>;
    expect(options).toMatchObject({ axis: 'x', fill: true, maxItems: 2 });
    expect(stripStrategy.canAccept?.([{ id: 'a' }, { id: 'b' }], options)).toBe(true);
    expect(stripStrategy.canAccept?.([{ id: 'a' }, { id: 'b' }, { id: 'new' }], options)).toBe(
      false,
    );
  });

  it('refuses an incoming pane while a strict split retains room for a hidden pane', () => {
    const snap = v4WithSplit();
    const container = snap.nodes[0]!.container!;
    Object.assign(container.state, { b: { kind: 'leaf', id: 'b' } });
    Object.assign(container.config, { recursive: false, accepts: { kinds: ['panel'] } });
    snap.nodes[3]!.lifecycle = 'hidden';
    const store = deserialize(snap);
    const root = asNodeId('z');
    const outside = asNodeId('outside');
    const incoming = asNodeId('incoming');
    store.registerNode(createNode({ id: outside, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: incoming, parentId: outside, kind: 'panel' }));
    store.showNode(incoming);

    const hover = (source: typeof incoming) => {
      const engine = new DragEngine(store, { getStrategy: () => stripStrategy });
      engine.addDropTarget(root, { bounds: () => ({ x: 0, y: 0, z: 0, w: 600, h: 200 }) });
      expect(engine.tryBegin(source)).toBe(true);
      engine.updateHoverByPoint(300, 100);
      return engine.state()?.hover?.accepted;
    };
    expect(hover(incoming)).toBe(false);
    expect(hover(asNodeId('b'))).toBe(true);
    expect(store.getContainerView(root)?.config).toMatchObject({
      accepts: { kinds: ['panel'], max: 2 },
    });

    const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 600, h: 200 });
    store.showNode(asNodeId('c'));
    expect([...host.layout().placements.keys()]).toEqual(['a', 'b', 'c']);
    host.destroy();
  });

  it('retains capacity for every saved pane when flattening a strict legacy split', () => {
    const snapshot = v4WithSplit();
    const root = asNodeId('z');
    const container = snapshot.nodes[0]!.container!;
    Object.assign(container, { state: undefined });
    Object.assign(container.config, { recursive: false });
    container.childOrder.push('hidden');
    snapshot.nodes.push({
      id: 'hidden',
      kind: 'panel',
      lifecycle: 'hidden',
      membership: { parentId: root, placement: {} },
      focus: 'blurred',
    });
    const store = deserialize(snapshot);
    const options = store.getContainerView(root)?.config as Record<string, unknown>;
    expect(options.maxItems).toBe(4);
    const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 600, h: 200 });
    expect([...host.layout().placements.keys()]).toEqual(['a', 'b', 'c']);
    store.showNode(asNodeId('hidden'));
    expect([...host.layout().placements.keys()]).toEqual(['a', 'b', 'c', 'hidden']);
    expect(
      stripStrategy.canAccept?.(
        ['a', 'b', 'c', 'hidden', 'new'].map((id) => ({ id })),
        options,
      ),
    ).toBe(false);
    host.destroy();
  });

  it.each([false, true])(
    'retains the drop policy and divides sizes equally (saved tree %s)',
    (savedTree) => {
      const snap = v4WithSplit();
      const container = snap.nodes[0]!.container!;
      Object.assign(container.config, { accepts: { kinds: ['panel'] }, reorder: 'handle' });
      if (!savedTree) Object.assign(container, { state: undefined });
      Object.assign(snap.nodes[1]!, { hints: { preferredSize: { w: 200, h: 100 } } });
      if (!savedTree) {
        container.childOrder.pop();
        snap.nodes.pop();
      }
      const store = deserialize(snap);
      const root = asNodeId('z');
      expect(store.getContainerView(root)?.config).toMatchObject({
        accepts: { kinds: ['panel'] },
        reorder: 'handle',
      });
      const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
      host.setViewport({ w: 800, h: 200 });
      expect([...host.layout().placements.values()].map(({ w }) => w)).toEqual([398, 398]);
      host.destroy();
    },
  );

  it.each(['tree', 'flat', 'hide after migration'])(
    'keeps flexible split panes filling the row with a fixed pane (%s)',
    (kind) => {
      const snap = v4WithSplit();
      const container = snap.nodes[0]!.container!;
      Object.assign(container.state, { b: { kind: 'leaf', id: 'b' } });
      if (kind === 'flat') Object.assign(container, { state: { kind: 'invalid' } });
      snap.nodes[3]!.lifecycle = kind === 'hide after migration' ? 'visible' : 'hidden';
      Object.assign(snap.nodes[3]!.membership!.placement, { size: { w: 240 } });
      Object.assign(snap.nodes[1]!, { hints: { preferredSize: { w: 100, h: 100 } } });
      Object.assign(snap.nodes[2]!, { hints: { preferredSize: { w: 300, h: 100 } } });
      const store = deserialize(snap);
      const host = new ContainerHost(
        store,
        asNodeId('z'),
        new Map([['strip', stripStrategy as never]]),
      );
      host.setViewport({ w: 800, h: 200 });
      if (kind === 'hide after migration') {
        expect(host.layout().placements.get(asNodeId('c'))?.w).toBe(240);
        store.hideNode(asNodeId('c'));
      }
      expect([...host.layout().placements.values()].map(({ w }) => w)).toEqual([398, 398]);
      host.destroy();
    },
  );

  it.each(['horizontal', 'vertical'])(
    'rebuilds the lazy %s split from visible children in order',
    (direction) => {
      const snap = v4WithSplit();
      const container = snap.nodes[0]!.container!;
      Object.assign(container, { state: undefined });
      Object.assign(container.config, { direction });
      container.childOrder.splice(1, 0, 'hidden');
      snap.nodes.push({
        id: 'hidden',
        kind: 'panel',
        lifecycle: 'hidden',
        membership: { parentId: 'z', placement: {} },
        focus: 'blurred',
      });
      const store = deserialize(snap);
      const root = asNodeId('z');
      const nested = asNodeId('z:s1');
      const horizontal = direction === 'horizontal';
      expect(store.getContainerView(root)?.childOrder).toEqual(['a', 'hidden', nested]);
      expect(store.getContainerView(nested)?.childOrder).toEqual(['b', 'c']);
      const strategies = new Map([['strip', stripStrategy as never]]);
      const rootHost = new ContainerHost(store, root, strategies);
      const nestedHost = new ContainerHost(store, nested, strategies);
      rootHost.setViewport({ w: 800, h: 800 });
      const extent = horizontal ? 'w' : 'h';
      const rect = rootHost.layout().placements.get(nested)!;
      expect(rootHost.layout().placements.get(asNodeId('a'))?.[extent]).toBe(398);
      expect(rect[extent]).toBe(398);
      nestedHost.setViewport({ w: rect.w, h: rect.h });
      expect([...nestedHost.layout().placements.values()].map((pane) => pane[extent])).toEqual([
        197, 197,
      ]);
      nestedHost.destroy();
      rootHost.destroy();
    },
  );

  it('keeps converging hidden pins in their saved relative order', () => {
    const snap = v4WithSplit();
    snap.nodes[0]!.container!.childOrder.push('hidden-1', 'hidden-2');
    for (const [offset, id] of ['hidden-1', 'hidden-2'].entries()) {
      snap.nodes.push({
        id,
        kind: 'panel',
        lifecycle: 'hidden',
        membership: { parentId: 'z', placement: { pinned: offset + 3 } },
        focus: 'blurred',
      });
    }
    const store = deserialize(snap);
    expect(store.truth.getChildren(asNodeId('z')).map(({ id }) => id)).toEqual([
      'a',
      'z:s1',
      'hidden-1',
      'hidden-2',
    ]);
    expect(store.getPinnedIndex(asNodeId('hidden-1'))).toBe(2);
    expect(store.getPinnedIndex(asNodeId('hidden-2'))).toBe(3);
  });

  it('migrates legacy stacks to full-height vertical strips and keeps native tab stacks', () => {
    const root: SerializedNode = {
      id: 'stack',
      lifecycle: 'visible',
      container: {
        strategyId: 'stack',
        config: { gap: 6, padding: 8 },
        childOrder: ['a', 'b'],
        allowsPinning: true,
      },
    };
    const snapshot: SerializedStore = {
      version: 6,
      rootIds: ['stack'],
      focusedId: null,
      nodes: [
        root,
        ...['a', 'b'].map(
          (id): SerializedNode => ({
            id,
            lifecycle: 'visible',
            membership: { parentId: root.id, placement: {} },
          }),
        ),
      ],
    };
    const migrated = deserialize({ ...snapshot, version: 4 }).truth.getNode(asNodeId(root.id))!
      .container!;
    expect(migrated.strategyId).toBe('strip');
    expect(migrated.config).toEqual({ axis: 'y', fill: true, gap: 6, padding: 8 });
    const layout = stripStrategy.layout({
      items: [{ id: 'a' }, { id: 'b' }],
      container: { w: 100, h: 200 },
      options: migrated.config as Record<string, unknown>,
      state: undefined,
    });
    expect(Array.from(layout.placements.values()).map((rect) => rect.h)).toEqual([89, 89]);
    expect(deserialize(snapshot).truth.getNode(asNodeId(root.id))?.container?.strategyId).toBe(
      'stack',
    );
  });

  it('leaves a v4 snapshot with no split container alone', () => {
    const snap = v4WithSplit();
    snap.nodes[0]!.container!.strategyId = 'strip';
    delete (snap.nodes[0]!.container as Record<string, unknown>).state;

    const store = deserialize(snap as never);

    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b', 'c']);
  });

  it('serializes at v6', () => {
    expect(serialize(new Store()).version).toBe(6);
  });

  it('round-trips a migrated snapshot unchanged', () => {
    const store = deserialize(v4WithSplit() as never);
    const once = serialize(store);
    const twice = serialize(deserialize(once));
    expect(twice).toEqual(once);
  });

  it('rewrites a split container to strip with axis x when state is missing', () => {
    const snap = v4WithSplit();
    delete (snap.nodes[0]!.container as Record<string, unknown>).state;

    const store = deserialize(snap as never);

    const z = store.getNode(asNodeId('z'));
    expect(z?.container?.strategyId).toBe('strip');
    expect(z?.container?.config).toMatchObject({ axis: 'x', fill: true });
  });

  it('keeps legacy direction and explicit gutter settings without a saved tree', () => {
    const snap = v4WithSplit();
    const ctr = snap.nodes[0]!.container!;
    const config: Record<string, unknown> = ctr.config;
    config.direction = 'vertical';
    config.gutterSize = 16;
    delete (ctr as Record<string, unknown>).state;
    const store = deserialize(snap);
    expect(store.getContainerView(asNodeId('z'))?.config).toMatchObject({ axis: 'y', gap: 16 });
  });

  it('translates a legacy pin to its slot in the nested group', () => {
    const snap = v4WithSplit();
    const c = snap.nodes.find((node) => node.id === 'c');
    Object.assign(c!.membership!.placement, { pinned: 2 });
    const store = deserialize(snap);
    const cId = asNodeId('c');
    const group = store.truth.getNode(cId)!.membership!.parentId;
    const extra = asNodeId('extra');
    store.registerNode(createNode({ id: extra, parentId: group }));
    store.reorderInParent(extra, 1);
    expect(store.getPinnedIndex(cId)).toBe(1);
    expect(store.getContainerView(group)?.childOrder).toEqual(['b', 'c', 'extra']);
  });

  it('rejects a legacy tree whose leaf membership names a different parent', () => {
    const snap = v4WithSplit();
    const c = snap.nodes.find((node) => node.id === 'c')!;
    c.membership!.parentId = 'elsewhere';
    const target = buildSampleStore();
    const before = serialize(target);
    expect(() => deserialize(target, snap)).toThrow(InvariantViolationError);
    expect(serialize(target)).toEqual(before);
  });

  it('does not throw when container.state is malformed, not a legacy split tree', () => {
    const snap = v4WithSplit();
    (snap.nodes[0]!.container as { state: unknown }).state = { totally: 'not-a-split-node' };

    expect(() => deserialize(snap as never)).not.toThrow();
    const store = deserialize(snap as never);
    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
  });

  it('converts a 3-level-deep tree, both sides nested', () => {
    function leaf(id: string) {
      return { kind: 'leaf' as const, id };
    }
    const snap = {
      version: 4,
      rootIds: ['z'],
      focusedId: null,
      nodes: [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'visible',
          container: {
            strategyId: 'split',
            config: {},
            childOrder: ['a', 'b', 'c', 'd', 'e'],
            allowsPinning: true,
            // Unbalanced: nesting on the `a` side as well as `b`, three levels deep.
            state: {
              kind: 'split',
              direction: 'horizontal',
              ratio: 0.5,
              a: { kind: 'split', direction: 'vertical', ratio: 0.5, a: leaf('a'), b: leaf('b') },
              b: {
                kind: 'split',
                direction: 'vertical',
                ratio: 0.5,
                a: leaf('c'),
                b: {
                  kind: 'split',
                  direction: 'horizontal',
                  ratio: 0.5,
                  a: leaf('d'),
                  b: leaf('e'),
                },
              },
            },
          },
        },
        ...['a', 'b', 'c', 'd', 'e'].map((id) => ({
          id,
          kind: 'panel',
          lifecycle: 'visible',
          membership: { parentId: 'z', placement: {} },
          focus: 'blurred',
        })),
      ],
    };

    const store = deserialize(snap as never);

    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      expect(store.getNode(asNodeId(id))).toBeDefined();
      expect(store.getParent(asNodeId(id))).toBeDefined();
    }
    const top = store.getContainerView(asNodeId('z'))?.childOrder ?? [];
    expect(top).toHaveLength(2);
    const leftGroup = top[0] as never;
    const rightGroup = top[1] as never;
    expect(store.getContainerView(leftGroup)?.childOrder).toEqual(['a', 'b']);
    expect(store.getNode(leftGroup)?.container?.config).toMatchObject({ axis: 'y' });
    const rightChildren = store.getContainerView(rightGroup)?.childOrder ?? [];
    expect(rightChildren[0]).toBe('c');
    const deepGroup = rightChildren[1] as never;
    expect(store.getContainerView(deepGroup)?.childOrder).toEqual(['d', 'e']);
    expect(store.getNode(deepGroup)?.container?.config).toMatchObject({ axis: 'x' });
  });

  it('mints a collision-free id when the deterministic scheme collides with an existing node', () => {
    const snap = v4WithSplit();
    // 'z:s1' is exactly what the deterministic scheme mints for the nested
    // split at path [1] — plant it as an unrelated root to force a collision.
    snap.nodes.push({
      id: 'z:s1',
      kind: 'zone',
      lifecycle: 'visible',
      container: { strategyId: 'grid', config: {}, childOrder: [], allowsPinning: true },
    } as never);
    snap.rootIds.push('z:s1');

    expect(() => deserialize(snap as never)).not.toThrow();
    const store = deserialize(snap as never);
    // The pre-existing 'z:s1' root is untouched...
    expect(store.getNode(asNodeId('z:s1'))?.container?.strategyId).toBe('grid');
    // ...and the nested split still got its own group, under a different id.
    const top = store.getContainerView(asNodeId('z'))?.childOrder ?? [];
    expect(top).toHaveLength(2);
    expect(top[1]).not.toBe('z:s1');
    expect(store.getContainerView(top[1] as never)?.childOrder).toEqual(['b', 'c']);
  });

  it('avoids the graft destination’s existing IDs without remapping saved nodes', () => {
    const store = new Store();
    const target = asNodeId('target');
    const collision = asNodeId('z:s1');
    store.registerNode(createNode({ id: target, container: { strategyId: 'strip', config: {} } }));
    store.registerNode(createNode({ id: collision, meta: { title: 'keep me' } }));
    const root = graft(store, v4WithSplit(), target);
    expect(root).toBe('z');
    expect(store.truth.getNode(collision)?.meta?.title).toBe('keep me');
    const [first, group] = store.getContainerView(root)!.childOrder;
    expect(first).toBe('a');
    expect(group).not.toBe(collision);
    expect(store.getContainerView(group!)?.childOrder).toEqual(['b', 'c']);
  });
});

describe('v4 → v5 split migration — hostile input', () => {
  // container.state is consumer data of unknown provenance; every case here
  // must fall back to a flat strip rather than throw, per the spec's own
  // premise that a v4 snapshot may have drifted from any version we control.
  function v4SplitContainer(state: unknown, childOrder: string[]) {
    return {
      version: 4,
      rootIds: ['z'],
      focusedId: null,
      nodes: [
        {
          id: 'z',
          kind: 'zone',
          lifecycle: 'visible',
          container: {
            strategyId: 'split',
            config: { gutterSize: 4 },
            childOrder,
            allowsPinning: true,
            state,
          },
        },
        ...childOrder.map((id) => ({
          id,
          kind: 'panel',
          lifecycle: 'visible',
          membership: { parentId: 'z', placement: {} },
          focus: 'blurred',
        })),
      ],
    };
  }

  it('falls back when the tree covers only some of childOrder, keeping the rest as flat siblings', () => {
    const snap = v4SplitContainer(
      {
        kind: 'split',
        direction: 'horizontal',
        ratio: 0.5,
        a: { kind: 'leaf', id: 'a' },
        b: { kind: 'leaf', id: 'b' },
      },
      ['a', 'b', 'c'],
    );

    expect(() => deserialize(snap as never)).not.toThrow();
    const store = deserialize(snap as never);

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b', 'c']);
    for (const id of ['a', 'b', 'c']) {
      expect(store.getParent(asNodeId(id))).toBeDefined();
    }
  });

  it('falls back when a leaf names a node absent from the snapshot entirely', () => {
    const snap = v4SplitContainer(
      {
        kind: 'split',
        direction: 'horizontal',
        ratio: 0.5,
        a: { kind: 'leaf', id: 'ghost' },
        b: { kind: 'leaf', id: 'a' },
      },
      ['a'],
    );

    expect(() => deserialize(snap as never)).not.toThrow();
    const store = deserialize(snap as never);

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a']);
    expect(store.getParent(asNodeId('a'))).toBeDefined();
  });

  it('falls back when the same leaf id appears twice in the tree', () => {
    const snap = v4SplitContainer(
      {
        kind: 'split',
        direction: 'horizontal',
        ratio: 0.5,
        a: { kind: 'leaf', id: 'a' },
        b: { kind: 'leaf', id: 'a' },
      },
      ['a', 'b'],
    );

    expect(() => deserialize(snap as never)).not.toThrow();
    const store = deserialize(snap as never);

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a', 'b']);
    for (const id of ['a', 'b']) {
      expect(store.getParent(asNodeId(id))).toBeDefined();
    }
  });

  it('falls back instead of overflowing the stack on a cyclic state', () => {
    const cyclic: Record<string, unknown> = {
      kind: 'split',
      direction: 'horizontal',
      ratio: 0.5,
      a: { kind: 'leaf', id: 'a' },
    };
    cyclic.b = cyclic;
    const snap = v4SplitContainer(cyclic, ['a']);

    expect(() => deserialize(snap as never)).not.toThrow();
    const store = deserialize(snap as never);

    expect(store.getNode(asNodeId('z'))?.container?.strategyId).toBe('strip');
    expect(store.getContainerView(asNodeId('z'))?.childOrder).toEqual(['a']);
    expect(store.getParent(asNodeId('a'))).toBeDefined();
  });

  it('still rebuilds a well-formed tree exactly as before (no false-positive fallback)', () => {
    const snap = v4SplitContainer(
      {
        kind: 'split',
        direction: 'horizontal',
        ratio: 0.5,
        a: { kind: 'leaf', id: 'a' },
        b: {
          kind: 'split',
          direction: 'vertical',
          ratio: 0.5,
          a: { kind: 'leaf', id: 'b' },
          b: { kind: 'leaf', id: 'c' },
        },
      },
      ['a', 'b', 'c'],
    );

    const store = deserialize(snap as never);

    const top = store.getContainerView(asNodeId('z'))?.childOrder ?? [];
    expect(top).toEqual(['a', expect.any(String)]);
    expect(store.getContainerView(top[1] as never)?.childOrder).toEqual(['b', 'c']);
  });
});

it.each([10, 100])('writes root order once when replacing %d roots', (count) => {
  const store = new Store();
  for (let i = 0; i < count; i++) store.registerNode(createNode({ id: asNodeId(`root-${i}`) }));
  const core = coreOf(store);
  const note = vi.spyOn(core.journal, 'note');
  try {
    deserialize(store, { version: 6, rootIds: [], focusedId: null, nodes: [] });
    expect(
      note.mock.calls.filter(([group, key]) => group === core && key === 'rootIds'),
    ).toHaveLength(1);
    expect(store.truth.rootIds).toEqual([]);
  } finally {
    note.mockRestore();
  }
});

it('restores the original root order when an in-place teardown fails after a read', () => {
  const store = new Store();
  const roots = ['one', 'two', 'three'].map(asNodeId);
  for (const id of roots) store.registerNode(createNode({ id }));
  const unregister = store.unregisterNode.bind(store);
  const override = vi.spyOn(store, 'unregisterNode').mockImplementation((id, options) => {
    unregister(id, options);
    if (id !== roots[1]) return;
    expect(store.truth.rootIds).toEqual([roots[2]]);
    throw new Error('teardown failed');
  });
  try {
    expect(() =>
      deserialize(store, { version: 6, rootIds: [], focusedId: null, nodes: [] }),
    ).toThrow('teardown failed');
    expect(store.truth.rootIds).toEqual(roots);
    expect([...store.truth.nodes.keys()].sort()).toEqual([...roots].sort());
  } finally {
    override.mockRestore();
  }
});

it('rolls back an in-place restore when departure hooks keep replenishing roots', () => {
  const store = new Store();
  const first = asNodeId('first');
  const second = asNodeId('second');
  let departures = 0;
  const open = (parent: typeof first) => {
    store.registerNode(createNode({ id: parent, container: { strategyId: 'stack', config: {} } }));
    store.showNode(parent);
    store.setContainerState(parent, { original: true });
    const child = asNodeId(`${parent}-child`);
    store.registerNode(createNode({ id: child, parentId: parent, focus: true }));
    store.showNode(child);
    store.focusNode(child);
  };
  const hosts = [first, second].map(
    (parent) =>
      new ContainerHost(
        store,
        parent,
        new Map([
          [
            'stack',
            {
              ...stackStrategy,
              depart: (_id: unknown, state: unknown) => {
                if (++departures > 1002) throw new Error('test bound');
                open(parent === first ? second : first);
                return state;
              },
            } as never,
          ],
        ]),
      ),
  );
  open(first);
  const before = serialize(store);

  expect(() => deserialize(store, before)).toThrow(expect.objectContaining({ code: 'event-loop' }));
  expect(serialize(store)).toEqual(before);
  expect(coreOf(store).rootRemovalBatch).toBeUndefined();
  for (const host of hosts) host.destroy();
});
