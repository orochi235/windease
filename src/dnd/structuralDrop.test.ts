import { describe, expect, it } from 'vitest';
import { previewLayout } from '../container-host/outcome-preview.js';
import { splitDockingFrom } from '../drag-engine/tree.js';
import {
  asNodeId,
  createNode,
  DuplicateNodeError,
  desktopStrategy,
  type Size,
  Store,
  stackStrategy,
} from '../index.js';
import { stripStrategy } from '../layout/strip/index.js';
import { limitHints } from '../layout-node-adapter.js';
import { runStrategyForContainer } from '../run-strategy.js';
import { commitDrop, withDropOutcome } from '../test-utils/drop-outcome.js';
import { dropSplit } from './structuralDrop.js';

const id = asNodeId;
const STACK = { headerSize: 24, show: 'dropped' };

/** Row `z` with `drop.wrap` holding stack `sa` › `a`, plus panel `p` and stack `sq` › `q` in `other`. */
function buildStore(wrap: Record<string, unknown> | undefined, throttled = false): Store {
  const s = new Store(throttled ? { throttle: { notifyMs: 20 } } : undefined);
  s.registerNode(
    createNode({
      kind: 'zone',
      id: id('z'),
      container: {
        strategyId: 'strip',
        config: { axis: 'x', drop: { split: true, ...(wrap ? { wrap } : {}) } },
      },
    }),
  );
  s.registerNode(
    createNode({ kind: 'zone', id: id('other'), container: { strategyId: 'strip', config: {} } }),
  );
  const add = (nid: string, parentId: string, container?: Record<string, unknown>) => {
    s.registerNode(
      createNode({
        kind: container ? 'group' : 'panel',
        id: id(nid),
        parentId: id(parentId),
        ...(container ? { container: container as never } : {}),
      }),
    );
    s.showNode(id(nid));
  };
  add('sa', 'z', { strategyId: 'stack', config: STACK });
  add('a', 'sa');
  add('p', 'other');
  add('sq', 'other', { strategyId: 'stack', config: STACK });
  add('q', 'sq');
  return s;
}

const order = (s: Store, nid: string) => s.getContainerView(id(nid))?.childOrder ?? [];

function split(s: Store, draggingId: string): void {
  dropSplit(s, {
    draggingId: id(draggingId),
    targetId: id('z'),
    ontoId: id('sa'),
    axis: 'y',
    edge: 'end',
    id: id('g1'),
    wrapperId: id('w1'),
    splitConfig: undefined,
  });
}

