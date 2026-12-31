import { describe, expect, it, vi } from 'vitest';
import { collapse } from '../collapse.js';
import { createNode } from '../constructors.js';
import { ContainerHost } from '../container-host/index.js';
import { columnStrategy } from '../layout/column.js';
import { desktopStrategy } from '../layout/desktop/index.js';
import { floatingStrategy } from '../layout/floating.js';
import { gridStrategy } from '../layout/grid/index.js';
import { pageStrategy } from '../layout/page.js';
import { shelfStrategy } from '../layout/shelf.js';
import { stackStrategy } from '../layout/stack.js';
import { stripStrategy } from '../layout/strip/index.js';
import { swell, warp } from '../layout/warp.js';
import type { LayoutStrategy } from '../layout-types.js';
import { asNodeId, type NodeId } from '../node.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { Store } from '../store/index.js';
import { FakeClock } from '../test-utils/fake-clock.js';
import { recordEvents } from '../test-utils/record-events.js';
import { resolveNavigation } from './resolve.js';
import { focusHost, navigationHost, watchHost } from './strategy-visibility.js';
import { chooseSuccessor } from './successor.js';

function id(s: string): NodeId {
  return asNodeId(s);
}

function row(children: string[], options?: ConstructorParameters<typeof Store>[0]): Store {
  const s = new Store(options);
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
  );
  for (const c of children) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('z') }));
    s.showNode(id(c));
  }
  return s;
}

