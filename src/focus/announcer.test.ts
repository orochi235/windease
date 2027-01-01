import { describe, expect, it, vi } from 'vitest';
import { collapse } from '../collapse.js';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { asNodeId, type NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { bindAnnouncer } from './announcer.js';
import { createUndrawnChanges, undrawnGeometry } from './revealed.js';
import type { FocusAdapter, GeometrySource } from './types.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

function spyAdapter(): FocusAdapter & { spoken: string[] } {
  const spoken: string[] = [];
  return {
    spoken,
    present() {},
    announce(text) {
      spoken.push(text);
    },
  };
}

/** One zone of panels, all visible. */
function row(zone: string, children: string[], store = new Store()): Store {
  store.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id(zone) }),
  );
  store.showNode(id(zone));
  for (const c of children) {
    store.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id(zone) }));
    store.showNode(id(c));
  }
  return store;
}

describe('bindAnnouncer', () => {
  it.each([false, true])(
    'counts geometry-stale arrivals and newly shown peers in the destination: %s',
    async (showFirst) => {
      const s = row('source', ['editor']);
      row('target', ['notes', 'new'], s);
      s.setMeta(id('target'), { title: 'Target' });
      s.setMeta(id('editor'), { title: 'Editor' });
      s.hideNode(id('new'));
      const adapter = spyAdapter();
      bindAnnouncer(s, adapter, {
        rectOf: (id) =>
          id === 'new' || id === 'target'
            ? null
            : { x: 0, y: 0, z: 0, w: id === 'editor' ? 0 : 100, h: 100 },
        isCollapsed: (id) => (id === 'editor' ? true : undefined),
      });
      s.focusNode(id('editor'));
      s.transact(() => {
        if (showFirst) s.showNode(id('new'));
        s.moveNode(id('editor'), id('target'));
        if (!showFirst) s.showNode(id('new'));
      });
      await Promise.resolve();
      expect(adapter.spoken).toEqual(['Editor moved to Target, position 3 of 3']);
    },
  );

  it.each(['editor', 'new'])('does not count the explicitly unplaced %s', async (unplaced) => {
    const s = row('source', ['editor']);
    row('target', ['notes', 'new'], s);
    s.setMeta(id('editor'), { title: 'Editor' });
    s.setMeta(id('target'), { title: 'Target' });
    s.hideNode(id('new'));
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter, {
      rectOf: (id) => (id === 'notes' ? { x: 0, y: 0, z: 0, w: 100, h: 100 } : null),
      isPlaced: (id) => (id === unplaced ? false : undefined),
    });
    s.focusNode(id('editor'));
    s.transact(() => {
      s.moveNode(id('editor'), id('target'));
      s.showNode(id('new'));
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual([
      unplaced === 'editor' ? 'Editor moved to Target' : 'Editor moved to Target, position 2 of 2',
    ]);
  });

  it('does not announce a position for a known collapsed arrival in an unregistered dock', async () => {
    const store = row('source', ['editor']);
    row('target', ['notes'], store);
    store.setStrategy(id('target'), 'custom-dock');
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('target'), { title: 'Target' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (id) =>
        id === 'editor' ? { x: 0, y: 0, z: 0, w: 24, h: 100, collapsed: true } : null,
      isPlaced: () => true,
    });

    store.focusNode(id('editor'));
    store.moveNode(id('editor'), id('target'));

    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target']);
  });

  it('counts a newly shown peer when the current layout supersedes its zero-width geometry', async () => {
    const store = row('source', ['editor']);
    row('target', ['notes'], store);
    store.updateContainerConfig(id('target'), { fill: true });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('target'), { title: 'Target' });
    store.hideNode(id('notes'));
    const host = new ContainerHost(
      store,
      id('target'),
      new Map([['strip', stripStrategy as never]]),
    );
    host.setViewport({ w: 400, h: 100 });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (id) => (id === 'notes' ? { x: 0, y: 0, z: 0, w: 0, h: 100 } : null),
    });

    store.focusNode(id('editor'));
    store.transact(() => {
      store.showNode(id('notes'));
      store.moveNode(id('editor'), id('target'));
    });

    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target, position 2 of 2']);
    host.destroy();
  });

  it('keeps a newly shown peer with explicitly collapsed geometry out of a custom dock total', async () => {
    const store = row('source', ['editor']);
    row('target', ['notes'], store);
    store.setStrategy(id('target'), 'custom-dock');
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('target'), { title: 'Target' });
    store.hideNode(id('notes'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: () => null,
      isCollapsed: (id) => id === 'notes',
    });

    store.focusNode(id('editor'));
    store.transact(() => {
      store.showNode(id('notes'));
      store.moveNode(id('editor'), id('target'));
    });

    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target, position 1 of 1']);
  });

  it.each([0, 1])('speaks only the final reorder at index %s', (index) => {
    const store = row('z', ['editor', 'notes', 'search']);
    store.setMeta(id('editor'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('editor'));

    store.transact(() => {
      store.reorderInParent(id('editor'), 2);
      store.reorderInParent(id('editor'), index);
    });

    expect(adapter.spoken).toEqual(index === 0 ? [] : ['Editor moved to position 2 of 3']);
  });

  it.each([false, true])(
    'announces only moves made after the pane got focus, with later move %s',
    async (later) => {
      const store = row('source', ['editor', 'search']);
      row('target', ['notes'], store);
      row('other', [], store);
      for (const [node, title] of [
        ['search', 'Search'],
        ['target', 'Target'],
        ['other', 'Other'],
      ]) {
        store.setMeta(id(node!), { title });
      }
      const adapter = spyAdapter();
      bindAnnouncer(store, adapter);
      store.focusNode(id('editor'));

      store.transact(() => {
        store.moveNode(id('search'), id('target'));
        store.focusNode(id('search'));
        if (later) store.moveNodes([id('search')], id('other'));
      });

      await Promise.resolve();
      expect(adapter.spoken).toEqual(later ? ['Search moved to Other, position 1 of 1'] : []);
    },
  );

  it('keeps a prior reorder silent when focus entered the pane later in the transaction', () => {
    const store = row('z', ['editor', 'other']);
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('other'));

    store.transact(() => {
      store.reorderInParent(id('editor'), 1);
      store.focusNode(id('editor'));
    });

    expect(adapter.spoken).toEqual([]);
  });

  it('keeps reorders silent inside an ancestor whose measured extent is too small', () => {
    const s = row('z', ['a', 'b']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter, {
      rectOf: (id) => ({ x: 0, y: 0, z: 0, w: id === 'z' ? 0.5 : 100, h: 100 }),
    });
    s.focusNode(id('a'));
    s.reorderInParent(id('a'), 1);
    expect(adapter.spoken).toEqual([]);
  });

  it('announces a reorder without measurements and stays silent in an unplaced root', () => {
    const s = row('z', ['a', 'b']);
    s.setMeta(id('a'), { title: 'Editor' });
    let placed = true;
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter, {
      rectOf: () => null,
      isPlaced: (pane) => (pane === 'z' ? placed : undefined),
    });
    s.focusNode(id('a'));
    s.reorderInParent(id('a'), 1);
    placed = false;
    s.reorderInParent(id('a'), 0);
    expect(adapter.spoken).toEqual(['Editor moved to position 2 of 2']);
  });

  it('announces the departure when the focused node is destroyed', () => {
    const s = row('z', ['a', 'b']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(adapter.spoken).toEqual(['panel 1 closed']);
  });

  it('names the departing node by meta.title when it has one', () => {
    const s = row('z', ['a', 'b']);
    s.setMeta(id('a'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(adapter.spoken).toEqual(['Editor closed']);
  });

  it('names the departing pane before its successor raises over it', () => {
    const s = row('z', ['a', 'b', 'c']);
    s.updateContainerConfig(id('z'), { raise: 'focus' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('c'));
    s.unregisterNode(id('c'));
    expect(s.truth.focusedId).toBe(id('b'));
    expect(adapter.spoken.at(-1)).toBe('panel 3 closed');
  });

  it('says nothing is left when no successor could be found', () => {
    const s = row('z', ['a']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(adapter.spoken).toEqual(['panel 1 closed. Nothing left to focus']);
  });

  it('distinguishes hiding from destroying', () => {
    const s = row('z', ['a', 'b']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.hideNode(id('a'));
    expect(adapter.spoken).toEqual(['panel 1 hidden']);
  });

  it('announces the new parent and position when the focused node is moved', async () => {
    const s = row('z', ['a', 'b']);
    row('y', ['c'], s);
    s.setMeta(id('y'), { title: 'Sidebar' });
    s.setMeta(id('a'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.moveNode(id('a'), id('y'));
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Sidebar, position 2 of 2']);
  });

  it('includes a newly placed arrival before any destination rect has published for it', async () => {
    const s = row(
      'source',
      ['editor'],
      new Store({
        clock: new FakeClock(),
        throttle: { notifyMs: 120 },
      }),
    );
    row('target', ['sidebar'], s);
    s.setMeta(id('target'), { title: 'Target' });
    s.setMeta(id('editor'), { title: 'Editor' });
    s.flushNow();
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter, {
      rectOf: (id) => (id === 'sidebar' ? { x: 0, y: 0, z: 0, w: 100, h: 100 } : null),
    });
    s.focusNode(id('editor'));
    s.moveNode(id('editor'), id('target'));
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target, position 2 of 2']);
  });

  it('stays silent about moves entirely inside a branch withheld by its stack', async () => {
    const s = row('stack', ['withheld', 'active']);
    s.setStrategy(id('stack'), 'stack');
    s.ensureContainer(id('withheld'), 'strip', {});
    for (const name of ['source', 'destination']) {
      s.registerNode(
        createNode({
          id: id(name),
          parentId: id('withheld'),
          container: { strategyId: 'strip', config: {} },
        }),
      );
      s.showNode(id(name));
    }
    s.registerNode(createNode({ id: id('editor'), parentId: id('source'), focus: true }));
    s.showNode(id('editor'));
    s.focusNode(id('editor'));
    s.setActiveChild(id('stack'), id('active'));
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);

    s.moveNode(id('editor'), id('destination'));
    await Promise.resolve();

    expect(adapter.spoken).toEqual([]);
  });

  it('counts only reachable panes in a measured flow destination', async () => {
    const store = row('source', ['editor']);
    row('destination', ['notes', 'spacer'], store);
    store.setMeta(id('destination'), { title: 'Sidebar' });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setHints(id('destination'), { render: 'flow' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (id) => ({ x: 0, y: 0, z: 0, w: id === 'spacer' ? 0 : 100, h: 100 }),
    });
    store.focusNode(id('editor'));

    store.moveNode(id('editor'), id('destination'));
    await Promise.resolve();

    expect(adapter.spoken).toEqual(['Editor moved to Sidebar, position 2 of 2']);
  });

  it('does not attribute a queued move to a replacement registration', async () => {
    const store = row('source', ['editor']);
    row('sidebar', [], store);
    row('other', [], store);
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('editor'));

    store.moveNode(id('editor'), id('sidebar'));
    store.unregisterNode(id('editor'));
    store.registerNode(
      createNode({
        id: id('editor'),
        parentId: id('other'),
        focus: true,
        meta: { title: 'Replacement' },
      }),
    );
    store.showNode(id('editor'));
    store.focusNode(id('editor'));
    await Promise.resolve();

    expect(adapter.spoken.filter((message) => message.includes('moved to'))).toEqual([]);
  });

  it('stays silent when a move batch returns the pane to its original slot', async () => {
    const store = row('source', ['editor', 'logs']);
    row('destination', [], store);
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('editor'));

    store.transact(() => {
      store.moveNode(id('editor'), id('destination'));
      store.moveNode(id('editor'), id('source'), 0);
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual([]);

    store.transact(() => {
      store.moveNode(id('editor'), id('destination'));
      store.moveNode(id('editor'), id('source'), 1);
    });
    await Promise.resolve();
    expect(adapter.spoken[0]).toContain('position 2 of 2');
  });

  it.each(['unbinds', 'throws'])('handles a queued move callback that %s', async (behavior) => {
    const store = row('source', ['editor']);
    row('destination', ['group'], store);
    row('final', [], store);
    store.ensureContainer(id('group'), 'strip', {});
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('group'), { title: 'Group' });
    const failure = new Error('Announcement surface left');
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const spoken: string[] = [];
    const off = bindAnnouncer(store, {
      present() {},
      announce(text) {
        spoken.push(text);
        if (spoken.length !== 1) return;
        if (behavior === 'unbinds') off();
        else throw failure;
      },
    });
    try {
      store.focusNode(id('editor'));
      store.moveNode(id('editor'), id('group'));
      store.moveNode(id('group'), id('final'));
      await Promise.resolve();

      expect(spoken[0]).toContain('Editor moved to Group');
      if (behavior === 'unbinds') {
        expect(spoken).toHaveLength(1);
        expect(report).not.toHaveBeenCalled();
      } else {
        expect(spoken).toHaveLength(2);
        expect(spoken[1]).toContain('Group moved');
        expect(report).toHaveBeenCalledWith('[windease] event listener threw', failure);
      }
    } finally {
      report.mockRestore();
      off();
    }
  });

  it('continues deferred move announcements after a geometry read throws', async () => {
    const s = row('source', ['editor']);
    row('dest', ['group'], s);
    row('final', [], s);
    s.ensureContainer(id('group'), 'strip', {});
    s.registerNode(createNode({ id: id('unmeasured'), parentId: id('group') }));
    s.showNode(id('unmeasured'));
    s.setMeta(id('group'), { title: 'Group' });
    s.setMeta(id('final'), { title: 'Final' });
    const adapter = spyAdapter();
    const failure = new Error('geometry unavailable');
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});
    const off = bindAnnouncer(s, adapter, {
      rectOf: (id) => {
        if (id === 'unmeasured') throw failure;
        return { x: 0, y: 0, z: 0, w: 80, h: 60 };
      },
    });
    try {
      s.focusNode(id('editor'));
      s.moveNode(id('editor'), id('group'));
      s.moveNode(id('group'), id('final'));
      await Promise.resolve();

      expect(report).toHaveBeenCalledExactlyOnceWith('[windease] event listener threw', failure);
      expect(adapter.spoken).toEqual(['Group moved to Final, position 1 of 1']);
    } finally {
      off();
      report.mockRestore();
    }
  });

  it('announces a dropped tab in its position after activating', async () => {
    const s = row('source', ['editor']);
    row('destination', ['search'], s);
    s.setStrategy(id('destination'), 'stack');
    s.updateContainerConfig(id('destination'), { show: 'dropped', activeId: 'search' });
    s.setMeta(id('editor'), { title: 'Editor' });
    s.setMeta(id('destination'), { title: 'Stack' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter, {
      rectOf: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }),
    });
    s.focusNode(id('editor'));

    s.moveNode(id('editor'), id('destination'));
    await Promise.resolve();

    expect(adapter.spoken).toEqual(['Editor moved to Stack, position 1 of 1']);
  });

  it('announces a move into a withheld tab without giving it a visible position', async () => {
    const store = row('source', ['editor']);
    row('destination', ['search'], store);
    store.setStrategy(id('destination'), 'stack');
    store.updateContainerConfig(id('destination'), { activeId: 'search' });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('destination'), { title: 'Stack' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('editor'));
    store.moveNode(id('editor'), id('destination'));
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Stack']);
  });

  it('omits the position when another tab activates after a batch move', async () => {
    const store = row('source', ['a', 'b']);
    row('destination', ['c'], store);
    store.setStrategy(id('destination'), 'stack');
    store.updateContainerConfig(id('destination'), { show: 'dropped', activeId: 'c' });
    store.setMeta(id('b'), { title: 'Editor' });
    store.setMeta(id('destination'), { title: 'Stack' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('b'));

    store.moveNodes([id('a'), id('b')], id('destination'));
    await Promise.resolve();

    expect(store.getContainerView(id('destination'))?.config).toMatchObject({ activeId: 'a' });
    expect(adapter.spoken).toEqual(['Editor moved to Stack']);
  });

  it('counts a moved pane on the page assigned by the destination host', async () => {
    const store = row('source', ['editor']);
    row('destination', ['shown', 'withheld'], store);
    store.setStrategy(id('destination'), 'page');
    store.updateContainerConfig(id('destination'), { mode: 'assigned', inner: { fill: true } });
    store.patchPlacement(id('editor'), { page: 1 });
    store.patchPlacement(id('withheld'), { page: 1 });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('destination'), { title: 'Pages' });
    const host = new ContainerHost(
      store,
      id('destination'),
      new Map([['page', pageStrategy(stripStrategy) as never]]),
    );
    host.setViewport({ w: 300, h: 200 });
    const adapter = spyAdapter();
    const off = bindAnnouncer(store, adapter, {
      rectOf: (node) => (node === id('shown') ? { x: 0, y: 0, z: 0, w: 120, h: 80 } : null),
      isPlaced: (node) => (node === id('editor') ? false : undefined),
    });
    store.focusNode(id('editor'));
    try {
      store.moveNode(id('editor'), id('destination'));
      await Promise.resolve();

      expect(store.getPlacement(id('editor'))?.page).toBe(0);
      expect(adapter.spoken).toEqual(['Editor moved to Pages, position 2 of 2']);
    } finally {
      off();
      host.destroy();
    }
  });

  it.each(['blurred', 'unbound'])(
    'drops a queued move announcement after it is %s',
    async (reason) => {
      const store = row('source', ['editor']);
      row('destination', [], store);
      const adapter = spyAdapter();
      const off = bindAnnouncer(store, adapter);
      store.focusNode(id('editor'));
      store.moveNode(id('editor'), id('destination'));
      if (reason === 'blurred') store.blurAll();
      else off();
      await Promise.resolve();
      expect(adapter.spoken).toEqual([]);
      off();
    },
  );

  it.each(['reorder', 'batch'] as const)(
    'keeps silent when a %s clears a grid cell but preserves the focused pane’s visible ordinal',
    (operation) => {
      const store = row('z', ['a', 'b', 'editor']);
      const zone = id('z');
      const editor = id('editor');
      store.setStrategy(zone, 'grid');
      store.updateContainerConfig(zone, { cols: 2, maxRows: 1 });
      store.patchPlacement(editor, { cell: { col: 1, row: 0 } });
      const host = new ContainerHost(store, zone, new Map([['grid', gridStrategy as never]]));
      host.setViewport({ w: 200, h: 100 });
      const adapter = spyAdapter();
      const off = bindAnnouncer(store, adapter);
      try {
        const before = host.layout().placements.get(editor);
        expect(before?.x).toBe(100);
        expect(host.layout().placements.has(id('b'))).toBe(false);
        store.focusNode(editor);
        if (operation === 'reorder') store.reorderInParent(editor, 1);
        else store.moveNodes([editor], zone, 1);

        expect(store.getPlacement(editor)?.cell).toBeUndefined();
        expect(host.layout().placements.get(editor)).toEqual(before);
        expect(host.layout().placements.has(id('b'))).toBe(false);
        expect(adapter.spoken).toEqual([]);
      } finally {
        off();
        host.destroy();
      }
    },
  );

  it('uses the earliest cell placement across a batch of distinct grid reorders', () => {
    const store = row('z', ['overflow', 'editor', 'notes']);
    const root = id('z');
    const overflow = id('overflow');
    const editor = id('editor');
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, { cols: 3, maxRows: 1 });
    store.patchPlacement(overflow, { cell: { col: 3, row: 0 } });
    store.setMeta(editor, { title: 'Editor' });
    const host = new ContainerHost(store, root, new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    const adapter = spyAdapter();
    const off = bindAnnouncer(store, adapter);
    try {
      expect([...host.layout().placements.keys()]).toEqual([editor, id('notes')]);
      store.focusNode(editor);
      store.transact(() => {
        store.reorderInParent(id('notes'), 1);
        store.reorderInParent(overflow, 2);
      });

      expect([...host.layout().placements.keys()]).toEqual([id('notes'), editor, overflow]);
      expect(adapter.spoken).toEqual(['Editor moved to position 2 of 3']);
    } finally {
      off();
      host.destroy();
    }
  });

  it('announces a focused pane’s new ordinal when its sibling moves across it', () => {
    const store = row('z', ['a', 'b', 'c']);
    store.setMeta(id('b'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('b'));
    store.reorderInParent(id('a'), 2);
    expect(adapter.spoken).toEqual(['Editor moved to position 1 of 3']);
  });

  it('keeps a reorder silent inside a withheld ancestor tab without geometry', () => {
    const store = row('outer', ['tab', 'other']);
    store.setStrategy(id('outer'), 'stack');
    store.updateContainerConfig(id('outer'), { activeId: 'tab' });
    store.ensureContainer(id('tab'), 'strip', {});
    for (const name of ['editor', 'logs']) {
      store.registerNode(createNode({ id: id(name), parentId: id('tab'), focus: true }));
      store.showNode(id(name));
    }
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('editor'));

    store.updateContainerConfig(id('outer'), { activeId: 'other' });
    expect(store.truth.focusedId).toBe(id('editor'));
    store.reorderInParent(id('editor'), 1);

    expect(adapter.spoken).toEqual([]);
  });

  it('keeps a reorder silent when the same tab remains the only shown child', () => {
    const store = row('z', ['a', 'b']);
    store.setStrategy(id('z'), 'stack');
    store.updateContainerConfig(id('z'), { activeId: 'a' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('a'));
    store.reorderInParent(id('a'), 1);
    expect(adapter.spoken).toEqual([]);
  });

  it('keeps an automatic raise silent inside an unrelated transaction', () => {
    const s = row('z', ['a', 'b']);
    s.updateContainerConfig(id('z'), { raise: 'focus' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);

    s.transact(() => s.focusNode(id('a')), 'select');

    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['b', 'a']);
    expect(adapter.spoken).toEqual([]);
  });

  it('announces a reorder of the focused node without naming the parent', () => {
    const s = row('z', ['a', 'b', 'c']);
    s.setMeta(id('a'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.reorderInParent(id('a'), 2);
    expect(adapter.spoken).toEqual(['Editor moved to position 3 of 3']);
  });

  it('counts only the siblings navigation reaches, not hidden or never-shown ones', () => {
    const s = row('z', ['a', 'b', 'c']);
    s.hideNode(id('b'));
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('d'), parentId: id('z') }));
    s.setMeta(id('a'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.reorderInParent(id('a'), 2);
    // childOrder is [b, c, a, d]; only c and a are on screen.
    expect(adapter.spoken).toEqual(['Editor moved to position 2 of 2']);
  });

  it('announces a move that relocates the subtree focus sits in', async () => {
    const s = new Store();
    row('z', [], s);
    row('y', [], s);
    s.registerNode(
      createNode({
        kind: 'group',
        container: { strategyId: 'strip', config: {} },
        id: id('g'),
        parentId: id('z'),
      }),
    );
    s.showNode(id('g'));
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('p'), parentId: id('g') }));
    s.showNode(id('p'));
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('p'));
    s.moveNode(id('g'), id('y'));
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['group 1 moved to zone 2, position 1 of 1']);
  });

  it('uses current focus and positions while publication is throttled', async () => {
    const s = row(
      'z',
      ['a', 'b'],
      new Store({
        throttle: { notifyMs: 100, dwell: { focus: 100 } },
        clock: new FakeClock(),
      }),
    );
    row('y', ['c'], s);
    s.setMeta(id('b'), { title: 'Editor' });
    s.setMeta(id('y'), { title: 'Sidebar' });
    s.focusNode(id('a'));
    s.flushNow();
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('b'));
    expect(s.focusedId).toBe(id('a'));
    s.moveNode(id('b'), id('y'));
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Sidebar, position 2 of 2']);
    s.reorderInParent(id('b'), 0);
    expect(adapter.spoken.at(-1)).toBe('Editor moved to position 1 of 2');
  });

  it('evaluates collapse against each reorder projection', () => {
    const drawer = id('drawer');
    const store = row(
      'z',
      ['editor', 'drawer', 'log'],
      new Store({
        collapsePolicy: ({ id, parentId, getNode }) =>
          id === drawer &&
          parentId !== undefined &&
          getNode(parentId)?.container?.childOrder[0] === drawer
            ? { extent: 0 }
            : null,
      }),
    );
    store.ensureContainer(drawer, 'strip', {});
    store.updateContainerConfig(id('z'), { fill: true });
    const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 200 });
    store.setMeta(id('editor'), { title: 'Editor' });
    const adapter = spyAdapter();
    const off = bindAnnouncer(store, adapter);
    try {
      store.focusNode(id('editor'));
      store.reorderInParent(drawer, 0);
      expect(adapter.spoken).toEqual(['Editor moved to position 1 of 2']);
    } finally {
      off();
      host.destroy();
    }
  });

  it.each([0, 1])(
    'compares ordinals before geometry catches up with an admitted peer at %s',
    (index) => {
      const store = row('z', ['a', 'b', 'c']);
      store.updateContainerConfig(id('z'), { maxItems: 2 });
      store.setMeta(id('a'), { title: 'Editor' });
      const adapter = spyAdapter();
      bindAnnouncer(store, adapter, {
        rectOf: (id) => (id === 'c' ? null : { x: 0, y: 0, z: 0, w: 100, h: 100 }),
      });
      store.focusNode(id('a'));
      store.reorderInParent(id('c'), index);
      expect(adapter.spoken).toEqual(index === 0 ? ['Editor moved to position 2 of 2'] : []);
    },
  );

  it('still excludes a collapsed peer when a reorder admits a new pane', () => {
    const store = row('z', ['rail', 'editor', 'logs', 'preview']);
    store.updateContainerConfig(id('z'), { maxItems: 3 });
    store.setMeta(id('editor'), { title: 'Editor' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (id) => (id === 'preview' ? null : { x: 0, y: 0, z: 0, w: 100, h: 100 }),
      isCollapsed: (id) => id === 'rail',
    });
    store.focusNode(id('editor'));

    store.reorderInParent(id('preview'), 1);

    expect(adapter.spoken).toEqual(['Editor moved to position 2 of 2']);
  });

  it('includes a peer with no measurement when the projection admits it', () => {
    const s = row('z', ['a', 'b', 'c']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter, {
      rectOf: (id) => (id === 'a' || id === 'c' ? { x: 0, y: 0, z: 0, w: 100, h: 100 } : null),
    });
    s.focusNode(id('a'));
    s.reorderInParent(id('a'), 2);
    expect(adapter.spoken).toEqual(['panel 3 moved to position 3 of 3']);
  });

  it.each(['hidden sibling', 'collapsed sibling', 'withheld geometry', 'bulk reorder'])(
    'does not announce an unchanged visible position after a %s',
    (caseName) => {
      const s = row('z', caseName === 'bulk reorder' ? ['b', 'a', 'c'] : ['a', 'b', 'c']);
      const adapter = spyAdapter();
      if (caseName === 'withheld geometry' || caseName === 'collapsed sibling') {
        bindAnnouncer(s, adapter, {
          rectOf: (id) =>
            id === 'b' && caseName === 'withheld geometry'
              ? null
              : { x: 0, y: 0, z: 0, w: 100, h: 100 },
          isPlaced: (id) => (id === 'b' && caseName === 'withheld geometry' ? false : undefined),
          isCollapsed: (id) => id === 'b' && caseName === 'collapsed sibling',
        });
      } else {
        s.hideNode(id('b'));
        bindAnnouncer(s, adapter);
      }
      s.focusNode(id('a'));
      if (caseName === 'bulk reorder') s.setChildOrder(id('z'), [id('a'), id('b'), id('c')]);
      else s.reorderInParent(id('a'), 1);
      expect(adapter.spoken).toEqual([]);
    },
  );

  it('announces a close without claiming an explicit focus refusal emptied the layout', () => {
    const s = row('z', ['a', 'b'], new Store({ successorPolicy: () => null }));
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(adapter.spoken).toEqual(['panel 1 closed']);
    expect(s.truth.focusedId).toBeNull();
  });

  it('ignores an unchanged pinned reorder and the raise that comes with focus', () => {
    const s = row('z', ['a', 'b', 'c']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.setPinned(id('a'));
    s.focusNode(id('a'));
    s.reorderInParent(id('a'), 0);
    s.updateContainerConfig(id('z'), { raise: 'focus' });
    s.focusNode(id('b'));
    expect(adapter.spoken).toEqual([]);
    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['a', 'c', 'b']);
  });

  it('announces the focused pane moving through a bulk reorder', () => {
    const s = row('z', ['a', 'b']);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    const events: string[] = [];
    s.events.on('node.reordered', ({ id, fromIndex, toIndex }) =>
      events.push(`${id}:${fromIndex}:${toIndex}`),
    );
    s.setChildOrder(id('z'), [id('b'), id('a')]);
    expect(events).toEqual(['b:1:0', 'a:0:1']);
    expect(adapter.spoken).toEqual(['panel 2 moved to position 2 of 2']);
  });

  it('stays silent for a node focus is not inside', () => {
    const s = row('z', ['a', 'b']);
    row('y', [], s);
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    s.moveNode(id('b'), id('y'));
    s.unregisterNode(id('b'));
    expect(adapter.spoken).toEqual([]);
  });

  it('stops announcing once unbound', () => {
    const s = row('z', ['a', 'b']);
    const adapter = spyAdapter();
    const off = bindAnnouncer(s, adapter);
    s.focusNode(id('a'));
    off();
    s.unregisterNode(id('a'));
    expect(adapter.spoken).toEqual([]);
  });
});