describe('dropSplit under drop.wrap', () => {
  const wrap = { strategyId: 'stack', config: STACK, autoPrune: true, allowsPinning: false };

  it('puts the dropped pane in a new container of that shape, in its slot', () => {
    const s = buildStore(wrap);
    split(s, 'p');
    expect(order(s, 'g1')).toEqual([id('sa'), id('w1')]);
    expect(order(s, 'w1')).toEqual([id('p')]);
    const w = s.getNode(id('w1'));
    expect(w?.kind).toBe('group');
    expect(w?.container).toMatchObject({
      strategyId: 'stack',
      config: { ...STACK, activeId: 'p' },
      autoPrune: true,
      allowsPinning: false,
    });
    expect(w?.lifecycle.state).toBe('visible');
  });

  it('uses the live split parent and keeps the pane’s size hints on the wrapper', () => {
    const s = buildStore(wrap, true);
    s.setHints(id('p'), { minSize: { w: 120, h: 240 }, preferredSize: { w: 160, h: 260 } });
    s.flushNow();
    split(s, 'p');
    s.flushNow();

    expect(order(s, 'g1')).toEqual([id('sa'), id('w1')]);
    expect(order(s, 'w1')).toEqual([id('p')]);
    // 240 for the pane's body and 24 for the tab band over it.
    expect(limitHints(s.truth, s.truth.getNode(id('w1'))!)).toMatchObject({
      minSize: { w: 120, h: 264 },
      preferredSize: { w: 160, h: 260 },
    });
    expect(order(s, 'other')).toEqual([id('sq')]);
  });

  it('makes a strip that refuses pins in a container that does', () => {
    for (const allows of [false, true]) {
      const s = buildStore(wrap);
      s.setAllowsPinning(id('z'), allows);
      split(s, 'p');
      expect(s.getNode(id('g1'))?.container?.allowsPinning).toBe(allows);
    }
  });

  it('does not wrap a source that acquires the requested strategy after the drop names its wrapper', () => {
    const store = buildStore(wrap);
    const source = id('p');
    store.ensureContainer(source, 'stack', STACK);
    dropSplit(store, {
      draggingId: source,
      targetId: id('z'),
      ontoId: id('sa'),
      axis: 'y',
      edge: 'end',
      id: id('g1'),
      wrapperId: id('wrapper'),
      splitConfig: undefined,
    });

    expect(order(store, 'g1')).toEqual([id('sa'), source]);
    expect(store.truth.getNode(id('wrapper'))).toBeUndefined();
  });

  it('keeps floating metadata when the host disables tear docking before the split commits', () => {
    const store = buildStore({ ...wrap, config: { ...STACK, tear: 'float' } });
    const source = id('p');
    const target = id('z');
    store.setStrategy(id('other'), 'desktop');
    const placement = { x: 20, y: 30 };
    store.patchPlacement(source, placement);
    const desktop = desktopStrategy();
    const world = {
      store,
      getStrategy: (name: string) => (name === 'desktop' ? desktop : undefined),
    };
    const dockingFrom = () => splitDockingFrom(world, source, target);
    expect(dockingFrom()).toBe(desktop);
    store.updateContainerConfig(target, { drop: { split: true, wrap } });
    dropSplit(store, {
      draggingId: source,
      targetId: target,
      ontoId: id('sa'),
      axis: 'y',
      edge: 'end',
      id: id('g1'),
      wrapperId: id('wrapper'),
      splitConfig: undefined,
      dockingFrom,
    });

    expect(order(store, 'wrapper')).toEqual([source]);
    expect(store.getPlacement(source)).toMatchObject(placement);
  });

  it.each(['automatic', 'explicit', 'reserved'] as const)(
    'uses the same %s wrapper IDs for the trial and its commit',
    (mode) => {
      const store = buildStore(wrap);
      if (mode !== 'reserved') {
        for (const occupied of [id('split-1'), id('stack-1')])
          store.registerNode(createNode({ id: occupied }));
      }
      const source = id('p');
      const target = id('z');
      const splitWrapper = id({ explicit: 'g1', automatic: 'split-2', reserved: 'stack-1' }[mode]);
      const sourceWrapper = id(mode === 'explicit' ? 'w1' : 'stack-2');
      const override = mode === 'explicit' ? sourceWrapper : undefined;
      const request = {
        insertId: source,
        cursor: { x: 0, y: 200 },
        split: {
          ontoId: id('sa'),
          axis: 'y' as const,
          edge: 'end' as const,
          ...(mode !== 'automatic' ? { wrapperId: splitWrapper } : {}),
        },
      };
      const registry = new Map([
        ['strip', stripStrategy as never],
        ['stack', stackStrategy as never],
      ]);
      const { outcome } = withDropOutcome(store, target, request, registry, override);
      expect(outcome?.reader.getNode(source)?.membership?.parentId).toBe(sourceWrapper);
      expect(outcome?.reader.getNode(sourceWrapper)?.membership?.parentId).toBe(splitWrapper);
      commitDrop(store, target, request, registry, override);
      expect(store.truth.getParent(source)?.id).toBe(sourceWrapper);
      expect(store.truth.getParent(sourceWrapper)?.id).toBe(splitWrapper);
    },
  );

  it('refuses a locked source when committing a fixture drop inside the same grid', () => {
    const store = new Store();
    const grid = id('grid');
    const pane = id('pane');
    store.registerNode(
      createNode({ id: grid, container: { strategyId: 'grid', config: { cols: 2 } } }),
    );
    store.showNode(grid);
    store.registerNode(
      createNode({ id: pane, parentId: grid, placement: { cell: { col: 0, row: 0 } } }),
    );
    store.showNode(pane);
    store.setLock(pane, { move: true });
    expect(() =>
      commitDrop(store, grid, {
        insertId: pane,
        cursor: { x: 100, y: 0 },
        cell: { col: 1, row: 0 },
      }),
    ).toThrow('drop of pane is refused');
    expect(store.getPlacement(pane).cell).toEqual({ col: 0, row: 0 });
  });

  it('previews the rotated pane where the commit puts it inside its wrapper', () => {
    const store = buildStore(wrap);
    const source = id('p');
    const hints = { preferredSize: { w: 100, h: 50 }, turn: 90, sizing: { h: 'content' as const } };
    store.setHints(source, hints);
    const viewport = { w: 300, h: 300 };
    const registry = new Map([
      ['strip', stripStrategy as never],
      ['stack', stackStrategy as never],
    ]);
    const request = {
      insertId: source,
      cursor: { x: 0, y: 200 },
      split: { ontoId: id('sa'), wrapperId: id('g1'), axis: 'y' as const, edge: 'end' as const },
    };
    const { outcome } = withDropOutcome(store, id('z'), request, registry, id('w1'));
    const proposed = previewLayout(store, outcome!, {
      sourceId: source,
      parentId: id('z'),
      viewport,
      registry,
    });

    split(store, source);

    const at = (parentId: string, box: Size) =>
      runStrategyForContainer(
        store,
        id(parentId),
        box,
        registry.get(store.truth.getNode(id(parentId))!.container!.strategyId)!,
        undefined,
      ).placements;
    const slot = at('z', viewport).get(id('g1'))!;
    const wrapper = at('g1', slot).get(id('w1'))!;
    const pane = at('w1', wrapper).get(source)!;
    expect(proposed!.placements.get(source)).toEqual({
      ...pane,
      x: pane.x + wrapper.x + slot.x,
      y: pane.y + wrapper.y + slot.y,
    });
    expect(wrapper.h).toBe(50);
    expect(store.truth.getNode(source)?.hints?.turn).toBe(90);
  });

  it('finishes filling the wrapper if a move observer locks the pane and its split', () => {
    const s = buildStore(wrap);
    s.events.on('node.moved', ({ id: moved, toParentId }) => {
      if (moved !== id('p') || toParentId !== id('g1')) return;
      s.setLock(moved, { move: true });
      s.setLock(toParentId, { arrange: true, dragOut: true });
    });
    split(s, 'p');
    expect(order(s, 'g1')).toEqual(['sa', 'w1']);
    expect(order(s, 'w1')).toEqual(['p']);
    expect(s.isLocked(id('p'), 'move')).toBe(true);
    expect(s.isLocked(id('g1'), 'arrange')).toBe(true);
  });

  it('dissolves the split when a transaction listener moves its target out', () => {
    const store = buildStore(wrap);
    store.updateContainerConfig(id('other'), { accepts: false });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'splitDrop') store.moveNode(id('sa'), id('other'));
    });

    split(store, 'p');

    expect(store.truth.getParent(id('sa'))?.id).toBe('other');
    expect(store.truth.getNode(id('g1'))).toBeUndefined();
    expect(order(store, 'z')).toEqual(['w1']);
    expect(order(store, 'w1')).toEqual(['p']);
  });

  it('refuses a split whose target left the parent it was planned against', () => {
    const store = buildStore(wrap);
    store.updateContainerConfig(id('other'), { accepts: false });
    store.moveNode(id('sa'), id('other'));
    expect(() =>
      dropSplit(store, {
        draggingId: id('p'),
        targetId: id('z'),
        ontoId: id('sa'),
        axis: 'y',
        edge: 'end',
        id: id('split'),
        wrapperId: id('wrapper'),
        splitConfig: undefined,
      }),
    ).toThrow(/left destination/);

    expect(store.truth.getParent(id('sa'))?.id).toBe(id('other'));
    expect(store.truth.getParent(id('p'))?.id).toBe(id('other'));
    expect(store.truth.getNode(id('split'))).toBeUndefined();
    expect(store.truth.getNode(id('wrapper'))).toBeUndefined();
  });

  it('refuses a transaction observer the ID the inner wrapper took', () => {
    const s = buildStore(wrap);
    const errors: unknown[] = [];
    s.events.on('transaction.begin', ({ label }) => {
      if (label !== 'splitDrop') return;
      try {
        s.registerNode(createNode({ id: id('w1') }));
      } catch (error) {
        errors.push(error);
      }
    });
    split(s, 'p');
    expect(errors).toEqual([expect.any(DuplicateNodeError)]);
    expect(order(s, 'g1')).toEqual(['sa', 'w1']);
    expect(order(s, 'w1')).toEqual(['p']);
  });

  it('removes the filled wrapper and its split when a registration observer unregisters it', () => {
    const s = buildStore(wrap);
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered === id('w1')) s.unregisterNode(registered);
    });
    split(s, 'p');
    for (const gone of ['g1', 'w1', 'p']) expect(s.truth.getNode(id(gone))).toBeUndefined();
    expect(order(s, 'z')).toEqual(['sa']);
    expect(order(s, 'other')).toEqual(['sq']);
  });

  it('finishes the split before a registration observer destroys the inner wrapper', () => {
    const s = buildStore(wrap);
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered === id('w1')) s.truth.getNode(registered)?.lifecycle.send('destroy');
    });
    split(s, 'p');
    expect(order(s, 'g1')).toEqual(['sa', 'w1']);
    expect(order(s, 'w1')).toEqual(['p']);
    expect(s.truth.getNode(id('w1'))?.lifecycle.state).toBe('destroyed');
    expect(s.truth.getNode(id('p'))?.lifecycle.state).toBe('visible');
  });

  it('lets the first pane enter its newly registered wrapper despite that wrapper’s locks', () => {
    const s = buildStore(wrap);
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered === id('w1')) s.setLock(registered, { accept: true, arrange: true });
    });
    split(s, 'p');
    expect(order(s, 'g1')).toEqual(['sa', 'w1']);
    expect(order(s, 'w1')).toEqual(['p']);
    expect(s.isLocked(id('w1'), 'accept')).toBe(true);
    expect(s.isLocked(id('w1'), 'arrange')).toBe(true);
    expect(() => s.moveNode(id('sq'), id('w1'))).toThrow(/lock.accept/);
  });

  it.each(['stack', 'split'])('fills a new %s before accepting later moves to it', (operation) => {
    const s = buildStore(wrap);
    const newGroup = id('new-group');
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered === newGroup) s.setLock(registered, { accept: true, arrange: true });
    });
    if (operation === 'stack') s.stackNodes(id('p'), id('sa'), { id: newGroup });
    else s.splitInto(id('p'), id('sa'), { id: newGroup, axis: 'y', edge: 'end' });
    expect(order(s, newGroup)).toEqual(['sa', 'p']);
    expect(s.isLocked(newGroup, 'accept')).toBe(true);
    expect(s.isLocked(newGroup, 'arrange')).toBe(true);
    expect(() => s.moveNode(id('sq'), newGroup)).toThrow(/lock.accept/);
  });

  it('keeps the pane’s turn inside the wrapper without copying it to the outer strip', () => {
    const s = buildStore({ strategyId: 'strip', config: { axis: 'x' } });
    s.setHints(id('p'), { turn: 15, preferredSize: { w: 140, h: 80 } });
    split(s, 'p');
    expect(s.truth.getNode(id('p'))?.hints?.turn).toBe(15);
    expect(s.truth.getNode(id('w1'))?.hints).toEqual({ preferredSize: { w: 140, h: 80 } });
  });

  it('places a node that already has the strategy as it is', () => {
    const s = buildStore(wrap);
    split(s, 'sq');
    expect(order(s, 'g1')).toEqual([id('sa'), id('sq')]);
    expect(s.getNode(id('w1'))).toBeUndefined();
  });

  it('leaves the pane bare with no wrap', () => {
    const s = buildStore(undefined);
    split(s, 'p');
    expect(order(s, 'g1')).toEqual([id('sa'), id('p')]);
  });

  it('is one transaction, so one undo step', () => {
    const s = buildStore(wrap);
    const labels: string[] = [];
    s.events.on('transaction.begin', (e: { label?: string }) => labels.push(e.label ?? ''));
    split(s, 'p');
    expect(labels).toEqual(['splitDrop']);
  });

  it('carries drop.wrap into the strip it creates, so a later split there wraps too', () => {
    const s = buildStore(wrap);
    split(s, 'p');
    expect(s.getContainerView(id('g1'))?.config).toMatchObject({ drop: { split: true, wrap } });
  });
});