describe('focus successor', () => {
  it.each([
    { name: 'grid', strategy: gridStrategy, config: { padding: 50 }, placement: {} },
    { name: 'stack', strategy: stackStrategy, config: { headerSize: 28 }, placement: {} },
    {
      name: 'page',
      strategy: pageStrategy(desktopStrategy()),
      config: {},
      placement: { icon: true },
    },
  ])(
    'uses measured placements for $name successor eligibility',
    ({ name, strategy, config, placement }) => {
      const s = row(['candidate']);
      const root = id('z');
      const editor = id('editor');
      const fallback = id('fallback');
      s.setStrategy(root, name);
      s.updateContainerConfig(root, config);
      s.patchPlacement(id('candidate'), placement);
      for (const pane of [editor, fallback]) {
        s.registerNode(createNode({ id: pane, focus: true }));
        s.showNode(pane);
      }
      const host = new ContainerHost(s, root, new Map([[name, strategy as never]]));
      host.setViewport({ w: 100, h: 28 });
      const rect = host.layout().placements.get(id('candidate'));
      expect(!rect || rect.w < 1 || rect.h < 1).toBe(true);
      s.focusNode(editor);
      s.unregisterNode(editor);
      expect(s.truth.focusedId).toBe(fallback);
      host.destroy();
    },
  );

  it.each([true, false])(
    'projects an active split’s promotion with a focusable survivor: %s',
    (focus) => {
      const s = row(['notes']);
      const root = id('z');
      const group = id('split');
      const editor = id('editor');
      const survivor = id('survivor');
      s.setStrategy(root, 'stack');
      s.registerNode(
        createNode({
          id: group,
          parentId: root,
          focus: true,
          container: { strategyId: 'strip', autoUnsplit: true, config: {} },
        }),
      );
      s.registerNode(createNode({ id: editor, parentId: group, focus: true }));
      s.registerNode(createNode({ id: survivor, parentId: group, focus }));
      for (const pane of [group, editor, survivor]) s.showNode(pane);
      s.setActiveChild(root, group);
      s.focusNode(editor);

      expect(chooseSuccessor(s.truth, editor, true)).toBe(focus ? survivor : null);
      if (focus) {
        s.unregisterNode(editor);
        expect(s.truth.focusedId).toBe(survivor);
      }
    },
  );

  it('projects a strategy’s persisted departure state before laying out successors', () => {
    const s = row(['a', 'b']);
    const strategy: LayoutStrategy<string | null> = {
      name: 'departing-tab',
      initialState: () => null,
      depart: () => null,
      layout: ({ items, state }) => ({
        placements: new Map(
          items
            .filter((item, i) => (state ? item.id === state : i === 0))
            .map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
        ),
        affordances: [],
      }),
    };
    s.setStrategy(id('z'), strategy.name);
    const host = new ContainerHost(s, id('z'), new Map([[strategy.name, strategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    s.setContainerState(id('z'), 'a');
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(s.truth.focusedId).toBe(id('b'));
    host.destroy();
  });

  it('skips a destination whose attached host cannot resolve its strategy', () => {
    const s = row(['editor']);
    const grid = id('unrendered');
    const missing = id('missing');
    const fallback = id('fallback');
    s.registerNode(createNode({ id: grid, container: { strategyId: 'grid', config: {} } }));
    s.registerNode(createNode({ id: missing, parentId: grid, focus: true }));
    s.registerNode(createNode({ id: fallback, focus: true }));
    s.showNode(grid);
    s.showNode(missing);
    s.showNode(fallback);
    const host = new ContainerHost(s, grid, new Map());
    host.setViewport({ w: 300, h: 100 });
    s.focusNode(id('editor'));

    s.unregisterNode(id('editor'));

    expect(s.truth.focusedId).toBe(fallback);
    host.destroy();
  });

  it('projects the hidden slot before choosing a successor to a hidden pane', () => {
    const s = row(['primary', 'secondary']);
    const root = id('z');
    const primary = id('primary');
    const secondary = id('secondary');
    const strategy: LayoutStrategy = {
      name: 'hidden-slot',
      layout: ({ hidden }) => ({
        placements: new Map([
          [
            hidden?.some(({ id }) => id === primary) ? secondary : primary,
            { x: 0, y: 0, z: 0, w: 100, h: 100 },
          ],
        ]),
        affordances: [],
      }),
    };
    s.setStrategy(root, strategy.name);
    const host = new ContainerHost(s, root, new Map([[strategy.name, strategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    s.focusNode(primary);
    expect(chooseSuccessor(s.truth, primary)).toBe(secondary);

    s.hideNode(primary);

    expect([...host.layout().placements.keys()]).toEqual([secondary]);
    expect(s.truth.focusedId).toBe(secondary);
    host.destroy();
  });

  it.each([
    { strategy: shelfStrategy, groupWidth: 100, survivorWidth: 40, width: 100, expected: 'notes' },
    { strategy: stripStrategy, groupWidth: 60, survivorWidth: 120, width: 150, expected: null },
  ])(
    'projects the resized slot for all siblings when a group unsplits in $strategy.name',
    ({ strategy, groupWidth, survivorWidth, width, expected }) => {
      const s = new Store();
      const root = id('z');
      const group = id('split');
      const editor = id('editor');
      const notes = id('notes');
      const survivor = id('survivor');
      s.registerNode(
        createNode({
          id: root,
          container: { strategyId: strategy.name, config: { overflowMode: 'unplaced' } },
        }),
      );
      s.registerNode(
        createNode({
          id: group,
          parentId: root,
          hints: { preferredSize: { w: groupWidth, h: 40 }, minSize: { w: groupWidth, h: 40 } },
          container: { strategyId: 'strip', autoUnsplit: true, config: {} },
        }),
      );
      s.registerNode(createNode({ id: editor, parentId: group, focus: true }));
      s.registerNode(
        createNode({
          id: survivor,
          parentId: group,
          // No floor: one wider than the group would hold the group at it.
          hints: { preferredSize: { w: survivorWidth, h: 40 } },
        }),
      );
      s.registerNode(
        createNode({
          id: notes,
          parentId: root,
          focus: true,
          hints: { preferredSize: { w: 60, h: 40 }, minSize: { w: 60, h: 40 } },
        }),
      );
      for (const node of [root, group, editor, survivor, notes]) s.showNode(node);
      const host = new ContainerHost(s, root, new Map([[strategy.name, strategy as never]]));
      host.setViewport({ w: width, h: 40 });
      s.focusNode(editor);

      expect(host.layout().placements.has(notes)).toBe(expected === null);
      expect(chooseSuccessor(s.truth, editor, true)).toBe(expected);
      s.unregisterNode(editor);

      expect(host.layout().placements.has(notes)).toBe(expected !== null);
      expect(s.truth.focusedId).toBe(expected);
      host.destroy();
    },
  );

  it.each(['pane', 'container'] as const)(
    'hands focus to a promoted %s branch when its split was never shown',
    (kind) => {
      const s = row([]);
      const root = id('z');
      const group = id('split');
      const editor = id('editor');
      const survivor = id('survivor');
      const leaf = id('leaf');
      s.showNode(root);
      s.registerNode(
        createNode({
          id: group,
          parentId: root,
          container: { strategyId: 'strip', autoUnsplit: true, config: {} },
        }),
      );
      s.registerNode(createNode({ id: editor, parentId: group, focus: true }));
      if (kind === 'container') {
        s.registerNode(
          createNode({
            id: survivor,
            parentId: group,
            container: { strategyId: 'strip', config: {} },
          }),
        );
        s.registerNode(createNode({ id: leaf, parentId: survivor, focus: true }));
        s.showNode(leaf);
      } else {
        s.registerNode(createNode({ id: survivor, parentId: group, focus: true }));
      }
      s.showNode(survivor);
      s.showNode(editor);
      s.focusNode(editor);
      expect(s.truth.focusedId).toBe(editor);

      s.unregisterNode(editor);

      expect(s.truth.getNode(group)).toBeUndefined();
      expect(s.truth.getNode(survivor)?.membership?.parentId).toBe(root);
      expect(s.truth.focusedId).toBe(kind === 'container' ? leaf : survivor);
    },
  );

  it('keeps focus on the survivor shown in the slot of a dissolving split', () => {
    const s = row(['elsewhere']);
    const root = id('z');
    const group = id('split');
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        placement: { size: { w: 100 } },
        container: { strategyId: 'strip', autoUnsplit: true, config: { axis: 'x' } },
      }),
    );
    for (const [name, w] of [
      ['editor', 100],
      ['survivor', 0],
    ] as const) {
      const pane = id(name);
      s.registerNode(
        createNode({ id: pane, parentId: group, focus: true, placement: { size: { w } } }),
      );
      s.showNode(pane);
    }
    s.showNode(group);
    s.updateContainerConfig(root, { axis: 'x' });
    const strips = new Map([['strip', stripStrategy as never]]);
    const parentHost = new ContainerHost(s, root, strips);
    const groupHost = new ContainerHost(s, group, strips);
    parentHost.setViewport({ w: 300, h: 120 });
    groupHost.setViewport({ w: 100, h: 120 });
    s.focusNode(id('editor'));

    s.unregisterNode(id('editor'));

    expect(s.truth.getNode(group)).toBeUndefined();
    expect(s.truth.getNode(id('survivor'))?.membership?.parentId).toBe(root);
    expect(s.truth.focusedId).toBe(id('survivor'));
    groupHost.destroy();
    parentHost.destroy();
  });

  it('uses the previous stack tab when the active group prunes during succession', () => {
    const s = row(['a', 'b']);
    const root = id('z');
    const group = id('group');
    const editor = id('editor');
    s.setStrategy(root, 'stack');
    s.registerNode(
      createNode({
        id: group,
        parentId: root,
        container: { strategyId: 'strip', autoPrune: true, config: {} },
      }),
    );
    s.registerNode(createNode({ id: editor, parentId: group, focus: true }));
    s.showNode(group);
    s.showNode(editor);
    s.updateContainerConfig(root, { activeId: group, fallback: 'prev' });
    s.focusNode(editor);

    expect(chooseSuccessor(s.truth, editor, true)).toBe(id('b'));

    s.unregisterNode(editor);

    expect(s.getContainerView(root)?.config).toMatchObject({ activeId: id('b') });
    expect(s.truth.focusedId).toBe(id('b'));
  });

  it('activates arrivals in an attached warped stack', () => {
    const s = row(['old']);
    const root = id('z');
    const incoming = id('incoming');
    s.setStrategy(root, 'swell-stack');
    s.updateContainerConfig(root, { show: 'dropped', activeId: id('old') });
    const host = new ContainerHost(
      s,
      root,
      new Map([['swell-stack', warp(stackStrategy, [swell({})]) as never]]),
    );
    host.setViewport({ w: 300, h: 120 });
    const source = id('source');
    s.registerNode(createNode({ id: source, container: { strategyId: 'strip', config: {} } }));
    s.registerNode(createNode({ id: incoming, parentId: source }));
    s.showNode(incoming);

    s.moveNode(incoming, root);

    expect(s.getContainerView(root)?.config).toMatchObject({ activeId: incoming });
    expect([...host.layout().placements.keys()]).toEqual([incoming]);
    host.destroy();
  });

  it.each([false, true])(
    'selects arrivals through the measured view (attached first: %s)',
    (first) => {
      const store = row(['old']);
      const parent = id('z');
      store.setStrategy(parent, 'stack');
      store.updateContainerConfig(parent, { show: 'dropped', activeId: id('old') });
      const attachMeasured = () =>
        new ContainerHost(store, parent, new Map([['stack', stackStrategy as never]]));
      const attachEmpty = () => new ContainerHost(store, parent, new Map());
      const before = first ? attachMeasured() : attachEmpty();
      const after = first ? attachEmpty() : attachMeasured();
      const measured = first ? before : after;
      const empty = first ? after : before;
      measured.setViewport({ w: 300, h: 120 });
      const source = id('incoming');
      const sourceParent = id('source');
      store.registerNode(
        createNode({ id: sourceParent, container: { strategyId: 'strip', config: {} } }),
      );
      store.registerNode(createNode({ id: source, parentId: sourceParent }));
      store.showNode(source);
      const find = () => focusHost(store, parent);
      const selected = find();
      expect(navigationHost(store, parent)).toBe(selected);
      const listener = vi.fn();
      const release = watchHost(store, parent, find, listener);

      store.moveNode(source, parent);
      expect(store.getContainerView(parent)?.config).toMatchObject({ activeId: source });
      empty.setViewport({ w: 300, h: 120 });
      expect(find() === selected).toBe(!first);
      expect(listener).toHaveBeenCalledTimes(first ? 1 : 0);
      release();
      after.destroy();
      before.destroy();
    },
  );

  it.each(['hide', 'unregister'] as const)(
    'takes the next standalone root when the middle root leaves by %s',
    (operation) => {
      const store = new Store();
      const editor = id('editor');
      const preview = id('preview');
      const consolePane = id('console');
      for (const id of [editor, preview, consolePane]) {
        store.registerNode(createNode({ id, focus: true }));
        store.showNode(id);
      }
      store.focusNode(preview);

      if (operation === 'hide') store.hideNode(preview);
      else store.unregisterNode(preview);

      expect(store.truth.focusedId).toBe(consolePane);
      store.hideNode(consolePane);
      expect(store.truth.focusedId).toBe(editor);
    },
  );

  it('leaves the newly shown stack successor in front when a raise would hide it', () => {
    const s = row(['a', 'b', 'c']);
    s.setStrategy(id('z'), 'stack');
    s.updateContainerConfig(id('z'), { raise: 'focus' });
    s.restoreFocus(id('a'));

    s.unregisterNode(id('a'));

    expect(s.truth.focusedId).toBe(id('b'));
    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['b', 'c']);
  });

  it.each(['unregister', 'hide', 'retained destroy'] as const)(
    'keeps focus on the visible pinned-stack tab after %s',
    (operation) => {
      const store = row(['editor', 'search', 'logs'], {
        successorPolicy: () => id('search'),
      });
      const parent = id('z');
      const editor = id('editor');
      const search = id('search');
      const logs = id('logs');
      store.setStrategy(parent, 'stack');
      store.setPinned(search, 1);
      const host = new ContainerHost(store, parent, new Map([['stack', stackStrategy as never]]));
      host.setViewport({ w: 300, h: 100 });
      store.restoreFocus(editor);
      expect([...host.layout().placements.keys()]).toEqual([editor]);
      try {
        if (operation === 'unregister') store.unregisterNode(editor);
        else if (operation === 'hide') store.hideNode(editor);
        else store.truth.getNode(editor)?.lifecycle.send('destroy');

        const successor = operation === 'unregister' ? logs : search;
        expect(store.truth.focusedId).toBe(successor);
        expect([...host.layout().placements.keys()]).toEqual([successor]);
        expect(store.getContainerView(parent)?.childOrder).toEqual(
          operation === 'unregister' ? [logs, search] : [editor, search, logs],
        );
      } finally {
        host.destroy();
      }
    },
  );

  it('still raises a successor when its strategy keeps the pane shown', () => {
    const s = row(['a', 'b', 'c']);
    s.updateContainerConfig(id('z'), { raise: 'focus' });
    s.restoreFocus(id('a'));

    s.unregisterNode(id('a'));

    expect(s.truth.focusedId).toBe(id('b'));
    expect(s.getContainerView(id('z'))?.childOrder).toEqual(['c', 'b']);
  });

  it('searches the now-visible tab when all local options were withheld', () => {
    const s = row([]);
    s.setStrategy(id('z'), 'stack');
    for (const tab of ['old', 'new']) {
      s.registerNode(
        createNode({
          id: id(tab),
          parentId: id('z'),
          focus: true,
          container: { strategyId: 'strip', config: {} },
        }),
      );
      s.showNode(id(tab));
    }
    for (const [pane, parent] of [
      ['a', 'old'],
      ['b', 'old'],
      ['c', 'new'],
    ] as const) {
      s.registerNode(createNode({ id: id(pane), parentId: id(parent), focus: true }));
      s.showNode(id(pane));
    }
    s.updateContainerConfig(id('z'), { activeId: 'old' });
    s.focusNode(id('a'));

    s.transact(() => {
      s.updateContainerConfig(id('z'), { activeId: 'new' });
      s.unregisterNode(id('a'));
    });

    expect(s.truth.focusedId).toBe(id('c'));
  });

  it('skips a strip collapsed to zero between eligible siblings', () => {
    const s = row(['a'], { collapsePolicy: collapse() });
    s.registerNode(
      createNode({
        id: id('dock'),
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.showNode(id('dock'));
    s.registerNode(createNode({ id: id('b'), parentId: id('z'), focus: true }));
    s.showNode(id('b'));
    s.focusNode(id('a'));

    s.hideNode(id('a'));

    expect(s.truth.focusedId).toBe(id('b'));
  });

  it('uses pending truth to bypass a group that will collapse after its last child hides', () => {
    const store = row(['survivor'], {
      clock: new FakeClock(),
      collapsePolicy: collapse(),
      throttle: { dwell: { lifecycle: 100 } },
    });
    store.registerNode(
      createNode({
        id: id('group'),
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('group'));
    store.reorderInParent(id('group'), 0);
    for (const name of ['a', 'b']) {
      store.registerNode(createNode({ id: id(name), parentId: id('group'), focus: true }));
      store.showNode(id(name));
    }
    store.focusNode(id('a'));
    store.flushNow();
    store.hideNode(id('b'));
    expect(store.getNode(id('b'))?.lifecycle.state).toBe('visible');
    store.hideNode(id('a'));
    expect(store.truth.focusedId).toBe(id('survivor'));
  });

  it('uses pending truth to focus a container opened by its first visible child', () => {
    const store = row(['editor'], {
      clock: new FakeClock(),
      collapsePolicy: collapse(),
      throttle: { dwell: { lifecycle: 100 } },
    });
    store.registerNode(
      createNode({
        id: id('sidebar'),
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('sidebar'));
    store.registerNode(createNode({ id: id('logs'), parentId: id('z'), focus: true }));
    store.showNode(id('logs'));
    store.registerNode(createNode({ id: id('child'), parentId: id('sidebar') }));
    store.focusNode(id('editor'));
    store.flushNow();

    store.showNode(id('child'));
    expect(store.getNode(id('child'))?.lifecycle.state).toBe('mounted');
    store.hideNode(id('editor'));

    expect(store.truth.focusedId).toBe(id('sidebar'));
  });

  it.each(['x', 'y'] as const)('skips a strip pane outside the host capacity along %s', (axis) => {
    const store = row([]);
    store.updateContainerConfig(id('z'), { axis, overflowMode: 'unplaced' });
    for (const [name, size] of [
      ['editor', 10],
      ['preview', 70],
      ['inspector', 70],
      ['status', 30],
    ] as const) {
      store.registerNode(
        createNode({ id: id(name), parentId: id('z'), focus: name !== 'preview' }),
      );
      store.showNode(id(name));
      store.patchPlacement(id(name), { size: axis === 'x' ? { w: size } : { h: size } });
    }
    const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    try {
      store.focusNode(id('editor'));
      store.unregisterNode(id('editor'));
      expect([...host.layout().placements.keys()]).toEqual(['preview', 'status']);
      expect(store.truth.focusedId).toBe(id('status'));
    } finally {
      host.destroy();
    }
  });

  it.each([
    { maxItems: 1 },
    { maxCols: 1, maxRows: 1 },
    { cols: 1, cell: { h: 80 }, overflowMode: 'unplaced' },
  ])('skips a focusable grid pane unplaced by %j', (config) => {
    const store = new Store();
    const grid = id('grid');
    store.registerNode(createNode({ id: grid, container: { strategyId: 'grid', config } }));
    store.showNode(grid);
    for (const name of ['decoration', 'unplaced']) {
      store.registerNode(createNode({ id: id(name), parentId: grid, focus: name === 'unplaced' }));
      store.showNode(id(name));
    }
    for (const name of ['editor', 'fallback']) {
      store.registerNode(createNode({ id: id(name), focus: true }));
      store.showNode(id(name));
    }
    const host = new ContainerHost(store, grid, new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    try {
      expect([...host.layout().placements.keys()]).toEqual(['decoration']);
      store.focusNode(id('editor'));
      store.hideNode(id('editor'));
      expect(store.truth.focusedId).toBe(id('fallback'));
    } finally {
      host.destroy();
    }
  });

  it('skips colliding grid contenders in headless succession', () => {
    const s = row(['placed', 'editor', 'loser']);
    const root = id('z');
    s.setStrategy(root, 'grid');
    s.updateContainerConfig(root, { cols: 2, maxRows: 1 });
    s.patchPlacement(id('placed'), { cell: { col: 0, row: 0 } });
    s.patchPlacement(id('editor'), { cell: { col: 1, row: 0 } });
    s.patchPlacement(id('loser'), { cell: { col: 0, row: 0 } });
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('placed'));
  });

  it('focuses the tab retained by an unbound aliased stack’s prev fallback', () => {
    const s = row(['before', 'editor', 'after']);
    const root = id('z');
    s.setStrategy(root, 'tabs');
    s.updateContainerConfig(root, { activeId: 'editor', fallback: 'prev' });
    runStrategyForContainer(s, root, { w: 200, h: 100 }, stackStrategy, undefined);
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.getContainerView(root)?.config).toMatchObject({ activeId: 'before' });
    expect(s.truth.focusedId).toBe(id('before'));
  });

  it('keeps a custom headless fallback option out of stack selection', () => {
    const s = row(['notes', 'editor', 'search']);
    const root = id('z');
    s.setStrategy(root, 'custom');
    s.updateContainerConfig(root, { fallback: 'first' });
    const strategy: LayoutStrategy = {
      name: 'custom',
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }])),
        affordances: [],
      }),
    };
    runStrategyForContainer(s, root, { w: 200, h: 100 }, strategy, undefined);
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('search'));
  });

  it('projects the next stack tab before the active tab is hidden', () => {
    const s = row(['before', 'editor', 'after']);
    const root = id('z');
    s.setStrategy(root, 'stack');
    s.updateContainerConfig(root, { activeId: 'editor', fallback: 'next' });

    s.focusNode(id('editor'));
    expect(chooseSuccessor(s.truth, id('editor'))).toBe(id('after'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('after'));
  });

  it.each([false, true])('uses host visibility before and after measurement: %s', (measured) => {
    const s = row(['editor', 'inspector', 'search']);
    const root = id('z');
    s.setStrategy(root, 'custom');
    const strategy: LayoutStrategy = {
      name: 'custom',
      ...(measured
        ? {
            shownChildren: ({ items }) =>
              items.map((item) => item.id).filter((id) => id !== 'inspector'),
          }
        : {}),
      layout: ({ items }) => ({
        placements: new Map(items.map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }])),
        affordances: [],
      }),
    };
    const host = new ContainerHost(
      s,
      root,
      new Map([['custom', strategy as never]]),
      measured ? {} : { includeChild: (node) => node.id !== id('inspector') },
    );
    if (measured) host.setViewport({ w: 200, h: 100 });

    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('search'));
    host.destroy();
  });

  it('reseeds projected strategy state when departure clears it', () => {
    const s = row(['editor', 'search']);
    const root = id('z');
    s.setStrategy(root, 'custom');
    const strategy: LayoutStrategy<string | undefined> = {
      name: 'custom',
      initialState: (items) => items[0]?.id,
      depart: () => undefined,
      layout: ({ items, state }) => ({
        placements: new Map(
          items
            .filter((item) => item.id === state)
            .map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
        ),
        affordances: [],
      }),
    };
    const host = new ContainerHost(s, root, new Map([['custom', strategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    s.setContainerState(root, 'editor');
    s.focusNode(id('editor'));
    s.unregisterNode(id('editor'));

    expect(host.layout().placements.has(id('search'))).toBe(true);
    expect(s.truth.focusedId).toBe(id('search'));
    host.destroy();
  });

  it('consults measured column placement when the strategy has no visibility hook', () => {
    const s = row(['editor', 'oversize', 'search']);
    const root = id('z');
    s.setStrategy(root, 'column');
    s.updateContainerConfig(root, { overflowMode: 'unplaced' });
    for (const [name, h] of [
      ['editor', 40],
      ['oversize', 180],
      ['search', 40],
    ] as const)
      s.setHints(id(name), { preferredSize: { w: 40, h } });
    const host = new ContainerHost(s, root, new Map([['column', columnStrategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    expect(host.layout().placements.has(id('oversize'))).toBe(false);
    expect(host.layout().placements.has(id('search'))).toBe(true);
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('search'));
    host.destroy();
  });

  it('checks collapse against the proposed raise order during a focus handoff', () => {
    const tray = id('tray');
    const s = row(['editor', 'tray', 'search'], {
      collapsePolicy: ({ id, parentId, getNode }) =>
        id === tray &&
        parentId !== undefined &&
        getNode(parentId)?.container?.childOrder.at(-1) === tray
          ? { extent: 0 }
          : null,
    });
    const root = id('z');
    s.ensureContainer(tray, 'strip', {});
    s.updateContainerConfig(root, { fill: true });
    const host = new ContainerHost(s, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 200, h: 100 });
    s.focusNode(id('editor'));
    s.updateContainerConfig(root, { raise: 'focus' });
    s.hideNode(id('editor'));

    expect(s.truth.focusedId).toBe(tray);
    expect(s.truth.getNode(root)?.container?.childOrder).toEqual([
      id('editor'),
      tray,
      id('search'),
    ]);
    expect(host.layout().placements.get(tray)?.collapsed).toBeUndefined();
    host.destroy();
  });

  it('chooses a successor in the resting layout even while the host opens a drag target', () => {
    const s = row(['editor', 'open', 'search'], {
      collapsePolicy: collapse({ to: 0, dragTo: 120 }),
    });
    const root = id('z');
    s.ensureContainer(id('open'), 'strip', {});
    s.setStrategy(root, 'probe');
    const visible: NonNullable<LayoutStrategy['shownChildren']> = ({ items }) =>
      items.filter((item) => (item.collapse?.extent ?? 120) > 0).map(({ id }) => id);
    const layout: LayoutStrategy = {
      name: 'probe',
      layout: (ctx) => ({
        placements: new Map(visible(ctx)?.map((id) => [id, { x: 0, y: 0, z: 0, w: 120, h: 100 }])),
        affordances: [],
      }),
      shownChildren: visible,
    };
    const host = new ContainerHost(s, root, new Map([['probe', layout as never]]));
    host.setViewport({ w: 300, h: 100 });
    host.setDrag({ ids: [id('search')], accepts: (id) => id === 'open' });
    expect(host.layout().placements.has(id('open'))).toBe(true);
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('search'));
    host.destroy();
  });

  it('skips half-pixel Strip panes when choosing a successor', () => {
    const s = row(['editor', 'thin', 'search']);
    const root = id('z');
    s.patchPlacement(id('thin'), { size: { w: 0.5 } });
    const host = new ContainerHost(s, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    expect(host.layout().placements.get(id('thin'))?.w).toBe(0.5);
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(id('search'));
    host.destroy();
  });

  it('takes focus outside a Strip whose cross-axis space is fully padded', () => {
    const s = row(['editor', 'sibling']);
    const root = id('z');
    const other = id('other');
    s.registerNode(createNode({ id: other, focus: true }));
    s.showNode(other);
    s.updateContainerConfig(root, { padding: 20 });
    const host = new ContainerHost(s, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 40 });
    expect(host.layout().placements.get(id('sibling'))?.h).toBe(0);
    s.focusNode(id('editor'));
    s.hideNode(id('editor'));
    expect(s.truth.focusedId).toBe(other);
    host.destroy();
  });

  it('skips explicitly colliding and out-of-range grid cells without a viewport', () => {
    const items = [
      { id: 'first', placement: { cell: { col: 0, row: 0 } } },
      { id: 'collision', placement: { cell: { col: 0, row: 0 } } },
      { id: 'outside', placement: { cell: { col: 1, row: 0 } } },
    ];
    const input = { items, options: { cols: 1, maxRows: 1 }, state: undefined };
    expect(gridStrategy.shownChildren?.(input)).toEqual(['first']);
    expect(
      gridStrategy.shownChildren?.({
        ...input,
        options: { ...input.options, overflowMode: 'unplaced' },
      }),
    ).toBeUndefined();
  });

  it('chooses a visible page successor through a floating wrapper', () => {
    const store = row(['editor', 'logs', 'search', 'palette']);
    const root = id('z');
    store.setStrategy(root, 'floating-pages');
    store.updateContainerConfig(root, { inner: { pages: 2, inner: { cols: 2 } } });
    store.patchPlacement(id('logs'), { page: 1 });
    store.patchPlacement(id('palette'), { floating: true });
    store.setHints(id('palette'), { preferredSize: { w: 80, h: 40 } });
    const strategy = floatingStrategy(pageStrategy(gridStrategy));
    const host = new ContainerHost(store, root, new Map([['floating-pages', strategy as never]]));
    host.setViewport({ w: 320, h: 100 });
    try {
      expect(host.layout().placements.has(id('logs'))).toBe(false);
      expect(host.layout().placements.has(id('search'))).toBe(true);
      expect(host.layout().placements.has(id('palette'))).toBe(true);
      store.focusNode(id('editor'));
      store.hideNode(id('editor'));
      expect(store.truth.focusedId).toBe(id('search'));

      store.hideNode(id('search'));
      expect(store.truth.focusedId).toBe(id('palette'));
    } finally {
      host.destroy();
    }
  });

  it('skips a shelf successor that does not fit the measured shelf', () => {
    const store = row(['editor', 'oversize', 'search']);
    const root = id('z');
    store.setStrategy(root, 'shelf');
    store.updateContainerConfig(root, { overflowMode: 'unplaced' });
    store.setHints(id('editor'), { preferredSize: { w: 45, h: 40 } });
    store.setHints(id('oversize'), { preferredSize: { w: 150, h: 40 } });
    store.setHints(id('search'), { preferredSize: { w: 45, h: 40 } });
    const host = new ContainerHost(store, root, new Map([['shelf', shelfStrategy as never]]));
    host.setViewport({ w: 100, h: 100 });
    try {
      expect(host.layout().placements.has(id('oversize'))).toBe(false);
      store.focusNode(id('editor'));
      store.hideNode(id('editor'));
      expect(store.truth.focusedId).toBe(id('search'));
    } finally {
      host.destroy();
    }
  });

  it.each([false, true])('projects a pruned slot before choosing focus, lock=%s', (locked) => {
    const store = row([]);
    const root = id('z');
    const group = id('group');
    const editor = id('editor');
    const logs = id('logs');
    store.updateContainerConfig(root, { maxItems: 1 });
    store.registerNode(
      createNode({
        id: group,
        parentId: root,
        container: { strategyId: 'strip', autoPrune: true, config: {} },
        ...(locked ? { lock: { destroy: true } } : {}),
      }),
    );
    store.registerNode(createNode({ id: editor, parentId: group, focus: true }));
    store.registerNode(
      createNode({
        id: logs,
        parentId: root,
        focus: true,
        hints: { preferredSize: { w: 80, h: 40 } },
      }),
    );
    for (const id of [group, editor, logs]) store.showNode(id);
    const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 320, h: 100 });
    try {
      expect(host.layout().placements.has(logs)).toBe(false);
      store.focusNode(editor);
      expect(chooseSuccessor(store.truth, editor, true)).toBe(locked ? null : logs);
      store.unregisterNode(editor);
      expect(store.truth.getNode(group) !== undefined).toBe(locked);
      expect(store.truth.focusedId).toBe(locked ? null : logs);
    } finally {
      host.destroy();
    }
  });

  it('skips a focusable collapsed grid track when the editor closes', () => {
    const store = row(['editor', 'sidebar', 'preview'], { collapsePolicy: collapse({ to: 24 }) });
    const root = id('z');
    const sidebar = id('sidebar');
    store.setStrategy(root, 'grid');
    store.updateContainerConfig(root, { cols: 3 });
    store.ensureContainer(sidebar, 'strip', {});
    for (const [col, name] of ['editor', 'sidebar', 'preview'].entries()) {
      store.patchPlacement(id(name), { cell: { col, row: 0 } });
    }
    const host = new ContainerHost(store, root, new Map([['grid', gridStrategy as never]]));
    host.setViewport({ w: 320, h: 100 });
    try {
      expect(host.layout().placements.get(sidebar)).toMatchObject({ w: 24, collapsed: true });
      store.focusNode(id('editor'));
      store.unregisterNode(id('editor'));

      expect(store.truth.focusedId).toBe(id('preview'));
    } finally {
      host.destroy();
    }
  });

  it('skips a collapsed strip rail even when it is large enough to draw', () => {
    const store = row(['editor'], { collapsePolicy: collapse({ to: 24 }) });
    store.registerNode(
      createNode({
        id: id('sidebar'),
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(id('sidebar'));
    store.registerNode(createNode({ id: id('logs'), parentId: id('z'), focus: true }));
    store.showNode(id('logs'));
    store.patchPlacement(id('logs'), { size: { w: 80 } });
    const host = new ContainerHost(store, id('z'), new Map([['strip', stripStrategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    try {
      expect(host.layout().placements.get(id('sidebar'))).toMatchObject({ w: 24, collapsed: true });
      expect(host.layout().placements.get(id('logs'))?.w).toBe(80);
      store.focusNode(id('editor'));
      store.hideNode(id('editor'));
      expect(store.truth.focusedId).toBe(id('logs'));
    } finally {
      host.destroy();
    }
  });

  it('falls back to a focusable root whose visible child cannot be focused', () => {
    const store = new Store();
    const departing = id('departing');
    const tray = id('tray');
    const decoration = id('decoration');
    store.registerNode(createNode({ id: departing, focus: true }));
    store.showNode(departing);
    store.registerNode(
      createNode({ id: tray, focus: true, container: { strategyId: 'strip', config: {} } }),
    );
    store.showNode(tray);
    store.registerNode(createNode({ id: decoration, parentId: tray }));
    store.showNode(decoration);
    store.focusNode(departing);
    store.hideNode(departing);
    expect(store.truth.focusedId).toBe(tray);
  });

  it('enters descendants of an ordinary shown sibling before falling back to the parent', () => {
    const s = row([]);
    s.registerNode(
      createNode({
        id: id('parent'),
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'custom-no-visibility', config: {} },
      }),
    );
    s.registerNode(createNode({ id: id('a'), parentId: id('parent'), focus: true }));
    s.registerNode(
      createNode({
        id: id('group'),
        parentId: id('parent'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.registerNode(createNode({ id: id('b'), parentId: id('group'), focus: true }));
    for (const node of ['parent', 'a', 'group', 'b']) s.showNode(id(node));
    s.focusNode(id('a'));

    s.hideNode(id('a'));

    expect(s.truth.focusedId).toBe(id('b'));
  });
  function assignedPage(options?: ConstructorParameters<typeof Store>[0]) {
    const s = row(['editor', 'archive', 'preview'], options);
    s.setStrategy(id('z'), 'page');
    s.updateContainerConfig(id('z'), { mode: 'assigned', inner: { fill: true } });
    s.patchPlacement(id('archive'), { page: 1 });
    const host = new ContainerHost(
      s,
      id('z'),
      new Map([['page', pageStrategy(stripStrategy) as never]]),
    );
    host.setViewport({ w: 300, h: 200 });
    return { s, host };
  }

  it.each(['hide', 'close'] as const)(
    'keeps successor focus on the assigned page after %s',
    (operation) => {
      const { s, host } = assignedPage();
      try {
        expect(host.layout().placements.has(id('archive'))).toBe(false);
        const editor = id('editor');
        s.focusNode(editor);
        expect(chooseSuccessor(s.truth, editor)).toBe(id('preview'));
        if (operation === 'hide') s.hideNode(editor);
        else s.unregisterNode(editor);
        expect(s.truth.focusedId).toBe(id('preview'));
      } finally {
        host.destroy();
      }
    },
  );

  it('rejects an off-page policy answer while the strategy is active', () => {
    const { s, host } = assignedPage({ successorPolicy: () => id('archive') });
    try {
      s.focusNode(id('editor'));
      s.hideNode(id('editor'));
      expect(s.truth.focusedId).toBe(id('preview'));
    } finally {
      host.destroy();
    }
  });

  it('uses flow siblings without applying the assigned page filter', () => {
    const { s, host } = assignedPage();
    try {
      s.setHints(id('z'), { render: 'flow' });
      s.focusNode(id('editor'));
      s.hideNode(id('editor'));
      expect(s.truth.focusedId).toBe(id('archive'));
    } finally {
      host.destroy();
    }
  });
  it('moves focus to the next sibling when the focused node is destroyed', () => {
    const s = row(['a', 'b', 'c']);
    s.focusNode(id('b'));
    const rec = recordEvents(s, 'focus.successor');
    s.unregisterNode(id('b'));
    expect(s.focusedId).toBe(id('c'));
    expect(rec.of('focus.successor')).toEqual([
      { from: id('b'), to: id('c'), reason: 'destroyed' },
    ]);
    rec.stop();
  });

  it('falls back to the previous sibling when the focused node was last', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('b'));
    s.unregisterNode(id('b'));
    expect(s.focusedId).toBe(id('a'));
  });

  it('reports null when nothing is left to focus', () => {
    const s = row(['a']);
    s.focusNode(id('a'));
    const rec = recordEvents(s, 'focus.successor');
    s.unregisterNode(id('a'));
    expect(s.focusedId).toBeNull();
    expect(rec.of('focus.successor')).toEqual([{ from: id('a'), to: null, reason: 'destroyed' }]);
    rec.stop();
  });

  it('hiding the focused node picks a successor with reason hidden', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('a'));
    const rec = recordEvents(s, 'focus.successor');
    s.hideNode(id('a'));
    expect(s.focusedId).toBe(id('b'));
    expect(rec.of('focus.successor')).toEqual([{ from: id('a'), to: id('b'), reason: 'hidden' }]);
    rec.stop();
  });

  it('blurs the departing node when a successor takes over', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('a'));
    s.hideNode(id('a'));
    expect(s.focusedId).toBe(id('b'));
    expect(s.getNode(id('a'))?.focus?.state).toBe('blurred');
    expect(s.getNode(id('b'))?.focus?.state).toBe('focused');
  });

  it('blurs the departing node when nothing succeeds it', () => {
    const s = row(['a']);
    s.focusNode(id('a'));
    s.hideNode(id('a'));
    expect(s.focusedId).toBeNull();
    expect(s.getNode(id('a'))?.focus?.state).toBe('blurred');
  });

  it('emits the departing blur before the successor focus', () => {
    const s = row(['a', 'b']);
    s.focusNode(id('a'));
    const rec = recordEvents(s, 'node.transitioned');
    s.hideNode(id('a'));
    expect(rec.of('node.transitioned').filter((e) => e.machine === 'focus')).toEqual([
      { id: id('a'), machine: 'focus', from: 'focused', to: 'blurred' },
      { id: id('b'), machine: 'focus', from: 'blurred', to: 'focused' },
    ]);
    rec.stop();
  });

  it.each(['hide', 'close'])('focuses the shown stack tab after %s', (operation) => {
    const s = row(['a', 'b', 'c']);
    s.setStrategy(id('z'), 'stack');
    s.updateContainerConfig(id('z'), { activeId: 'b', fallback: 'prev' });
    s.focusNode(id('b'));
    if (operation === 'hide') s.hideNode(id('b'));
    else s.unregisterNode(id('b'));
    expect(s.getContainerView(id('z'))?.config).toMatchObject({ activeId: 'a' });
    expect(s.truth.focusedId).toBe(id('a'));
  });

  it('will not select a still-visible pane inside a hidden group', () => {
    const s = nested({ successorPolicy: () => id('g2') });
    s.hideNode(id('g'));
    s.focusNode(id('a'));
    s.unregisterNode(id('a'));
    expect(s.truth.focusedId).toBe(id('c'));
  });

  it('ignores a remembered pane that has already moved to another branch', () => {
    const s = row(['peer']);
    const group = id('group');
    const remembered = id('remembered');
    const departing = id('departing');
    s.registerNode(
      createNode({
        id: group,
        parentId: id('z'),
        focus: true,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.showNode(group);
    for (const child of [remembered, departing]) {
      s.registerNode(createNode({ id: child, parentId: group, focus: true }));
      s.showNode(child);
    }
    s.focusNode(remembered);
    s.focusNode(id('peer'));
    const answers: (NodeId | null)[] = [];
    // The synchronous move event precedes cleanup of the old parent's memory.
    s.events.on('node.moved', () => answers.push(chooseSuccessor(s.truth, departing)));
    s.moveNode(remembered, id('z'));
    expect(answers).toEqual([group]);
  });

  it('does not fire on an explicit focusNode', () => {
    const s = row(['a', 'b']);
    const rec = recordEvents(s, 'focus.successor');
    s.focusNode(id('a'));
    s.focusNode(id('b'));
    expect(rec.of('focus.successor')).toEqual([]);
    rec.stop();
  });
});

/** zone `z` › [`a`, group `g` › [`g1`, `g2`], `c`], every node shown. */
function nested(policy?: ConstructorParameters<typeof Store>[0]): Store {
  const s = new Store(policy);
  s.registerNode(
    createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('z') }),
  );
  s.registerNode(createNode({ kind: 'panel', focus: true, id: id('a'), parentId: id('z') }));
  s.registerNode(
    createNode({
      kind: 'group',
      container: { strategyId: 'strip', config: {} },
      id: id('g'),
      parentId: id('z'),
    }),
  );
  for (const c of ['g1', 'g2']) {
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id(c), parentId: id('g') }));
  }
  s.registerNode(createNode({ kind: 'panel', focus: true, id: id('c'), parentId: id('z') }));
  for (const n of ['z', 'a', 'g', 'g1', 'g2', 'c']) s.showNode(id(n));
  return s;
}

describe('focus successor when a container holding focus departs', () => {
  it('skips a closing group with the built-in when its policy tries to hide the focused pane', () => {
    const editor = id('g1');
    const outside = id('c');
    const store = nested({
      successorPolicy: ({ store, reason }) => {
        if (reason === 'destroyed') store.hideNode(editor);
        return undefined;
      },
    });
    store.focusNode(editor);
    const events = recordEvents(store, 'focus.successor');
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    store.unregisterNode(id('g'));

    expect(logged).toHaveBeenCalledExactlyOnceWith(
      '[windease] policy tried to change the store',
      expect.objectContaining({ code: 'policy-mutation' }),
    );
    logged.mockRestore();
    expect(store.truth.focusedId).toBe(outside);
    expect(events.of('focus.successor')).toEqual([
      { from: editor, to: outside, reason: 'destroyed' },
    ]);
  });

  it('moves focus out of a destroyed container, announcing it', () => {
    const s = nested();
    s.focusNode(id('g1'));
    const rec = recordEvents(s, 'focus.successor');
    s.unregisterNode(id('g'));
    expect(s.focusedId).toBe(id('c'));
    expect(rec.of('focus.successor')).toEqual([
      { from: id('g1'), to: id('c'), reason: 'destroyed' },
    ]);
    rec.stop();
  });

  it('moves focus out of a hidden container rather than leaving it off screen', () => {
    const s = nested();
    s.focusNode(id('g2'));
    const rec = recordEvents(s, 'focus.successor');
    s.hideNode(id('g'));
    expect(s.focusedId).toBe(id('c'));
    expect(rec.of('focus.successor')).toEqual([{ from: id('g2'), to: id('c'), reason: 'hidden' }]);
    rec.stop();
  });

  it('keeps the successor when a blur listener moves the old pane out of the hidden group', () => {
    const store = nested();
    const pane = id('g1');
    const hiding = id('g');
    const destination = id('destination');
    store.registerNode(
      createNode({
        id: destination,
        container: { strategyId: 'strip', config: {} },
      }),
    );
    store.showNode(destination);
    const other = id('other');
    store.registerNode(createNode({ id: other, parentId: destination, focus: true }));
    store.showNode(other);
    store.focusNode(pane);
    const events = recordEvents(store, 'focus.successor');
    store.events.on('node.transitioned', ({ id, machine, to }) => {
      if (id === pane && machine === 'focus' && to === 'blurred') {
        store.moveNode(pane, destination);
      }
    });

    store.hideNode(hiding);

    expect(store.truth.getNode(hiding)?.lifecycle.state).toBe('hidden');
    expect(store.truth.getParent(pane)?.id).toBe(destination);
    expect(store.truth.focusedId).toBe(id('c'));
    expect(events.of('focus.successor')).toEqual([{ from: pane, to: id('c'), reason: 'hidden' }]);
    events.stop();
  });

  it("does not pick the parent's remembered child from inside the departing subtree", () => {
    const s = nested();
    s.unregisterNode(id('c'));
    s.focusNode(id('g1'));
    s.unregisterNode(id('g'));
    expect(s.focusedId).toBe(id('a'));
  });

  it('overrides a policy answer that lies inside the departing subtree', () => {
    const s = nested({ successorPolicy: () => id('g2') });
    s.focusNode(id('g1'));
    s.unregisterNode(id('g'));
    expect(s.focusedId).toBe(id('c'));
  });
});

describe('focus successor fallback to the first leaf', () => {
  it('skips a never-shown member group with visible descendants', () => {
    const s = row([]);
    s.registerNode(
      createNode({
        id: id('group'),
        parentId: id('z'),
        container: { strategyId: 'strip', config: {} },
      }),
    );
    s.registerNode(createNode({ id: id('hidden-branch'), parentId: id('group'), focus: true }));
    s.showNode(id('hidden-branch'));
    for (const node of ['visible', 'departing']) {
      s.registerNode(createNode({ id: id(node), focus: true }));
      s.showNode(id(node));
    }
    s.focusNode(id('departing'));

    s.hideNode(id('departing'));

    expect(s.truth.focusedId).toBe(id('visible'));
  });
  it('can focus an empty visible container in another root', () => {
    const s = row(['old']);
    const dock = id('dock');
    s.registerNode(
      createNode({ id: dock, focus: true, container: { strategyId: 'strip', config: {} } }),
    );
    s.showNode(dock);
    s.focusNode(id('old'));
    s.unregisterNode(id('old'));
    expect(s.truth.focusedId).toBe(dock);
  });

  it('descends into a root that was never shown, as navigation does', () => {
    const s = new Store();
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('r1') }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('x'), parentId: id('r1') }));
    s.showNode(id('x'));
    s.registerNode(
      createNode({ kind: 'zone', container: { strategyId: 'strip', config: {} }, id: id('r2') }),
    );
    s.registerNode(createNode({ kind: 'panel', focus: true, id: id('y'), parentId: id('r2') }));
    s.showNode(id('y'));
    s.focusNode(id('x'));
    s.unregisterNode(id('x'));
    expect(s.focusedId).toBe(id('y'));
  });
});

it('ignores a remembered strategy while an attached host has no registry entry', () => {
  const store = row(['editor', 'candidate']);
  const root = id('z');
  store.updateContainerConfig(root, { fill: true });
  runStrategyForContainer(store, root, { w: 300, h: 100 }, stripStrategy, undefined);
  const host = new ContainerHost(store, root, new Map());
  host.setViewport({ w: 300, h: 100 });
  expect(chooseSuccessor(store.truth, id('editor'), true)).toBeNull();
  host.destroy();
});

it('keeps a hidden pane in the order read by its sibling’s collapse policy', () => {
  const drawer = id('drawer');
  const store = row(['editor', 'drawer', 'logs'], {
    collapsePolicy: ({ id: child, parentId, getNode }) =>
      child === drawer && parentId && getNode(parentId)?.container?.childOrder[0] === drawer
        ? { extent: 0 }
        : null,
  });
  const root = id('z');
  store.ensureContainer(drawer, 'strip', {});
  store.updateContainerConfig(root, { fill: true });
  const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]));
  host.setViewport({ w: 300, h: 100 });
  store.focusNode(id('editor'));
  store.hideNode(id('editor'));
  expect(store.truth.focusedId).toBe(drawer);
  host.destroy();
});