it('includes batch arrivals and a peer the geometry has not measured yet', async () => {
  const store = row('source', ['editor', 'logs']);
  row('destination', ['notes', 'search'], store);
  store.updateContainerConfig(id('source'), { maxItems: 1 });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.setMeta(id('destination'), { title: 'Destination' });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => (node === id('notes') ? { x: 0, y: 0, z: 0, w: 100, h: 100 } : null),
    isPlaced: (node) => (node === id('logs') ? false : undefined),
  });
  const host = new ContainerHost(
    store,
    id('destination'),
    new Map([['strip', stripStrategy as never]]),
  );
  store.updateContainerConfig(id('destination'), { fill: true });
  host.setViewport({ w: 400, h: 100 });
  store.focusNode(id('editor'));
  store.moveNodes([id('editor'), id('logs')], id('destination'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Destination, position 3 of 4']);
  host.destroy();
});

it('announces an arrival below a dock whose last geometry was collapsed', async () => {
  const store = row('source', ['editor'], new Store({ collapsePolicy: collapse({ to: 24 }) }));
  row('root', ['dock'], store);
  store.ensureContainer(id('dock'), 'strip', { fill: true });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.setMeta(id('dock'), { title: 'Dock' });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) =>
      node === id('dock') ? { x: 0, y: 0, z: 0, w: 24, h: 100, collapsed: true } : null,
  });
  store.focusNode(id('editor'));
  store.moveNode(id('editor'), id('dock'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Dock, position 1 of 1']);
});

