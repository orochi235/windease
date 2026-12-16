import { describe, expect, it } from 'vitest';
import { asNodeId, createNode, Store } from '../index.js';
import { stripStrategy } from '../layout/strip/index.js';
import { runStrategyForContainer } from '../layout-node-adapter.js';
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
  let n = 0;
  dropSplit(s, {
    draggingId: id(draggingId),
    targetId: id('z'),
    ontoId: id('sa'),
    axis: 'y',
    edge: 'end',
    id: id('g1'),
    wrapId: () => id(`w${++n}`),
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
    expect(s.getNode(id('w1'))?.hints).toMatchObject({
      minSize: { w: 120, h: 240 },
      preferredSize: { w: 160, h: 260 },
    });
    expect(order(s, 'other')).toEqual([id('sq')]);
  });

  it('previews the incoming wrapper rather than the rotated pane inside it', () => {
    const store = buildStore(wrap);
    const source = id('p');
    const hints = { preferredSize: { w: 100, h: 50 }, turn: 90, sizing: { h: 'content' as const } };
    store.setHints(source, hints);
    const viewport = { w: 300, h: 300 };
    const proposed = runStrategyForContainer(
      store,
      id('z'),
      viewport,
      stripStrategy,
      undefined,
      {
        insertId: source,
        insertItem: { id: source, hints, natural: { w: 200, h: 125 } },
        cursor: { x: 0, y: 200 },
        split: { ontoId: id('sa'), axis: 'y', edge: 'end' },
      },
      undefined,
      undefined,
      undefined,
      stripStrategy,
    );

    split(store, source);

    const outer = runStrategyForContainer(store, id('z'), viewport, stripStrategy, undefined);
    const slot = outer.placements.get(id('g1'))!;
    const committed = runStrategyForContainer(
      store,
      id('g1'),
      { w: slot.w, h: slot.h },
      stripStrategy,
      undefined,
    );
    const wrapper = committed.placements.get(id('w1'))!;
    expect(proposed.isPreview).toBe(true);
    expect(proposed.placements.get(source)).toEqual({
      ...wrapper,
      x: wrapper.x + slot.x,
      y: wrapper.y + slot.y,
    });
    expect(wrapper.h).toBe(50);
    expect(store.getNodeTruth(source)?.hints?.turn).toBe(90);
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

  it('does not split a target moved to another container by transaction.begin', () => {
    const store = buildStore(wrap);
    store.updateContainerConfig(id('other'), { accepts: false });
    store.events.on('transaction.begin', ({ label }) => {
      if (label === 'splitDrop') store.moveNode(id('sa'), id('other'));
    });

    split(store, 'p');

    expect(store.getParentTruth(id('sa'))?.id).toBe('other');
    expect(store.getParentTruth(id('p'))?.id).toBe('other');
    expect(store.getNodeTruth(id('g1'))).toBeUndefined();
    expect(store.getNodeTruth(id('w1'))).toBeUndefined();
  });

  it('keeps a split bound to the parent admitted before the wrapper ID callback', () => {
    const store = buildStore(wrap);
    store.updateContainerConfig(id('other'), { accepts: false });
    dropSplit(store, {
      draggingId: id('p'),
      targetId: id('z'),
      ontoId: id('sa'),
      axis: 'y',
      edge: 'end',
      id: id('split'),
      wrapId: () => {
        store.moveNode(id('sa'), id('other'));
        return id('wrapper');
      },
      splitConfig: undefined,
    });

    expect(store.getParentTruth(id('sa'))?.id).toBe(id('other'));
    expect(store.getParentTruth(id('p'))?.id).toBe(id('other'));
    expect(store.getNodeTruth(id('split'))).toBeUndefined();
    expect(store.getNodeTruth(id('wrapper'))).toBeUndefined();
  });

  it('refuses the split if a transaction observer claims its inner wrapper ID', () => {
    const s = buildStore(wrap);
    s.events.on('transaction.begin', ({ label }) => {
      if (label === 'splitDrop') s.registerNode(createNode({ id: id('w1') }));
    });
    split(s, 'p');
    expect(s.getNodeTruth(id('g1'))).toBeUndefined();
    expect(s.getParentTruth(id('p'))?.id).toBe('other');
    expect(s.getParentTruth(id('sa'))?.id).toBe('z');
    expect(s.getNodeTruth(id('w1'))?.membership).toBeUndefined();
  });

  it('protects both wrappers from a synchronous registration observer during a split', () => {
    const s = buildStore(wrap);
    const rejections: unknown[] = [];
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered !== id('w1')) return;
      try {
        s.unregisterNode(registered);
      } catch (error) {
        rejections.push(error);
      }
    });
    split(s, 'p');
    expect(rejections).toEqual([expect.objectContaining({ code: 'structural-reentrancy' })]);
    expect(order(s, 'g1')).toEqual(['sa', 'w1']);
    expect(order(s, 'w1')).toEqual(['p']);
  });

  it('leaves both original panes in place if the inner wrapper is destroyed before moving', () => {
    const s = buildStore(wrap);
    s.events.on('node.registered', ({ id: registered }) => {
      if (registered === id('w1')) s.getNodeTruth(registered)?.lifecycle.send('destroy');
    });
    split(s, 'p');
    expect(s.getNodeTruth(id('g1'))).toBeUndefined();
    expect(s.getNodeTruth(id('w1'))).toBeUndefined();
    expect(s.getParentTruth(id('sa'))?.id).toBe('z');
    expect(s.getParentTruth(id('p'))?.id).toBe('other');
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
    expect(s.getNodeTruth(id('p'))?.hints?.turn).toBe(15);
    expect(s.getNodeTruth(id('w1'))?.hints).toEqual({ preferredSize: { w: 140, h: 80 } });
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