it('follows the settled sibling order after a fixed pin shifts past the removed slot', () => {
  const store = row(['a', 'editor', 'pin', 'b', 'c']);
  const root = id('z');
  store.updateContainerConfig(root, { fill: true });
  store.setPinned(id('pin'), 2);
  store.focusNode(id('editor'));
  store.unregisterNode(id('editor'));
  expect(store.truth.getContainerView(root)?.childOrder).toEqual(['a', 'b', 'pin', 'c']);
  expect(store.truth.focusedId).toBe(id('b'));
});

it('allows a focused pane to close when a host predicate throws during succession', () => {
  const store = row(['editor', 'candidate']);
  const root = id('z');
  store.updateContainerConfig(root, { fill: true });
  const host = new ContainerHost(store, root, new Map([['strip', stripStrategy as never]]), {
    includeChild: (node) => {
      if (node.id === id('candidate')) throw new Error('missing application record');
      return true;
    },
  });
  host.setViewport({ w: 300, h: 100 });
  store.focusNode(id('editor'));
  expect(() => store.unregisterNode(id('editor'))).not.toThrow();
  expect(store.truth.getNode(id('editor'))).toBeUndefined();
  host.destroy();
});

it('uses the remembered canvas viewport to skip a headless flowed page’s withheld peer', () => {
  const store = row(['first', 'editor', 'later']);
  const root = id('z');
  store.setStrategy(root, 'page');
  const options = { mode: 'flowed', inner: { fill: true } };
  store.updateContainerConfig(root, options);
  for (const [pane, width] of [
    ['first', 200],
    ['editor', 100],
    ['later', 200],
  ] as const) {
    store.patchPlacement(id(pane), { size: { w: width } });
  }
  const strategy = pageStrategy(stripStrategy);
  const state = strategy.initialState!([], options);
  const first = runStrategyForContainer(store, root, { w: 300, h: 100 }, strategy, state);
  expect([...first.placements.keys()]).toEqual(['first', 'editor']);
  store.focusNode(id('editor'));
  store.hideNode(id('editor'));
  expect(store.truth.focusedId).toBe(id('first'));
  const next = runStrategyForContainer(store, root, { w: 300, h: 100 }, strategy, state);
  expect([...next.placements.keys()]).toEqual(['first']);
});