it('remembers the original visible position when a round trip releases a grid cell', async () => {
  const store = row('grid', ['timeline', 'editor', 'notes', 'logs']);
  const root = id('grid');
  row('side', [], store);
  store.setStrategy(root, 'grid');
  store.updateContainerConfig(root, { cols: 3, maxRows: 1 });
  store.patchPlacement(id('timeline'), { span: { cols: 2 } });
  store.patchPlacement(id('editor'), { cell: { col: 1, row: 0 } });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.setMeta(root, { title: 'Grid' });
  const host = new ContainerHost(store, root, new Map([['grid', gridStrategy as never]]));
  host.setViewport({ w: 300, h: 100 });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter);
  store.focusNode(id('editor'));
  store.transact(() => {
    store.moveNode(id('editor'), id('side'));
    store.moveNode(id('editor'), root, 1);
  });
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Grid, position 2 of 2']);
  host.destroy();
});

it.each(['collapse', 'filter'])(
  'uses historical cell placement in the %s before a reorder',
  (kind) => {
    const editor = id('editor');
    const drawer = id('drawer');
    const root = id('z');
    const store = row(
      'z',
      ['editor', 'drawer', 'notes'],
      new Store({
        collapsePolicy: ({ id, getNode }) =>
          kind === 'collapse' && id === drawer && getNode(drawer)?.membership?.placement.cell
            ? { extent: 0 }
            : null,
      }),
    );
    store.ensureContainer(drawer, 'strip', {});
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, { cols: 3 });
    store.patchPlacement(drawer, { cell: { col: 1, row: 0 } });
    store.setMeta(editor, { title: 'Editor' });
    const host = new ContainerHost(store, root, new Map([['grid', gridStrategy as never]]), {
      includeChild: (node) => kind !== 'filter' || node.membership?.placement.cell === undefined,
    });
    host.setViewport({ w: 300, h: 100 });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(editor);
    store.reorderInParent(drawer, 2);
    expect(adapter.spoken).toEqual(['Editor moved to position 1 of 3']);
    host.destroy();
  },
);

