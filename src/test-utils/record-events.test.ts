import { describe, expect, it, vi } from 'vitest';
import { createNode } from '../constructors.js';
import { asNodeId } from '../node.js';
import {
  beforeStrategyChange,
  departedNameOf,
  moveOriginOf,
  parentBeforeRemoval,
  placementBefore,
  previousOrderOfReorder,
} from '../store/events.js';
import { Store } from '../store/index.js';
import { recordEvents } from './record-events.js';

const nid = (s: string) => asNodeId(s);
const zone = (id: string) =>
  createNode({
    kind: 'zone',
    container: { strategyId: 'grid', config: {} },
    id: nid(id),
  });
const panel = (id: string, parentId: string) =>
  createNode({
    kind: 'panel',
    focus: true,
    id: nid(id),
    parentId: nid(parentId),
  });

describe('recordEvents', () => {
  it('records an outer emission before emissions from earlier listeners', () => {
    const store = new Store();
    store.events.on('node.registered', ({ id }) => store.showNode(id));
    const first = recordEvents(store, 'node.registered', 'node.transitioned');
    const second = recordEvents(store, 'node.transitioned');
    store.registerNode(zone('z'));
    expect(first.log.map(({ name }) => name)).toEqual(['node.registered', 'node.transitioned']);
    first.stop();
    store.registerNode(panel('a', 'z'));
    expect(first.log).toHaveLength(2);
    expect(second.of('node.transitioned').map(({ id }) => id)).toEqual(['z', 'a']);
    second.stop();
  });
  it('records the emitted index before a listener mutates it', () => {
    const store = new Store();
    const rec = recordEvents(store, 'node.reordered');
    store.events.on('node.reordered', (payload) => {
      payload.toIndex = 99;
    });
    store.events.emit('node.reordered', {
      id: nid('a'),
      parentId: nid('z'),
      fromIndex: 0,
      toIndex: 1,
    });
    expect(rec.of('node.reordered')[0]?.toIndex).toBe(1);
  });

  it('keeps the sizes an event reported when their objects are reused', () => {
    const store = new Store();
    store.registerNode(zone('z'));
    store.registerNode(panel('a', 'z'));
    const rec = recordEvents(store, 'node.placementChanged');
    const size = { w: 100 };
    store.patchPlacement(nid('a'), { size });
    store.patchPlacement(nid('a'), { size: { w: 50 } });
    size.w = 200;
    expect(placementBefore(rec.of('node.placementChanged')[1]!)?.size).toEqual({ w: 100 });
    expect(rec.of('node.placementChanged').map(({ changes }) => changes.size)).toEqual([
      { from: undefined, to: { w: 100 } },
      { from: { w: 100 }, to: { w: 50 } },
    ]);
  });

  it('keeps what the store knows about each event beside its payload', () => {
    const store = new Store();
    for (const id of ['z', 'y']) store.registerNode(zone(id));
    for (const id of ['a', 'b', 'c']) {
      store.registerNode(panel(id, 'z'));
      store.showNode(nid(id));
    }
    store.setMeta(nid('b'), { title: 'Editor' });
    const rec = recordEvents(
      store,
      'node.reordered',
      'node.moved',
      'node.unregistered',
      'focus.successor',
      'container.strategyChanged',
    );
    store.setChildOrder(nid('z'), ['b', 'a', 'c'].map(nid));
    const reordered = rec.of('node.reordered');
    expect(reordered.length).toBeGreaterThan(0);
    for (const event of reordered) expect(previousOrderOfReorder(event)).toEqual(['a', 'b', 'c']);
    const size = { w: 100 };
    store.patchPlacement(nid('c'), { size });
    store.moveNode(nid('c'), nid('y'));
    size.w = 200;
    expect(moveOriginOf(rec.of('node.moved')[0]!)?.node.membership?.placement.size).toEqual({
      w: 100,
    });
    expect(rec.of('node.moved').map((event) => moveOriginOf(event)?.order)).toEqual([
      ['b', 'a', 'c'],
    ]);
    store.focusNode(nid('b'));
    store.unregisterNode(nid('b'));
    expect(rec.of('node.unregistered').map(parentBeforeRemoval)).toEqual(['z']);
    expect(rec.of('focus.successor').map(departedNameOf)).toEqual(['Editor']);
    const previousStrategy = store.truth.getNode(nid('z'))?.container?.strategyId;
    store.setStrategy(nid('z'), 'strip');
    expect(
      rec
        .of('container.strategyChanged')
        .map((event) => beforeStrategyChange(event)?.container?.strategyId),
    ).toEqual([previousStrategy]);
  });

  it('collects payloads for one event in emission order', () => {
    const store = new Store();
    const rec = recordEvents(store, 'node.registered');

    store.registerNode(zone('z'));
    store.registerNode(panel('a', 'z'));

    expect(rec.of('node.registered').map((p) => p.id)).toEqual(['z', 'a']);
  });

  it('interleaves several events into one ordered log', () => {
    const store = new Store();
    store.registerNode(zone('z'));
    store.registerNode(panel('a', 'z'));
    const rec = recordEvents(store, 'node.registered', 'node.unregistered');

    store.registerNode(panel('b', 'z'));
    store.unregisterNode(nid('a'));

    expect(rec.log.map((e) => `${e.name}:${(e.payload as { id: string }).id}`)).toEqual([
      'node.registered:b',
      'node.unregistered:a',
    ]);
  });

  it('records each requested event name once and narrows mixed entries by name', () => {
    const store = new Store();
    const rec = recordEvents(store, 'transaction.begin', 'node.registered', 'node.registered');
    store.transact(() => store.registerNode(zone('z')), 'test');
    const labels = rec.log.map((entry) =>
      entry.name === 'node.registered' ? entry.payload.id : entry.payload.label,
    );
    expect(labels).toEqual(['test', 'z']);
  });

  it('stops recording once stopped', () => {
    const store = new Store();
    const rec = recordEvents(store, 'node.registered');

    store.registerNode(zone('z'));
    rec.stop();
    store.registerNode(panel('a', 'z'));

    expect(rec.of('node.registered')).toHaveLength(1);
  });

  it('keeps the original function when emit spies are restored after stop', () => {
    const store = new Store();
    const first = recordEvents(store, 'node.registered');
    const emit = store.events.emit;
    const spy = vi.spyOn(store.events, 'emit');
    store.registerNode(zone('z'));
    first.stop();
    spy.mockRestore();
    expect(store.events.emit).toBe(emit);

    const next = recordEvents(store, 'node.registered');
    expect(store.events.emit).toBe(emit);
    store.registerNode(panel('a', 'z'));
    expect(first.of('node.registered').map(({ id }) => id)).toEqual(['z']);
    expect(next.of('node.registered').map(({ id }) => id)).toEqual(['a']);
    next.stop();
  });

  it('continues recording after an earlier emit spy is restored', () => {
    const store = new Store();
    const spy = vi.spyOn(store.events, 'emit');
    const recorder = recordEvents(store, 'node.registered');
    store.registerNode(zone('z'));
    expect(spy).toHaveBeenCalledWith('node.registered', { id: 'z' });
    spy.mockRestore();

    store.registerNode(panel('a', 'z'));

    expect(recorder.of('node.registered').map(({ id }) => id)).toEqual(['z', 'a']);
    recorder.stop();
  });

  it('starts each event with an empty list so absence is assertable', () => {
    const store = new Store();
    const rec = recordEvents(store, 'node.registered', 'node.moved');

    store.registerNode(zone('z'));

    expect(rec.of('node.moved')).toEqual([]);
  });

  it('starts another recorder after restoring an earlier spy', () => {
    const store = new Store();
    const spy = vi.spyOn(store.events, 'emit');
    const first = recordEvents(store, 'node.registered');
    store.registerNode(zone('z'));
    expect(spy).toHaveBeenCalled();
    first.stop();
    spy.mockRestore();
    const next = recordEvents(store, 'node.registered');
    store.registerNode(panel('a', 'z'));
    expect(first.of('node.registered').map(({ id }) => id)).toEqual(['z']);
    expect(next.of('node.registered').map(({ id }) => id)).toEqual(['a']);
    next.stop();
  });
});