it.each(['attached', 'headless'] as const)(
  'uses the pane a pointer-sensitive pager drew %s',
  (renderer) => {
    const store = row(['editor', 'resting', 'near']);
    const root = id('z');
    const strategy = pageStrategy({
      name: 'pointer-sensitive',
      layout: ({ items, pointer }) => ({
        placements: new Map(
          items
            .filter(({ id }) => id === 'editor' || id === (pointer?.y === 40 ? 'near' : 'resting'))
            .map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
        ),
        affordances: [],
      }),
    });
    store.setStrategy(root, 'page');
    const options = { bar: 20, barSide: 'top' };
    const viewport = { w: 300, h: 160 };
    const pointer = { x: 20, y: 60 };
    store.updateContainerConfig(root, options);
    const host =
      renderer === 'attached'
        ? new ContainerHost(store, root, new Map([['page', strategy as never]]))
        : undefined;
    host?.setViewport(viewport);
    host?.setPointer(pointer);
    const rendered =
      host?.layout() ??
      runStrategyForContainer(
        store,
        root,
        viewport,
        strategy,
        strategy.initialState([], options),
        undefined,
        undefined,
        pointer,
      );
    const geometry = { rectOf: (pane: NodeId) => rendered.placements.get(pane) ?? null };
    expect([...rendered.placements.keys()]).toEqual([id('editor'), id('near')]);
    expect(resolveNavigation({ store, from: id('editor'), intent: 'next', geometry })).toBe(
      id('near'),
    );

    store.focusNode(id('editor'));
    store.hideNode(id('editor'));
    expect(store.truth.focusedId).toBe(id('near'));
    host?.destroy();
  },
);