const BOX = { x: 0, y: 0, z: 0, w: 100, h: 100 };

it('stays silent about an arrival in an unplaced dock last drawn collapsed', async () => {
  const store = row('source', ['editor'], new Store({ collapsePolicy: collapse({ to: 24 }) }));
  row('root', ['dock'], store);
  store.setStrategy(id('root'), 'custom');
  store.ensureContainer(id('dock'), 'strip', {});
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: () => null,
    isPlaced: (node) => (node === id('dock') ? false : undefined),
    isCollapsed: (node) => node === id('dock'),
  });
  store.focusNode(id('editor'));
  store.moveNode(id('editor'), id('dock'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual([]);
});

it.each([true, false])(
  'announces a move into a tab only when the same transaction selects it: %s',
  async (selects) => {
    const store = row('source', ['editor']);
    row('tabs', ['front', 'back'], store);
    store.setStrategy(id('tabs'), 'stack');
    store.setActiveChild(id('tabs'), id('front'));
    store.ensureContainer(id('back'), 'strip', {});
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('back'), { title: 'Back' });
    await Promise.resolve();
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (node) => (node === id('back') ? null : BOX),
      isPlaced: (node) => node !== id('back'),
      isCurrent: (node) => (node === id('back') ? undefined : true),
    });
    store.focusNode(id('editor'));
    store.transact(() => {
      store.moveNode(id('editor'), id('back'));
      if (selects) store.setActiveChild(id('tabs'), id('back'));
      else store.updateContainerConfig(id('tabs'), { headerSize: 20 });
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual(selects ? ['Editor moved to Back, position 1 of 1'] : []);
  },
);

it('leaves out a newly admitted peer the geometry holds collapsed', () => {
  const store = row('z', ['editor', 'logs', 'rail']);
  store.updateContainerConfig(id('z'), { maxItems: 2 });
  store.setMeta(id('editor'), { title: 'Editor' });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => (node === id('rail') ? null : BOX),
    isCollapsed: (node) => node === id('rail'),
  });
  store.focusNode(id('editor'));
  store.reorderInParent(id('rail'), 0);
  expect(adapter.spoken).toEqual(['Editor moved to position 1 of 1']);
});

it('announces a total that grows when a reorder swaps out a zero-width peer', () => {
  const store = row('z', ['editor', 'rail', 'preview']);
  store.updateContainerConfig(id('z'), { maxItems: 2 });
  store.setMeta(id('editor'), { title: 'Editor' });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) =>
      node === id('preview') ? null : { ...BOX, w: node === id('rail') ? 0 : 100 },
  });
  store.focusNode(id('editor'));
  store.reorderInParent(id('preview'), 1);
  expect(adapter.spoken).toEqual(['Editor moved to position 1 of 2']);
});

it.each([true, false])(
  'announces a move and a reorder after it once, in one transaction: %s',
  async (together) => {
    const store = row('source', ['editor']);
    row('target', ['notes', 'logs'], store);
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('target'), { title: 'Target' });
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.focusNode(id('editor'));
    const change = () => {
      store.moveNode(id('editor'), id('target'), 0);
      store.reorderInParent(id('editor'), 2);
    };
    if (together) store.transact(change);
    else change();
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target, position 3 of 3']);
  },
);

it('announces the other reorders of a transaction after a geometry read throws', () => {
  const store = row('outer', ['strip', 'side']);
  store.ensureContainer(id('strip'), 'strip', {});
  for (const pane of ['editor', 'notes']) {
    store.registerNode(createNode({ id: id(pane), parentId: id('strip'), focus: true }));
    store.showNode(id(pane));
  }
  store.setMeta(id('strip'), { title: 'Strip' });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => {
      if (node === id('notes')) throw new Error('unmeasurable');
      return BOX;
    },
  });
  store.focusNode(id('editor'));
  const reported = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    store.transact(() => {
      store.reorderInParent(id('editor'), 1);
      store.reorderInParent(id('strip'), 1);
    });
    expect(reported).toHaveBeenCalledOnce();
  } finally {
    reported.mockRestore();
  }
  expect(adapter.spoken).toEqual(['Strip moved to position 2 of 2']);
});

it('announces a pane filled and reordered before the throttle publishes it', () => {
  const store = row(
    'z',
    ['dock', 'notes'],
    new Store({
      throttle: { notifyMs: 100 },
      clock: new FakeClock(),
      collapsePolicy: collapse({ to: 0 }),
    }),
  );
  store.ensureContainer(id('dock'), 'strip', {});
  store.registerNode(createNode({ id: id('inner'), parentId: id('dock') }));
  store.setMeta(id('dock'), { title: 'Dock' });
  store.focusNode(id('dock'));
  store.flushNow();
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  store.transact(() => {
    store.showNode(id('inner'));
    store.reorderInParent(id('dock'), 1);
  });
  expect(adapter.spoken).toEqual(['Dock moved to position 2 of 2']);
});

it.each(['moveNode', 'moveNodes', 'reorder'] as const)(
  'keeps a group silent when focus joins it after a %s',
  async (operation) => {
    const store = row('source', ['editor', 'group']);
    row('target', ['other'], store);
    store.ensureContainer(id('group'), 'strip', {});
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('group'), { title: 'Group' });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);

    store.transact(() => {
      if (operation === 'reorder') store.reorderInParent(id('group'), 0);
      else if (operation === 'moveNode') store.moveNode(id('group'), id('target'));
      else store.moveNodes([id('group')], id('target'));
      store.moveNode(id('editor'), id('group'));
    });

    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Group, position 1 of 1']);
  },
);

it.each([false, true])('compares reorder positions across a capacity change: %s', (measured) => {
  const store = row('z', ['b', 'editor', 'c']);
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, measured ? { rectOf: () => BOX } : undefined);

  store.transact(() => {
    store.reorderInParent(id('c'), 0);
    store.reorderInParent(id('editor'), 1);
    store.updateContainerConfig(id('z'), { maxItems: 2 });
  });

  expect(adapter.spoken).toEqual(['Editor moved to position 2 of 2']);
});

it('counts a drawer opened by the active drag in move and reorder announcements', async () => {
  const store = row(
    'source',
    ['editor'],
    new Store({ collapsePolicy: collapse({ to: 0, dragTo: 80 }) }),
  );
  row('target', ['drawer', 'notes'], store);
  const drawer = id('drawer');
  store.ensureContainer(drawer, 'strip', {});
  store.updateContainerConfig(id('target'), { fill: true });
  store.setMeta(id('target'), { title: 'Target' });
  store.setMeta(id('editor'), { title: 'Editor' });
  const host = new ContainerHost(store, id('target'), new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 400, h: 100 });
  const drag = { ids: [id('editor')], accepts: (target: NodeId) => target === drawer };
  let dragging = true;
  const adapter = spyAdapter();
  const off = bindAnnouncer(store, adapter, {
    activeDrag: () => (dragging ? drag : null),
    rectOf: () => null,
  });
  try {
    store.focusNode(id('editor'));
    store.moveNode(id('editor'), id('target'));
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target, position 3 of 3']);
    store.reorderInParent(id('editor'), 1);
    expect(adapter.spoken.at(-1)).toBe('Editor moved to position 2 of 3');
    dragging = false;
    store.reorderInParent(id('editor'), 2);
    expect(adapter.spoken.at(-1)).toBe('Editor moved to position 2 of 2');
  } finally {
    off();
    host.destroy();
  }
});

it('counts an arrival in a headless stack before its first measurement', async () => {
  const store = row('source', ['editor']);
  row('target', [], store);
  store.setStrategy(id('target'), 'stack');
  store.setMeta(id('editor'), { title: 'Editor' });
  store.setMeta(id('target'), { title: 'Target' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => (node === id('editor') ? null : BOX),
    isPlaced: (node) => node !== id('editor'),
  });
  store.moveNode(id('editor'), id('target'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Target, position 1 of 1']);
});

it.each([false, true])(
  'compares a return move against the earlier capacity: %s',
  async (measured) => {
    const store = row('source', ['editor', 'logs']);
    row('target', [], store);
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('source'), { title: 'Source' });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, measured ? { rectOf: () => BOX } : undefined);
    store.transact(() => {
      store.moveNode(id('editor'), id('target'));
      store.updateContainerConfig(id('source'), { maxItems: 1 });
      store.moveNode(id('editor'), id('source'), 0);
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Source, position 1 of 1']);
  },
);

it.each([false, true])('counts a sibling expanded during the reorder: %s', (currency) => {
  const store = row('z', ['editor', 'rail', 'logs']);
  const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy]]));
  host.setViewport({ w: 400, h: 100 });
  store.patchPlacement(id('rail'), { size: { w: 0 } });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => (node === id('rail') ? { ...BOX, w: 0 } : BOX),
    ...(currency ? { isCurrent: () => false } : {}),
  });
  store.transact(() => {
    store.patchPlacement(id('rail'), { size: { w: 80 } });
    store.reorderInParent(id('editor'), 1);
  });
  expect(adapter.spoken).toEqual(['Editor moved to position 2 of 3']);
  host.destroy();
});