it('uses the recorded headless child filter when deciding succession', () => {
  const store = row(['editor', 'inspector', 'notes']);
  const root = id('z');
  store.updateContainerConfig(root, { fill: true, maxItems: 1 });
  runStrategyForContainer(
    store,
    root,
    { w: 300, h: 100 },
    stripStrategy,
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    (node) => node.id !== 'inspector',
  );
  store.focusNode(id('editor'));

  store.hideNode(id('editor'));

  expect(store.truth.focusedId).toBe(id('notes'));
});

it('keeps using persisted visibility when a projected departure hook throws', () => {
  const store = row(['editor', 'inspector', 'notes']);
  const root = id('z');
  const strategy: LayoutStrategy<string> = {
    name: 'persisted visibility',
    initialState: () => 'inspector',
    depart: () => {
      throw new Error('departure failed');
    },
    layout: ({ items, state }) => ({
      placements: new Map(
        items
          .filter(({ id }) => id !== state)
          .map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
      ),
      affordances: [],
    }),
  };
  store.setStrategy(root, strategy.name);
  store.setContainerState(root, 'inspector');
  const host = new ContainerHost(store, root, new Map([[strategy.name, strategy as never]]));
  host.setViewport({ w: 300, h: 100 });
  store.focusNode(id('editor'));

  store.unregisterNode(id('editor'));

  expect(store.truth.focusedId).toBe(id('notes'));
  expect(host.layout().placements.has(id('inspector'))).toBe(false);
  host.destroy();
});