it.each(['unregisterNode', 'hideNode'] as const)(
  'does not claim nothing is left when %s is followed by a focused replacement',
  (close) => {
    const store = row('z', ['editor']);
    store.setMeta(id('editor'), { title: 'Editor' });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.transact(() => {
      store[close](id('editor'));
      store.registerNode(createNode({ id: id('next'), parentId: id('z'), focus: true }));
      store.showNode(id('next'));
      store.focusNode(id('next'));
    });
    expect(adapter.spoken).toEqual([close === 'hideNode' ? 'Editor hidden' : 'Editor closed']);
  },
);

it('stays silent when a round trip only crosses a hidden sibling', async () => {
  const store = row('source', ['editor', 'hidden', 'logs']);
  row('other', [], store);
  store.hideNode(id('hidden'));
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter);
  store.transact(() => {
    store.moveNode(id('editor'), id('other'));
    store.moveNode(id('editor'), id('source'), 1);
  });
  await Promise.resolve();
  expect(store.truth.getNode(id('source'))?.container?.childOrder[1]).toBe('editor');
  expect(adapter.spoken).toEqual([]);
});

it('compares a reorder against the placement held before several patches', () => {
  const store = row('z', ['rail', 'editor', 'notes', 'logs']);
  store.patchPlacement(id('rail'), { size: { w: 0 } });
  store.setMeta(id('editor'), { title: 'Editor' });
  const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 800, h: 100 });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter);
  store.transact(() => {
    store.patchPlacement(id('rail'), { note: 1 });
    store.patchPlacement(id('rail'), { size: { w: 80 } });
    store.reorderInParent(id('logs'), 2);
  });
  expect(adapter.spoken).toEqual(['Editor moved to position 2 of 4']);
  host.destroy();
});

it.each(['before', 'after'])(
  'keeps the cell a reorder cleared when a patch comes %s it',
  (when) => {
    const store = row('z', ['overflow', 'editor', 'notes']);
    const overflow = id('overflow');
    store.setStrategy(id('z'), 'grid');
    store.updateContainerConfig(id('z'), { cols: 3, maxRows: 1 });
    store.patchPlacement(overflow, { cell: { col: 3, row: 0 } });
    store.setMeta(id('editor'), { title: 'Editor' });
    const host = new ContainerHost(store, id('z'), new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.transact(() => {
      if (when === 'before') store.patchPlacement(overflow, { note: 1 });
      store.reorderInParent(id('notes'), 1);
      store.reorderInParent(overflow, 2);
      if (when === 'after') store.patchPlacement(overflow, { note: 1 });
    });
    expect(adapter.spoken).toEqual(['Editor moved to position 2 of 3']);
    host.destroy();
  },
);

describe('a measurement a placement patch overtook', () => {
  const scene = () => {
    const store = row('source', ['editor']);
    row('root', ['dock'], store);
    store.ensureContainer(id('dock'), 'strip', {});
    store.registerNode(createNode({ id: id('peer'), parentId: id('dock'), focus: true }));
    store.showNode(id('peer'));
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('dock'), { title: 'Dock' });
    store.focusNode(id('editor'));
    return store;
  };
  const flat = (pane: string, current?: boolean): GeometrySource => ({
    rectOf: (node) => ({ ...BOX, w: node === pane ? 0 : 100 }),
    ...(current === undefined ? {} : { isCurrent: () => current }),
  });
  const enter = async (store: Store, geometry: GeometrySource, patch: () => void) => {
    await Promise.resolve();
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, geometry);
    store.transact(() => {
      patch();
      store.moveNode(id('editor'), id('dock'));
    });
    await Promise.resolve();
    return adapter.spoken;
  };

  it.each(['dock', 'peer'])('counts the %s it expanded', async (pane) => {
    const store = scene();
    store.patchPlacement(id(pane), { size: { w: 0 } });
    const expand = () => store.patchPlacement(id(pane), { size: { w: 80 } });
    expect(await enter(store, flat(pane), expand)).toEqual([
      'Editor moved to Dock, position 2 of 2',
    ]);
  });

  it('still believes a source that calls it current', async () => {
    const store = scene();
    store.patchPlacement(id('peer'), { size: { w: 0 } });
    const expand = () => store.patchPlacement(id('peer'), { size: { w: 80 } });
    expect(await enter(store, flat('peer', true), expand)).toEqual([
      'Editor moved to Dock, position 1 of 1',
    ]);
  });

  it('believes it when the patch changes nothing on screen', async () => {
    const store = scene();
    const patch = () => store.patchPlacement(id('peer'), { note: 1 });
    expect(await enter(store, flat('peer'), patch)).toEqual([
      'Editor moved to Dock, position 1 of 1',
    ]);
  });
});

it.each([undefined, null, 'no geometry'])(
  'reads the drag of the host that opened a drawer when the source says %s',
  async (activeDrag) => {
    const store = row(
      'source',
      ['editor'],
      new Store({ collapsePolicy: collapse({ to: 0, dragTo: 80 }) }),
    );
    row('target', ['drawer', 'notes'], store);
    const drawer = id('drawer');
    store.ensureContainer(drawer, 'strip', {});
    store.updateContainerConfig(id('target'), { fill: true });
    store.setMeta(id('target'), { title: 'Target' });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(drawer, { title: 'Drawer' });
    const host = new ContainerHost(
      store,
      id('target'),
      new Map([['strip', stripStrategy as never]]),
    );
    host.setViewport({ w: 400, h: 100 });
    host.setDrag({ ids: [id('editor')], accepts: (target) => target === drawer });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(
      store,
      adapter,
      activeDrag === 'no geometry'
        ? undefined
        : {
            rectOf: (node) => (node === drawer ? { ...BOX, w: 0, collapsed: true } : BOX),
            ...(activeDrag === null ? { activeDrag: () => null } : {}),
          },
    );
    const total = activeDrag === null ? 2 : 3;
    store.moveNode(id('editor'), id('target'));
    await Promise.resolve();
    store.reorderInParent(id('editor'), 1);
    store.moveNode(id('editor'), drawer);
    await Promise.resolve();
    expect(adapter.spoken).toEqual([
      `Editor moved to Target, position ${total} of ${total}`,
      `Editor moved to position ${total - 1} of ${total}`,
      'Editor moved to Drawer, position 1 of 1',
    ]);
    host.destroy();
  },
);

it('keeps a peer both orders show when its zero width is marked stale', () => {
  const store = row('z', ['editor', 'rail', 'logs']);
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => ({ ...BOX, w: node === id('rail') ? 0 : 100 }),
    isCurrent: () => false,
  });
  store.reorderInParent(id('editor'), 1);
  expect(adapter.spoken).toEqual(['Editor moved to position 2 of 3']);
});

it('leaves out an admitted peer that current geometry says has no place', () => {
  const store = row('z', ['editor', 'notes', 'preview']);
  store.updateContainerConfig(id('z'), { maxItems: 2 });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: () => BOX,
    isPlaced: (node) => node !== id('preview'),
    isCurrent: (_node, view) => view === store.truth,
  });
  store.reorderInParent(id('preview'), 0);
  expect(adapter.spoken).toEqual(['Editor moved to position 1 of 1']);
});