it('keeps a headless strategy’s persisted state when deciding succession', () => {
  const store = row(['editor', 'kept', 'later']);
  const root = id('z');
  const depart = vi.fn(() => 'after');
  const strategy: LayoutStrategy<string> = {
    name: 'headless departure',
    initialState: () => 'before',
    depart,
    layout: ({ items, state }) => ({
      placements: new Map(
        items
          .filter(({ id }) => (state === 'after' ? id === 'later' : id !== 'later'))
          .map(({ id }) => [id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
      ),
      affordances: [],
    }),
  };
  store.setStrategy(root, strategy.name);
  store.setContainerState(root, 'before');
  runStrategyForContainer(store, root, { w: 300, h: 100 }, strategy, 'before');
  store.focusNode(id('editor'));
  store.unregisterNode(id('editor'));
  expect(depart).not.toHaveBeenCalled();
  expect(store.getContainerState(root)).toBe('before');
  expect(store.truth.focusedId).toBe(id('kept'));
});

it('follows a stored selection through the rename that lifts a split’s last pane', () => {
  const s = row(['notes']);
  const root = id('z');
  const group = id('split');
  const [editor, survivor] = [id('editor'), id('survivor')];
  const strategy: LayoutStrategy<{ shown: string }> = {
    name: 'picker',
    initialState: () => ({ shown: 'notes' }),
    shownChildren: ({ state }) => [state.shown],
    depart: (id, state) => (state.shown === id ? { shown: 'notes' } : state),
    renameChild: ({ from, to, state }) => (state.shown === from ? { state: { shown: to } } : {}),
    layout: ({ items, state }) => ({
      placements: new Map(
        items
          .filter((item) => item.id === state.shown)
          .map((item) => [item.id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
      ),
      affordances: [],
    }),
  };
  s.setStrategy(root, strategy.name);
  s.registerNode(
    createNode({
      id: group,
      parentId: root,
      container: { strategyId: 'strip', autoUnsplit: true, config: {} },
    }),
  );
  for (const pane of [editor, survivor]) {
    s.registerNode(createNode({ id: pane, parentId: group, focus: true }));
    s.showNode(pane);
  }
  s.showNode(group);
  const host = new ContainerHost(s, root, new Map([[strategy.name, strategy as never]]));
  host.setViewport({ w: 100, h: 100 });
  s.setContainerState(root, { shown: group });
  s.focusNode(editor);

  expect(chooseSuccessor(s.truth, editor, true)).toBe(survivor);
  s.unregisterNode(editor);

  expect([...host.layout().placements.keys()]).toEqual([survivor]);
  expect(s.truth.focusedId).toBe(survivor);
  host.destroy();
});

it.each([
  // The page turn left `a`, the last tab shown before `c`.
  ['recent', 'a'],
  ['prev', 'b'],
] as const)(
  'focuses the tab drawn after the last tab on a page closes, under fallback %s',
  (fallback, successor) => {
    const s = row(['a', 'b', 'c']);
    const root = id('z');
    const strategy = pageStrategy(stackStrategy);
    s.setStrategy(root, 'page');
    s.patchPlacement(id('c'), { page: 1 });
    const host = new ContainerHost(s, root, new Map([['page', strategy as never]]));
    host.setViewport({ w: 300, h: 100 });
    s.updateContainerConfig(root, { inner: { fallback, activeId: 'b' } });
    s.updateContainerConfig(root, { inner: { fallback, activeId: 'a' } });
    s.setContainerState(root, { page: 1, inner: undefined });
    s.updateContainerConfig(root, { inner: { fallback, activeId: 'c' } });
    s.focusNode(id('c'));

    s.unregisterNode(id('c'));

    expect(s.truth.focusedId).toBe(id(successor));
    expect([...host.layout().placements.keys()]).toEqual([id(successor)]);
    host.destroy();
  },
);

it.each([false, true])(
  'projects the departure the store commits when two hosts share a container, first throwing: %s',
  (throws) => {
    const s = row(['editor', 'kept', 'other']);
    const root = id('z');
    const sharing = (next: () => string): LayoutStrategy<string> => ({
      name: 'picker',
      initialState: () => 'editor',
      depart: next,
      shownChildren: ({ state }) => [state],
      layout: ({ items, state }) => ({
        placements: new Map(
          items
            .filter((item) => item.id === state)
            .map((item) => [item.id, { x: 0, y: 0, z: 0, w: 100, h: 100 }]),
        ),
        affordances: [],
      }),
    });
    const failing = sharing(() => {
      throw new Error('departure failed');
    });
    const strategies = [
      ...(throws ? [failing] : []),
      sharing(() => 'other'),
      sharing(() => 'kept'),
    ];
    s.setStrategy(root, 'picker');
    s.setContainerState(root, 'editor');
    const hosts = strategies.map((strategy) => {
      const host = new ContainerHost(s, root, new Map([['picker', strategy as never]]));
      host.setViewport({ w: 100, h: 100 });
      return host;
    });
    s.focusNode(id('editor'));
    const report = vi.spyOn(console, 'error').mockImplementation(() => {});

    s.unregisterNode(id('editor'));

    expect(report).toHaveBeenCalledTimes(throws ? 1 : 0);
    report.mockRestore();
    expect(s.getContainerState(root)).toBe('other');
    expect(s.truth.focusedId).toBe(id('other'));
    for (const host of hosts) host.destroy();
  },
);