it.each([
  ['stack', stackStrategy, {}, 'move'],
  ['stack', stackStrategy, {}, 'reorder'],
  ['stack replaced in the transaction', stackStrategy, {}, 'redraw'],
  ['stack replaced by an earlier listener', stackStrategy, {}, 'listener'],
  ['stack replaced twice', stackStrategy, {}, 'twice'],
  ['viewport-bound grid', gridStrategy, { cell: { w: 80 }, maxRows: 1 }, 'move'],
] as const)(
  'compares against the %s last drawn headless under an app id',
  async (_name, strategy, config, how) => {
    const store = row('source', ['editor', 'notes', 'logs']);
    row('other', [], store);
    const source = id('source');
    store.setStrategy(source, 'custom');
    store.updateContainerConfig(source, config);
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(source, { title: 'Source' });
    store.focusNode(id('editor'));
    const { placements } = runStrategyForContainer(
      store,
      source,
      { w: 100, h: 100 },
      strategy as typeof stackStrategy,
      undefined as never,
    );
    expect([...placements.keys()]).toEqual(['editor']);
    await Promise.resolve();
    const adapter = spyAdapter();
    const redraw = () =>
      runStrategyForContainer(store, source, { w: 500, h: 100 }, stripStrategy, undefined);
    if (how === 'listener') store.events.on('container.strategyChanged', redraw);
    bindAnnouncer(store, adapter);
    store.transact(() => {
      if (how === 'move') store.moveNode(id('editor'), id('other'));
      if (how === 'twice') {
        store.setStrategy(source, 'intermediate');
        store.updateContainerConfig(source, { fill: true });
        redraw();
      }
      store.setStrategy(source, 'strip');
      if (how === 'redraw' || how === 'listener' || how === 'twice')
        store.updateContainerConfig(source, { fill: true });
      if (how === 'redraw' || how === 'twice') redraw();
      if (how === 'move') store.moveNode(id('editor'), source, 0);
      else store.reorderInParent(id('logs'), 1);
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual([
      how === 'move'
        ? 'Editor moved to Source, position 1 of 3'
        : 'Editor moved to position 1 of 3',
    ]);
  },
);

it.each([
  [false, 0],
  [true, 0],
  [false, 2],
  [true, 2],
] as const)(
  'ignores the departing peer in a reorder comparison (measured: %s, slot: %i)',
  (measured, slot) => {
    const s = row('z', ['a', 'editor', 'b']);
    row('target', [], s);
    const adapter = spyAdapter();
    bindAnnouncer(
      s,
      adapter,
      measured ? { rectOf: () => ({ x: 0, y: 0, z: 0, w: 100, h: 100 }) } : undefined,
    );
    s.focusNode(id('editor'));
    s.transact(() => {
      s.reorderInParent(id('editor'), slot);
      s.moveNode(id('a'), id('target'));
    });
    expect(adapter.spoken).toEqual(slot === 0 ? [] : [expect.stringContaining('position 2 of 2')]);
  },
);

it('keeps pinned slot compaction silent when another pane leaves', () => {
  const s = row('z', ['a', 'editor']);
  row('target', [], s);
  s.setPinned(id('editor'));
  s.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(s, adapter);
  s.moveNode(id('a'), id('target'));
  expect(adapter.spoken).toEqual([]);
});

it('counts an undrawn arrival that happened before focus was set', async () => {
  const s = row('source', ['editor', 'notes']);
  row('target', [], s);
  s.setMeta(id('editor'), { title: 'Editor' });
  s.setMeta(id('target'), { title: 'Target' });
  s.updateContainerConfig(id('target'), { fill: true });
  runStrategyForContainer(s, id('target'), { w: 400, h: 100 }, stripStrategy, undefined);
  const adapter = spyAdapter();
  bindAnnouncer(s, adapter, {
    rectOf: () => null,
    isPlaced: (child) => (child === 'notes' ? false : undefined),
  });
  s.moveNode(id('notes'), id('target'));
  s.focusNode(id('editor'));
  s.moveNode(id('editor'), id('target'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Target, position 2 of 2']);
});

it('does not count undrawn arrivals when only geometry knows their placement', () => {
  const s = row('z', ['editor', 'notes']);
  row('source', ['preview'], s);
  s.setStrategy(id('z'), 'custom-dock');
  const adapter = spyAdapter();
  bindAnnouncer(s, adapter, {
    rectOf: () => null,
    isPlaced: (child) => (child === 'preview' ? false : undefined),
  });
  s.focusNode(id('editor'));
  s.transact(() => {
    s.reorderInParent(id('editor'), 1);
    s.moveNode(id('preview'), id('z'));
  });
  expect(adapter.spoken).toEqual([expect.stringContaining('position 2 of 2')]);
});

it.each(['transaction', 'listener'] as const)(
  'does not announce a reorder for a replacement from a %s',
  (when) => {
    const s = row('z', ['editor', 'a', 'b']);
    const replace = () => {
      s.unregisterNode(id('editor'));
      s.registerNode(
        createNode({ id: id('editor'), kind: 'panel', parentId: id('z'), focus: true }),
      );
      s.showNode(id('editor'));
      s.focusNode(id('editor'));
    };
    if (when === 'listener') {
      const off = s.events.on('node.reordered', () => {
        off();
        replace();
      });
    }
    const adapter = spyAdapter();
    bindAnnouncer(s, adapter);
    s.focusNode(id('editor'));
    if (when === 'transaction') {
      s.transact(() => {
        s.reorderInParent(id('editor'), 2);
        replace();
      });
    } else s.reorderInParent(id('editor'), 2);
    expect(adapter.spoken.filter((text) => text.includes('moved'))).toEqual([]);
  },
);

it('announces a round trip from the order before the first reorder', async () => {
  const s = row('z', ['editor', 'a']);
  row('target', [], s);
  const adapter = spyAdapter();
  s.setMeta(id('editor'), { title: 'Editor' });
  bindAnnouncer(s, adapter);
  s.focusNode(id('editor'));
  s.transact(() => {
    s.reorderInParent(id('editor'), 1);
    s.moveNode(id('editor'), id('target'));
    s.moveNode(id('editor'), id('z'));
  });
  await Promise.resolve();
  expect(adapter.spoken).toEqual([expect.stringContaining('position 2 of 2')]);
});

it('announces the final order once when a transaction-end listener moves a pane again', () => {
  const s = row('z', ['editor', 'a', 'b']);
  const off = s.events.on('transaction.end', () => {
    off();
    s.reorderInParent(id('editor'), 2);
  });
  const adapter = spyAdapter();
  bindAnnouncer(s, adapter);
  s.focusNode(id('editor'));
  s.transact(() => s.reorderInParent(id('editor'), 1));
  expect(adapter.spoken).toEqual([expect.stringContaining('position 3 of 3')]);
});

it.each(['reorder', 'hide', 'move and hide'] as const)(
  'counts a peer revealed by a same-burst %s',
  async (change) => {
    const store = row('source', ['editor']);
    row('target', ['a', 'b', 'c'], store);
    row('other', [], store);
    const target = id('target');
    store.updateContainerConfig(target, { fill: true, maxItems: 2 });
    store.setMeta(target, { title: 'Target' });
    store.setMeta(id('editor'), { title: 'Editor' });
    const draw = runStrategyForContainer(
      store,
      target,
      { w: 400, h: 100 },
      stripStrategy,
      undefined,
    );
    expect([...draw.placements.keys()]).toEqual(['a', 'b']);
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (node) => draw.placements.get(node) ?? null,
      isPlaced: (node) => (node === id('c') ? false : undefined),
    });
    store.focusNode(id('editor'));
    store.transact(() => {
      if (change === 'reorder') store.reorderInParent(id('c'), 0);
      else {
        if (change === 'hide') store.hideNode(id('a'));
        else store.moveNode(id('a'), id('other'));
        store.hideNode(id('b'));
      }
      store.moveNode(id('editor'), target, change === 'reorder' ? 1 : undefined);
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Target, position 2 of 2']);
  },
);

it.each([
  ['departure', 'unplaced'],
  ['strategy', 'unplaced'],
  ['strategy', 'collapsed'],
  ['strategy', 'small'],
] as const)(
  'announces a move into a branch revealed by a same-burst %s with old %s geometry',
  async (change, refusal) => {
    const store = row('source', ['editor']);
    row('target', ['a', 'b'], store);
    row('other', [], store);
    const target = id('target');
    const b = id('b');
    store.ensureContainer(b, 'strip', { fill: true });
    store.setMeta(b, { title: 'Destination' });
    store.setMeta(id('editor'), { title: 'Editor' });
    if (change === 'departure') {
      store.updateContainerConfig(target, { fill: true, maxItems: 1 });
      expect([
        ...runStrategyForContainer(
          store,
          target,
          { w: 400, h: 100 },
          stripStrategy,
          undefined,
        ).placements.keys(),
      ]).toEqual(['a']);
    } else store.setStrategy(target, 'custom-dock');
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (node) => (node === b && refusal === 'small' ? { ...BOX, w: 0 } : null),
      isPlaced: (node) => (node === b && refusal === 'unplaced' ? false : undefined),
      isCollapsed: (node) => (node === b && refusal === 'collapsed' ? true : undefined),
    });
    store.focusNode(id('editor'));
    store.transact(() => {
      if (change === 'departure') store.moveNode(id('a'), id('other'));
      else {
        store.setStrategy(target, 'stack');
        store.setActiveChild(target, b);
      }
      store.moveNode(id('editor'), b);
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual(['Editor moved to Destination, position 1 of 1']);
  },
);

it('counts a branch opened by showing a resident child during a move', async () => {
  const store = row('source', ['editor'], new Store({ collapsePolicy: collapse({ to: 0 }) }));
  row('target', ['drawer'], store);
  const target = id('target');
  const drawer = id('drawer');
  store.updateContainerConfig(target, { fill: true });
  store.ensureContainer(drawer, 'strip', {});
  const resident = id('resident');
  store.registerNode(createNode({ id: resident, parentId: drawer }));
  store.setMeta(target, { title: 'Target' });
  store.setMeta(id('editor'), { title: 'Editor' });
  const draw = runStrategyForContainer(store, target, { w: 400, h: 100 }, stripStrategy, undefined);
  expect(draw.placements.get(drawer)?.collapsed).toBe(true);
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: (node) => draw.placements.get(node) ?? null });
  store.focusNode(id('editor'));
  store.transact(() => {
    store.showNode(resident);
    store.moveNode(id('editor'), target);
  });
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Target, position 2 of 2']);
});

it('leaves an undersized newly admitted pane out of a headless reorder', () => {
  const store = row('z', ['editor', 'notes', 'preview']);
  store.updateContainerConfig(id('z'), { maxItems: 2 });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => ({ ...BOX, w: node === id('preview') ? 0 : 100 }),
  });
  store.reorderInParent(id('preview'), 0);
  expect(adapter.spoken).toEqual(['Editor moved to position 1 of 1']);
});

it('keeps a round trip silent after a capacity change preceding its transaction', async () => {
  const store = row('source', ['editor', 'logs']);
  row('target', [], store);
  store.updateContainerConfig(id('source'), { maxItems: 1 });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  store.updateContainerConfig(id('source'), { maxItems: 2 });
  store.transact(() => {
    store.moveNode(id('editor'), id('target'));
    store.moveNode(id('editor'), id('source'), 0);
  });
  await Promise.resolve();
  expect(adapter.spoken).toEqual([]);
});

it.each([false, true])('ignores an arrival when comparing a reorder (measured: %s)', (measured) => {
  const store = row('z', ['a', 'editor', 'b']);
  row('other', ['x'], store);
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, measured ? { rectOf: () => BOX } : undefined);
  store.transact(() => {
    store.setChildOrder(id('z'), [id('b'), id('editor'), id('a')]);
    store.moveNode(id('x'), id('z'));
  });
  expect(adapter.spoken).toEqual([]);
});

it.each([false, true])(
  'ignores a same-ID replacement when comparing a reorder (measured: %s)',
  (measured) => {
    const store = row('z', ['logs', 'editor', 'notes']);
    store.updateContainerConfig(id('z'), { maxItems: 2 });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, measured ? { rectOf: () => BOX } : undefined);
    store.transact(() => {
      store.reorderInParent(id('editor'), 0);
      store.unregisterNode(id('logs'));
      store.registerNode(createNode({ id: id('logs'), parentId: id('z'), focus: true }));
      store.showNode(id('logs'));
    });
    expect(adapter.spoken).toEqual([]);
  },
);

it('keeps explicit exclusions when another headless host cannot answer', async () => {
  const store = row('source', ['editor']);
  row('target', ['a', 'notes'], store);
  store.setStrategy(id('target'), 'custom');
  const unknown = new ContainerHost(
    store,
    id('target'),
    new Map([
      [
        'custom',
        {
          ...stripStrategy,
          arranges: undefined,
          shownChildren: undefined,
        } as never,
      ],
    ]),
    { includeChild: (node) => node.id === id('a') },
  );
  const stack = new ContainerHost(
    store,
    id('target'),
    new Map([['custom', stackStrategy as never]]),
    {
      includeChild: (node) => node.id !== id('a'),
    },
  );
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter);
  store.moveNode(id('editor'), id('target'), 1);
  store.setActiveChild(id('target'), id('editor'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual([expect.stringContaining('position 2 of 2')]);
  stack.destroy();
  unknown.destroy();
});

it('keeps a move silent when geometry withholds an unresolved destination', async () => {
  const store = row('source', ['editor']);
  row('target', ['dock'], store);
  store.setStrategy(id('target'), 'custom');
  store.ensureContainer(id('dock'), 'strip', { fill: true });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: (node) => (node === id('dock') ? null : BOX),
    isPlaced: (node) => node !== id('dock'),
    isCurrent: (node) => node !== id('dock'),
  });
  store.moveNode(id('editor'), id('dock'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual([]);
});

it.each(['unplaced', 'collapsed', 'small'] as const)(
  'checks whether %s geometry is still current on a newly shown opaque ancestor',
  (refusal) => {
    const store = row('target', ['dock']);
    store.setStrategy(id('target'), 'custom-dock');
    const changes = createUndrawnChanges();
    changes.lifecycle.set(store.truth.getNode(id('dock'))!.lifecycle, 'hidden');
    const geometry = undrawnGeometry(
      store,
      {
        rectOf: () => (refusal === 'small' ? { ...BOX, w: 0 } : BOX),
        isPlaced: () => refusal !== 'unplaced',
        isCollapsed: () => refusal === 'collapsed',
      },
      changes,
    );
    expect(geometry.isCurrent?.(id('dock'), store.truth)).toBe(refusal !== 'small');
  },
);

it('compares a reorder with the outgoing installation even after reusing its strategy ID', () => {
  const store = row('source', ['editor', 'other']);
  const source = id('source');
  store.setStrategy(source, 'custom');
  store.updateContainerConfig(source, { activeId: id('editor') });
  store.setMeta(id('editor'), { title: 'Editor' });
  runStrategyForContainer(store, source, { w: 100, h: 100 }, stackStrategy, undefined);
  store.setStrategy(source, 'intermediate');
  store.setStrategy(source, 'custom');
  store.reorderInParent(id('editor'), 1);
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  store.transact(() => {
    store.setStrategy(source, 'strip');
    store.updateContainerConfig(source, { fill: true, maxItems: 1 });
    store.reorderInParent(id('editor'), 0);
  });
  expect(adapter.spoken).toEqual(['Editor moved to position 1 of 1']);
});

it('counts only in-scope peers in move and reorder announcements', async () => {
  const store = row('source', ['editor']);
  row('target', ['outside', 'logs'], store);
  store.setMeta(id('target'), { title: 'Target' });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: () => BOX,
    isInFocusScope: (node) => node !== id('outside'),
  });
  store.moveNode(id('editor'), id('target'));
  await Promise.resolve();
  store.reorderInParent(id('editor'), 0);
  expect(adapter.spoken).toEqual([
    'Editor moved to Target, position 2 of 2',
    'Editor moved to position 1 of 2',
  ]);
});

it.each(['reorder', 'return'] as const)(
  'counts a newly shown peer before drawing: %s',
  async (operation) => {
    const store = row('source', ['editor', 'notes']);
    row('target', [], store);
    store.hideNode(id('notes'));
    store.updateContainerConfig(id('source'), { fill: true });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('source'), { title: 'Source' });
    const host = new ContainerHost(store, id('source'), new Map([['strip', stripStrategy]]));
    host.setViewport({ w: 400, h: 100 });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (node) => (node === id('notes') ? null : BOX),
      isPlaced: (node) => node !== id('notes'),
    });
    store.showNode(id('notes'));
    if (operation === 'reorder') store.reorderInParent(id('editor'), 1);
    else
      store.transact(() => {
        store.moveNode(id('editor'), id('target'));
        store.moveNode(id('editor'), id('source'), 1);
      });
    await Promise.resolve();
    expect(adapter.spoken).toEqual([
      operation === 'reorder'
        ? 'Editor moved to position 2 of 2'
        : 'Editor moved to Source, position 2 of 2',
    ]);
    host.destroy();
  },
);

it.each([
  ['moveNode', 'placement'],
  ['moveNodes', 'placement'],
  ['moveNode', 'hints'],
  ['moveNodes', 'hints'],
] as const)('compares %s returns with the departure %s', async (operation, field) => {
  for (const transactional of [false, true]) {
    for (const when of ['before', 'during', 'after']) {
      const store = row('source', ['editor', 'logs']);
      row('target', [], store);
      store.setMeta(id('source'), { title: 'Source' });
      store.setMeta(id('editor'), { title: 'Editor' });
      const host = new ContainerHost(store, id('source'), new Map([['strip', stripStrategy]]));
      host.setViewport({ w: 400, h: 100 });
      store.patchPlacement(id('editor'), { size: { w: 100 } });
      store.patchPlacement(id('logs'), { size: { w: 100 } });
      store.focusNode(id('editor'));
      const adapter = spyAdapter();
      bindAnnouncer(store, adapter);
      const resize = () =>
        field === 'placement'
          ? store.patchPlacement(id('logs'), { size: { w: 0 } })
          : store.setHints(id('logs'), { maxSize: { w: 0, h: 100 } });
      const move = (parent: string) =>
        operation === 'moveNode'
          ? store.moveNode(id('editor'), id(parent), 0)
          : store.moveNodes([id('editor')], id(parent), 0);
      const roundTrip = () => {
        move('target');
        if (when === 'during') resize();
        move('source');
      };
      if (when === 'before') resize();
      if (transactional) store.transact(roundTrip);
      else roundTrip();
      if (when === 'after') resize();
      await Promise.resolve();
      expect(adapter.spoken, `${when}, transaction: ${transactional}`).toEqual(
        when === 'before' ? [] : ['Editor moved to Source, position 1 of 1'],
      );
      host.destroy();
    }
  }
});

it('does not announce a move outside the host focus scope', async () => {
  const store = row('source', ['editor']);
  row('target', [], store);
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: () => BOX,
    isInFocusScope: (node) => store.truth.getParent(node)?.id !== id('target'),
  });
  store.moveNode(id('editor'), id('target'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual([]);
});

it('announces a move into a replacement container with the same ID', async () => {
  const store = row('source', ['editor']);
  row('target', [], store);
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter);
  store.transact(() => {
    store.moveNode(id('editor'), id('target'));
    store.unregisterNode(id('source'));
    row('source', [], store);
    store.setMeta(id('source'), { title: 'Replacement' });
    store.moveNode(id('editor'), id('source'));
  });
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Replacement, position 1 of 1']);
});

it.each(['restored', 'refocused', 'ancestor', 'hidden again'] as const)(
  'evaluates a hidden departure against the committed lifecycle (%s)',
  (outcome) => {
    const store = row('source', ['editor']);
    row('other', ['notes'], store);
    store.setMeta(id('editor'), { title: 'Editor' });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    const hidden = id(outcome === 'ancestor' ? 'source' : 'editor');
    store.transact(() => {
      store.hideNode(hidden);
      store.showNode(hidden);
      if (outcome === 'refocused' || outcome === 'hidden again') store.focusNode(id('editor'));
      if (outcome === 'hidden again') store.hideNode(hidden);
    });
    expect(adapter.spoken).toEqual(outcome === 'hidden again' ? ['Editor hidden'] : []);
  },
);

it.each(['move', 'reorder', 'return', 'unregister'] as const)(
  'settles a waiting group when an earlier announcement callback requests %s',
  async (operation) => {
    const store = row('source', ['editor']);
    row('original', ['group'], store);
    row('middle', ['peer'], store);
    row('final', [], store);
    store.ensureContainer(id('group'), 'strip', {});
    for (const [node, title] of [
      ['editor', 'Editor'],
      ['group', 'Group'],
      ['middle', 'Middle'],
      ['final', 'Final'],
    ] as const)
      store.setMeta(id(node), { title });
    const spoken: string[] = [];
    bindAnnouncer(store, {
      present() {},
      announce(text) {
        spoken.push(text);
        if (spoken.length !== 1) return;
        if (operation === 'move') store.moveNode(id('group'), id('final'));
        if (operation === 'reorder') store.reorderInParent(id('group'), 0);
        if (operation === 'return') store.moveNode(id('group'), id('original'), 0);
        if (operation === 'unregister') store.unregisterNode(id('group'));
      },
    });
    store.focusNode(id('editor'));
    store.moveNode(id('editor'), id('group'));
    store.moveNode(id('group'), id('middle'));
    await Promise.resolve();
    await Promise.resolve();
    expect(spoken.filter((line) => line.startsWith('Group moved'))).toEqual(
      operation === 'move'
        ? ['Group moved to Final, position 1 of 1']
        : operation === 'reorder'
          ? ['Group moved to Middle, position 1 of 2']
          : [],
    );
  },
);

it.each(['transient hide', 'shown ancestor', 'mounted root'] as const)(
  'dates destination geometry by the drawn tree after a %s',
  async (operation) => {
    const store = row('source', ['editor']);
    if (operation === 'mounted root') {
      store.registerNode(
        createNode({
          id: id('frame'),
          kind: 'zone',
          container: { strategyId: 'strip', config: {} },
        }),
      );
      store.registerNode(createNode({ id: id('grandparent'), parentId: id('frame') }));
      store.showNode(id('grandparent'));
    } else row('frame', ['grandparent'], store);
    store.ensureContainer(id('grandparent'), 'strip', { fill: true });
    store.registerNode(
      createNode({
        id: id('dock'),
        parentId: id('grandparent'),
        container: { strategyId: 'strip', config: { fill: true } },
      }),
    );
    store.showNode(id('dock'));
    store.updateContainerConfig(id('frame'), { fill: true });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setMeta(id('dock'), { title: 'Dock' });
    if (operation === 'shown ancestor') store.hideNode(id('grandparent'));
    const registry = new Map([['strip', stripStrategy]]);
    const hosts = ['frame', 'grandparent', 'dock'].map((node) => {
      const host = new ContainerHost(store, id(node), registry);
      host.setViewport({ w: 300, h: 100 });
      return host;
    });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (node) => (node === id('dock') ? { ...BOX, w: 0 } : BOX),
      isPlaced: (node) => operation !== 'shown ancestor' || node !== id('dock'),
    });
    store.transact(() => {
      if (operation === 'transient hide') store.hideNode(id('dock'));
      if (operation !== 'mounted root')
        store.showNode(id(operation === 'transient hide' ? 'dock' : 'grandparent'));
      store.moveNode(id('editor'), id('dock'));
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual(
      operation === 'shown ancestor' ? ['Editor moved to Dock, position 1 of 1'] : [],
    );
    for (const host of hosts) host.destroy();
  },
);

it('does not let a new installation supply the old arrangement under the same ID', () => {
  const store = row(
    'source',
    ['editor', 'other'],
    new Store({
      strategies: new Map([['custom', stripStrategy]]),
    }),
  );
  const source = id('source');
  store.setStrategy(source, 'custom');
  store.updateContainerConfig(source, { activeId: id('editor'), fill: true });
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  store.events.on('container.strategyChanged', ({ to }) => {
    if (to === 'custom')
      runStrategyForContainer(store, source, { w: 300, h: 100 }, stackStrategy, undefined);
  });
  store.transact(() => {
    store.setStrategy(source, 'intermediate');
    store.setStrategy(source, 'custom');
    store.reorderInParent(id('editor'), 1);
  });
  expect(adapter.spoken).toEqual(['Editor moved to position 1 of 1']);
});

it('compares an outgoing headless layout before considering a newly attached host', () => {
  const store = row('source', ['other', 'editor']);
  const source = id('source');
  store.setStrategy(source, 'stack');
  store.setActiveChild(source, id('editor'));
  runStrategyForContainer(store, source, { w: 300, h: 100 }, stackStrategy, undefined);
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  let host: ContainerHost | undefined;
  store.transact(() => {
    store.setStrategy(source, 'strip');
    store.updateContainerConfig(source, { fill: true, maxItems: 1 });
    host = new ContainerHost(store, source, new Map([['strip', stripStrategy]]));
    host.setViewport({ w: 300, h: 100 });
    store.reorderInParent(id('editor'), 0);
  });
  expect(adapter.spoken).toEqual([]);
  host?.destroy();
});

it.each(['hide', 'hide then close', 'hide then refocus and close'] as const)(
  'announces the committed departure after %s',
  (operation) => {
    const store = row('source', ['editor']);
    row('other', ['notes'], store);
    store.setMeta(id('editor'), { title: 'Editor' });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter);
    store.transact(() => {
      store.hideNode(id('editor'));
      if (operation === 'hide then refocus and close') {
        store.showNode(id('editor'));
        store.focusNode(id('editor'));
      }
      if (operation !== 'hide') store.unregisterNode(id('editor'));
    });
    expect(adapter.spoken).toEqual([operation === 'hide' ? 'Editor hidden' : 'Editor closed']);
  },
);

it('does not announce an in-scope group reorder for an out-of-scope focused leaf', () => {
  const store = row('root', ['notes', 'group']);
  row('source', ['editor'], store);
  store.ensureContainer(id('group'), 'strip', {});
  store.moveNode(id('editor'), id('group'));
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: () => BOX,
    isInFocusScope: (node) => node !== id('editor'),
  });
  store.reorderInParent(id('group'), 0);
  expect(adapter.spoken).toEqual([]);
});

it('continues announcing deferred moves after a scope query throws', async () => {
  const store = row('source', ['group']);
  row('middle', [], store);
  row('start', ['editor', 'target'], store);
  store.ensureContainer(id('group'), 'strip', {});
  store.ensureContainer(id('target'), 'strip', {});
  store.moveNode(id('target'), id('group'));
  store.moveNode(id('editor'), id('group'));
  store.setMeta(id('editor'), { title: 'Editor' });
  store.setMeta(id('target'), { title: 'Target' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  let first = false;
  bindAnnouncer(store, adapter, {
    rectOf: () => BOX,
    isInFocusScope: () => {
      if (first) {
        first = false;
        throw new Error('Host detached');
      }
      return true;
    },
  });
  first = true;
  store.moveNode(id('group'), id('middle'));
  store.moveNode(id('editor'), id('target'));
  await Promise.resolve();
  expect(adapter.spoken).toEqual(['Editor moved to Target, position 1 of 1']);
});

it.each(['flow', 'redraw'] as const)('compares a reorder against the frame before %s', (change) => {
  const store = row('source', ['editor', 'notes', 'preview']);
  const source = id('source');
  const viewport = { w: 400, h: 100 };
  store.updateContainerConfig(source, { fill: true, maxItems: change === 'flow' ? 2 : 3 });
  runStrategyForContainer(store, source, viewport, stripStrategy, undefined);
  store.setMeta(id('editor'), { title: 'Editor' });
  store.focusNode(id('editor'));
  const adapter = spyAdapter();
  store.events.on('container.configChanged', () => {
    runStrategyForContainer(
      store,
      source,
      viewport,
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      (node) => node.id !== id('notes'),
    );
  });
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  store.transact(() => {
    if (change === 'flow') {
      store.reorderInParent(id('preview'), 1);
      store.setHints(source, { render: 'flow' });
    } else {
      store.updateContainerConfig(source, { gap: 5 });
      store.reorderInParent(id('editor'), 1);
    }
  });
  expect(adapter.spoken).toEqual([
    change === 'flow' ? 'Editor moved to position 1 of 3' : 'Editor moved to position 1 of 2',
  ]);
});

it.each(['small', 'unplaced'] as const)(
  'compares a newly usable peer with an undated %s measurement',
  (refusal) => {
    const store = row('source', ['editor', 'logs', 'preview']);
    const source = id('source');
    const preview = id('preview');
    store.updateContainerConfig(source, { fill: true });
    store.setMeta(id('editor'), { title: 'Editor' });
    store.setHints(preview, { maxSize: { w: 0, h: 100 } });
    const host = new ContainerHost(store, source, new Map([['strip', stripStrategy]]));
    host.setViewport({ w: 400, h: 100 });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, {
      rectOf: (node) => (node !== preview ? BOX : refusal === 'small' ? { ...BOX, w: 0 } : null),
      isPlaced: (node) => node !== preview || refusal === 'small',
    });
    store.transact(() => {
      store.reorderInParent(id('editor'), 1);
      store.setHints(preview, { maxSize: { w: 100, h: 100 } });
    });
    expect(adapter.spoken).toEqual([
      refusal === 'small' ? 'Editor moved to position 2 of 3' : 'Editor moved to position 2 of 2',
    ]);
    host.destroy();
  },
);

it.each(['unmeasured filter', 'initial state'] as const)(
  'compares the outgoing renderer with its %s',
  (input) => {
    const store = row('source', ['editor', 'notes']);
    const source = id('source');
    const editor = id('editor');
    store.updateContainerConfig(source, { fill: true });
    const strategy = {
      ...stripStrategy,
      initialState: (items: readonly { id: string }[]) => items[0]?.id,
      layout({
        state,
        ...layout
      }: Omit<Parameters<typeof stripStrategy.layout>[0], 'state'> & { state: unknown }) {
        return stripStrategy.layout({
          ...layout,
          state: undefined,
          items: layout.items.filter((item) => item.id === state),
        });
      },
    };
    const host = new ContainerHost(
      store,
      source,
      new Map([
        ['strip', input === 'initial state' ? strategy : stripStrategy],
        ['custom', stripStrategy],
      ]),
      {
        includeChild: (node) =>
          node.id === editor ||
          (input === 'initial state' &&
            store.truth.getNode(source)?.container?.strategyId === 'strip'),
      },
    );
    if (input === 'initial state') host.setViewport({ w: 400, h: 100 });
    store.setMeta(editor, { title: 'Editor' });
    store.focusNode(editor);
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, { rectOf: () => BOX });
    store.transact(() => {
      store.setStrategy(source, 'custom');
      store.reorderInParent(editor, 1);
    });
    expect(adapter.spoken).toEqual([]);
    host.destroy();
  },
);

it.each(['flow', 'placed'] as const)(
  'compares a focused round trip across a transaction that switches to %s',
  async (render) => {
    const store = row('source', ['editor', 'notes', 'preview']);
    row('target', [], store);
    const source = id('source');
    const editor = id('editor');
    store.updateContainerConfig(source, { fill: true, maxItems: 2 });
    store.setHints(source, { render: render === 'flow' ? 'placed' : 'flow' });
    store.setMeta(editor, { title: 'Editor' });
    store.setMeta(source, { title: 'Source' });
    runStrategyForContainer(store, source, { w: 400, h: 100 }, stripStrategy, undefined);
    store.focusNode(editor);
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, { rectOf: () => BOX });
    store.transact(() => {
      store.reorderInParent(id('preview'), 1);
      store.moveNode(editor, id('target'));
      store.moveNode(editor, source, 0);
      store.setHints(source, { render });
    });
    await Promise.resolve();
    expect(adapter.spoken).toEqual([
      `Editor moved to Source, position 1 of ${render === 'flow' ? 3 : 2}`,
    ]);
  },
);

it('ignores a renderer frame captured by a rolled-back arrangement change', () => {
  const store = row('source', ['editor', 'notes', 'preview']);
  const source = id('source');
  const editor = id('editor');
  const draw = (filter?: (node: { id: NodeId }) => boolean) =>
    runStrategyForContainer(
      store,
      source,
      { w: 400, h: 100 },
      stripStrategy,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      filter,
    );
  store.updateContainerConfig(source, { fill: true });
  store.setMeta(editor, { title: 'Editor' });
  draw();
  store.focusNode(editor);
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, { rectOf: () => BOX });
  store.transact(() => {
    expect(() =>
      store.transact(() => {
        store.setHints(source, { render: 'flow' });
        throw new Error('rollback');
      }),
    ).toThrow('rollback');
    draw((node) => node.id !== id('notes'));
    store.updateContainerConfig(source, { gap: 5 });
    store.reorderInParent(editor, 1);
  });
  expect(adapter.spoken).toEqual([]);
});

it.each([false, true])(
  'compares a reorder to the previous lifecycle states with geometry %s',
  (measured) => {
    const store = row('source', ['notes', 'editor', 'logs']);
    store.updateContainerConfig(id('source'), { fill: true });
    store.hideNode(id('notes'));
    store.setMeta(id('editor'), { title: 'Editor' });
    store.focusNode(id('editor'));
    const adapter = spyAdapter();
    bindAnnouncer(store, adapter, measured ? { rectOf: () => BOX } : undefined);

    store.transact(() => {
      store.showNode(id('notes'));
      store.hideNode(id('logs'));
      store.reorderInParent(id('editor'), 2);
    });

    expect(adapter.spoken).toEqual(['Editor moved to position 2 of 2']);
  },
);

it('announces the final departure outcome when a focused pane leaves twice', () => {
  const store = row('source', ['editor', 'notes']);
  store.setMeta(id('editor'), { title: 'Editor' });
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter);
  store.focusNode(id('editor'));
  store.transact(() => {
    store.hideNode(id('editor'));
    store.showNode(id('editor'));
    store.focusNode(id('editor'));
    store.hideNode(id('notes'));
    store.hideNode(id('editor'));
  });
  expect(adapter.spoken).toEqual(['Editor hidden. Nothing left to focus']);
});

it('keeps departures outside the announcer focus scope silent', () => {
  const store = row('source', ['editor', 'notes']);
  const adapter = spyAdapter();
  bindAnnouncer(store, adapter, {
    rectOf: () => null,
    isInFocusScope: (id) => id !== 'editor',
  });
  store.focusNode(id('editor'));
  store.hideNode(id('editor'));
  expect(adapter.spoken).toEqual([]);
});
